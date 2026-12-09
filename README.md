# Inventory Tracker

A small stock tracker: products, stock in and stock out, a movement history for each product, and a low-stock warning. It is a practice project: a FastAPI back end with SQLAlchemy and SQLite, and an Angular 19 single-page app on the front end.

It is not used by any company or client, and it is not the warehouse system I maintain for a client. The sample data you can switch on is made up.

## What it does

- Add products with a SKU (must be unique), name, unit and a reorder level
- Record stock in and stock out, with an optional note
- Stock out is refused when it would take the quantity below zero
- See the movement history of a product
- Summary of products, units in stock and how many are at or below their reorder level
- "Low stock only" filter, and error messages from the API shown in the UI

## Stack

| Part | Tech |
| --- | --- |
| API | FastAPI, Pydantic v2, SQLAlchemy 2, SQLite |
| Tests | pytest with FastAPI's `TestClient` and an in-memory SQLite database per test |
| Web | Angular 19, standalone components, signals, `HttpClient` |
| CI | GitHub Actions: `pytest` and `ng build` |

## Run it

You need Python 3.10 or newer and Node 20 or newer.

```bash
cd web
npm install
npx ng build          # writes the app into api/static

cd ../api
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
SEED_DEMO=1 uvicorn app.main:app --port 8000
```

Open http://localhost:8000. `SEED_DEMO=1` adds six made-up products. Leave it out to start empty. Interactive API docs are at http://localhost:8000/docs.

For live reload, run `uvicorn` as above and use `npx ng serve` in `web` (`/api` is proxied to port 8000).

### Tests

```bash
cd api
python -m pytest -q
```

## API

| Method | Route | Notes |
| --- | --- | --- |
| GET | `/api/products?low_stock=true` | `low_stock` is optional |
| POST | `/api/products` | `sku`, `name`, `unit`, `reorder_level`. 409 if the SKU exists |
| DELETE | `/api/products/{id}` | Also deletes its history |
| GET | `/api/products/{id}/movements` | Newest first |
| POST | `/api/products/{id}/movements` | `kind` (IN or OUT), `quantity` (above 0), `note`. 409 if there is not enough stock |
| GET | `/api/summary` | Products, units in stock, low-stock count |

## Possible next steps

- Edit products in the UI
- Alembic migrations instead of `create_all`
- PostgreSQL (set `DATABASE_URL`)
- Login and per-user roles
