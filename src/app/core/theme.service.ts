import { Injectable, signal } from '@angular/core';

export type ThemeName = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<ThemeName>('light');

  constructor() {
    const saved = localStorage.getItem('taller-theme') as ThemeName | null;
    this.setTheme(saved === 'dark' || saved === 'light' ? saved : 'light');
  }

  setTheme(theme: ThemeName): void {
    this.theme.set(theme);
    const root = document.documentElement;
    root.classList.toggle('theme-dark', theme === 'dark');
    document.body.classList.toggle('theme-dark', theme === 'dark');
    localStorage.setItem('taller-theme', theme);
  }

  toggleTheme(): void {
    this.setTheme(this.theme() === 'light' ? 'dark' : 'light');
  }
}
