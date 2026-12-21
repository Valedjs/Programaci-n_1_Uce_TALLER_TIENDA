import { Pantalla } from "./pantallas";

export interface UsuarioSesion {
  id: number;
  rol_id: number;
  rol: string;
  nombre: string;
  apellido: string;
  edad: number;
  email: string;
  pantallas: Pantalla[];
}

export interface RespuestaSesion {
  access_token: string;
  token_type: string;
  usuario: UsuarioSesion;
}

export interface DatosRegistro {
  nombre: string;
  apellido: string;
  edad: number;
  email: string;
  password: string;
}