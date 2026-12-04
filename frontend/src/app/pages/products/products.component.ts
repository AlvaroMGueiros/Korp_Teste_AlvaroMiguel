import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BehaviorSubject, Subject, catchError, finalize, forkJoin, of, switchMap, takeUntil, tap } from 'rxjs';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Invoice } from '../../core/models/invoice';
import { Product } from '../../core/models/product';
import { InvoiceService } from '../../core/services/invoice.service';
import { ProductService } from '../../core/services/product.service';
import { plural } from '../../core/format';

type Filter = 'all' | 'attention';

export interface StockRow {
  product: Product;
  /** unidades pedidas em notas que ainda não foram impressas */
  pending: number;
  /** quanto falta para imprimir todas as notas abertas */
  shortage: number;
  level: 'empty' | 'low' | 'ok';
}

const LOW_STOCK = 2;

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatSnackBarModule],
  templateUrl: './products.component.html'
})
export class ProductsComponent implements OnInit, OnDestroy {
  rows: StockRow[] = [];
  loading = true;
  saving = false;
  filter: Filter = 'all';
  maxStock = 1;
  readonly plural = plural;
  readonly today = new Date();

  private readonly refresh$ = new BehaviorSubject<void>(undefined);
  private readonly destroy$ = new Subject<void>();

  readonly form = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.maxLength(50)]],
    description: ['', [Validators.required, Validators.maxLength(200)]],
    stock: [0, [Validators.required, Validators.min(0)]]
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly service: ProductService,
    private readonly invoiceService: InvoiceService,
    private readonly snack: MatSnackBar,
    private readonly changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.refresh$.pipe(
      tap(() => this.loading = this.rows.length === 0),
      switchMap(() => forkJoin({
        products: this.service.list().pipe(catchError(() => {
          this.snack.open('Não foi possível carregar o estoque.', 'Fechar', { duration: 3500 });
          return of([] as Product[]);
        })),
        invoices: this.invoiceService.list().pipe(catchError(() => of([] as Invoice[])))
      }).pipe(finalize(() => {
        this.loading = false;
        this.changeDetector.markForCheck();
      }))),
      takeUntil(this.destroy$)
    ).subscribe(({ products, invoices }) => {
      this.rows = buildRows(products, invoices);
      this.maxStock = Math.max(1, ...products.map(product => product.stock));
      this.changeDetector.markForCheck();
    });
  }

  get attention(): StockRow[] {
    return this.rows.filter(row => row.level !== 'ok' || row.shortage > 0);
  }

  get visibleRows(): StockRow[] {
    return this.filter === 'attention' ? this.attention : this.rows;
  }

  count(level: StockRow['level']): number {
    return this.rows.filter(row => row.level === level).length;
  }

  get totalUnits(): number {
    return this.rows.reduce((sum, row) => sum + row.product.stock, 0);
  }

  get pendingUnits(): number {
    return this.rows.reduce((sum, row) => sum + row.pending, 0);
  }

  get shortageCount(): number {
    return this.rows.filter(row => row.shortage > 0).length;
  }

  barWidth(row: StockRow): number {
    return Math.round((row.product.stock / this.maxStock) * 100);
  }

  invalid(field: 'code' | 'description' | 'stock'): boolean {
    const control = this.form.controls[field];
    return control.invalid && control.touched;
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving = true;
    const request = this.form.getRawValue();
    this.service.create(request).pipe(
      finalize(() => {
        this.saving = false;
        this.changeDetector.markForCheck();
      }),
      takeUntil(this.destroy$)
    ).subscribe({
      next: () => {
        this.snack.open(`${request.code.trim().toUpperCase()} cadastrado com saldo ${request.stock}.`, 'OK', { duration: 3000 });
        this.form.reset({ code: '', description: '', stock: 0 });
        this.refresh$.next();
      },
      error: err => this.snack.open(err?.error?.detail ?? err?.error?.title ?? 'Não foi possível cadastrar o produto.', 'Fechar', { duration: 4500 })
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}

function buildRows(products: Product[], invoices: Invoice[]): StockRow[] {
  const pending = new Map<string, number>();
  for (const invoice of invoices) {
    if (invoice.status !== 'Open') continue;
    for (const item of invoice.items) {
      pending.set(item.productId, (pending.get(item.productId) ?? 0) + item.quantity);
    }
  }

  return products.map(product => {
    const waiting = pending.get(product.id) ?? 0;
    return {
      product,
      pending: waiting,
      shortage: Math.max(0, waiting - product.stock),
      level: product.stock === 0 ? 'empty' : product.stock <= LOW_STOCK ? 'low' : 'ok'
    };
  });
}
