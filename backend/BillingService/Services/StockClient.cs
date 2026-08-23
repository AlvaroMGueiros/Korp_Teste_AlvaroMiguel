using System.Net;
using System.Net.Http.Json;
using BillingService.Dtos;

namespace BillingService.Services;

public class StockClient(HttpClient httpClient, ILogger<StockClient> logger)
{
    public async Task<StockProductsResult> FindProductsAsync(IReadOnlyCollection<Guid> productIds, CancellationToken ct)
    {
        try
        {
            using var response = await httpClient.PostAsJsonAsync("api/products/lookup", new FindProductsRequest(productIds), ct);
            if (response.IsSuccessStatusCode)
            {
                var products = await response.Content.ReadFromJsonAsync<IReadOnlyCollection<StockProduct>>(cancellationToken: ct);
                return StockProductsResult.Success(products ?? []);
            }

            var message = await ReadErrorAsync(response, ct);
            return StockProductsResult.Failure(message, (int)response.StatusCode);
        }
        catch (Exception ex) when (IsTransientFailure(ex, ct))
        {
            logger.LogWarning(ex, "StockService indisponível durante a consulta de produtos.");
            return StockProductsResult.Failure("Serviço de estoque indisponível. Tente novamente em instantes.", 503);
        }
    }

    public async Task<StockConsumeResult> ConsumeAsync(ConsumeStockRequest request, CancellationToken ct)
    {
        try
        {
            using var response = await httpClient.PostAsJsonAsync("api/products/consume", request, ct);
            if (response.IsSuccessStatusCode)
                return StockConsumeResult.Success();

            var message = await ReadErrorAsync(response, ct);

            if (response.StatusCode == HttpStatusCode.Conflict)
                return StockConsumeResult.BusinessFailure(message, (int)response.StatusCode);

            return StockConsumeResult.ServiceFailure(message, (int)response.StatusCode);
        }
        catch (Exception ex) when (IsTransientFailure(ex, ct))
        {
            logger.LogWarning(ex, "StockService indisponível após tentativas de resiliência.");
            return StockConsumeResult.ServiceFailure("Serviço de estoque indisponível. Tente novamente em instantes.", 503);
        }
    }

    private static async Task<string> ReadErrorAsync(HttpResponseMessage response, CancellationToken ct)
    {
        var details = await response.Content.ReadFromJsonAsync<ProblemDetailsPayload>(cancellationToken: ct);
        return details?.Detail ?? details?.Title ?? "O serviço de estoque não concluiu a operação.";
    }

    private static bool IsTransientFailure(Exception exception, CancellationToken ct) =>
        exception is HttpRequestException or TimeoutException ||
        exception is OperationCanceledException && !ct.IsCancellationRequested;
}

public record StockProductsResult(bool IsSuccess, IReadOnlyCollection<StockProduct> Products, string? Error, int StatusCode)
{
    public static StockProductsResult Success(IReadOnlyCollection<StockProduct> products) => new(true, products, null, 200);
    public static StockProductsResult Failure(string error, int statusCode) => new(false, [], error, statusCode);
}

public record StockConsumeResult(bool IsSuccess, bool IsBusinessFailure, string? Error, int StatusCode)
{
    public static StockConsumeResult Success() => new(true, false, null, 200);
    public static StockConsumeResult BusinessFailure(string error, int statusCode) => new(false, true, error, statusCode);
    public static StockConsumeResult ServiceFailure(string error, int statusCode) => new(false, false, error, statusCode);
}

public record ProblemDetailsPayload(string? Title, string? Detail, int? Status);
