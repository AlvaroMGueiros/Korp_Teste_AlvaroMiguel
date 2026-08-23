import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BehaviorSubject, Subject, catchError, finalize, forkJoin, of, switchMap, takeUntil, tap } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { InvoiceItem, Invoice } from '../../core/models/invoice';
import { Product } from '../../core/models/product';
import { InvoiceService } from '../../core/services/invoice.service';
import { ProductService } from '../../core/services/product.service';

@Component({
  selector: 'app-invoices',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule, MatSnackBarModule, MatTableModule, MatSlideToggleModule],
  templateUrl: './invoices.component.html',
  styleUrl: './invoices.component.css'
})
export class InvoicesComponent implements OnInit, OnDestroy {
  readonly displayedColumns = ['number', 'status', 'items', 'created', 'actions'];
  invoices: Invoice[] = [];
  products: Product[] = [];
  draftItems: Omit<InvoiceItem, 'id'>[] = [];
  loading = true;
  saving = false;
  printingId: string | null = null;
  failureSimulation = false;
  togglingFailure = false;

  private readonly refresh$ = new BehaviorSubject<void>(undefined);
  private readonly destroy$ = new Subject<void>();

  readonly itemForm = this.fb.nonNullable.group({
    productId: ['', Validators.required],
    quantity: [1, [Validators.required, Validators.min(1)]]
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly invoiceService: InvoiceService,
    private readonly productService: ProductService,
    private readonly snack: MatSnackBar,
    private readonly changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.refresh$.pipe(
      tap(() => this.loading = true),
      switchMap(() => forkJoin({
        invoices: this.invoiceService.list().pipe(catchError(() => of([] as Invoice[]))),
        products: this.productService.list().pipe(catchError(() => of([] as Product[])))
      }).pipe(finalize(() => {
        this.loading = false;
        this.changeDetector.markForCheck();
      }))),
      takeUntil(this.destroy$)
    ).subscribe(({ invoices, products }) => {
      this.invoices = invoices;
      this.products = products;
      this.changeDetector.markForCheck();
    });
  }

  addItem(): void {
    if (this.itemForm.invalid) return;
    const { productId, quantity } = this.itemForm.getRawValue();
    const product = this.products.find(x => x.id === productId);
    if (!product) return;

    const existing = this.draftItems.find(x => x.productId === productId);
    const requestedQuantity = (existing?.quantity ?? 0) + quantity;
    if (requestedQuantity > product.stock) {
      this.snack.open(`O produto ${product.code} possui somente ${product.stock} unidade(s) em estoque.`, 'Fechar', { duration: 4000 });
      return;
    }

    if (existing) {
      existing.quantity = requestedQuantity;
    } else {
      this.draftItems = [...this.draftItems, { productId, productCode: product.code, productDescription: product.description, quantity }];
    }

    this.itemForm.reset({ productId: '', quantity: 1 });
  }

  removeItem(productId: string): void {
    this.draftItems = this.draftItems.filter(x => x.productId !== productId);
  }

  createInvoice(): void {
    if (this.draftItems.length === 0) {
      this.snack.open('Adicione pelo menos um produto à nota.', 'OK', { duration: 3000 });
      return;
    }

    this.saving = true;
    const items = this.draftItems.map(({ productId, quantity }) => ({ productId, quantity }));
    this.invoiceService.create({ items }).pipe(
      finalize(() => {
        this.saving = false;
        this.changeDetector.markForCheck();
      }),
      takeUntil(this.destroy$)
    ).subscribe({
      next: invoice => {
        this.snack.open(`Nota #${invoice.number} criada como Aberta.`, 'OK', { duration: 2800 });
        this.draftItems = [];
        this.refresh$.next();
      },
      error: err => this.snack.open(err?.error?.detail ?? err?.error?.title ?? 'Erro ao criar nota.', 'Fechar', { duration: 4000 })
    });
  }

  print(invoice: Invoice): void {
    if (invoice.status !== 'Open' || this.printingId) return;
    this.printingId = invoice.id;
    this.invoiceService.print(invoice.id).pipe(
      finalize(() => {
        this.printingId = null;
        this.changeDetector.markForCheck();
      }),
      takeUntil(this.destroy$)
    ).subscribe({
      next: () => {
        this.snack.open(`Nota #${invoice.number} impressa e fechada. Estoque atualizado.`, 'OK', { duration: 3500 });
        this.refresh$.next();
      },
      error: err => {
        const message = err?.error?.detail ?? err?.error?.title ?? 'Falha ao imprimir a nota.';
        this.snack.open(message, 'Fechar', { duration: 5500 });
      }
    });
  }

  toggleFailure(enabled: boolean): void {
    this.togglingFailure = true;
    this.productService.setFailureSimulation(enabled).pipe(
      finalize(() => {
        this.togglingFailure = false;
        this.changeDetector.markForCheck();
      }),
      takeUntil(this.destroy$)
    ).subscribe({
      next: state => {
        this.failureSimulation = state.enabled;
        this.snack.open(state.enabled ? 'Falha do Estoque ativada para demonstração.' : 'Serviço de Estoque recuperado.', 'OK', { duration: 2800 });
      },
      error: () => this.snack.open('Não foi possível alterar a simulação de falha.', 'Fechar', { duration: 3500 })
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
