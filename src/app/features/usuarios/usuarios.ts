// Lógica del componente
import { Component, computed, effect, inject, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { UsuariosApi } from './usuarios-api';
import { Usuario, UsuarioInput } from './usuario';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';

@Component({
  selector: 'app-usuarios',
  imports: [RouterLink],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.scss',
})
export class Usuarios {
  private readonly api = inject(UsuariosApi);
  private readonly route = inject(ActivatedRoute);

  constructor() {
    effect(() => {
      this.filtro();
      this.pagina.set(1);
    });
  }

  readonly filtro = toSignal(
    this.route.queryParamMap.pipe(map((params) => (params.get('q') ?? '').trim().toLowerCase())),
    { initialValue: '' },
  );

  protected readonly usuarios = rxResource({
    stream: () => this.api.listar(),
    defaultValue: [],
  });

  protected readonly eliminandoId = signal <number | null>(null);
  readonly pageSize = 7;
  readonly pagina = signal(1);
  readonly usuariosFiltrados = computed(() => {
    const query = this.filtro();
    if (!query) return this.usuarios.value();

    return this.usuarios.value().filter((usuario) =>
      [
        usuario.nombre,
        usuario.apellido,
        usuario.email,
        usuario.edad?.toString(),
        usuario.rol_id === 1 ? 'Administrador' : usuario.rol_id === 2 ? 'Cliente' : '',
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    );
  });
  readonly totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.usuariosFiltrados().length / this.pageSize)),
  );
  readonly paginas = computed(() =>
    Array.from({ length: this.totalPaginas() }, (_, index) => index + 1),
  );
  readonly usuariosPagina = computed(() => {
    const inicio = (this.pagina() - 1) * this.pageSize;
    return this.usuariosFiltrados().slice(inicio, inicio + this.pageSize);
  });
  readonly rangoUsuarios = computed(() => {
    const total = this.usuariosFiltrados().length;
    if (total === 0) return '0 resultados';
    const inicio = (this.pagina() - 1) * this.pageSize + 1;
    const fin = Math.min(this.pagina() * this.pageSize, total);
    return `${inicio}-${fin} de ${total}`;
  });

  cambiarPagina(pagina: number): void {
    this.pagina.set(Math.min(Math.max(pagina, 1), this.totalPaginas()));
  }
  readonly administradores = computed(() =>
    this.usuariosFiltrados().filter((usuario) => usuario.rol_id === 1).length,
  );
  readonly usuariosNormales = computed(() =>
    this.usuariosFiltrados().filter((usuario) => usuario.rol_id === 2).length,
  );
  readonly edadPromedio = computed(() => {
    const usuarios = this.usuariosFiltrados();
    if (usuarios.length === 0) return 0;
    return Math.round(
      usuarios.reduce((total, usuario) => total + (usuario.edad ?? 0), 0) / usuarios.length,
    );
  });
  protected readonly usuarioEditando = signal<Usuario | null>(null);

  protected eliminar(usuario:Usuario):void{
    if(!confirm(`Eliminar "${usuario.nombre}". Esta acción no se puede deshacer`)){
      return
    }

    this.eliminandoId.set(usuario.id);

    this.api.eliminar(usuario.id).subscribe({
      next: () => {
        this.eliminandoId.set(null);
        this.usuarios.reload();
      },
      error: () => {
        this.eliminandoId.set(null);
        alert('No se pudo eliminar');
      }
    });
  }
}