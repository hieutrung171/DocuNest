from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
import secrets
import smtplib
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import RedirectResponse
import httpx
import jwt
from jwt.exceptions import InvalidTokenError
from sqlalchemy import func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    get_jwt_secret,
    hash_password,
    verify_password,
)
from app.core.username import generate_unique_username
from app.models.password_reset import PasswordResetCode
from app.models.user import User
from app.routers.dependencies import get_current_user
from app.schemas.auth import (
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    ResetPasswordRequest,
    ResetPasswordResponse,
    TokenResponse,
    UserLogin,
    UserRegister,
    UserResponse,
)

router = APIRouter(prefix="/auth", tags=["auth"])

RESET_CODE_EXPIRE_MINUTES = 10


def _send_reset_email(to_email: str, user_name: str, otp: str) -> bool:
    """Gửi email mã OTP qua Resend HTTPS API (ưu tiên cho cloud) hoặc SMTP."""
    subject = f"[DocuNest] Mã xác nhận đặt lại mật khẩu: {otp}"
    plain_body = (
        f"Xin chào {user_name},\n\n"
        f"Mã xác nhận đặt lại mật khẩu DocuNest của bạn là: {otp}\n"
        f"Mã có hiệu lực trong {RESET_CODE_EXPIRE_MINUTES} phút.\n\n"
        f"Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.\n"
        f"— DocuNest"
    )
    html_body = f"""
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #0f172a;">
      <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 700;">Đặt lại mật khẩu DocuNest</h2>
      <p style="margin: 0 0 16px; font-size: 14px; color: #475569; line-height: 1.6;">
        Xin chào <strong>{user_name}</strong>, nhập mã xác nhận 6 chữ số dưới đây để đặt lại mật khẩu của bạn:
      </p>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; text-align: center; margin: 20px 0;">
        <span style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 32px; font-weight: 800; letter-spacing: 0.25em; color: #0f172a;">{otp}</span>
      </div>
      <p style="margin: 0; font-size: 12px; color: #64748b; line-height: 1.5;">
        Mã có hiệu lực trong {RESET_CODE_EXPIRE_MINUTES} phút. Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.
      </p>
    </div>
    """.strip()

    # 1. Ưu tiên Resend HTTPS API (không bị chặn port SMTP trên Render Free)
    resend_key = (settings.resend_api_key or "").strip()
    if resend_key:
        from_addr = (
            (settings.resend_from_email or "").strip()
            or (settings.smtp_from_email or "").strip()
            or "DocuNest <onboarding@resend.dev>"
        )
        try:
            res = httpx.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {resend_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": from_addr,
                    "to": [to_email],
                    "subject": subject,
                    "text": plain_body,
                    "html": html_body,
                },
                timeout=12.0,
            )
            if 200 <= res.status_code < 300:
                return True
            print(f"[DocuNest Resend Error] status={res.status_code} body={res.text}")
        except Exception as exc:
            print(f"[DocuNest Resend Exception] {exc}")

    # 2. Fallback sang SMTP (hỗ trợ cả SSL port 465 và STARTTLS port 587)
    if not (settings.smtp_host and settings.smtp_user and settings.smtp_password):
        return False

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.smtp_from_email or settings.smtp_user
    msg["To"] = to_email
    msg.set_content(plain_body)
    msg.add_alternative(html_body, subtype="html")

    try:
        if settings.smtp_port == 465:
            with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=12) as server:
                server.login(settings.smtp_user, settings.smtp_password)
                server.send_message(msg)
        else:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=12) as server:
                server.starttls()
                server.login(settings.smtp_user, settings.smtp_password)
                server.send_message(msg)
        return True
    except Exception as exc:
        print(f"[DocuNest SMTP Exception] {exc}")
        return False


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    data: UserRegister,
    db: Session = Depends(get_db),
) -> User:
    name = (data.name or "").strip()
    if not name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Họ và tên không được để trống.",
        )

    email = str(data.email).lower().strip()
    username = data.username.strip().lower()

    if db.scalar(select(User.id).where(func.lower(User.email) == email)) is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email này đã được đăng ký. Vui lòng sử dụng email khác.",
        )

    if db.scalar(select(User.id).where(func.lower(User.username) == username)) is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Username @{username} đã có người sử dụng. Vui lòng chọn username khác.",
        )

    user = User(
        name=name,
        username=username,
        email=email,
        password_hash=hash_password(data.password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email hoặc username đã được sử dụng.",
        ) from exc
    db.refresh(user)
    return user


@router.post("/login", response_model=TokenResponse)
def login(
    data: UserLogin,
    db: Session = Depends(get_db),
) -> TokenResponse:
    login_id = (data.identifier or "").strip().lower()
    user = db.scalar(
        select(User).where(
            or_(
                func.lower(User.email) == login_id,
                func.lower(User.username) == login_id,
            )
        )
    )
    if user is None or not verify_password(data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email/username hoặc mật khẩu không chính xác",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.",
        )
    return TokenResponse(access_token=create_access_token(user.id))


@router.get("/me", response_model=UserResponse)
def get_me(
    current_user: User = Depends(get_current_user),
) -> User:
    return current_user


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
def forgot_password(
    data: ForgotPasswordRequest,
    db: Session = Depends(get_db),
) -> ForgotPasswordResponse:
    email = str(data.email).lower().strip()
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy tài khoản nào ứng với địa chỉ email này",
        )

    # Vô hiệu hóa các mã OTP cũ chưa dùng của user này
    db.execute(
        update(PasswordResetCode)
        .where(
            PasswordResetCode.user_id == user.id,
            PasswordResetCode.used.is_(False),
        )
        .values(used=True)
    )

    otp = f"{secrets.randbelow(1_000_000):06d}"
    reset_record = PasswordResetCode(
        user_id=user.id,
        code_hash=hash_password(otp),
        expires_at=datetime.now(timezone.utc)
        + timedelta(minutes=RESET_CODE_EXPIRE_MINUTES),
    )
    db.add(reset_record)
    db.commit()

    email_sent = _send_reset_email(user.email, user.name, otp)
    if email_sent:
        return ForgotPasswordResponse(
            message="Đã gửi mã xác nhận 6 chữ số tới email của bạn. Vui lòng kiểm tra hộp thư.",
            email_sent=True,
            dev_otp=None,
        )

    print(f"[DocuNest Password Reset] Email: {user.email} | OTP: {otp} (hiệu lực 10 phút)")
    return ForgotPasswordResponse(
        message="Đã tạo mã xác nhận 6 chữ số (chế độ cục bộ chưa cấu hình SMTP).",
        email_sent=False,
        dev_otp=otp,
    )


