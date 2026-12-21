import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RolesApi } from './roles-api';
import { Rol } from './rol';
import { RouterLink } from '@angular/router';
import { infoPantalla, Pantalla } from '../../core/models/pantallas';

@Component({
  selector: 'app-roles',
  imports: [RouterLink],
  templateUrl: './roles.html',
  styleUrl: './roles.scss',
})
export class Roles {
  private readonly api = inject(RolesApi);

  protected readonly roles = rxResource({
    stream: () => this.api.listar(),
    defaultValue: [],
  });

  protected readonly eliminandoId = signal<number | null>(null);
  protected readonly filtro = signal('');
  protected readonly pagina = signal(1);
  protected readonly pageSize = 7;

  protected readonly rolesFiltrados = computed(() => {
    const query = this.filtro().trim().toLowerCase();
    if (!query) return this.roles.value();

    return this.roles.value().filter((rol) =>
      [rol.nombre, rol.descripcion]
        .filter(Boolean)
        .some((valor) => String(valor).toLowerCase().includes(query)),
    );
  });

  protected readonly totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.rolesFiltrados().length / this.pageSize)),
  );

  protected readonly paginas = computed(() =>
    Array.from({ length: this.totalPaginas() }, (_, index) => index + 1),
  );

  protected readonly rolesPagina = computed(() => {
    const inicio = (this.pagina() - 1) * this.pageSize;
    return this.rolesFiltrados().slice(inicio, inicio + this.pageSize);
  });

  protected readonly rangoRoles = computed(() => {
    const total = this.rolesFiltrados().length;
    if (total === 0) return '0 resultados';
    const inicio = (this.pagina() - 1) * this.pageSize + 1;
    const fin = Math.min(this.pagina() * this.pageSize, total);
    return `${inicio}-${fin} de ${total}`;
  });

  protected actualizarFiltro(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.filtro.set(input.value);
    this.pagina.set(1);
  }

  protected cambiarPagina(pagina: number): void {
    this.pagina.set(Math.min(Math.max(pagina, 1), this.totalPaginas()));
  }

  protected nombrePantalla(pantalla: Pantalla): string {
    return infoPantalla(pantalla)?.etiqueta || 'Inicio';
  }

  protected eliminar(rol: Rol): void {
    if (!confirm(`Eliminar "${rol.nombre}". Esta acción no se puede deshacer`)) {
      return;
    }

    this.eliminandoId.set(rol.id);
    this.api.eliminar(rol.id).subscribe({
      next: () => {
        this.eliminandoId.set(null);
        this.roles.reload();
      },
      error: () => {
        this.eliminandoId.set(null);
        alert('No se pudo eliminar el rol');
      },
    });
  }
}
