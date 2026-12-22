"""Health, middleware, and error-envelope behavior."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event

REPO_ROOT = Path(__file__).resolve().parents[2]


def test_health_returns_ok(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_ready_returns_ready(client: TestClient) -> None:
    response = client.get("/api/v1/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ready"}


def test_only_the_readiness_probe_queries_the_database(client: TestClient, db_engine: Any) -> None:
    statements: list[str] = []
    event.listen(db_engine, "before_cursor_execute", lambda *args: statements.append(args[2]))

    client.get("/api/v1/health")
    assert statements == []
    client.get("/api/v1/ready")
    assert statements == ["SELECT 1"]


@pytest.mark.parametrize("config", ["render.yaml", "backend/Dockerfile"])
def test_host_health_checks_let_the_database_sleep(config: str) -> None:
    # Hosts poll every few seconds. Polling /ready never lets Neon scale to zero,
    # and once its quota is gone the API cannot start.
    text = (REPO_ROOT / config).read_text(encoding="utf-8")
    assert "/api/v1/health" in text
    assert "/api/v1/ready" not in text


def test_every_response_carries_request_id(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    assert response.headers.get("X-Request-ID")


def test_security_headers_present(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
    assert response.headers["X-Frame-Options"] == "DENY"
    assert "default-src 'none'" in response.headers["Content-Security-Policy"]


def test_authenticated_responses_are_never_cached(client: TestClient) -> None:
    from conftest import auth_headers, generate_article, register_user

    token = register_user(client, email="no-store@example.com")["access_token"]
    article = generate_article(client, token)
    headers = auth_headers(token)

    for path in ("/api/v1/articles", f"/api/v1/articles/{article['id']}",
                 f"/api/v1/articles/{article['id']}/versions", "/api/v1/auth/me"):
        response = client.get(path, headers=headers)
        assert response.status_code == 200, path
        assert response.headers["Cache-Control"] == "no-store", path
    # Without a proxy default, a shared cache could otherwise keep a private draft.
    assert "Cache-Control" not in client.get("/api/v1/health").headers


def test_unknown_route_returns_error_envelope(client: TestClient) -> None:
    response = client.get("/api/v1/does-not-exist")
    assert response.status_code == 404
    body = response.json()
    assert body["error"]["code"]
    assert body["error"]["request_id"]
