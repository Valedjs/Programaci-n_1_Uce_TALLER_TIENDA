import { CurrencyPipe } from '@angular/common';
import { Component, computed, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { rxResource } from '@angular/core/rxjs-interop';
import { ProductosApi } from './productos-api';
import { NumberValueAccessor } from '@angular/forms';
import { NonNullableFormBuilder } from '@angular/forms';
import { Producto, ProductoInput } from './producto';
import { crearProductosChart } from './productos-chart';
@Component({
  selector: 'app-productos',
  imports: [CurrencyPipe,RouterLink],
  templateUrl: './productos.html',
  styleUrl: './productos.scss',
})
export class Productos {
  private readonly api = inject(ProductosApi);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private chart: any = null;
  readonly chartCanvas = viewChild<ElementRef<HTMLCanvasElement>>('categoryChart');
  readonly pageSize = 7;
  readonly pagina = signal(1);

  readonly totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.productosFiltrados().length / this.pageSize)),
  );

  readonly paginas = computed(() =>
    Array.from({ length: this.totalPaginas() }, (_, index) => index + 1),
  );

  readonly productosPagina = computed(() => {
    const inicio = (this.pagina() - 1) * this.pageSize;
    return this.productosFiltrados().slice(inicio, inicio + this.pageSize);
  });

  readonly rangoProductos = computed(() => {
    const total = this.productosFiltrados().length;
    if (total === 0) return '0 resultados';
    const inicio = (this.pagina() - 1) * this.pageSize + 1;
    const fin = Math.min(this.pagina() * this.pageSize, total);
    return `${inicio}-${fin} de ${total}`;
  });

  cambiarPagina(pagina: number): void {
    const destino = Math.min(Math.max(pagina, 1), this.totalPaginas());
    this.pagina.set(destino);
  }

  constructor() {
    effect(() => {
      this.filtro();
      this.pagina.set(1);
    });
    effect(() => {
      this.categorias();
      queueMicrotask(() => this.renderCategoryChart());
    });
  }

  private renderCategoryChart(): void {
    const canvas = this.chartCanvas()?.nativeElement;
    if (!canvas) return;

    const categorias = this.categoriasPrincipales();
    if (this.chart) this.chart.destroy();
    this.chart = crearProductosChart(canvas, categorias, this.maxCategoria());
  }

  readonly filtro = toSignal(
    this.route.queryParamMap.pipe(map((params) => (params.get('q') ?? '').trim().toLowerCase())),
    { initialValue: '' },
  );

  protected readonly productos = rxResource({
    stream: () => this.api.listar(),
    defaultValue: [],
  });

  protected readonly eliminandoId = signal <number | null >(null);
  readonly productosFiltrados = computed(() => {
    const query = this.filtro();
    if (!query) return this.productos.value();

    return this.productos.value().filter((producto) =>
      [producto.nombre, producto.descripcion, producto.categoria, producto.precio?.toString(), producto.stock?.toString()]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    );
  });
  readonly categorias = computed(() => {
    const conteos = new Map<string, number>();

    for (const producto of this.productosFiltrados()) {
      const categoria = producto.categoria?.trim() || 'Sin categoria';
      conteos.set(categoria, (conteos.get(categoria) ?? 0) + 1);
    }

    return [...conteos.entries()]
      .map(([categoria, cantidad]) => ({ categoria, cantidad }))
      .sort((a, b) => b.cantidad - a.cantidad);
  });

  readonly maxCategoria = () =>
    Math.max(1, ...this.categorias().map((categoria) => categoria.cantidad));

  readonly categoriasPrincipales = computed(() => this.categorias().slice(0, 8));

  readonly totalStock = computed(() =>
    this.productosFiltrados().reduce((total, producto) => total + (producto.stock ?? 0), 0),
  );



  readonly valorInventario = computed(() =>
    this.productos.value().reduce(
      (total, producto) => total + Number(producto.precio ?? 0) * (producto.stock ?? 0),
      0,
    ),
  );

  readonly linePoints = computed(() => {
    const categorias = this.categoriasPrincipales();
    if (categorias.length === 0) return '';

    const maxCantidad = this.maxCategoria();
    const left = 42;
    const width = 516;
    const step = categorias.length === 1 ? 0 : width / (categorias.length - 1);

    return categorias
      .map((categoria, index) => {
        const x = categorias.length === 1 ? left + width / 2 : left + step * index;
        const y = 210 - (categoria.cantidad / maxCantidad) * 150;
        return `${x},${y}`;
      })
      .join(' ');
  });

  readonly lineDots = computed(() =>
    this.categoriasPrincipales().map((categoria, index, categorias) => {
      const left = 42;
      const width = 516;
      const step = categorias.length === 1 ? 0 : width / (categorias.length - 1);
      const x = categorias.length === 1 ? left + width / 2 : left + step * index;
      const y = 210 - (categoria.cantidad / this.maxCategoria()) * 150;

      return {
        x,
        y,
        categoria: categoria.categoria,
        cantidad: categoria.cantidad,
        color: ['#5e72e4', '#7928ca', '#2dce89', '#fb6340', '#11cdef'][index % 5],
      };
    }),
  );

  readonly categorySegments = computed(() => {
    const categorias = this.categorias();
    const total = categorias.reduce((sum, categoria) => sum + categoria.cantidad, 0);
    if (total === 0) return [];

    const circumference = 439.82;
    let offset = 0;
    const colors = ['#9aa7e8', '#bba7d3', '#9dccb1', '#e8a1b9', '#9bc3d5'];

    return categorias.map((categoria, index) => {
      const percentage = categoria.cantidad / total;
      const length = circumference * percentage;
      const segment = {
        categoria: categoria.categoria,
        cantidad: categoria.cantidad,
        percentage,
        color: colors[index % colors.length],
        dash: `${length} ${circumference - length}`,
        offset: -offset,
      };
      offset += length;
      return segment;
    });
  });

  readonly linePath = computed(() => {
    const dots = this.lineDots();
    if (dots.length === 0) return '';
    if (dots.length === 1) return `M ${dots[0].x} ${dots[0].y}`;

    let path = `M ${dots[0].x} ${dots[0].y}`;
    for (let index = 0; index < dots.length - 1; index++) {
      const current = dots[index];
      const next = dots[index + 1];
      const controlX = (current.x + next.x) / 2;
      path += ` C ${controlX} ${current.y}, ${controlX} ${next.y}, ${next.x} ${next.y}`;
    }
    return path;
  });

  readonly areaPath = computed(() => {
    const path = this.linePath();
    if (!path) return '';
    const dots = this.lineDots();
    return `${path} L ${dots[dots.length - 1].x} 210 L ${dots[0].x} 210 Z`;
  });
  protected eliminar(producto:Producto):void{
  if(!confirm(`Eliminar "${producto.nombre}". Esta acción no se puede deshacer`)){
      return
    }

    this.eliminandoId.set(producto.id)
    this.api.eliminar(producto.id).subscribe({
      next:() =>{ 
        this.eliminandoId.set(null);
        this.productos.reload();      
      },
      error:(error: HttpErrorResponse)=>{
        this.eliminandoId.set(null);
        const detalle = error.error?.detail;
        if (error.status === 403) {
          alert('No tienes permiso para eliminar productos.');
        } else if (error.status === 401) {
          alert('Tu sesión expiró. Inicia sesión nuevamente.');
        } else if (error.status === 409) {
          alert(typeof detalle === 'string'
            ? detalle
            : 'El producto no se puede eliminar porque está asociado a pedidos.');
        } else if (error.status === 404) {
          alert('El producto ya no existe.');
          this.productos.reload();
        } else {
          alert(typeof detalle === 'string'
            ? detalle
            : 'No se pudo eliminar el producto. Verifica la conexión con la API.');
        }
      }
    });
  }
}

