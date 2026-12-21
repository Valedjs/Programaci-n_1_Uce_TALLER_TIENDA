import {Component, OnInit, computed, inject, input, signal} from '@angular/core';
import {NonNullableFormBuilder, ReactiveFormsModule, Validators} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { UsuarioInput, UsuarioUpdate } from '../usuario';
import { UsuariosApi } from '../usuarios-api';
import { RolesApi } from '../../roles/roles-api';
import { Rol } from '../../roles/rol';

@Component({
  selector: 'app-usuario-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './usuario-form.html',
  styleUrl: './usuario-form.scss',
})
export class UsuarioForm implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(UsuariosApi);
  private readonly rolesApi = inject(RolesApi);
  private readonly router = inject(Router);

  readonly id = input<string>();
  protected readonly esEdicion = computed(() => this.id() !== undefined);

  protected readonly cargando = signal(false);
  protected readonly guardando = signal(false);
  protected readonly roles = signal<Rol[]>([]);
  protected readonly cargandoRoles = signal(false);

  // Formulario de usuarios
  protected readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(100) ]],
    apellido: ['', [Validators.required, Validators.maxLength(100) ]],
    edad: [0, [Validators.required, Validators.min(1), Validators.max(120) ]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255) ]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72) ]],
    rol_id: [2, [Validators.required, Validators.min(1) ]],
  });


  // Cargar los datos cuando se va a editar
  ngOnInit(): void {
    this.cargandoRoles.set(true);
    this.rolesApi.listar().subscribe({
      next: (roles) => {
        this.roles.set(roles);
        this.cargandoRoles.set(false);

        if (!this.id()) {
          const rolUsuario = roles.find((rol) => rol.nombre.toLowerCase() === 'usuario');
          this.form.controls.rol_id.setValue(rolUsuario?.id ?? roles[0]?.id ?? 0);
        }
      },
      error: () => {
        this.cargandoRoles.set(false);
        alert('No se pudieron cargar los roles.');
      },
    });

    const id = this.id();
    if (!id) {
      return;
    }

    // La contraseña no se modifica al editar
    this.form.controls.password.clearValidators();
    this.form.controls.password.updateValueAndValidity();

    this.cargando.set(true);
    this.api.obtener(Number(id)).subscribe({
      next: (usuario) => {
        this.form.patchValue({
          nombre: usuario.nombre,
          apellido: usuario.apellido,
          edad: usuario.edad,
          email: usuario.email,
          rol_id: usuario.rol_id,
        });
        this.cargando.set(false);
      },
      error: () => {
        this.cargando.set(false);
        alert('No se encontró el usuario.');
        this.router.navigate(['/usuarios']);
      },
    });
  }

  // Guardar o actualizar un usuario
  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.guardando() || this.cargando() || this.cargandoRoles()) {
      return;
    }

    const valores = this.form.getRawValue();
    const datos: UsuarioUpdate = {
      nombre: valores.nombre.trim(),
      apellido: valores.apellido.trim(),
      edad: valores.edad,
      email: valores.email.trim().toLowerCase(),
      rol_id: valores.rol_id,
      password: valores.password.trim() || undefined,
    };

    const id = this.id();
    const peticion = id
      ? this.api.actualizar(Number(id), datos)
      : this.api.crear({
          ...datos,
          password: valores.password,
        } as UsuarioInput);

    this.guardando.set(true);

    peticion.subscribe({
      next: () => {
        this.guardando.set(false);
        this.router.navigate(['/usuarios']);
      },
      error: () => {
        this.guardando.set(false);
        alert('No se pudo guardar el usuario. Revisa los datos e intenta de nuevo.');
      },
    });
  }
}