@router.post("/reset-password", response_model=ResetPasswordResponse)
def reset_password(
    data: ResetPasswordRequest,
    db: Session = Depends(get_db),
) -> ResetPasswordResponse:
    email = str(data.email).lower().strip()
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mã xác nhận không hợp lệ hoặc đã hết hạn",
        )

    now = datetime.now(timezone.utc)
    latest_code = db.scalar(
        select(PasswordResetCode)
        .where(
            PasswordResetCode.user_id == user.id,
            PasswordResetCode.used.is_(False),
            PasswordResetCode.expires_at > now,
        )
        .order_by(PasswordResetCode.created_at.desc())
        .limit(1)
    )

    if latest_code is None or not verify_password(data.otp, latest_code.code_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mã xác nhận không đúng hoặc đã hết hạn",
        )

    user.password_hash = hash_password(data.new_password)
    latest_code.used = True
    db.add(user)
    db.add(latest_code)
    db.commit()

    return ResetPasswordResponse(
        message="Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới."
    )


# ==============================================================================
# GOOGLE OAUTH 2.0 (SIGN IN WITH GOOGLE)
# ==============================================================================
def _is_google_oauth_configured() -> bool:
    cid = (settings.google_client_id or "").strip()
    secret = (settings.google_client_secret or "").strip()
    if not cid or not secret:
        return False
    if cid.startswith("your-google-") or secret.startswith("your-google-"):
        return False
    return True


