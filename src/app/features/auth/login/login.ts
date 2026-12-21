import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth-service';

// ===== Configuración: cambia estos valores para tu proyecto =====
const NOMBRE_APP = 'Tienda';
const RUTA_INICIO = '/';
const RUTA_REGISTRO = '/registro';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly returnUrl = input<string>();

  protected readonly nombreApp = NOMBRE_APP;
  protected readonly rutaRegistro = RUTA_REGISTRO;
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly mostrarPassword = signal(false);

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  protected invalido(campo: 'email' | 'password'): boolean {
    const control = this.form.controls[campo];
    return control.touched && control.invalid;
  }

  protected iniciarSesion(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { email, password } = this.form.getRawValue();
    this.error.set(null);
    this.enviando.set(true);

    this.auth.login(email.trim(), password).subscribe({
      next: () => {
        this.router.navigateByUrl(this.destinoSeguro());
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        if (err.status === 401) {
          this.error.set('Email o contraseña incorrectos.');
        } else if (err.status === 0) {
          this.error.set('No se pudo conectar con el servidor. Intenta más tarde.');
        } else {
          this.error.set('Ocurrió un error al iniciar sesión. Intenta de nuevo.');
        }
      },
    });
  }

  private destinoSeguro(): string {
    const url = this.returnUrl();
    return url && url.startsWith('/') && !url.startsWith('//') ? url : RUTA_INICIO;
  }
}