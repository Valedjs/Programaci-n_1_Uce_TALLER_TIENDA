from pydantic import BaseModel, Field

class UsuarioIn(BaseModel):
    rol_id: int
    nombre: str = Field(min_length=1, max_length=120)
    apellido: str = Field(min_length=1, max_length=100)
    edad: int = Field(gt=0)
    email: str = Field(max_length=255)
    password: str = Field(min_length=8)

class UsuarioUpdate(BaseModel):
    rol_id: int
    nombre: str = Field(min_length=1, max_length=120)
    apellido: str = Field(min_length=1, max_length=100)
    edad: int = Field(gt=0)
    email: str = Field(max_length=255)
    password: str | None = Field(default=None, min_length=8)