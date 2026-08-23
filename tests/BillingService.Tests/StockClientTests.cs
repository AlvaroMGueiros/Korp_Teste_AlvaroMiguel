using System.Net;
using System.Text;
using BillingService.Dtos;
using BillingService.Services;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace BillingService.Tests;

public class StockClientTests
{
    [Fact]
    public async Task FindProductsReturnsAuthoritativeStockData()
    {
        var productId = Guid.NewGuid();
        using var httpClient = CreateHttpClient(HttpStatusCode.OK,
            $$"""[{"id":"{{productId}}","code":"PROD-001","description":"Teclado","stock":10}]""");
        var client = new StockClient(httpClient, NullLogger<StockClient>.Instance);

        var result = await client.FindProductsAsync([productId], CancellationToken.None);

        Assert.True(result.IsSuccess);
        var product = Assert.Single(result.Products);
        Assert.Equal("PROD-001", product.Code);
    }

    [Fact]
    public async Task ConsumePreservesBusinessFailureDetails()
    {
        using var httpClient = CreateHttpClient(HttpStatusCode.Conflict,
            """{"title":"Saldo insuficiente","detail":"O produto PROD-001 possui saldo 0."}""");
        var client = new StockClient(httpClient, NullLogger<StockClient>.Instance);
        var request = new ConsumeStockRequest("invoice:1", [new ConsumeStockItem(Guid.NewGuid(), 1)]);

        var result = await client.ConsumeAsync(request, CancellationToken.None);

        Assert.False(result.IsSuccess);
        Assert.True(result.IsBusinessFailure);
        Assert.Equal(409, result.StatusCode);
        Assert.Equal("O produto PROD-001 possui saldo 0.", result.Error);
    }

    private static HttpClient CreateHttpClient(HttpStatusCode statusCode, string content)
    {
        var handler = new StubHttpMessageHandler(new HttpResponseMessage(statusCode)
        {
            Content = new StringContent(content, Encoding.UTF8, "application/json")
        });
        return new HttpClient(handler) { BaseAddress = new Uri("http://stock-service/") };
    }

    private sealed class StubHttpMessageHandler(HttpResponseMessage response) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            Task.FromResult(response);
    }
}
