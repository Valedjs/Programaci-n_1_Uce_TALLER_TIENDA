import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ESTADOS_PEDIDO } from '../pedido';
import { PedidosApi } from '../pedidos-api';

// Porcentaje de IVA incluido en los precios. Cámbialo si tu taller usa otro.
const IVA = 0.15;

@Component({
  selector: 'app-comprobante',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './comprobante.html',
  styleUrl: './comprobante.scss',
})
export class Comprobante {
  private readonly api = inject(PedidosApi);
  protected readonly descargando = signal(false);

  readonly id = input.required<string>();

  protected readonly pedido = rxResource({
    params: () => Number(this.id()),
    stream: ({ params: id }) => this.api.obtener(id),
  });

  protected readonly estados = ESTADOS_PEDIDO;
  protected readonly porcentajeIva = IVA * 100;

  protected readonly numero = computed(() =>
    String(this.pedido.value()?.id ?? '').padStart(9, '0'),
  );

  // El total ya incluye IVA: se separa en base e impuesto
  protected readonly desglose = computed(() => {
    const pedido = this.pedido.value();
    if (!pedido) return null;
    const total = Number(pedido.total);
    const base = total / (1 + IVA);
    return { base, iva: total - base, total };
  });

  protected descargar(): void {
    const pedido = this.pedido.value();
    if (!pedido || this.descargando()) return;

    this.descargando.set(true);
    this.api.descargarPdf(pedido.id).subscribe({
      next: (pdf) => {
        const url = URL.createObjectURL(pdf);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = `comprobante-pedido-${pedido.id}.pdf`;
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        URL.revokeObjectURL(url);
        this.descargando.set(false);
      },
      error: () => this.descargando.set(false),
    });
  }
}