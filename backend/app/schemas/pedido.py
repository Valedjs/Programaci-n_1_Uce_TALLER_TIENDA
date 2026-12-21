from pydantic import BaseModel, Field


class ItemPedidoIn(BaseModel):
    producto_id: int = Field(gt=0)
    cantidad: int = Field(gt=0, le=100)


class PedidoIn(BaseModel):
    items: list[ItemPedidoIn] = Field(min_length=1, max_length=50)