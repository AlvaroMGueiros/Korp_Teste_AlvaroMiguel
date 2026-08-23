namespace StockService.Dtos;

public record CreateProductRequest(string Code, string Description, int Stock);
public record FindProductsRequest(IReadOnlyCollection<Guid> ProductIds);
public record ConsumeStockItem(Guid ProductId, int Quantity);
public record ConsumeStockRequest(string IdempotencyKey, IReadOnlyCollection<ConsumeStockItem> Items);
