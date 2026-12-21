from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session
from pwdlib import PasswordHash

from app.core.database import get_db
from app.schemas.usuario import UsuarioIn, UsuarioUpdate
from fastapi import Depends
from app.core.security import requiere_pantalla

router = APIRouter(
    prefix="/api/usuarios",
    tags=["Usuarios"],
    dependencies=[Depends(requiere_pantalla("usuarios"))],
)

COLUMNAS = "id, nombre, apellido, edad, email, rol_id"

password_hasher = PasswordHash.recommended()

DbSession = Annotated[Session, Depends(get_db)]


# LISTAR TODOS LOS USUARIOS

@router.get("")
def listar_usuario(db: DbSession):

    resultado = db.execute(
        text(f"SELECT {COLUMNAS} FROM usuarios ORDER BY id")
    )

    return [dict(row) for row in resultado.mappings()]


# OBTENER UN USUARIO POR ID

@router.get("/{usuario_id}")
def obtener_usuario(usuario_id: int, db: DbSession):

    resultado = db.execute(
        text(f"SELECT {COLUMNAS} FROM usuarios WHERE id = :id"),
        {"id": usuario_id}
    ).mappings().first()

    if resultado is None:
        raise HTTPException(
            status_code=404,
            detail="Usuario no encontrado"
        )

    return dict(resultado)


# CREAR UN USUARIO

@router.post("", status_code=201)
def crear_usuario(usuario: UsuarioIn, db: DbSession):

    datos = usuario.model_dump()

    datos["password_hash"] = password_hasher.hash(
        datos.pop("password")
    )

    resultado = db.execute(
        text(f"""
            INSERT INTO usuarios
            (nombre, apellido, edad, email, password_hash, rol_id)

            VALUES
            (:nombre, :apellido, :edad, :email, :password_hash, :rol_id)

            RETURNING {COLUMNAS}
        """),
        datos
    ).mappings().one()

    db.commit()

    return dict(resultado)


# EDITAR UN USUARIO

@router.put("/{usuario_id}")
def editar_usuario(
    usuario_id: int,
    usuario: UsuarioUpdate,
    db: DbSession
):

    datos = usuario.model_dump(exclude={"password"})
    datos["id"] = usuario_id
    datos["email"] = datos["email"].strip().lower()

    password = usuario.password
    cambios_password = ""
    if password:
        datos["password_hash"] = password_hasher.hash(password)
        cambios_password = ", password_hash = :password_hash"

    resultado = db.execute(
        text(f"""
            UPDATE usuarios
            SET nombre = :nombre,
                apellido = :apellido,
                edad = :edad,
                email = :email,
                rol_id = :rol_id
                {cambios_password}
            WHERE id = :id
            RETURNING {COLUMNAS}
        """),
        datos
    ).mappings().first()

    if resultado is None:
        raise HTTPException(
            status_code=404,
            detail="Usuario no encontrado"
        )

    db.commit()

    return dict(resultado)


# ELIMINAR UN USUARIO

@router.delete("/{usuario_id}", status_code=204)
def eliminar_usuario(usuario_id: int, db: DbSession) -> None:

    resultado = db.execute(
        text("DELETE FROM usuarios WHERE id = :id RETURNING id"),
        {"id": usuario_id}
    ).first()

    if resultado is None:
        raise HTTPException(
            status_code=404,
            detail="Usuario no encontrado"
        )

    db.commit()