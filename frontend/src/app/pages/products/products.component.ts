import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BehaviorSubject, Subject, catchError, finalize, of, switchMap, takeUntil, tap } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Product } from '../../core/models/product';
import { ProductService } from '../../core/services/product.service';

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule, MatTableModule, MatProgressSpinnerModule, MatSnackBarModule],
  templateUrl: './products.component.html',
  styleUrl: './products.component.css'
})
export class ProductsComponent implements OnInit, OnDestroy {
  readonly displayedColumns = ['code', 'description', 'stock'];
  products: Product[] = [];
  loading = true;
  saving = false;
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
    private readonly snack: MatSnackBar,
    private readonly changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.refresh$.pipe(
      tap(() => this.loading = true),
      switchMap(() => this.service.list().pipe(
        catchError(() => {
          this.snack.open('Não foi possível carregar os produtos.', 'Fechar', { duration: 3500 });
          return of([] as Product[]);
        }),
        finalize(() => {
          this.loading = false;
          this.changeDetector.markForCheck();
        })
      )),
      takeUntil(this.destroy$)
    ).subscribe(products => {
      this.products = products;
      this.changeDetector.markForCheck();
    });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving = true;
    this.service.create(this.form.getRawValue()).pipe(
      finalize(() => {
        this.saving = false;
        this.changeDetector.markForCheck();
      }),
      takeUntil(this.destroy$)
    ).subscribe({
      next: () => {
        this.snack.open('Produto cadastrado com sucesso.', 'OK', { duration: 2500 });
        this.form.reset({ code: '', description: '', stock: 0 });
        this.refresh$.next();
      },
      error: err => this.snack.open(err?.error?.detail ?? err?.error?.title ?? 'Erro ao cadastrar produto.', 'Fechar', { duration: 4000 })
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
