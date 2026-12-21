//modelos 

export interface Producto {
  id: number;
  nombre: string;
  precio: string;
  stock: number;
  descripcion: string | null;
  categoria: string;
  imagen_url: string | null;
}

export type ProductoInput = Omit<Producto, 'id'>;