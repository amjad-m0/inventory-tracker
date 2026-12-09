import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import main
from app.db import Base, get_db


@pytest.fixture()
def client():
    # One in-memory SQLite database per test.
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def override():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    main.app.dependency_overrides[get_db] = override
    yield TestClient(main.app)
    main.app.dependency_overrides.clear()


def make(client, sku="A-1", reorder=5):
    r = client.post("/api/products", json={"sku": sku, "name": "Widget", "reorder_level": reorder})
    assert r.status_code == 201, r.text
    return r.json()


def test_create_normalises_sku_and_starts_empty(client):
    p = make(client, sku=" ab-1 ")
    assert p["sku"] == "AB-1"
    assert p["quantity"] == 0


def test_duplicate_sku_is_409(client):
    make(client, "DUP")
    r = client.post("/api/products", json={"sku": "dup", "name": "Other"})
    assert r.status_code == 409


@pytest.mark.parametrize("body", [{"sku": "", "name": "x"}, {"sku": "x", "name": ""}, {"sku": "x", "name": "n", "reorder_level": -1}])
def test_invalid_product_is_422(client, body):
    assert client.post("/api/products", json=body).status_code == 422


def test_stock_in_and_out_updates_quantity_and_history(client):
    p = make(client)
    client.post(f"/api/products/{p['id']}/movements", json={"kind": "IN", "quantity": 20})
    r = client.post(f"/api/products/{p['id']}/movements", json={"kind": "OUT", "quantity": 7, "note": "Order 12"})
    assert r.json()["quantity"] == 13
    history = client.get(f"/api/products/{p['id']}/movements").json()
    assert [m["kind"] for m in history] == ["OUT", "IN"]
    assert history[0]["note"] == "Order 12"


def test_cannot_take_out_more_than_in_stock(client):
    p = make(client)
    client.post(f"/api/products/{p['id']}/movements", json={"kind": "IN", "quantity": 3})
    r = client.post(f"/api/products/{p['id']}/movements", json={"kind": "OUT", "quantity": 4})
    assert r.status_code == 409
    assert client.get("/api/products").json()[0]["quantity"] == 3


@pytest.mark.parametrize("qty", [0, -2])
def test_movement_quantity_must_be_positive(client, qty):
    p = make(client)
    assert client.post(f"/api/products/{p['id']}/movements", json={"kind": "IN", "quantity": qty}).status_code == 422


def test_low_stock_flag_and_filter_and_summary(client):
    a = make(client, "LOW", reorder=5)
    b = make(client, "OK", reorder=5)
    client.post(f"/api/products/{a['id']}/movements", json={"kind": "IN", "quantity": 5})
    client.post(f"/api/products/{b['id']}/movements", json={"kind": "IN", "quantity": 50})
    low = client.get("/api/products", params={"low_stock": "true"}).json()
    assert [p["sku"] for p in low] == ["LOW"]
    s = client.get("/api/summary").json()
    assert s == {"products": 2, "units_in_stock": 55, "low_stock": 1}


def test_delete_product_and_404(client):
    p = make(client)
    assert client.delete(f"/api/products/{p['id']}").status_code == 204
    assert client.delete(f"/api/products/{p['id']}").status_code == 404
