/** Número no formato do DANFE: 9 dígitos agrupados de três em três (000.000.012). */
export function formatInvoiceNumber(value: number): string {
  return String(value).padStart(9, '0').replace(/(\d{3})(\d{3})(\d{3})/, '$1.$2.$3');
}

export function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function itemCount(items: ReadonlyArray<unknown>): string {
  return plural(items.length, 'item', 'itens');
}

export function unitCount(items: ReadonlyArray<{ quantity: number }>): string {
  const total = items.reduce((sum, item) => sum + item.quantity, 0);
  return plural(total, 'unidade', 'unidades');
}
