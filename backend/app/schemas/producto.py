from decimal import Decimal
from pydantic import BaseModel, Field


class ProductoIn(BaseModel):
    nombre: str = Field(min_length=1, max_length=120)
    precio: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    stock: int = Field(default=0, ge=0)
    descripcion: str | None = Field(default=None, max_length=300)
    categoria: str = Field(min_length=1, max_length=100)
    imagen_url: str | None = Field(
        default=None,
        max_length=500,
        pattern=r"^(https?://|/uploads/).+",
    )