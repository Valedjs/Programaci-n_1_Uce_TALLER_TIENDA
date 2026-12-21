import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth-service';

@Component({
  imports: [RouterLink, RouterLinkActive],
  selector: 'app-sidebar',
  styleUrl: './sidebar.css',
  templateUrl: './sidebar.html',
})
export class Sidebar {
  readonly auth = inject(AuthService);

  readonly esAdministrador =
    this.auth.usuario()?.rol.toLowerCase().includes('admin')

  puedeVer(pantalla: '' | 'productos' | 'usuarios' | 'roles'|'tienda'): boolean {
    return this.auth.puedeVer(pantalla);
  }
}