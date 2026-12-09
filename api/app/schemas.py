from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ProductIn(BaseModel):
    sku: str = Field(min_length=1, max_length=32)
    name: str = Field(min_length=1, max_length=80)
    unit: str = Field(default="pcs", min_length=1, max_length=16)
    reorder_level: int = Field(default=0, ge=0)


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    sku: str
    name: str
    unit: str
    reorder_level: int
    quantity: int
    low_stock: bool


class MovementIn(BaseModel):
    kind: Literal["IN", "OUT"]
    quantity: int = Field(gt=0)
    note: str | None = Field(default=None, max_length=120)


class MovementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    kind: str
    quantity: int
    note: str | None
    created_at: datetime


class Summary(BaseModel):
    products: int
    units_in_stock: int
    low_stock: int
