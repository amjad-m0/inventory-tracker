from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from . import models, schemas
from .db import Base, SessionLocal, engine, get_db

app = FastAPI(title="Inventory Tracker")


def product_out(p: models.Product) -> schemas.ProductOut:
    return schemas.ProductOut(
        id=p.id, sku=p.sku, name=p.name, unit=p.unit,
        reorder_level=p.reorder_level, quantity=p.quantity,
        low_stock=p.quantity <= p.reorder_level,
    )


def get_product(db: Session, product_id: int) -> models.Product:
    p = db.get(models.Product, product_id)
    if p is None:
        raise HTTPException(404, "Product not found.")
    return p


@app.get("/api/products", response_model=list[schemas.ProductOut])
def list_products(low_stock: bool = False, db: Session = Depends(get_db)):
    rows = db.scalars(select(models.Product).order_by(models.Product.name)).all()
    out = [product_out(p) for p in rows]
    return [p for p in out if p.low_stock] if low_stock else out


@app.post("/api/products", response_model=schemas.ProductOut, status_code=201)
def create_product(body: schemas.ProductIn, db: Session = Depends(get_db)):
    sku = body.sku.strip().upper()
    name = body.name.strip()
    if not sku or not name:
        raise HTTPException(422, "SKU and name cannot be blank.")
    p = models.Product(sku=sku, name=name, unit=body.unit.strip(), reorder_level=body.reorder_level)
    db.add(p)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, f"SKU {sku} already exists.")
    return product_out(p)


@app.delete("/api/products/{product_id}", status_code=204)
def delete_product(product_id: int, db: Session = Depends(get_db)):
    db.delete(get_product(db, product_id))
    db.commit()


@app.get("/api/products/{product_id}/movements", response_model=list[schemas.MovementOut])
def list_movements(product_id: int, db: Session = Depends(get_db)):
    return get_product(db, product_id).movements


@app.post("/api/products/{product_id}/movements", response_model=schemas.ProductOut, status_code=201)
def add_movement(product_id: int, body: schemas.MovementIn, db: Session = Depends(get_db)):
    p = get_product(db, product_id)
    if body.kind == "OUT" and body.quantity > p.quantity:
        raise HTTPException(409, f"Not enough stock: {p.quantity} {p.unit} available.")
    p.quantity += body.quantity if body.kind == "IN" else -body.quantity
    db.add(models.Movement(product_id=p.id, kind=body.kind, quantity=body.quantity, note=body.note))
    db.commit()
    return product_out(p)


@app.get("/api/summary", response_model=schemas.Summary)
def summary(db: Session = Depends(get_db)):
    rows = db.scalars(select(models.Product)).all()
    return schemas.Summary(
        products=len(rows),
        units_in_stock=sum(p.quantity for p in rows),
        low_stock=sum(1 for p in rows if p.quantity <= p.reorder_level),
    )


def seed_demo() -> None:
    """Fake sample data for trying the app out. Run with SEED_DEMO=1."""
    with SessionLocal() as db:
        if db.scalar(select(func.count(models.Product.id))):
            return
        items = [
            ("USB-C-1M", "USB-C cable 1 m", "pcs", 20, 64),
            ("HDMI-2M", "HDMI cable 2 m", "pcs", 15, 12),
            ("MOUSE-01", "Wireless mouse", "pcs", 10, 31),
            ("KB-AR", "Keyboard, Arabic layout", "pcs", 8, 6),
            ("PAPER-A4", "A4 paper ream", "ream", 25, 90),
            ("TONER-BK", "Black toner", "pcs", 4, 9),
        ]
        for sku, name, unit, reorder, qty in items:
            p = models.Product(sku=sku, name=name, unit=unit, reorder_level=reorder, quantity=qty)
            p.movements.append(models.Movement(kind="IN", quantity=qty, note="Opening stock"))
            db.add(p)
        db.commit()


import os  # noqa: E402

Base.metadata.create_all(engine)
if os.environ.get("SEED_DEMO") == "1":
    seed_demo()

static_dir = Path(__file__).resolve().parent.parent / "static"
if static_dir.exists():
    app.mount("/", StaticFiles(directory=static_dir, html=True), name="web")
