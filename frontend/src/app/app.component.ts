import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="topbar">
      <a class="brand" routerLink="/notas">
        <span class="brand__mark" aria-hidden="true">K</span>
        <span class="brand__text"><strong>Korp</strong><span>Emissão de notas fiscais</span></span>
      </a>
      <nav class="tabs" aria-label="Seções">
        <a routerLink="/notas" routerLinkActive="active" ariaCurrentWhenActive="page">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21V4a1 1 0 0 1 1-1ZM9 9h6M9 13h6"/></svg>
          Notas
        </a>
        <a routerLink="/produtos" routerLinkActive="active" ariaCurrentWhenActive="page">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 8l9-5 9 5v8l-9 5-9-5V8Zm0 0 9 5 9-5M12 13v8"/></svg>
          Estoque
        </a>
      </nav>
    </header>
    <main class="desk"><router-outlet /></main>
  `
})
export class AppComponent {}
