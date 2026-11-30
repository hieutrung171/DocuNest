from fastapi.testclient import TestClient

from app.core.config import settings
from tests.conftest import register_and_login


def create_subject(client: TestClient, headers: dict[str, str]) -> str:
    response = client.post(
        "/subjects",
        headers=headers,
        json={"title": "Cấu trúc dữ liệu", "code": "it3010"},
    )
    assert response.status_code == 201
    return response.json()["id"]


def test_auth_and_subject_ownership(client: TestClient):
    owner_headers = register_and_login(client, "owner@example.com")
    subject_id = create_subject(client, owner_headers)

    duplicate_registration = client.post(
        "/auth/register",
        json={
            "name": "Duplicate",
            "email": "OWNER@example.com",
            "password": "test-pass-123",
        },
    )
    assert duplicate_registration.status_code == 409
    wrong_password = client.post(
        "/auth/login",
        json={"email": "owner@example.com", "password": "wrong-password"},
    )
    assert wrong_password.status_code == 401

    owner_subjects = client.get("/subjects", headers=owner_headers)
    assert owner_subjects.status_code == 200
    assert len(owner_subjects.json()) == 1
    assert owner_subjects.json()[0]["code"] == "IT3010"

    other_headers = register_and_login(client, "other@example.com")
    assert client.get("/subjects", headers=other_headers).json() == []
    assert (
        client.get(f"/subjects/{subject_id}", headers=other_headers).status_code
        == 404
    )

    me_response = client.get("/auth/me", headers=owner_headers)
    assert me_response.status_code == 200
    assert "password_hash" not in me_response.json()
    assert client.get("/auth/me").status_code == 401


def test_subject_crud_and_delete_guard_when_documents_exist(client: TestClient):
    headers = register_and_login(client, "subject-crud@example.com")
    subject_id = create_subject(client, headers)

    updated = client.patch(
        f"/subjects/{subject_id}",
        headers=headers,
        json={"title": "Cấu trúc dữ liệu nâng cao", "credit_hours": 4},
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Cấu trúc dữ liệu nâng cao"
    assert updated.json()["credit_hours"] == 4

    uploaded = client.post(
        "/documents/upload",
        headers=headers,
        data={"subject_id": subject_id},
        files={"file": ("notes.txt", b"course notes", "text/plain")},
    )
    assert uploaded.status_code == 201
    document_id = uploaded.json()["id"]

    assert client.delete(f"/subjects/{subject_id}", headers=headers).status_code == 409
    assert client.delete(f"/documents/{document_id}", headers=headers).status_code == 204
    assert client.delete(f"/subjects/{subject_id}", headers=headers).status_code == 204
    assert client.get(f"/subjects/{subject_id}", headers=headers).status_code == 404


def test_upload_download_and_delete_document(client: TestClient):
    headers = register_and_login(client, "documents@example.com")
    subject_id = create_subject(client, headers)

    upload_response = client.post(
        "/documents/upload",
        headers=headers,
        data={"subject_id": subject_id},
        files={"file": ("lecture.pdf", b"%PDF-1.7 sample", "application/pdf")},
    )
    assert upload_response.status_code == 201
    document = upload_response.json()
    document_id = document["id"]
    assert document["title"] == "lecture"
    assert document["file_type"] == "pdf"
    assert document["file_size"] == 15
    assert document["ai_status"] == "uploaded"

    downloaded = client.get(f"/documents/{document_id}/download", headers=headers)
    assert downloaded.status_code == 200
    assert downloaded.content == b"%PDF-1.7 sample"

    other_headers = register_and_login(client, "intruder@example.com")
    assert client.get(f"/documents/{document_id}", headers=other_headers).status_code == 404
    assert client.delete(f"/documents/{document_id}", headers=other_headers).status_code == 404

    delete_response = client.delete(
        f"/documents/{document_id}",
        headers=headers,
    )
    assert delete_response.status_code == 204
    assert client.get(f"/documents/{document_id}", headers=headers).status_code == 404
    assert list((settings.upload_dir).rglob("*.pdf")) == []


def test_upload_rejects_unsupported_and_oversized_files(client: TestClient):
    headers = register_and_login(client, "upload-checks@example.com")
    subject_id = create_subject(client, headers)

    unsupported = client.post(
        "/documents/upload",
        headers=headers,
        data={"subject_id": subject_id},
        files={"file": ("payload.exe", b"nope", "application/octet-stream")},
    )
    assert unsupported.status_code == 415

    oversized = client.post(
        "/documents/upload",
        headers=headers,
        data={"subject_id": subject_id},
        files={"file": ("large.txt", b"x" * 17, "text/plain")},
    )
    assert oversized.status_code == 413
    assert list(settings.upload_dir.rglob("*.part")) == []
