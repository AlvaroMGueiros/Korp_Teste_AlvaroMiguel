export interface InvoiceItem {
  id?: string;
  productId: string;
  productCode: string;
  productDescription: string;
  quantity: number;
}

export interface Invoice {
  id: string;
  number: number;
  status: 'Open' | 'Closed';
  createdAtUtc: string;
  closedAtUtc?: string | null;
  items: InvoiceItem[];
}

export interface CreateInvoiceRequest {
  items: Array<Pick<InvoiceItem, 'productId' | 'quantity'>>;
}
