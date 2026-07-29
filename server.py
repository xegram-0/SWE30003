#!/usr/bin/env python3
"""SmartFM prototype API + static file server for the customer-facing view."""

from __future__ import annotations

import json
import secrets
import threading
from copy import deepcopy
from datetime import datetime, timedelta, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, unquote


ROOT = Path(__file__).resolve().parent
FRONTEND_DIR = ROOT / "Frontend"
DATA_FILE = ROOT / "api_data.json"
SESSION_TTL_SECONDS = 60 * 60 * 24 * 7

DATA_LOCK = threading.Lock()
SESSIONS: dict[str, dict] = {}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def future_iso(seconds: int) -> str:
    return (datetime.now(timezone.utc) + timedelta(seconds=seconds)).isoformat().replace("+00:00", "Z")


def make_id(prefix: str) -> str:
    return f"{prefix}-{secrets.randbelow(9000) + 1000}"


def default_data() -> dict:
    return {
        "customers": [
            {
                "id": "CU-3001",
                "name": "Customer One",
                "role": "Customer",
                "email": "customer1@smartfm.test",
                "phone": "0900 000 001",
                "username": "customer1",
                "password": "Customer@123",
                "failedAttempts": 0,
                "locked": False,
                "preferences": {
                    "emailNotifications": True,
                    "smsNotifications": True,
                    "receiptCopies": True,
                },
            }
        ],
        "orders": [],
    }


def ensure_defaults(data: dict) -> dict:
    data.setdefault("customers", [])
    data.setdefault("orders", [])
    for customer in data["customers"]:
        customer.setdefault(
            "preferences",
            {
                "emailNotifications": True,
                "smsNotifications": True,
                "receiptCopies": True,
            },
        )
    return data


def load_data() -> dict:
    with DATA_LOCK:
        if DATA_FILE.exists():
            return ensure_defaults(json.loads(DATA_FILE.read_text(encoding="utf-8")))
        data = default_data()
        DATA_FILE.write_text(json.dumps(data, indent=2), encoding="utf-8")
        return deepcopy(data)


def save_data(data: dict) -> None:
    with DATA_LOCK:
      DATA_FILE.write_text(json.dumps(data, indent=2), encoding="utf-8")


def public_customer(customer: dict) -> dict:
    return {
        "id": customer["id"],
        "name": customer["name"],
        "role": customer.get("role", "Customer"),
        "email": customer.get("email", ""),
        "phone": customer.get("phone", ""),
        "username": customer.get("username", ""),
        "preferences": deepcopy(customer.get("preferences", {})),
    }


def public_order(order: dict) -> dict:
    return deepcopy(order)


def auth_token_from_headers(headers) -> str | None:
    auth = headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        return auth.split(" ", 1)[1].strip()
    return None


def session_customer(token: str | None) -> dict | None:
    if not token:
        return None
    session = SESSIONS.get(token)
    if not session:
        return None
    if session["expiresAt"] < now_iso():
        SESSIONS.pop(token, None)
        return None

    data = load_data()
    return next((c for c in data["customers"] if c["id"] == session["customerId"]), None)


def json_response(handler: BaseHTTPRequestHandler, status: int, payload: dict) -> None:
    body = json.dumps(payload).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    handler.send_header("Access-Control-Allow-Origin", "*")
    handler.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
    handler.send_header("Access-Control-Allow-Methods", "GET, POST, PATCH, OPTIONS")
    handler.end_headers()
    handler.wfile.write(body)


def read_json(handler: BaseHTTPRequestHandler) -> dict:
    length = int(handler.headers.get("Content-Length", "0"))
    raw = handler.rfile.read(length) if length else b"{}"
    return json.loads(raw.decode("utf-8") or "{}")


def customer_session_payload(customer: dict, token: str) -> dict:
    return {
        "token": token,
        "customer": public_customer(customer),
    }


def issue_token(customer_id: str) -> str:
    token = secrets.token_urlsafe(24)
    SESSIONS[token] = {
        "customerId": customer_id,
        "expiresAt": future_iso(SESSION_TTL_SECONDS),
    }
    return token


def create_order_record(customer: dict, payload: dict) -> dict:
    return {
        "id": make_id("OR"),
        "customerId": customer["id"],
        "customerName": customer["name"],
        "customerPhone": customer.get("phone", ""),
        "customerEmail": customer.get("email", ""),
        "pickupName": payload["pickupName"].strip(),
        "pickupPhone": payload["pickupPhone"].strip(),
        "pickupDate": payload["pickupDate"],
        "pickupAddress": payload["pickupAddress"].strip(),
        "deliveryName": payload["deliveryName"].strip(),
        "deliveryPhone": payload["deliveryPhone"].strip(),
        "deliveryAddress": payload["deliveryAddress"].strip(),
        "packageType": payload["packageType"],
        "packageDescription": payload["packageDescription"].strip(),
        "weightKg": float(payload["weightKg"]),
        "serviceType": payload["serviceType"],
        "paymentMethod": "Cash",
        "notes": payload.get("notes", "").strip(),
        "estimatedFee": int(payload["estimatedFee"]),
        "status": "Pending Payment",
        "paymentStatus": "Unpaid",
        "createdAt": now_iso(),
    }


