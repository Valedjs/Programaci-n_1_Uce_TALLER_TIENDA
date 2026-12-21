export type EstadoPedido = 'pagado' | 'enviado' | 'entregado' | 'cancelado';

export interface ItemPedido {
  producto_id: number;
  nombre_producto: string;
  precio_unitario: number;
  cantidad: number;
  subtotal: number;
}

export interface Pedido {
  id: number;
  usuario_id: number;
  usuario_nombre?: string;
  usuario_email?: string;
  total: number;
  estado: EstadoPedido;
  creado_en: string;
  items: ItemPedido[];
}

export interface PedidoInput {
  items: { producto_id: number; cantidad: number }[];
}

export const ESTADOS_PEDIDO: Record<EstadoPedido, { etiqueta: string; clase: string; icono: string }> = {
  pagado: { etiqueta: 'Pagado', clase: 'bg-sky-500/10 text-sky-600 dark:text-sky-400', icono: 'ri-checkbox-circle-line' },
  enviado: { etiqueta: 'Enviado', clase: 'bg-amber-500/10 text-amber-600 dark:text-amber-400', icono: 'ri-truck-line' },
  entregado: { etiqueta: 'Entregado', clase: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', icono: 'ri-home-smile-line' },
  cancelado: { etiqueta: 'Cancelado', clase: 'bg-rose-500/10 text-rose-600 dark:text-rose-400', icono: 'ri-close-circle-line' },
};