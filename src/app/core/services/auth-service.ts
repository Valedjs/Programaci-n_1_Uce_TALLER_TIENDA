import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pantalla } from '../models/pantallas';
import { DatosRegistro, RespuestaSesion, UsuarioSesion } from '../models/sesion';

const CLAVE_TOKEN = 'vale-token';
const CLAVE_USUARIO = 'vale-usuario';

function leer(clave: string): string | null {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
}

function tokenVencido(token: string): boolean {
  try {
    const parte = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const datos = JSON.parse(atob(parte));
    return typeof datos.exp !== 'number' || datos.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

function usuarioGuardado(): UsuarioSesion | null {
  const texto = leer(CLAVE_USUARIO);
  if (!texto) return null;
  try {
    return JSON.parse(texto) as UsuarioSesion;
  } catch {
    return null;
  }
}

function tokenInicial(): string | null {
  const token = leer(CLAVE_TOKEN);
  return token && !tokenVencido(token) ? token : null;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly url = `${environment.apiUrl}/auth`;

  private readonly tokenActual = signal<string | null>(tokenInicial());
  private readonly usuarioActual = signal<UsuarioSesion | null>(
    this.tokenActual() ? usuarioGuardado() : null,
  );

  readonly usuario = this.usuarioActual.asReadonly();
  readonly autenticado = computed(() => this.tokenActual() !== null && this.usuarioActual() !== null);
  readonly pantallas = computed<Pantalla[]>(() => this.usuarioActual()?.pantallas ?? []);

  constructor() {
    if (this.tokenActual()) {
      this.refrescarUsuario().subscribe({
        error: () => undefined,
      });
    }
  }

  token(): string | null {
    return this.tokenActual();
  }

  puedeVer(pantalla: Pantalla): boolean {
    return this.pantallas().includes(pantalla);
  }

  login(email: string, password: string): Observable<RespuestaSesion> {
    return this.http
      .post<RespuestaSesion>(`${this.url}/login`, { email, password })
      .pipe(tap((respuesta) => this.guardarSesion(respuesta)));
  }

  registro(datos: DatosRegistro): Observable<RespuestaSesion> {
    return this.http
      .post<RespuestaSesion>(`${this.url}/registro`, datos)
      .pipe(tap((respuesta) => this.guardarSesion(respuesta)));
  }

  refrescarUsuario(): Observable<UsuarioSesion> {
    return this.http.get<UsuarioSesion>(`${this.url}/yo`).pipe(
      tap((usuario) => this.guardarUsuario(usuario)),
    );
  }

  cerrarSesion(): void {
    localStorage.removeItem(CLAVE_TOKEN);
    localStorage.removeItem(CLAVE_USUARIO);
    this.tokenActual.set(null);
    this.usuarioActual.set(null);
    this.router.navigateByUrl('/login');
  }

  private guardarSesion(respuesta: RespuestaSesion): void {
    localStorage.setItem(CLAVE_TOKEN, respuesta.access_token);
    this.tokenActual.set(respuesta.access_token);
    this.guardarUsuario(respuesta.usuario);
  }

  private guardarUsuario(usuario: UsuarioSesion): void {
    localStorage.setItem(CLAVE_USUARIO, JSON.stringify(usuario));
    this.usuarioActual.set(usuario);
  }
}