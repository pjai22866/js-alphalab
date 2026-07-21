import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs, urlparse

from app.core.config import settings
from app.db.base import SessionLocal
from app.engines.data.upstox_auth import (
    exchange_code_for_token,
    get_authorization_url,
    store_access_token,
)

CALLBACK_TIMEOUT_SECONDS = 180
received: dict[str, str] = {}


class CallbackHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path != "/callback":
            self.send_response(404)
            self.end_headers()
            return

        params = parse_qs(parsed.query)
        code = params.get("code", [None])[0]
        error = params.get("error", [None])[0]

        self.send_response(200)
        self.send_header("Content-Type", "text/plain")
        self.end_headers()

        if error:
            received["error"] = error
            self.wfile.write(f"Login failed: {error}. You can close this tab.".encode())
        elif code:
            received["code"] = code
            self.wfile.write(b"Login successful. You can close this tab.")
        else:
            self.wfile.write(b"No code or error received. You can close this tab.")

    def log_message(self, format, *args):
        pass


def run_login() -> None:
    redirect_uri = settings.upstox_redirect_uri
    port = int(redirect_uri.rsplit(":", 1)[1].split("/")[0])

    server = HTTPServer(("localhost", port), CallbackHandler)
    server.timeout = CALLBACK_TIMEOUT_SECONDS
    server_thread = threading.Thread(target=server.handle_request)
    server_thread.start()

    auth_url = get_authorization_url()
    print(f"Opening browser for Upstox login:\n{auth_url}\n")
    webbrowser.open(auth_url)

    server_thread.join(timeout=CALLBACK_TIMEOUT_SECONDS + 10)

    if "code" not in received:
        if "error" in received:
            print(f"Login failed: {received['error']}")
        else:
            print("Timed out waiting for the Upstox login callback.")
        return

    print("Exchanging authorization code for access token...")
    token_response = exchange_code_for_token(received["code"])

    session = SessionLocal()
    try:
        store_access_token(session, token_response)
    finally:
        session.close()

    print("Access token stored in settings. Valid until the next 3:30 AM IST reset.")


if __name__ == "__main__":
    run_login()
