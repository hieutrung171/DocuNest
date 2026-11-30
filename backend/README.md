# DocuNest Backend

FastAPI backend for authentication, subject management, and local document uploads.

## Local setup (Windows PowerShell)

Run commands from this directory:

```powershell
python -m venv ..\venv
..\venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
```

Create a local `.env` file based on `.env.example`. Set `DATABASE_URL` to your
PostgreSQL database and generate a private JWT secret, for example:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

Put the generated value in `JWT_SECRET`. Do not commit `.env`.

Apply database migrations and start the API:

```powershell
python -m alembic upgrade head
python -m uvicorn app.main:app --reload
```

Open `http://127.0.0.1:8000/docs` to try the API.

## Implemented endpoints

- `GET /health`
- `POST /auth/register`
- `POST /auth/login`
- `GET /auth/me`
- `GET`, `POST`, `GET /{id}`, `PATCH /{id}`, `DELETE /{id}` under `/subjects`
- `POST /documents/upload`
- `GET /documents` (supports `subject_id`, `file_type`, `skip`, and `limit`)
- `GET /documents/{id}`
- `GET /documents/{id}/download`
- `PATCH /documents/{id}`
- `DELETE /documents/{id}`

Private endpoints require `Authorization: Bearer <access_token>`. Each user's
subjects and documents are scoped to that user. A subject cannot be deleted
while it still contains documents.

Uploads are stored under `backend/uploads/` using generated storage names.
PDF, DOC/DOCX, PPT/PPTX, TXT, and Markdown extensions are accepted, with a
50 MB default size limit. Uploading stores the file and document metadata only;
text extraction and AI processing are not implemented yet.

## Tests

Tests use an isolated in-memory SQLite database and temporary upload directory:

```powershell
python -m pytest -q
```
