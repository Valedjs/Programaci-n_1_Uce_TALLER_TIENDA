import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth-service';

// ===== Configuración: cambia estos valores para tu proyecto =====
const NOMBRE_APP = 'Tienda';
const RUTA_INICIO = '/';
const RUTA_LOGIN = '/login';

type CampoRegistro = 'nombre' | 'apellido' | 'edad' | 'email' | 'password' | 'confirmar';

const NIVELES_SEGURIDAD = [
  { etiqueta: 'Muy débil', barra: 'bg-red-500', texto: 'text-red-600' },
  { etiqueta: 'Débil', barra: 'bg-red-500', texto: 'text-red-600' },
  { etiqueta: 'Aceptable', barra: 'bg-amber-500', texto: 'text-amber-600' },
  { etiqueta: 'Buena', barra: 'bg-emerald-500', texto: 'text-emerald-600' },
  { etiqueta: 'Fuerte', barra: 'bg-emerald-500', texto: 'text-emerald-600' },
];

function passwordsIguales(grupo: AbstractControl): ValidationErrors | null {
  const password = grupo.get('password')?.value;
  const confirmar = grupo.get('confirmar')?.value;
  return password && confirmar && password !== confirmar ? { noCoinciden: true } : null;
}

@Component({
  selector: 'app-registro',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './registro.html',
  styleUrl: './registro.scss',
})
export class Registro {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly nombreApp = NOMBRE_APP;
  protected readonly rutaLogin = RUTA_LOGIN;
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly mostrarPassword = signal(false);

  protected readonly form = this.fb.group(
    {
      nombre: ['', [Validators.required, Validators.maxLength(100)]],
      apellido: ['', [Validators.required, Validators.maxLength(100)]],
      edad: [18, [Validators.required, Validators.min(1)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmar: ['', [Validators.required]],
    },
    { validators: passwordsIguales },
  );

  private readonly password = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });

  protected readonly seguridad = computed(() => {
    const password = this.password();
    if (!password) return null;

    let puntos = 0;
    if (password.length >= 8) puntos++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) puntos++;
    if (/\d/.test(password)) puntos++;
    if (/[^A-Za-z0-9]/.test(password)) puntos++;

    return { puntos, ...NIVELES_SEGURIDAD[puntos] };
  });

  protected invalido(campo: CampoRegistro): boolean {
    const control = this.form.controls[campo];
    return control.touched && control.invalid;
  }

  protected noCoinciden(): boolean {
    return this.form.controls.confirmar.touched && this.form.hasError('noCoinciden');
  }

  protected claseInput(conError: boolean): string {
    return conError
      ? 'border-red-500 focus:ring-red-500/20'
      : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20 dark:border-slate-700';
  }

  protected registrarse(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const valores = this.form.getRawValue();
    this.error.set(null);
    this.enviando.set(true);

    this.auth
      .registro({
        nombre: valores.nombre.trim(),
        apellido: valores.apellido.trim(),
        edad: valores.edad,
        email: valores.email.trim().toLowerCase(),
        password: valores.password,
      })
      .subscribe({
        next: () => {
          this.router.navigateByUrl(RUTA_INICIO);
        },
        error: (err: HttpErrorResponse) => {
          this.enviando.set(false);
          if (err.status === 409) {
            this.error.set('Ya existe una cuenta con ese email. ¿Quieres iniciar sesión?');
          } else if (err.status === 0) {
            this.error.set('No se pudo conectar con el servidor. Intenta más tarde.');
          } else {
            this.error.set('No se pudo crear la cuenta. Revisa los datos e intenta de nuevo.');
          }
        },
      });
  }
}