from pathlib import Path
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, UploadFile
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import requiere_pantalla
from app.schemas.producto import ProductoIn

router = APIRouter(prefix="/api/productos", tags=["Productos"])

COLUMNAS = "id, nombre, precio, stock, descripcion, categoria, imagen_url"

DbSession = Annotated[Session, Depends(get_db)]

# Ver el catálogo: cualquier rol con acceso a la tienda
ver_catalogo = Depends(requiere_pantalla("tienda"))
# Crear, editar y borrar: solo roles con la pantalla de productos
administrar = Depends(requiere_pantalla("productos"))

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)
TIPOS_IMAGEN = {"image/jpeg", "image/png", "image/webp", "image/gif"}
MAX_SIZE = 5 * 1024 * 1024


@router.post("/upload", dependencies=[administrar])
async def subir_imagen(request: Request, file: UploadFile):
    if file.content_type not in TIPOS_IMAGEN:
        raise HTTPException(
            status_code=400,
            detail="Formato no permitido. Usa JPG, PNG, WEBP o GIF.",
        )

    contenido = await file.read()
    if len(contenido) > MAX_SIZE:
        raise HTTPException(
            status_code=400,
            detail="La imagen no puede superar los 5 MB.",
        )
    if not contenido:
        raise HTTPException(status_code=400, detail="El archivo está vacío.")

    extension = {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
        "image/gif": ".gif",
    }[file.content_type]
    nombre = f"{uuid4().hex}{extension}"
    ruta = UPLOAD_DIR / nombre
    ruta.write_bytes(contenido)

    base_url = str(request.base_url).rstrip("/")
    return {"imagen_url": f"{base_url}/uploads/{nombre}"}


@router.get("", dependencies=[ver_catalogo])
def listar_productos(db: DbSession):
    resultado = db.execute(text(f"SELECT {COLUMNAS} FROM productos ORDER BY id"))
    return [dict(row) for row in resultado.mappings()]


@router.get("/{producto_id}", dependencies=[ver_catalogo])
def obtener_producto(producto_id: int, db: DbSession):
    resultado = db.execute(
        text(f"SELECT {COLUMNAS} FROM productos WHERE id = :id"),
        {"id": producto_id},
    ).mappings().first()

    if resultado is None:
        raise HTTPException(status_code=404, detail="Producto no encontrado")

    return dict(resultado)


@router.post("", status_code=201, dependencies=[administrar])
def crear_producto(producto: ProductoIn, db: DbSession):
    resultado = db.execute(
        text(
            "INSERT INTO productos "
            "(nombre, precio, stock, descripcion, categoria, imagen_url) "
            "VALUES (:nombre, :precio, :stock, :descripcion, :categoria, :imagen_url) "
            f"RETURNING {COLUMNAS}"
        ),
        producto.model_dump(),
    ).mappings().one()
    db.commit()

    return dict(resultado)


@router.put("/{producto_id}", dependencies=[administrar])
def actualizar_producto(producto_id: int, producto: ProductoIn, db: DbSession):
    resultado = db.execute(
        text(
            "UPDATE productos "
            "SET nombre = :nombre, precio = :precio, stock = :stock, "
            "descripcion = :descripcion, categoria = :categoria, "
            "imagen_url = :imagen_url "
            "WHERE id = :id "
            f"RETURNING {COLUMNAS}"
        ),
        {**producto.model_dump(), "id": producto_id},
    ).mappings().first()

    if resultado is None:
        raise HTTPException(status_code=404, detail="Producto no encontrado")

    db.commit()
    return dict(resultado)


@router.delete("/{producto_id}", status_code=204, dependencies=[administrar])
def eliminar_producto(producto_id: int, db: DbSession) -> None:
    try:
        resultado = db.execute(
            text(
                "DELETE FROM productos "
                "WHERE id = :id "
                "RETURNING id, imagen_url"
            ),
            {"id": producto_id},
        ).mappings().first()
        if resultado is None:
            raise HTTPException(status_code=404, detail="Producto no encontrado")

        imagen_url = resultado["imagen_url"]
        db.commit()

        if imagen_url and "/uploads/" in imagen_url:
            nombre = imagen_url.rsplit("/uploads/", 1)[1].split("?", 1)[0]
            ruta = UPLOAD_DIR / nombre
            if ruta.is_file():
                ruta.unlink()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="No se puede eliminar: el producto tiene pedidos asociados",
        )