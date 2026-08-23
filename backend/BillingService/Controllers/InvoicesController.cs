using System.Data;
using BillingService.Data;
using BillingService.Dtos;
using BillingService.Models;
using BillingService.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BillingService.Controllers;

[ApiController]
[Route("api/invoices")]
public class InvoicesController(BillingDbContext db, StockClient stockClient, ILogger<InvoicesController> logger) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyCollection<Invoice>>> GetAll(CancellationToken ct)
    {
        var invoices = await db.Invoices
            .AsNoTracking()
            .Include(x => x.Items)
            .OrderByDescending(x => x.Number)
            .ToListAsync(ct);
        return Ok(invoices);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<Invoice>> GetById(Guid id, CancellationToken ct)
    {
        var invoice = await db.Invoices.AsNoTracking().Include(x => x.Items).FirstOrDefaultAsync(x => x.Id == id, ct);
        return invoice is null ? NotFound() : Ok(invoice);
    }

    [HttpPost]
    public async Task<ActionResult<Invoice>> Create(CreateInvoiceRequest request, CancellationToken ct)
    {
        if (request.Items.Count == 0)
            return BadRequest(new ProblemDetails { Title = "A nota deve possuir ao menos um produto." });

        if (request.Items.Any(x => x.Quantity <= 0))
            return BadRequest(new ProblemDetails { Title = "Todas as quantidades devem ser maiores que zero." });

        if (request.Items.Select(x => x.ProductId).Distinct().Count() != request.Items.Count)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Produtos duplicados",
                Detail = "Cada produto deve aparecer apenas uma vez na nota fiscal."
            });
        }

        var stockResult = await stockClient.FindProductsAsync(request.Items.Select(x => x.ProductId).ToArray(), ct);
        if (!stockResult.IsSuccess)
        {
            return StatusCode(stockResult.StatusCode, new ProblemDetails
            {
                Status = stockResult.StatusCode,
                Title = stockResult.StatusCode == StatusCodes.Status404NotFound
                    ? "Produto não encontrado"
                    : "Não foi possível validar os produtos",
                Detail = stockResult.Error
            });
        }

        var productsById = stockResult.Products.ToDictionary(product => product.Id);

        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);

        var nextNumber = (await db.Invoices.MaxAsync(x => (int?)x.Number, ct) ?? 0) + 1;
        var invoice = new Invoice
        {
            Number = nextNumber,
            Status = InvoiceStatus.Open,
            Items = request.Items.Select(item => new InvoiceItem
            {
                ProductId = item.ProductId,
                ProductCode = productsById[item.ProductId].Code,
                ProductDescription = productsById[item.ProductId].Description,
                Quantity = item.Quantity
            }).ToList()
        };

        db.Invoices.Add(invoice);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return CreatedAtAction(nameof(GetById), new { id = invoice.Id }, invoice);
    }

    [HttpPost("{id:guid}/print")]
    public async Task<IActionResult> Print(Guid id, CancellationToken ct)
    {
        var invoice = await db.Invoices.Include(x => x.Items).FirstOrDefaultAsync(x => x.Id == id, ct);
        if (invoice is null)
            return NotFound();

        if (invoice.Status != InvoiceStatus.Open)
        {
            return Conflict(new ProblemDetails
            {
                Title = "Nota já fechada",
                Detail = "A impressão só é permitida para notas com status Aberta."
            });
        }

        // Pequeno atraso apenas para deixar o indicador de processamento visível na demonstração.
        await Task.Delay(700, ct);

        var request = new ConsumeStockRequest(
            $"invoice:{invoice.Id}",
            invoice.Items.Select(x => new ConsumeStockItem(x.ProductId, x.Quantity)).ToArray());

        var stockResult = await stockClient.ConsumeAsync(request, ct);
        if (!stockResult.IsSuccess)
        {
            logger.LogWarning("Falha ao imprimir nota {InvoiceId}: {Error}", id, stockResult.Error);
            return StatusCode(stockResult.StatusCode, new ProblemDetails
            {
                Status = stockResult.StatusCode,
                Title = stockResult.IsBusinessFailure ? "Não foi possível fechar a nota" : "Serviço temporariamente indisponível",
                Detail = stockResult.Error
            });
        }

        invoice.Status = InvoiceStatus.Closed;
        invoice.ClosedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        return Ok(invoice);
    }
}
