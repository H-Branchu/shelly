import uvicorn

from .notifications import send_notification_to_client

__all__ = ["main", "send_notification_to_client"]


def main() -> None:
    uvicorn.run("shelly_backend.app:app", host="127.0.0.1", port=8000, reload=True)
