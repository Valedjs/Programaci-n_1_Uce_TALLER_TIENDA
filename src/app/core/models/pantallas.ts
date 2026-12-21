export type Pantalla = '' | 'tienda' | 'productos' | 'usuarios' | 'roles';

export interface InfoPantalla {
  clave: Pantalla;
  etiqueta: string;
  icono: string;
  descripcion: string;
}

export const PANTALLAS: readonly InfoPantalla[] = [
  { clave: '', etiqueta: 'Inicio', icono: 'ri-home-line', descripcion: 'Página de bienvenida' },
  { clave: 'tienda', etiqueta: 'Tienda', icono: 'ri-store-2-line', descripcion: 'Catálogo para comprar' },
  { clave: 'productos', etiqueta: 'Productos', icono: 'ri-box-3-line', descripcion: 'Inventario, stock y precios' },
  { clave: 'usuarios', etiqueta: 'Usuarios', icono: 'ri-group-line', descripcion: 'Cuentas y contraseñas' },
  { clave: 'roles', etiqueta: 'Roles', icono: 'ri-shield-user-line', descripcion: 'Roles y permisos' },
  
];

export function infoPantalla(clave: string): InfoPantalla | undefined {
  return PANTALLAS.find((p) => p.clave === clave);
}