class SmartFMHandler(BaseHTTPRequestHandler):
    server_version = "SmartFMAPI/1.0"

    def log_message(self, format, *args):  # noqa: A003
        return

    def do_OPTIONS(self):  # noqa: N802
        self.send_response(HTTPStatus.NO_CONTENT)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PATCH, OPTIONS")
        self.end_headers()

    def do_GET(self):  # noqa: N802
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self.handle_api_get(parsed.path)
            return
        self.serve_static(parsed.path)

    def do_POST(self):  # noqa: N802
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self.handle_api_post(parsed.path)
            return
        json_response(self, HTTPStatus.NOT_FOUND, {"ok": False, "error": "not-found"})

    def do_PATCH(self):  # noqa: N802
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self.handle_api_patch(parsed.path)
            return
        json_response(self, HTTPStatus.NOT_FOUND, {"ok": False, "error": "not-found"})

    def handle_api_get(self, path: str):
        customer = session_customer(auth_token_from_headers(self.headers))
        if path == "/api/customer/me":
            if not customer:
                json_response(self, HTTPStatus.UNAUTHORIZED, {"ok": False, "error": "unauthorized"})
                return
            json_response(self, HTTPStatus.OK, {"ok": True, "customer": public_customer(customer)})
            return

        if path == "/api/customer/orders":
            if not customer:
                json_response(self, HTTPStatus.UNAUTHORIZED, {"ok": False, "error": "unauthorized"})
                return
            data = load_data()
            orders = [
                public_order(order)
                for order in data["orders"]
                if order["customerId"] == customer["id"]
            ]
            orders.sort(key=lambda order: order.get("createdAt", ""), reverse=True)
            json_response(self, HTTPStatus.OK, {"ok": True, "orders": orders})
            return

        if path.startswith("/api/customer/orders/"):
            if not customer:
                json_response(self, HTTPStatus.UNAUTHORIZED, {"ok": False, "error": "unauthorized"})
                return
            order_id = path.rsplit("/", 1)[-1]
            data = load_data()
            order = next((o for o in data["orders"] if o["id"] == order_id and o["customerId"] == customer["id"]), None)
            if not order:
                json_response(self, HTTPStatus.NOT_FOUND, {"ok": False, "error": "order-not-found"})
                return
            json_response(self, HTTPStatus.OK, {"ok": True, "order": public_order(order)})
            return

        json_response(self, HTTPStatus.NOT_FOUND, {"ok": False, "error": "not-found"})

    def handle_api_post(self, path: str):
        payload = read_json(self)
        data = load_data()

        if path == "/api/customer/login":
            username = str(payload.get("username", "")).strip().lower()
            password = str(payload.get("password", ""))
            customer = next((c for c in data["customers"] if c["username"].lower() == username), None)

            if not customer:
                json_response(self, HTTPStatus.UNAUTHORIZED, {"ok": False, "error": "invalid"})
                return
            if customer.get("locked"):
                json_response(self, HTTPStatus.LOCKED, {"ok": False, "error": "locked"})
                return
            if customer["password"] != password:
                customer["failedAttempts"] = customer.get("failedAttempts", 0) + 1
                if customer["failedAttempts"] >= 3:
                    customer["locked"] = True
                    save_data(data)
                    json_response(self, HTTPStatus.LOCKED, {"ok": False, "error": "locked"})
                    return
                save_data(data)
                json_response(self, HTTPStatus.UNAUTHORIZED, {"ok": False, "error": "invalid"})
                return

            customer["failedAttempts"] = 0
            save_data(data)
            token = issue_token(customer["id"])
            json_response(self, HTTPStatus.OK, {"ok": True, **customer_session_payload(customer, token)})
            return

        if path == "/api/customer/register":
            username = str(payload.get("username", "")).strip()
            email = str(payload.get("email", "")).strip().lower()

            if any(c["username"].lower() == username.lower() for c in data["customers"]):
                json_response(self, HTTPStatus.CONFLICT, {"ok": False, "error": "username-taken"})
                return

            customer = {
                "id": make_id("CU"),
                "name": str(payload.get("name", "")).strip(),
                "phone": str(payload.get("phone", "")).strip(),
                "email": email,
                "username": username,
                "password": str(payload.get("password", "")),
                "role": "Customer",
                "failedAttempts": 0,
                "locked": False,
                "preferences": {
                    "emailNotifications": True,
                    "smsNotifications": True,
                    "receiptCopies": True,
                },
            }
            data["customers"].append(customer)
            save_data(data)
            token = issue_token(customer["id"])
            json_response(self, HTTPStatus.CREATED, {"ok": True, **customer_session_payload(customer, token)})
            return

        customer = session_customer(auth_token_from_headers(self.headers))
        if not customer:
            json_response(self, HTTPStatus.UNAUTHORIZED, {"ok": False, "error": "unauthorized"})
            return

        if path == "/api/customer/me/password":
            current_password = str(payload.get("currentPassword", ""))
            new_password = str(payload.get("newPassword", ""))
            if customer["password"] != current_password:
                json_response(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "invalid-password"})
                return
            customer["password"] = new_password
            save_data(data)
            json_response(self, HTTPStatus.OK, {"ok": True, "customer": public_customer(customer)})
            return

        if path == "/api/customer/orders":
            order = create_order_record(customer, payload)
            data["orders"].insert(0, order)
            save_data(data)
            json_response(self, HTTPStatus.CREATED, {"ok": True, "order": public_order(order)})
            return

        if path.startswith("/api/customer/orders/") and path.endswith("/pay"):
            order_id = path.split("/")[-2]
            order = next((o for o in data["orders"] if o["id"] == order_id and o["customerId"] == customer["id"]), None)
            if not order:
                json_response(self, HTTPStatus.NOT_FOUND, {"ok": False, "error": "order-not-found"})
                return
            if order.get("paymentStatus") == "Paid":
                json_response(self, HTTPStatus.CONFLICT, {"ok": False, "error": "already-paid"})
                return

            paid_at = now_iso()
            transaction_id = make_id("TX")
            payment_method = str(payload.get("method", "Cash"))
            order["paymentStatus"] = "Paid"
            order["status"] = "Paid"
            order["paymentMethod"] = payment_method
            order["paymentReference"] = transaction_id
            order["paidAt"] = paid_at
            order["paymentNote"] = str(payload.get("note", "")).strip() or (
                f"Card payment approved for {payload.get('cardName', '')}".strip()
                if payment_method == "Card"
                else "Cash payment recorded"
            )
            save_data(data)
            json_response(
                self,
                HTTPStatus.OK,
                {"ok": True, "order": public_order(order), "transactionId": transaction_id, "paidAt": paid_at},
            )
            return

        json_response(self, HTTPStatus.NOT_FOUND, {"ok": False, "error": "not-found"})

    def handle_api_patch(self, path: str):
        customer = session_customer(auth_token_from_headers(self.headers))
        if not customer:
            json_response(self, HTTPStatus.UNAUTHORIZED, {"ok": False, "error": "unauthorized"})
            return

        if path == "/api/customer/me":
            payload = read_json(self)
            data = load_data()
            next_name = str(payload.get("name", customer["name"])).strip()
            next_phone = str(payload.get("phone", customer.get("phone", ""))).strip()
            next_email = str(payload.get("email", customer.get("email", ""))).strip()
            next_username = str(payload.get("username", customer["username"])).strip()
            preferences = payload.get("preferences", customer.get("preferences", {}))

            username_taken = any(
                c["username"].lower() == next_username.lower() and c["id"] != customer["id"]
                for c in data["customers"]
            )
            if username_taken:
                json_response(self, HTTPStatus.CONFLICT, {"ok": False, "error": "username-taken"})
                return

            customer["name"] = next_name
            customer["phone"] = next_phone
            customer["email"] = next_email
            customer["username"] = next_username
            customer["preferences"] = {
                "emailNotifications": bool(preferences.get("emailNotifications", True)),
                "smsNotifications": bool(preferences.get("smsNotifications", True)),
                "receiptCopies": bool(preferences.get("receiptCopies", True)),
            }
            save_data(data)
            json_response(self, HTTPStatus.OK, {"ok": True, "customer": public_customer(customer)})
            return

        json_response(self, HTTPStatus.NOT_FOUND, {"ok": False, "error": "not-found"})

    def serve_static(self, path: str):
        request_path = unquote(path or "/")
        if request_path == "/":
            request_path = "/index.html"

        candidate = (FRONTEND_DIR / request_path.lstrip("/")).resolve()
        if not str(candidate).startswith(str(FRONTEND_DIR.resolve())) or not candidate.exists() or not candidate.is_file():
            self.send_error(HTTPStatus.NOT_FOUND, "File not found")
            return

        content_type = "text/plain; charset=utf-8"
        if candidate.suffix == ".html":
            content_type = "text/html; charset=utf-8"
        elif candidate.suffix == ".css":
            content_type = "text/css; charset=utf-8"
        elif candidate.suffix == ".js":
            content_type = "application/javascript; charset=utf-8"
        elif candidate.suffix == ".json":
            content_type = "application/json; charset=utf-8"

        body = candidate.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def main():
    server = ThreadingHTTPServer(("127.0.0.1", 8000), SmartFMHandler)
    print("SmartFM API + static server running at http://127.0.0.1:8000")
    print("Open http://127.0.0.1:8000/customer-login.html for the customer portal.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
