import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CarritoService,ItemCarrito } from '../../core/services/carrito.service';
import { PedidosApi } from '../pedidos/pedidos-api';

@Component({
  selector: 'app-carrito',
  imports: [CurrencyPipe, RouterLink],
  templateUrl: './carrito.html',
  styleUrl: './carrito.scss',
})
export class Carrito {
  protected readonly carrito = inject(CarritoService);
  private readonly pedidosApi = inject(PedidosApi);
  private readonly router = inject(Router);

  protected readonly confirmando = signal(false);
  protected readonly aviso = signal<{ texto: string; error: boolean } | null>(null);
  private temporizador?: ReturnType<typeof setTimeout>;

  protected subtotal(item: ItemCarrito): number {
    return Number(item.producto.precio) * item.cantidad;
  }

  protected sumar(item: ItemCarrito): void {
    if (item.cantidad >= item.producto.stock) {
      this.mostrarAviso(`Solo hay ${item.producto.stock} unidad(es) de "${item.producto.nombre}"`, true);
      return;
    }
    this.carrito.cambiarCantidad(item.producto.id, item.cantidad + 1);
  }

  protected restar(item: ItemCarrito): void {
    if (item.cantidad > 1) {
      this.carrito.cambiarCantidad(item.producto.id, item.cantidad - 1);
    }
  }

  protected escribirCantidad(item: ItemCarrito, campo: HTMLInputElement): void {
    const numero = Number(campo.value);
    if (Number.isFinite(numero) && numero >= 1) {
      this.carrito.cambiarCantidad(item.producto.id, numero);
    }
    campo.value = String(this.carrito.cantidadDe(item.producto.id));
  }

  protected quitar(item: ItemCarrito): void {
    if (confirm(`¿Quitar "${item.producto.nombre}" del carrito?`)) {
      this.carrito.quitar(item.producto.id);
      this.mostrarAviso('Producto quitado del carrito', false);
    }
  }

  protected vaciar(): void {
    if (confirm('¿Vaciar el carrito? Se quitarán todos los productos.')) {
      this.carrito.vaciar();
    }
  }

  protected confirmarCompra(): void {
    if (this.carrito.vacio() || this.confirmando()) {
      return;
    }

    const mensaje =
      `¿Confirmar la compra?\n\n` +
      `${this.carrito.cantidadTotal()} producto(s) por un total de $${this.carrito.total().toFixed(2)}.`;
    if (!confirm(mensaje)) {
      return;
    }

    this.confirmando.set(true);

    const items = this.carrito.items().map((i) => ({
      producto_id: i.producto.id,
      cantidad: i.cantidad,
    }));

    this.pedidosApi.crear({ items }).subscribe({
      next: (pedido) => {
        this.carrito.vaciar();
        this.confirmando.set(false);
        this.mostrarAviso(`¡Compra realizada! Pedido #${pedido.id}`, false);
        setTimeout(() => this.router.navigate(['/mis_pedidos']), 1200);
      },
      error: (err: HttpErrorResponse) => {
        this.confirmando.set(false);
        if (err.status === 409 || err.status === 404) {
          this.mostrarAviso(err.error?.detail ?? 'No se pudo completar la compra.', true);
        } else if (err.status === 0) {
          this.mostrarAviso('No se pudo conectar con el servidor.', true);
        } else {
          this.mostrarAviso('No se pudo completar la compra. Intenta de nuevo.', true);
        }
      },
    });
  }

  private mostrarAviso(texto: string, error: boolean): void {
    clearTimeout(this.temporizador);
    this.aviso.set({ texto, error });
    this.temporizador = setTimeout(() => this.aviso.set(null), 3000);
  }
}