import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { ThemeName, ThemeService } from '../../core/theme.service';
import { AuthService } from '../../core/services/auth-service';

@Component({
  imports: [RouterLink],
  selector: 'app-navbar',
  styleUrl: './navbar.css',
  templateUrl: './navbar.html',
})
export class Navbar {
  private readonly router = inject(Router);
  readonly themeService = inject(ThemeService);
  readonly auth = inject(AuthService);

  readonly searchTerm = signal('');
  readonly menuOpen = signal(false);
  readonly esAdministrador = computed(() => {
    const rol = this.auth.usuario()?.rol?.trim().toLowerCase();
    return rol === 'admin' || rol === 'administrador';
  });
  readonly nombreRol = computed(() => {
    const rol = this.auth.usuario()?.rol?.trim();
    if (!rol) return 'Usuario';
    return rol.toLowerCase() === 'usuario' ? 'Usuario' : rol;
  });
  readonly searchScope = signal<'Productos' | 'Usuarios' | 'Tienda'>('Tienda');

  constructor() {
    this.actualizarRuta(this.router.url);
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => this.actualizarRuta(event.urlAfterRedirects));
  }

  private actualizarRuta(url: string): void {
    const cleanUrl = url.split('?')[0];
    if (cleanUrl.includes('/usuarios')) {
      this.searchScope.set('Usuarios');
    } else if (cleanUrl.includes('/productos')) {
      this.searchScope.set('Productos');
    } else {
      this.searchScope.set('Tienda');
    }

    const queryStart = url.indexOf('?');
    if (queryStart >= 0) {
      const params = new URLSearchParams(url.slice(queryStart + 1));
      this.searchTerm.set(params.get('q') ?? '');
    } else {
      this.searchTerm.set('');
    }
  }

  onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchTerm.set(input.value);
    this.buscar();
  }

  buscar(): void {
    const query = this.searchTerm().trim();
    const url = this.router.url.split('?')[0];

    if (url.includes('/usuarios')) {
      void this.router.navigate(['/usuarios'], { queryParams: query ? { q: query } : {} });
    } else {
      void this.router.navigate(['/productos'], { queryParams: query ? { q: query } : {} });
    }
  }

  limpiarBusqueda(): void {
    this.searchTerm.set('');
    this.buscar();
  }

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  cerrarSesion(): void {
    this.menuOpen.set(false);
    this.auth.cerrarSesion();
  }


}
