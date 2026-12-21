from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import UsuarioActual, cifrar_password, crear_token, verificar_password
from app.schemas.auth import LoginIn, RegistroIn

router = APIRouter(prefix="/api/auth", tags=["Autenticación"])

DbSession = Annotated[Session, Depends(get_db)]

ROL_REGISTRO = "usuario"


def respuesta_sesion(usuario_id: int, rol: str, db: Session) -> dict:
    usuario = db.execute(
        text(
            "SELECT u.id, u.rol_id, u.nombre, u.apellido, u.edad, u.email, "
            "r.nombre AS rol, r.pantallas "
            "FROM usuarios u "
            "JOIN roles r ON r.id = u.rol_id "
            "WHERE u.id = :id"
        ),
        {"id": usuario_id},
    ).mappings().first()

    if usuario is None:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    datos = dict(usuario)
    datos["pantallas"] = datos["pantallas"] or []

    return {
        "access_token": crear_token(usuario_id, rol),
        "token_type": "bearer",
        "usuario": datos,
    }


@router.post("/registro", status_code=201)
def registro(datos: RegistroIn, db: DbSession):
    rol_id = db.execute(
        text("SELECT id FROM roles WHERE nombre = :nombre"),
        {"nombre": ROL_REGISTRO},
    ).scalar()

    if rol_id is None:
        raise HTTPException(
            status_code=500,
            detail=f"No existe el rol '{ROL_REGISTRO}'. Créalo antes de permitir registros.",
        )

    try:
        nuevo_id = db.execute(
            text(
                "INSERT INTO usuarios (rol_id, nombre, apellido, edad, email, password_hash) "
                "VALUES (:rol_id, :nombre, :apellido, :edad, :email, :password_hash) "
                "RETURNING id"
            ),
            {
                "rol_id": rol_id,
                "nombre": datos.nombre.strip(),
                "apellido": datos.apellido.strip(),
                "edad": datos.edad,
                "email": datos.email.strip().lower(),
                "password_hash": cifrar_password(datos.password),
            },
        ).scalar_one()
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Ya existe una cuenta con ese email")

    return respuesta_sesion(nuevo_id, ROL_REGISTRO, db)


@router.post("/login")
def login(datos: LoginIn, db: DbSession):
    usuario = db.execute(
        text(
            "SELECT u.id, u.password_hash, r.nombre AS rol "
            "FROM usuarios u "
            "JOIN roles r ON r.id = u.rol_id "
            "WHERE lower(u.email) = lower(:email)"
        ),
        {"email": datos.email.strip()},
    ).mappings().first()

    if usuario is None or not verificar_password(datos.password, usuario["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email o contraseña incorrectos",
        )

    return respuesta_sesion(usuario["id"], usuario["rol"], db)


@router.get("/yo")
def quien_soy(usuario: UsuarioActual, db: DbSession):
    return respuesta_sesion(usuario["id"], usuario["rol"], db)["usuario"]