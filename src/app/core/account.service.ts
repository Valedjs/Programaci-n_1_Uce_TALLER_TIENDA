import { Injectable, signal } from '@angular/core';

export type AccountRole = 'Administrador' | 'Cliente';

@Injectable({ providedIn: 'root' })
export class AccountService {
  readonly selectedRole = signal<AccountRole>('Administrador');

  setRole(role: AccountRole): void {
    this.selectedRole.set(role);
  }
}
