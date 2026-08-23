namespace BillingService.Models;

public enum InvoiceStatus
{
    Open = 1,
    Closed = 2
}

public class Invoice
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public int Number { get; set; }
    public InvoiceStatus Status { get; set; } = InvoiceStatus.Open;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? ClosedAtUtc { get; set; }
    public List<InvoiceItem> Items { get; set; } = [];
}
