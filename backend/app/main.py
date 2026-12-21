from pathlib import Path
from typing import Annotated

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.routers import productos
from app.routers import usuarios
from app.routers import roles 
from app.routers import auth
from app.core.config import settings
from app.core.database import get_db
from app.routers import tienda
from app.routers import pedidos


app = FastAPI(title=" Tienda API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Carpeta de imágenes subidas (se sirven en /uploads/<archivo>)
Path("uploads").mkdir(exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

app.include_router(productos.router)
app.include_router(roles.router)
app.include_router(usuarios.router)
app.include_router(auth.router)
app.include_router(tienda.router)
app.include_router(pedidos.router)

@app.get("/api/health", tags=["Sistema"])
def health(db: Annotated[Session, Depends(get_db)]) -> dict[str, str]:
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "ok"}