import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { RolesApi } from '../roles-api';
import { Pantalla, PANTALLAS } from '../../../core/models/pantallas';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth-service';

@Component({
  selector: 'app-rol-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './rol-form.html',
  styleUrl: './rol-form.scss',
})
export class RolForm implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(RolesApi);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  protected readonly guardando = signal(false);
  protected readonly cargando = signal(false);
  readonly id = input<string>();
  protected readonly editandoId = computed(() => {
    const id = Number(this.id());
    return id > 0 ? id : null;
  });
  protected readonly esEdicion = computed(() => this.editandoId() !== null);

  // Lista de pantallas disponibles, para mostrarlas en el HTML
  protected readonly opciones = PANTALLAS;

  protected readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(50)]],
    descripcion: ['', [Validators.maxLength(200)]],
    pantallas: this.fb.control<Pantalla[]>([]),
  });

  ngOnInit(): void {
    const id = this.editandoId();
    if (!id) return; // crear: el formulario ya empieza vacío

    this.cargando.set(true);
    this.api.obtener(id).subscribe({
      next: (rol) => {
        this.form.patchValue({
          nombre: rol.nombre,
          descripcion: rol.descripcion ?? '',
          pantallas: rol.pantallas ?? [],
        });
        this.cargando.set(false);
      },
      error: () => {
        this.cargando.set(false);
        alert('No se encontró el rol.');
        void this.router.navigate(['/roles']);
      },
    });
  }

  protected tienePantalla(pantalla: Pantalla): boolean {
    return this.form.controls.pantallas.value.includes(pantalla);
  }

  protected alternarPantalla(pantalla: Pantalla): void {
    const control = this.form.controls.pantallas;
    const actuales = control.value;
    control.setValue(
      actuales.includes(pantalla)
        ? actuales.filter((p) => p !== pantalla)
        : [...actuales, pantalla],
    );
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const datos = this.form.getRawValue();
    const nombre = datos.nombre.trim();
    if (!nombre) {
      this.form.controls.nombre.setErrors({ required: true });
      this.form.controls.nombre.markAsTouched();
      return;
    }

    if (this.guardando()) {
      return;
    }

    const rol = {
      nombre,
      descripcion: datos.descripcion.trim() || null,
      pantallas: datos.pantallas,
    };
    const id = this.editandoId();

    this.guardando.set(true);
    const peticion = id ? this.api.actualizar(id, rol) : this.api.crear(rol);

    peticion.subscribe({
      next: () => {
        this.guardando.set(false);
        this.auth.refrescarUsuario().subscribe({
          next: () => void this.router.navigate(['/roles']),
          error: () => void this.router.navigate(['/roles']),
        });
      },
      error: (error: HttpErrorResponse) => {
        this.guardando.set(false);
        const detalle =
          typeof error.error?.detail === 'string'
            ? error.error.detail
            : 'Revisa los datos e intenta de nuevo.';
        alert(`No se pudo guardar el rol. ${detalle}`);
      },
    });
  }
}