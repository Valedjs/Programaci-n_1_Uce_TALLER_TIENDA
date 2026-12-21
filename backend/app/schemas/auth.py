from pydantic import BaseModel, Field


class RegistroIn(BaseModel):
    nombre: str = Field(min_length=1, max_length=100)
    apellido: str = Field(min_length=1, max_length=100)
    edad: int = Field(gt=0)
    email: str = Field(max_length=255)
    password: str = Field(min_length=8)


class LoginIn(BaseModel):
    email: str = Field(max_length=255)
    password: str = Field(min_length=1)