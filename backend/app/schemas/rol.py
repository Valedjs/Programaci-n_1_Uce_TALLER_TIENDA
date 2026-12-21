from typing import Literal,get_args
from pydantic import BaseModel, Field

Pantalla = Literal["","tienda","productos","usuarios","roles"]
PANTALLAS : tuple[str,...]= get_args(Pantalla)

class RolIn(BaseModel):
    nombre: str = Field(min_length=1, max_length=50)
    descripcion: str | None = Field(default=None, max_length=200)
    pantallas:list[Pantalla]=Field(default_factory=list)
    