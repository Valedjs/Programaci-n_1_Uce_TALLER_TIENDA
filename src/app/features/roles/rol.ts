import { Pantalla } from "../../core/models/pantallas";

export interface Rol{
    id: number;
    nombre: string;
    descripcion: string | null;
    usuarios: number;
    pantallas: Pantalla[];
}

export type RolInput = Pick<Rol, 'nombre' | 'descripcion' | 'pantallas'>;