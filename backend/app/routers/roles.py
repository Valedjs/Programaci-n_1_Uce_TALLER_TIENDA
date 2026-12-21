from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import requiere_pantalla
from app.schemas.rol import PANTALLAS, RolIn

router = APIRouter(prefix="/api/roles", tags=["Roles"])

DbSession = Annotated[Session, Depends(get_db)]

SOLO_ROLES = [Depends(requiere_pantalla("roles"))]
ROLES_O_USUARIOS = [Depends(requiere_pantalla("roles", "usuarios"))]

SELECT_ROL = (
    "SELECT r.id, r.nombre, r.descripcion, r.pantallas, COUNT(u.id) AS usuarios "
    "FROM roles r "
    "LEFT JOIN usuarios u ON u.rol_id = r.id "
)


def preparar_datos(rol: RolIn) -> dict:
    return {
        "nombre": rol.nombre.strip().lower(),
        "descripcion": rol.descripcion.strip() if rol.descripcion else None,
        "pantallas": [p for p in PANTALLAS if p in rol.pantallas],
    }


@router.get("", dependencies=ROLES_O_USUARIOS)
def listar_roles(db: DbSession):
    resultado = db.execute(text(SELECT_ROL + "GROUP BY r.id ORDER BY r.id"))
    return [dict(fila) for fila in resultado.mappings()]


@router.get("/{rol_id}", dependencies=SOLO_ROLES)
def obtener_rol(rol_id: int, db: DbSession):
    resultado = db.execute(
        text(SELECT_ROL + "WHERE r.id = :id GROUP BY r.id"),
        {"id": rol_id},
    ).mappings().first()

    if resultado is None:
        raise HTTPException(status_code=404, detail="Rol no encontrado")

    return dict(resultado)


@router.post("", status_code=201, dependencies=SOLO_ROLES)
def crear_rol(rol: RolIn, db: DbSession):
    try:
        nuevo_id = db.execute(
            text(
                "INSERT INTO roles (nombre, descripcion, pantallas) "
                "VALUES (:nombre, :descripcion, :pantallas) "
                "RETURNING id"
            ),
            preparar_datos(rol),
        ).scalar_one()
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Ya existe un rol con ese nombre")

    return obtener_rol(nuevo_id, db)


@router.put("/{rol_id}", dependencies=SOLO_ROLES)
def actualizar_rol(rol_id: int, rol: RolIn, db: DbSession):
    try:
        resultado = db.execute(
            text(
                "UPDATE roles "
                "SET nombre = :nombre, descripcion = :descripcion, pantallas = :pantallas "
                "WHERE id = :id "
                "RETURNING id"
            ),
            {**preparar_datos(rol), "id": rol_id},
        ).first()

        if resultado is None:
            raise HTTPException(status_code=404, detail="Rol no encontrado")

        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Ya existe un rol con ese nombre")

    return obtener_rol(rol_id, db)


@router.delete("/{rol_id}", status_code=204, dependencies=SOLO_ROLES)
def eliminar_rol(rol_id: int, db: DbSession) -> None:
    try:
        resultado = db.execute(
            text("DELETE FROM roles WHERE id = :id RETURNING id"),
            {"id": rol_id},
        ).first()

        if resultado is None:
            raise HTTPException(status_code=404, detail="Rol no encontrado")

        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="No se puede eliminar: hay usuarios con este rol. Cámbialos de rol primero.",
        )