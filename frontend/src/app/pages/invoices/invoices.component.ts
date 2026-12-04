import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BehaviorSubject, Subject, catchError, finalize, forkJoin, map, of, switchMap, takeUntil, tap } from 'rxjs';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Invoice, InvoiceItem } from '../../core/models/invoice';
import { Product } from '../../core/models/product';
import { InvoiceService } from '../../core/services/invoice.service';
import { ProductService } from '../../core/services/product.service';
import { formatInvoiceNumber, itemCount, plural, unitCount } from '../../core/format';

type Filter = 'all' | 'open' | 'closed';
type Health = 'checking' | 'up' | 'down';

@Component({
  selector: 'app-invoices',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatSnackBarModule],
  templateUrl: './invoices.component.html'
})
export class InvoicesComponent implements OnInit, OnDestroy {
  invoices: Invoice[] = [];
  products: Product[] = [];
  draftItems: Omit<InvoiceItem, 'id'>[] = [];
  loading = true;
  saving = false;
  printingId: string | null = null;
  justClosedId: string | null = null;
  printErrors: Record<string, string> = {};
  failureSimulation = false;
  togglingFailure = false;
  filter: Filter = 'all';
  stockHealth: Health = 'checking';
  billingHealth: Health = 'checking';
  readonly today = new Date();

  readonly formatNumber = formatInvoiceNumber;
  readonly plural = plural;
  readonly itemCount = itemCount;
  readonly unitCount = unitCount;

  private readonly refresh$ = new BehaviorSubject<void>(undefined);
  private readonly destroy$ = new Subject<void>();
  private stampTimer?: ReturnType<typeof setTimeout>;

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
      tap(() => this.loading = this.invoices.length === 0),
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

    forkJoin({
      stock: this.productService.health().pipe(map(() => 'up' as Health), catchError(() => of('down' as Health))),
      billing: this.invoiceService.health().pipe(map(() => 'up' as Health), catchError(() => of('down' as Health)))
    }).pipe(takeUntil(this.destroy$)).subscribe(({ stock, billing }) => {
      this.stockHealth = stock;
      this.billingHealth = billing;
      this.changeDetector.markForCheck();
    });
  }

  /** Unidades que saem do estoque quando as notas abertas forem impressas. */
  get openUnits(): number {
    return this.invoices
      .filter(invoice => invoice.status === 'Open')
      .reduce((sum, invoice) => sum + invoice.items.reduce((total, item) => total + item.quantity, 0), 0);
  }

  /** Data da impressão mais recente, para o cartão de impressas. */
  get lastPrintedAt(): string | null {
    const dates = this.invoices.map(invoice => invoice.closedAtUtc).filter((date): date is string => !!date);
    return dates.length ? dates.reduce((latest, date) => (date > latest ? date : latest)) : null;
  }

  get openCount(): number {
    return this.invoices.filter(invoice => invoice.status === 'Open').length;
  }

  get closedCount(): number {
    return this.invoices.length - this.openCount;
  }

  get visibleInvoices(): Invoice[] {
    if (this.filter === 'open') return this.invoices.filter(invoice => invoice.status === 'Open');
    if (this.filter === 'closed') return this.invoices.filter(invoice => invoice.status === 'Closed');
    return this.invoices;
  }

  get selectedProduct(): Product | undefined {
    const id = this.itemForm.controls.productId.value;
    return this.products.find(product => product.id === id);
  }

  quantityInDraft(productId: string): number {
    return this.draftItems.find(item => item.productId === productId)?.quantity ?? 0;
  }

  addItem(): void {
    if (this.itemForm.invalid) return;
    const { productId, quantity } = this.itemForm.getRawValue();
    const product = this.products.find(x => x.id === productId);
    if (!product) return;

    const existing = this.draftItems.find(x => x.productId === productId);
    const requestedQuantity = (existing?.quantity ?? 0) + quantity;
    if (requestedQuantity > product.stock) {
      this.snack.open(`${product.code} tem só ${plural(product.stock, 'unidade', 'unidades')} em estoque.`, 'Fechar', { duration: 4000 });
      return;
    }

    if (existing) {
      this.draftItems = this.draftItems.map(item => item.productId === productId ? { ...item, quantity: requestedQuantity } : item);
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
        this.snack.open(`Nota nº ${invoice.number} criada. Ela fica aberta até ser impressa.`, 'OK', { duration: 3500 });
        this.draftItems = [];
        if (this.filter === 'closed') this.filter = 'all';
        this.refresh$.next();
      },
      error: err => this.snack.open(err?.error?.detail ?? err?.error?.title ?? 'Não foi possível criar a nota.', 'Fechar', { duration: 4500 })
    });
  }

  print(invoice: Invoice): void {
    if (invoice.status !== 'Open' || this.printingId) return;
    this.printingId = invoice.id;
    const { [invoice.id]: _previous, ...others } = this.printErrors;
    this.printErrors = others;

    this.invoiceService.print(invoice.id).pipe(
      finalize(() => {
        this.printingId = null;
        this.changeDetector.markForCheck();
      }),
      takeUntil(this.destroy$)
    ).subscribe({
      next: printed => {
        this.invoices = this.invoices.map(item => item.id === printed.id ? printed : item);
        this.justClosedId = printed.id;
        clearTimeout(this.stampTimer);
        this.stampTimer = setTimeout(() => {
          this.justClosedId = null;
          this.changeDetector.markForCheck();
        }, 900);
        this.snack.open(`Nota nº ${invoice.number} impressa. O estoque foi baixado.`, 'OK', { duration: 3500 });
        this.refresh$.next();
      },
      error: err => {
        const message = err?.error?.detail ?? err?.error?.title ?? 'Não foi possível imprimir a nota.';
        this.printErrors = { ...this.printErrors, [invoice.id]: message };
        this.snack.open(`A nota nº ${invoice.number} continua aberta.`, 'Fechar', { duration: 4500 });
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
        this.snack.open(state.enabled ? 'Queda do estoque simulada. Tente imprimir uma nota aberta.' : 'Estoque de volta. A impressão funciona de novo.', 'OK', { duration: 3200 });
      },
      error: () => this.snack.open('Não foi possível alterar a simulação.', 'Fechar', { duration: 3500 })
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.stampTimer);
    this.destroy$.next();
    this.destroy$.complete();
  }
}
