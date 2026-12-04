import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="app-shell">
      <div class="dock">
        <nav class="rail" aria-label="Seções">
          <a class="rail__brand" routerLink="/notas" aria-label="Korp, emissão de notas fiscais">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/></svg>
          </a>
          <a class="rail__item" routerLink="/notas" routerLinkActive="active" ariaCurrentWhenActive="page" data-label="Notas fiscais" aria-label="Notas fiscais">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M6 3h9l4 4v14l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21V4a1 1 0 0 1 1-1ZM9 9h6M9 13h6"/></svg>
          </a>
          <a class="rail__item" routerLink="/produtos" routerLinkActive="active" ariaCurrentWhenActive="page" data-label="Estoque" aria-label="Estoque">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M3 8l9-5 9 5v8l-9 5-9-5V8Zm0 0 9 5 9-5M12 13v8"/></svg>
          </a>
        </nav>
        <p class="dock__tag" aria-hidden="true">Korp · notas fiscais</p>
      </div>
      <main class="stage"><router-outlet /></main>
    </div>
  `
})
export class AppComponent {}
