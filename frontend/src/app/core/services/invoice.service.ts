import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CreateInvoiceRequest, Invoice } from '../models/invoice';

@Injectable({ providedIn: 'root' })
export class InvoiceService {
  private readonly api = '/billing-api/api/invoices';

  constructor(private readonly http: HttpClient) {}

  list(): Observable<Invoice[]> {
    return this.http.get<Invoice[]>(this.api);
  }

  create(request: CreateInvoiceRequest): Observable<Invoice> {
    return this.http.post<Invoice>(this.api, request);
  }

  health(): Observable<unknown> {
    return this.http.get('/billing-api/health');
  }

  print(id: string): Observable<Invoice> {
    return this.http.post<Invoice>(`${this.api}/${id}/print`, {});
  }
}
