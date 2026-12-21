// Lo que devuelve la API (sin contraseña)
export interface Usuario {
  id: number;
  nombre: string;
  apellido: string;
  edad: number;
  email: string;
  rol_id: number;
}

// Para crear un usuario
export interface UsuarioInput {
  nombre: string;
  apellido: string;
  edad: number;
  email: string;
  password: string;
  rol_id: number;
}

// Para editar un usuario (la contraseña es opcional)
export interface UsuarioUpdate {
  nombre: string;
  apellido: string;
  edad: number;
  email: string;
  rol_id: number;
  password?: string;
}