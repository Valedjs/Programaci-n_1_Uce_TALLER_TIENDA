import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ESTADOS_PEDIDO, Pedido } from './pedido';
import { PedidosApi } from './pedidos-api';
import { AuthService } from '../../core/services/auth-service';

@Component({
  selector: 'app-pedidos',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './pedidos.html',
  styleUrl: './pedidos.scss',
})
export class Pedidos {
  private readonly api = inject(PedidosApi);
  private readonly auth = inject(AuthService);

  protected readonly esAdministrador =
    this.auth.usuario()?.rol.toLowerCase().includes('admin') ?? false;

  protected readonly pedidos = rxResource({
    stream: () => this.esAdministrador ? this.api.todos() : this.api.mios(),
    defaultValue: [],
  });

  protected readonly estados = ESTADOS_PEDIDO;
  protected readonly abierto = signal<number | null>(null);

  protected readonly totalGastado = computed(() =>
    this.pedidos
      .value()
      .filter((p) => p.estado !== 'cancelado')
      .reduce((suma, p) => suma + Number(p.total), 0),
  );

  protected readonly totalUnidades = computed(() =>
    this.pedidos
      .value()
      .reduce((total, pedido) => total + this.unidades(pedido), 0),
  );

  protected readonly pedidosActivos = computed(() =>
    this.pedidos
      .value()
      .filter((pedido) => pedido.estado === 'pagado' || pedido.estado === 'enviado')
      .length,
  );

  protected readonly pedidosEntregados = computed(() =>
    this.pedidos.value().filter((pedido) => pedido.estado === 'entregado').length,
  );

  protected readonly productosMasVendidos = computed(() => {
    const ventas = new Map<number, { id: number; nombre: string; cantidad: number; ingresos: number }>();

    for (const pedido of this.pedidos.value()) {
      if (pedido.estado === 'cancelado') continue;

      for (const item of pedido.items) {
        const actual = ventas.get(item.producto_id);
        if (actual) {
          actual.cantidad += item.cantidad;
          actual.ingresos += Number(item.subtotal);
        } else {
          ventas.set(item.producto_id, {
            id: item.producto_id,
            nombre: item.nombre_producto,
            cantidad: item.cantidad,
            ingresos: Number(item.subtotal),
          });
        }
      }
    }

    return [...ventas.values()]
      .sort((a, b) => b.cantidad - a.cantidad || b.ingresos - a.ingresos)
      .slice(0, 5);
  });

  protected readonly maxVentas = computed(() =>
    Math.max(1, ...this.productosMasVendidos().map((producto) => producto.cantidad)),
  );

  protected alternar(id: number): void {
    this.abierto.update((actual) => (actual === id ? null : id));
  }

  protected unidades(pedido: Pedido): number {
    return pedido.items.reduce((suma, item) => suma + item.cantidad, 0);
  }
}