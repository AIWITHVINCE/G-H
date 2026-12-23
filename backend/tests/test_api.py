from collections.abc import Iterator
from datetime import datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_session
from app.core.security import hash_password
from app.main import app
from app.models.admin import Admin
from app.models.sale import Sale
from app.models.setting import Setting
from app.repositories.finance import BUSINESS_TIMEZONE


@pytest.fixture(autouse=True)
def clear_dependency_overrides() -> Iterator[None]:
    app.dependency_overrides.clear()
    yield
    app.dependency_overrides.clear()


def build_client(session: Session) -> TestClient:
    def override_session() -> Iterator[Session]:
        yield session

    app.dependency_overrides[get_session] = override_session
    return TestClient(app, base_url="https://testserver")


def test_public_order_prices_are_calculated_from_settings(session: Session) -> None:
    session.add(Setting(id=1, unit_price=2500, delivery_fee=500, is_open=True))
    session.flush()
    client = build_client(session)

    pickup = client.post(
        "/api/orders",
        json={
            "full_name": "Maya Santos",
            "purok": "Purok 4",
            "quantity": 2,
            "fulfillment": "PICKUP",
        },
    )
    delivery = client.post(
        "/api/orders",
        json={
            "full_name": "Luis Reyes",
            "purok": "Purok 2",
            "quantity": 2,
            "fulfillment": "DELIVERY",
            "total": 1,
        },
    )
    app.dependency_overrides.clear()

    assert pickup.status_code == 201
    assert pickup.json()["unit_price"] == 2500
    assert pickup.json()["delivery_fee"] == 0
    assert pickup.json()["total"] == 5000
    assert delivery.status_code == 201
    assert delivery.json()["delivery_fee"] == 1000
    assert delivery.json()["total"] == 6000
    assert "status" not in delivery.json()
    assert len(delivery.json()["tracking_code"]) == 16


