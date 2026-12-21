import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';
import { ProductosApi } from '../../features/productos/productos-api';
import { UsuariosApi } from '../../features/usuarios/usuarios-api';
import { AuthService } from '../../core/services/auth-service';

@Component({
  imports: [RouterLink],
  selector: 'app-inicio',
  styleUrl: './inicio.css',
  templateUrl: './inicio.html',
})
export class Inicio {
  private readonly productosApi = inject(ProductosApi);
  private readonly usuariosApi = inject(UsuariosApi);
  private readonly auth = inject(AuthService);

  // Ve el inicio de administración quien tiene acceso a la pantalla de usuarios
  readonly esAdmin = computed(() => this.auth.puedeVer('usuarios'));
  readonly nombre = computed(() => this.auth.usuario()?.nombre ?? 'cliente');

  readonly productos = rxResource({
    stream: () => this.productosApi.listar(),
    defaultValue: [],
  });

  // Solo se pide la lista de usuarios si es admin
  readonly usuarios = rxResource({
    stream: () => (this.esAdmin() ? this.usuariosApi.listar() : of([])),
    defaultValue: [],
  });

  readonly totalStock = computed(() =>
    this.productos.value().reduce((total, p) => total + (p.stock ?? 0), 0),
  );

  readonly administradores = computed(
    () => this.usuarios.value().filter((u) => u.rol_id === 1).length,
  );

  readonly categorias = computed(() => [
    ...new Set(this.productos.value().map((p) => p.categoria)),
  ]);
}