import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth-service';

@Component({
  selector: 'app-sin-acceso',
  imports: [RouterLink],
  templateUrl: './sin-acceso.html',
  styleUrl: './sin-acceso.css',
})
export class SinAcceso {
  protected readonly auth = inject(AuthService);
  protected readonly rutaPermitida = computed(() => {
    const primera = this.auth.pantallas()[0];
    return primera ? `/${primera}` : '/';
  });
}