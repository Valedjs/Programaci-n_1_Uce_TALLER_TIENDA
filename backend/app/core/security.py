from datetime import datetime, timedelta, timezone
from typing import Annotated

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import settings

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db

ALGORITMO = "HS256"

hasher = PasswordHasher()
bearer = HTTPBearer(auto_error=False)


# ===== Contraseñas =====

def cifrar_password(password: str) -> str:
    return hasher.hash(password)


def verificar_password(password: str, password_hash: str) -> bool:
    try:
        return hasher.verify(password_hash, password)
    except (VerificationError, InvalidHashError):
        return False


# ===== Tokens =====

def crear_token(usuario_id: int, rol: str) -> str:
    ahora = datetime.now(timezone.utc)
    datos = {
        "sub": str(usuario_id),
        "rol": rol,
        "iat": ahora,
        "exp": ahora + timedelta(minutes=settings.jwt_minutos),
    }
    return jwt.encode(datos, settings.jwt_secret, algorithm=ALGORITMO)


def usuario_actual(
    credenciales: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> dict:
    if credenciales is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No has iniciado sesión",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        datos = jwt.decode(credenciales.credentials, settings.jwt_secret, algorithms=[ALGORITMO])
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Tu sesión expiró. Inicia sesión de nuevo.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sesión no válida",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return {"id": int(datos["sub"]), "rol": datos["rol"]}


def requiere_pantalla(*pantallas: str):
    """Permite el acceso si el rol del usuario tiene AL MENOS UNA de esas pantallas."""

    def verificar(
        usuario: UsuarioActual,
        db: Annotated[Session, Depends(get_db)],
    ) -> dict:
        fila = db.execute(
            text(
                "SELECT r.pantallas "
                "FROM usuarios u "
                "JOIN roles r ON r.id = u.rol_id "
                "WHERE u.id = :id"
            ),
            {"id": int(usuario["id"])},
        ).first()

        if fila is None:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sesión no válida")

        if not any(p in fila.pantallas for p in pantallas):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "No tienes permiso para esta sección")

        return usuario

    return verificar

UsuarioActual = Annotated[dict, Depends(usuario_actual)]