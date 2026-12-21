import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ProductosApi } from '../productos-api';

@Component({
  selector: 'app-producto-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './producto-form.html',
  styleUrl: './producto-form.scss',
})
export class ProductoForm {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(ProductosApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly guardando = signal(false);
  protected readonly errorGuardado = signal('');
  protected readonly editandoId = signal<number | null>(null);
  protected readonly titulo = signal('Nuevo producto');
  protected readonly subiendoImagen = signal(false);
  protected readonly imagenSeleccionada = signal<File | null>(null);
  protected readonly vistaPrevia = signal('');

  protected readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    precio: [0, [Validators.required, Validators.min(0)]],
    stock: [0, [Validators.required, Validators.min(0)]],
    descripcion: ['', [Validators.maxLength(300)]],
    categoria: ['', [Validators.required, Validators.maxLength(100)]],
    imagen_url: [
      '',
      [Validators.maxLength(500), Validators.pattern(/^(https?:\/\/|\/uploads\/).+/)],
    ],
  });

  constructor() {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    if (id) {
      this.editandoId.set(id);
      this.titulo.set('Editar producto');

      this.api.obtener(id).subscribe({
        next: (producto) => {
          this.form.patchValue({
            nombre: producto.nombre,
            precio: Number(producto.precio),
            stock: producto.stock,
            descripcion: producto.descripcion ?? '',
            categoria: producto.categoria,
            imagen_url: producto.imagen_url ?? '',
          });
        },
        error: () => {
          this.errorGuardado.set('No se pudo cargar el producto para editar.');
        },
      });
    }
  }

  protected guardar(): void {
    this.errorGuardado.set('');

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const datos = this.form.getRawValue();
    this.guardando.set(true);

    const datosProducto = {
      nombre: datos.nombre.trim(),
      precio: datos.precio.toFixed(2),
      stock: datos.stock,
      descripcion: datos.descripcion.trim() || null,
      categoria: datos.categoria.trim(),
      imagen_url: datos.imagen_url.trim() || null,
    };

    const id = this.editandoId();
    const peticion = id
      ? this.api.actualizar(id, datosProducto)
      : this.api.crear(datosProducto);

    peticion.subscribe({
      next: () => {
        this.guardando.set(false);
        void this.router.navigate(['/productos']);
      },
      error: () => {
        this.guardando.set(false);
        this.errorGuardado.set('No se pudo guardar el producto. Verifica la conexión con la API.');
      },
    });
  }

  protected seleccionarImagen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0];
    if (!archivo) return;

    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(archivo.type)) {
      this.errorGuardado.set('Selecciona una imagen JPG, PNG, WEBP o GIF.');
      input.value = '';
      return;
    }
    if (archivo.size > 5 * 1024 * 1024) {
      this.errorGuardado.set('La imagen no puede superar los 5 MB.');
      input.value = '';
      return;
    }

    this.errorGuardado.set('');
    this.imagenSeleccionada.set(archivo);
    this.vistaPrevia.set(URL.createObjectURL(archivo));
  }

  protected subirImagen(): void {
    const archivo = this.imagenSeleccionada();
    if (!archivo) return;

    this.subiendoImagen.set(true);
    this.errorGuardado.set('');
    this.api.subirImagen(archivo).subscribe({
      next: ({ imagen_url }) => {
        this.form.controls.imagen_url.setValue(imagen_url);
        this.subiendoImagen.set(false);
      },
      error: () => {
        this.subiendoImagen.set(false);
        this.errorGuardado.set('No se pudo subir la imagen. Verifica el formato y el tamaño.');
      },
    });
  }
}