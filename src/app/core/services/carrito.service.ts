import { Injectable, computed, effect, inject, linkedSignal } from '@angular/core';
import { Producto } from '../../features/productos/producto';
import { AuthService } from './auth-service';

export interface ItemCarrito {
  producto: Producto;
  cantidad: number;
}

function leerCarrito(clave: string): ItemCarrito[] {
  try {
    const texto = localStorage.getItem(clave);
    return texto ? (JSON.parse(texto) as ItemCarrito[]) : [];
  } catch {
    return [];
  }
}

@Injectable({ providedIn: 'root' })
export class CarritoService {
  private readonly auth = inject(AuthService);

  private readonly clave = computed(() => {
    const usuario = this.auth.usuario();
    return usuario ? `xcassty-carrito-${usuario.id}` : null;
  });

  // Se recarga solo cuando cambia el usuario
  private readonly itemsActuales = linkedSignal<ItemCarrito[]>(() => {
    const clave = this.clave();
    return clave ? leerCarrito(clave) : [];
  });

  readonly items = this.itemsActuales.asReadonly();
  readonly cantidadTotal = computed(() => this.items().reduce((suma, i) => suma + i.cantidad, 0));
  readonly total = computed(() =>
    this.items().reduce((suma, i) => suma + Number(i.producto.precio) * i.cantidad, 0),
  );
  readonly vacio = computed(() => this.items().length === 0);

  constructor() {
    // Guarda en localStorage cada vez que el carrito cambia
    effect(() => {
      const clave = this.clave();
      const items = this.itemsActuales();
      if (clave) {
        localStorage.setItem(clave, JSON.stringify(items));
      }
    });
  }

  cantidadDe(productoId: number): number {
    return this.items().find((i) => i.producto.id === productoId)?.cantidad ?? 0;
  }

  /** Agrega 1 unidad. Devuelve false si ya no hay más stock. */
  agregar(producto: Producto): boolean {
    const actual = this.cantidadDe(producto.id);
    if (actual >= producto.stock) {
      return false;
    }

    this.itemsActuales.update((items) =>
      actual === 0
        ? [...items, { producto, cantidad: 1 }]
        : items.map((i) => (i.producto.id === producto.id ? { ...i, cantidad: i.cantidad + 1 } : i)),
    );
    return true;
  }

  cambiarCantidad(productoId: number, cantidad: number): void {
    this.itemsActuales.update((items) =>
      items.map((i) =>
        i.producto.id === productoId
          ? { ...i, cantidad: Math.min(Math.max(1, Math.floor(cantidad)), i.producto.stock) }
          : i,
      ),
    );
  }

  quitar(productoId: number): void {
    this.itemsActuales.update((items) => items.filter((i) => i.producto.id !== productoId));
  }

  vaciar(): void {
    this.itemsActuales.set([]);
  }
}