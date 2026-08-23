using System.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StockService.Data;
using StockService.Dtos;
using StockService.Models;

namespace StockService.Controllers;

[ApiController]
[Route("api/products")]
public class ProductsController(StockDbContext db, ILogger<ProductsController> logger) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyCollection<Product>>> GetAll(CancellationToken ct)
    {
        var products = await db.Products
            .AsNoTracking()
            .OrderBy(x => x.Description)
            .ToListAsync(ct);
        return Ok(products);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<Product>> GetById(Guid id, CancellationToken ct)
    {
        var product = await db.Products.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct);
        return product is null ? NotFound() : Ok(product);
    }

    [HttpPost]
    public async Task<ActionResult<Product>> Create(CreateProductRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Code) || string.IsNullOrWhiteSpace(request.Description))
            return BadRequest(new ProblemDetails { Title = "Dados obrigatórios", Detail = "Código e descrição são obrigatórios." });

        if (request.Stock < 0)
            return BadRequest(new ProblemDetails { Title = "Saldo inválido", Detail = "O saldo não pode ser negativo." });

        var normalizedCode = request.Code.Trim().ToUpperInvariant();
        if (await db.Products.AnyAsync(x => x.Code == normalizedCode, ct))
            return Conflict(new ProblemDetails { Title = "Código já cadastrado", Detail = "Informe um código de produto diferente." });

        var product = new Product
        {
            Code = normalizedCode,
            Description = request.Description.Trim(),
            Stock = request.Stock
        };

        db.Products.Add(product);
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(GetById), new { id = product.Id }, product);
    }

    [HttpPost("lookup")]
    public async Task<ActionResult<IReadOnlyCollection<Product>>> Find(FindProductsRequest request, CancellationToken ct)
    {
        var productIds = request.ProductIds.Distinct().ToArray();
        if (productIds.Length == 0)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Produtos obrigatórios",
                Detail = "Informe ao menos um produto para consulta."
            });
        }

        var products = await db.Products
            .AsNoTracking()
            .Where(product => productIds.Contains(product.Id))
            .ToListAsync(ct);

        if (products.Count != productIds.Length)
        {
            return NotFound(new ProblemDetails
            {
                Title = "Produto não encontrado",
                Detail = "Um ou mais produtos informados não estão cadastrados no estoque."
            });
        }

        return Ok(products);
    }

    [HttpPost("consume")]
    public async Task<IActionResult> Consume(ConsumeStockRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.IdempotencyKey))
            return BadRequest(new ProblemDetails { Title = "IdempotencyKey obrigatória" });

        if (request.Items.Count == 0 || request.Items.Any(x => x.Quantity <= 0))
            return BadRequest(new ProblemDetails { Title = "Itens inválidos" });

        if (request.Items.Select(x => x.ProductId).Distinct().Count() != request.Items.Count)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Produtos duplicados",
                Detail = "Cada produto deve aparecer apenas uma vez na operação de estoque."
            });
        }

        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        try
        {
            if (await db.StockOperations.AnyAsync(x => x.IdempotencyKey == request.IdempotencyKey, ct))
            {
                await tx.CommitAsync(ct);
                return Ok(new { duplicated = true, message = "Operação já processada anteriormente." });
            }

            var ids = request.Items.Select(x => x.ProductId).Distinct().ToArray();
            var products = await db.Products.Where(x => ids.Contains(x.Id)).ToListAsync(ct);

            if (products.Count != ids.Length)
                return NotFound(new ProblemDetails { Title = "Produto não encontrado" });

            foreach (var item in request.Items)
            {
                var product = products.Single(x => x.Id == item.ProductId);
                if (product.Stock < item.Quantity)
                {
                    return Conflict(new ProblemDetails
                    {
                        Title = "Saldo insuficiente",
                        Detail = $"O produto {product.Code} possui saldo {product.Stock}, mas foram solicitadas {item.Quantity} unidades."
                    });
                }
            }

            foreach (var item in request.Items)
            {
                var product = products.Single(x => x.Id == item.ProductId);
                product.Stock -= item.Quantity;
                product.Version++;
            }

            db.StockOperations.Add(new StockOperation { IdempotencyKey = request.IdempotencyKey });
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            return Ok(new { duplicated = false, message = "Estoque atualizado com sucesso." });
        }
        catch (DbUpdateConcurrencyException ex)
        {
            logger.LogWarning(ex, "Conflito de concorrência ao atualizar estoque.");
            await tx.RollbackAsync(ct);
            return Conflict(new ProblemDetails
            {
                Title = "Conflito de concorrência",
                Detail = "O estoque foi alterado por outra operação. Tente novamente."
            });
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Erro inesperado ao consumir estoque.");
            await tx.RollbackAsync(ct);
            throw;
        }
    }
}
