import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatToolbarModule, MatButtonModule, MatIconModule],
  template: `
    <mat-toolbar class="app-toolbar">
      <strong class="brand">Korp ERP</strong>
      <span class="spacer"></span>
      <nav>
        <a mat-button routerLink="/produtos" routerLinkActive="active"><mat-icon>inventory_2</mat-icon> Produtos</a>
        <a mat-button routerLink="/notas" routerLinkActive="active"><mat-icon>receipt_long</mat-icon> Notas</a>
      </nav>
    </mat-toolbar>
    <main class="page-shell"><router-outlet /></main>
  `,
  styles: [`
    .app-toolbar { background: var(--color-primaryDark); color: var(--color-surface); }
    .brand { font-size:18px; }
    .spacer { flex:1; }
    nav { display:flex; gap:4px; }
    nav a { color:var(--color-surface); }
    nav a.active { background:var(--color-primary); }
    .page-shell { max-width:1120px; margin:0 auto; padding:24px 20px 40px; }
  `]
})
export class AppComponent {}
