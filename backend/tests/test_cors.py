"""CORS matters for the native app: its webview fetches the API cross-origin,
so the deployed backend must allow every origin the app can run from."""

from fastapi.testclient import TestClient


def test_android_webview_origin_is_allowed(client: TestClient) -> None:
    response = client.options(
        "/api/health",
        headers={
            "Origin": "https://tauri.localhost",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "https://tauri.localhost"


def test_unknown_origin_is_not_allowed(client: TestClient) -> None:
    response = client.options(
        "/api/health",
        headers={
            "Origin": "https://evil.example",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.headers.get("access-control-allow-origin") is None
