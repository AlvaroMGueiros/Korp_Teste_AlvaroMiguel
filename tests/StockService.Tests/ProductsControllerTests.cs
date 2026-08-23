using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using StockService.Controllers;
using StockService.Data;
using StockService.Dtos;
using Xunit;

namespace StockService.Tests;

public class ProductsControllerTests
{
    [Fact]
    public async Task CreateNormalizesCodeAndDescription()
    {
        await using var db = CreateDbContext();
        var controller = new ProductsController(db, NullLogger<ProductsController>.Instance);

        var result = await controller.Create(new CreateProductRequest(" prod-001 ", " Teclado ", 10), CancellationToken.None);

        var created = Assert.IsType<CreatedAtActionResult>(result.Result);
        var product = Assert.IsType<StockService.Models.Product>(created.Value);
        Assert.Equal("PROD-001", product.Code);
        Assert.Equal("Teclado", product.Description);
        Assert.Equal(10, product.Stock);
    }

    [Fact]
    public async Task CreateRejectsNegativeStock()
    {
        await using var db = CreateDbContext();
        var controller = new ProductsController(db, NullLogger<ProductsController>.Instance);

        var result = await controller.Create(new CreateProductRequest("PROD-001", "Teclado", -1), CancellationToken.None);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
        var problem = Assert.IsType<ProblemDetails>(badRequest.Value);
        Assert.Equal("Saldo inválido", problem.Title);
    }

    [Fact]
    public async Task CreateRejectsDuplicatedCode()
    {
        await using var db = CreateDbContext();
        var controller = new ProductsController(db, NullLogger<ProductsController>.Instance);
        await controller.Create(new CreateProductRequest("PROD-001", "Teclado", 10), CancellationToken.None);

        var result = await controller.Create(new CreateProductRequest("prod-001", "Outro teclado", 2), CancellationToken.None);

        Assert.IsType<ConflictObjectResult>(result.Result);
    }

    private static StockDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<StockDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new StockDbContext(options);
    }
}