def test_closed_store_rejects_order_creation(session: Session) -> None:
    session.add(Setting(id=1, unit_price=1200, delivery_fee=500, is_open=False))
    session.flush()
    client = build_client(session)

    response = client.post(
        "/api/orders",
        json={
            "full_name": "Maya Santos",
            "purok": "Purok 4",
            "quantity": 1,
            "fulfillment": "PICKUP",
        },
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "The store is currently closed."


def test_api_routes_are_all_prefixed_with_api() -> None:
    assert all(path.startswith("/api/") for path in app.openapi()["paths"])


def test_admin_session_moves_order_and_records_one_sale(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("DATABASE_URL", "sqlite://")
    monkeypatch.setenv("SESSION_SECRET", "test-session-secret-with-more-than-32-characters")
    session.add_all(
        [
            Setting(id=1, unit_price=1200, delivery_fee=500, is_open=True),
            Admin(id=1, email="owner@example.com", password_hash=hash_password("test-password")),
        ]
    )
    session.flush()
    client = build_client(session)

    created = client.post(
        "/api/orders",
        json={
            "full_name": "Maya Santos",
            "purok": "Private Purok",
            "quantity": 2,
            "fulfillment": "DELIVERY",
        },
    )
    login = client.post(
        "/api/auth/login",
        json={"email": "OWNER@example.com", "password": "test-password"},
    )
    orders = client.get("/api/admin/orders", params={"search": "Maya"})
    order_id = orders.json()[0]["id"]

    assert login.status_code == 200
    assert "water_station_admin" in login.cookies
    assert "httponly" in login.headers["set-cookie"].lower()
    assert "secure" in login.headers["set-cookie"].lower()
    assert "samesite=lax" in login.headers["set-cookie"].lower()

    jump = client.patch(
        f"/api/admin/orders/{order_id}",
        json={"status": "READY", "admin_note": "Ready for delivery"},
    )
    assert jump.status_code == 200

    backward = client.patch(
        f"/api/admin/orders/{order_id}",
        json={"status": "NOTICED", "admin_note": "Do not move backwards"},
    )
    assert backward.status_code == 409

    received = client.patch(
        f"/api/admin/orders/{order_id}",
        json={"status": "RECEIVED", "admin_note": "Cash received"},
    )
    assert received.status_code == 200

    cancelled_received = client.patch(
        f"/api/admin/orders/{order_id}",
        json={"status": "CANCELLED", "admin_note": "Too late to cancel"},
    )
    assert cancelled_received.status_code == 409

    repeated = client.patch(
        f"/api/admin/orders/{order_id}",
        json={"status": "RECEIVED", "admin_note": "Cash received"},
    )
    tracked = client.get(f"/api/orders/track/{created.json()['tracking_code']}")
    current_admin = client.get("/api/auth/me")
    logout = client.post("/api/auth/logout")
    expired_session = client.get("/api/auth/me")
    sale_count = session.scalar(select(func.count(Sale.id)))
    sales_amount = session.scalar(select(Sale.amount + Sale.delivery_fee))
    app.dependency_overrides.clear()

    assert repeated.status_code == 200
    assert sale_count == 1
    assert sales_amount == 3400
    assert tracked.status_code == 200
    assert "status" not in tracked.json()
    assert tracked.json()["customer_name"] == "Maya S."
    assert tracked.json()["admin_note"] == "Cash received"
    assert "full_name" not in tracked.json()
    assert "purok" not in tracked.json()
    assert current_admin.status_code == 200
    assert logout.status_code == 204
    assert expired_session.status_code == 401


def test_admin_routes_require_login(session: Session) -> None:
    client = build_client(session)
    response = client.get("/api/admin/dashboard")
    walk_ins = client.get("/api/admin/walk-ins")
    app.dependency_overrides.clear()

    assert response.status_code == 401
    assert walk_ins.status_code == 401


def test_login_rate_limit_is_persistent_and_returns_retry_after(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("DATABASE_URL", "sqlite://")
    client = build_client(session)
    responses = [
        client.post(
            "/api/auth/login",
            json={"email": "owner@example.com", "password": "wrong-password"},
        )
        for _ in range(6)
    ]
    app.dependency_overrides.clear()

    assert [response.status_code for response in responses[:5]] == [401] * 5
    assert responses[5].status_code == 429
    assert int(responses[5].headers["retry-after"]) > 0


def test_cron_endpoint_requires_bearer_secret(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("DATABASE_URL", "sqlite://")
    monkeypatch.setenv("CRON_SECRET", "test-cron-secret")
    get_settings.cache_clear()
    client = build_client(session)

    unauthorized = client.get("/api/cron/purge", headers={"Authorization": "Bearer incorrect"})
    authorized = client.get("/api/cron/purge", headers={"Authorization": "Bearer test-cron-secret"})
    app.dependency_overrides.clear()

    assert unauthorized.status_code == 401
    assert authorized.status_code == 200
    assert authorized.json() == {"purged_orders": 0}


def test_admin_settings_expenses_walk_ins_and_dashboard(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("DATABASE_URL", "sqlite://")
    monkeypatch.setenv("SESSION_SECRET", "test-session-secret-with-more-than-32-characters")
    session.add(
        Admin(id=1, email="owner@example.com", password_hash=hash_password("test-password"))
    )
    session.flush()
    client = build_client(session)
    today = datetime.now(BUSINESS_TIMEZONE).date()
    login = client.post(
        "/api/auth/login",
        json={"email": "owner@example.com", "password": "test-password"},
    )
    assert login.status_code == 200

    missing_settings = client.get("/api/admin/settings")
    saved_settings = client.patch(
        "/api/admin/settings",
        json={"unit_price": 1200, "delivery_fee": 500, "is_open": True},
    )
    store = client.get("/api/store")
    expense = client.post(
        "/api/admin/expenses",
        json={
            "category": "Electricity",
            "amount": 825,
            "spent_on": today.isoformat(),
            "description": "Power bill",
        },
    )
    filtered_expenses = client.get("/api/admin/expenses", params={"month": today.strftime("%Y-%m")})
    walk_in = client.post("/api/admin/walk-ins", json={"quantity": 3})
    walk_in_id = walk_in.json()["id"]
    invalid_walk_in = client.post("/api/admin/walk-ins", json={"quantity": 0})
    overflowing_walk_in = client.post(
        "/api/admin/walk-ins", json={"quantity": 2_147_483_647}
    )
    changed_price = client.patch(
        "/api/admin/settings",
        json={"unit_price": 1800, "delivery_fee": 500, "is_open": True},
    )
    walk_ins = client.get("/api/admin/walk-ins", params={"month": today.strftime("%Y-%m")})
    dashboard = client.get("/api/admin/dashboard")
    voided = client.post(
        f"/api/admin/walk-ins/{walk_in_id}/void",
        json={"reason": "Duplicate entry"},
    )
    dashboard_after_void = client.get("/api/admin/dashboard")
    walk_ins_after_void = client.get(
        "/api/admin/walk-ins", params={"month": today.strftime("%Y-%m")}
    )
    duplicate_void = client.post(
        f"/api/admin/walk-ins/{walk_in_id}/void",
        json={"reason": "Duplicate entry"},
    )
    removed_finance = client.get("/api/admin/finance")
    updated_expense = client.patch(
        f"/api/admin/expenses/{expense.json()['id']}", json={"amount": 900}
    )
    deleted = client.delete(f"/api/admin/expenses/{expense.json()['id']}")

    assert missing_settings.status_code == 404
    assert saved_settings.status_code == 200
    assert saved_settings.json()["unit_price"] == 1200
    assert store.json() == {"unit_price": 1200, "delivery_fee": 500, "is_open": True}
    assert expense.status_code == 201
    assert filtered_expenses.json()[0]["category"] == "Electricity"
    assert walk_in.status_code == 201
    assert walk_in.json()["quantity"] == 3
    assert walk_in.json()["unit_price"] == 1200
    assert walk_in.json()["amount"] == 3600
    assert invalid_walk_in.status_code == 422
    assert overflowing_walk_in.status_code == 422
    assert changed_price.status_code == 200
    assert len(walk_ins.json()) == 1
    assert dashboard.status_code == 200
    assert "income_vs_expenses" in dashboard.json()
    assert dashboard.json()["monthly_totals"]["income"] == 3600
    assert dashboard.json()["monthly_totals"]["walk_in_income"] == 3600
    assert dashboard.json()["income_vs_expenses"][-1]["income"] == 3600
    assert dashboard.json()["latest_walk_in_sales"][0]["id"] == walk_in_id
    assert voided.status_code == 200
    assert voided.json()["void_reason"] == "Duplicate entry"
    assert len(walk_ins_after_void.json()) == 1
    assert walk_ins_after_void.json()[0]["voided_at"] is not None
    assert dashboard_after_void.json()["monthly_totals"]["income"] == 0
    assert dashboard_after_void.json()["monthly_totals"]["walk_in_income"] == 0
    assert dashboard_after_void.json()["income_vs_expenses"][-1]["income"] == 0
    assert duplicate_void.status_code == 409
    assert removed_finance.status_code == 404
    assert updated_expense.json()["amount"] == 900
    assert deleted.status_code == 204
