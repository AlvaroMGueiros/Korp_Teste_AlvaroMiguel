import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'produtos',
    loadComponent: () => import('./pages/products/products.component').then(module => module.ProductsComponent),
    title: 'Produtos | Korp'
  },
  {
    path: 'notas',
    loadComponent: () => import('./pages/invoices/invoices.component').then(module => module.InvoicesComponent),
    title: 'Notas Fiscais | Korp'
  },
  { path: '', pathMatch: 'full', redirectTo: 'produtos' },
  { path: '**', redirectTo: 'produtos' }
];
