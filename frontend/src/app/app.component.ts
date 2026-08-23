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
      <div class="brand">
        <span class="brand-mark">K</span>
        <div>
          <strong>Korp ERP</strong>
          <small>Emissão de Notas Fiscais</small>
        </div>
      </div>
      <span class="spacer"></span>
      <nav>
        <a mat-button routerLink="/produtos" routerLinkActive="active"><mat-icon>inventory_2</mat-icon> Produtos</a>
        <a mat-button routerLink="/notas" routerLinkActive="active"><mat-icon>receipt_long</mat-icon> Notas</a>
      </nav>
    </mat-toolbar>
    <main class="page-shell"><router-outlet /></main>
  `,
  styles: [`
    .app-toolbar { position: sticky; top: 0; z-index: 10; background: var(--color-surface); border-bottom: 1px solid var(--color-border); }
    .brand { display:flex; align-items:center; gap:12px; }
    .brand-mark { display:grid; place-items:center; width:38px; height:38px; border-radius:10px; background:var(--color-primaryDark); color:var(--color-surface); font-weight:800; }
    .brand div { display:flex; flex-direction:column; line-height:1.1; }
    .brand small { color:var(--color-textMuted); font-size:11px; }
    .spacer { flex:1; }
    nav { display:flex; gap:4px; }
    nav a.active { background:var(--color-primarySoft); color:var(--color-primary); }
    .page-shell { max-width:1180px; margin:0 auto; padding:28px 20px 48px; }
  `]
})
export class AppComponent {}
