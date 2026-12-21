from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import requiere_pantalla

router = APIRouter(
    prefix="/api/tienda",
    tags=["Tienda"],
    dependencies=[Depends(requiere_pantalla("tienda"))],
)

DbSession = Annotated[Session, Depends(get_db)]

SELECT_PRODUCTO = (
    "SELECT id, nombre, precio, stock, descripcion, categoria, imagen_url "
    "FROM productos "
)


@router.get("/productos")
def listar_productos(db: DbSession):
    resultado = db.execute(text(SELECT_PRODUCTO + "ORDER BY stock = 0, nombre"))
    return [dict(fila) for fila in resultado.mappings()]


@router.get("/productos/{producto_id}")
def obtener_producto(producto_id: int, db: DbSession):
    fila = db.execute(
        text(SELECT_PRODUCTO + "WHERE id = :id"),
        {"id": producto_id},
    ).mappings().first()

    if fila is None:
        raise HTTPException(status_code=404, detail="Producto no encontrado")

    return dict(fila)