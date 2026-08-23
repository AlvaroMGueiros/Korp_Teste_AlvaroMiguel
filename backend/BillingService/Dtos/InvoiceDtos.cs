namespace BillingService.Dtos;

public record CreateInvoiceItemRequest(Guid ProductId, int Quantity);
public record CreateInvoiceRequest(IReadOnlyCollection<CreateInvoiceItemRequest> Items);
public record FindProductsRequest(IReadOnlyCollection<Guid> ProductIds);
public record StockProduct(Guid Id, string Code, string Description, int Stock);
public record ConsumeStockItem(Guid ProductId, int Quantity);
public record ConsumeStockRequest(string IdempotencyKey, IReadOnlyCollection<ConsumeStockItem> Items);
