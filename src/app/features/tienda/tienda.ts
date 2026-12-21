import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Producto } from '../productos/producto';
import { TiendaApi } from './tienda-api';
import { RouterLink } from '@angular/router';
import { CarritoService } from '../../core/services/carrito.service';

@Component({
  selector: 'app-tienda',
  imports: [CurrencyPipe, RouterLink],
  templateUrl: './tienda.html',
  styleUrl: './tienda.scss',
})
export class Tienda {
  private readonly api = inject(TiendaApi);
  protected readonly carrito = inject(CarritoService);


  protected readonly productos = rxResource({
    stream: () => this.api.listar(),
    defaultValue: [],
  });

  protected readonly busqueda = signal('');
  protected readonly categoria = signal<string | null>(null);
  

  protected readonly categorias = computed(() =>
    [...new Set(this.productos.value().map((p) => p.categoria))].sort((a, b) =>
      a.localeCompare(b, 'es'),
    ),
  );

  protected readonly filtrados = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    const categoria = this.categoria();

    return this.productos.value().filter((p) => {
      const coincideCategoria = !categoria || p.categoria === categoria;
      const coincideTexto =
        !texto ||
        p.nombre.toLowerCase().includes(texto) ||
        (p.descripcion ?? '').toLowerCase().includes(texto);
      return coincideCategoria && coincideTexto;
    });
  });

  protected readonly disponibles = computed(() => this.filtrados().filter((p) => p.stock > 0).length);

  protected limpiarFiltros(): void {
    this.busqueda.set('');
    this.categoria.set(null);
  }

  protected claseCategoria(categoria: string): string {
    const nombre = categoria.trim().toLowerCase();
    let hash = 0;
    for (let i = 0; i < nombre.length; i++) {
      hash = ((hash << 5) - hash + nombre.charCodeAt(i)) | 0;
    }
    return `category-${Math.abs(hash) % 8}`;
  }

protected agregar(producto: Producto): void {
    if (!this.carrito.agregar(producto)) {
      alert(`Solo hay ${producto.stock} unidad(es) de "${producto.nombre}" y ya están en tu carrito.`);
    }
  }
}