def _create_oauth_state() -> str:
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)
    return jwt.encode(
        {
            "purpose": "google_oauth_state",
            "nonce": secrets.token_urlsafe(16),
            "exp": expires_at,
        },
        get_jwt_secret(),
        algorithm=settings.effective_algorithm,
    )


def _verify_oauth_state(state: str | None) -> bool:
    if not state:
        return False
    try:
        payload = jwt.decode(
            state,
            get_jwt_secret(),
            algorithms=[settings.effective_algorithm],
        )
        return payload.get("purpose") == "google_oauth_state"
    except InvalidTokenError:
        return False


@router.get("/google/login")
def google_login():
    frontend_login = f"{settings.frontend_url.rstrip('/')}/login"
    if not _is_google_oauth_configured():
        return RedirectResponse(
            url=f"{frontend_login}?error=google_not_configured",
            status_code=status.HTTP_302_FOUND,
        )

    params = urlencode(
        {
            "client_id": settings.google_client_id,
            "redirect_uri": settings.effective_google_redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "access_type": "offline",
            "prompt": "select_account",
            "state": _create_oauth_state(),
        }
    )
    return RedirectResponse(
        url=f"https://accounts.google.com/o/oauth2/v2/auth?{params}",
        status_code=status.HTTP_302_FOUND,
    )


@router.get("/google/callback")
async def google_callback(
    code: str | None = Query(default=None),
    state: str | None = Query(default=None),
    error: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    frontend_base = settings.frontend_url.rstrip("/")
    if error or not code or not _verify_oauth_state(state):
        return RedirectResponse(
            url=f"{frontend_base}/login?error=google_auth_failed",
            status_code=status.HTTP_302_FOUND,
        )

    if not _is_google_oauth_configured():
        return RedirectResponse(
            url=f"{frontend_base}/login?error=google_not_configured",
            status_code=status.HTTP_302_FOUND,
        )

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            token_res = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "code": code,
                    "client_id": settings.google_client_id,
                    "client_secret": settings.google_client_secret,
                    "redirect_uri": settings.effective_google_redirect_uri,
                    "grant_type": "authorization_code",
                },
            )
            if token_res.status_code != 200:
                return RedirectResponse(
                    url=f"{frontend_base}/login?error=google_auth_failed",
                    status_code=status.HTTP_302_FOUND,
                )
            google_access_token = token_res.json().get("access_token")
            if not google_access_token:
                return RedirectResponse(
                    url=f"{frontend_base}/login?error=google_auth_failed",
                    status_code=status.HTTP_302_FOUND,
                )

            userinfo_res = await client.get(
                "https://www.googleapis.com/oauth2/v3/userinfo",
                headers={"Authorization": f"Bearer {google_access_token}"},
            )
            if userinfo_res.status_code != 200:
                return RedirectResponse(
                    url=f"{frontend_base}/login?error=google_auth_failed",
                    status_code=status.HTTP_302_FOUND,
                )
            profile = userinfo_res.json()
    except Exception:
        return RedirectResponse(
            url=f"{frontend_base}/login?error=google_auth_failed",
            status_code=status.HTTP_302_FOUND,
        )

    email = str(profile.get("email") or "").lower().strip()
    if not email:
        return RedirectResponse(
            url=f"{frontend_base}/login?error=google_auth_failed",
            status_code=status.HTTP_302_FOUND,
        )

    display_name = str(profile.get("name") or email.split("@")[0]).strip()[:120]
    picture_url = str(profile.get("picture") or "").strip()[:500] or None

    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        user = User(
            name=display_name,
            username=generate_unique_username(db, email),
            email=email,
            password_hash=hash_password(secrets.token_urlsafe(32)),
            avatar_url=picture_url,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    elif picture_url and not user.avatar_url:
        user.avatar_url = picture_url
        db.add(user)
        db.commit()
        db.refresh(user)

    if not user.is_active:
        return RedirectResponse(
            url=f"{frontend_base}/login?error=account_locked",
            status_code=status.HTTP_302_FOUND,
        )

    access_token = create_access_token(user.id)
    callback_query = urlencode({"token": access_token})
    return RedirectResponse(
        url=f"{frontend_base}/auth/google/callback?{callback_query}",
        status_code=status.HTTP_302_FOUND,
    )
