from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ..database import get_db
from ..schemas import UserCreate, UserLogin, UserResponse, Token

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=UserResponse)
def register(user_data: UserCreate, db: Session = Depends(get_db)):
    """Placeholder: Register a new user account with hashed password."""
    # TODO: Implement user creation, email existence check, and password hashing with passlib
    raise HTTPException(status_code=501, detail="Register endpoint not yet implemented")


@router.post("/login", response_model=Token)
def login(login_data: UserLogin, db: Session = Depends(get_db)):
    """Placeholder: Authenticate user credentials and return JWT access token."""
    # TODO: Verify password and generate JWT token with pyjwt
    raise HTTPException(status_code=501, detail="Login endpoint not yet implemented")


@router.get("/me", response_model=UserResponse)
def get_current_user(db: Session = Depends(get_db)):
    """Placeholder: Retrieve profile of the currently authenticated user."""
    # TODO: Decode JWT from Authorization Bearer header
    raise HTTPException(status_code=501, detail="Get current user endpoint not yet implemented")
