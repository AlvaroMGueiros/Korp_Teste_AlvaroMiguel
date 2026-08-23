using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StockService.Data;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddDbContext<StockDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));
var app = builder.Build();

app.UseExceptionHandler(errorApp =>
{
    errorApp.Run(async context =>
    {
        var exception = context.Features.Get<IExceptionHandlerFeature>()?.Error;
        app.Logger.LogError(exception, "Erro não tratado no StockService.");
        context.Response.StatusCode = StatusCodes.Status500InternalServerError;
        await context.Response.WriteAsJsonAsync(new ProblemDetails
        {
            Status = 500,
            Title = "Erro interno no serviço de estoque",
            Detail = "Não foi possível concluir a operação."
        });
    });
});

app.UseSwagger();
app.UseSwaggerUI();

var failureState = new DemoFailureState();
app.MapPost("/api/demo/failure/{enabled:bool}", (bool enabled) =>
{
    failureState.Enabled = enabled;
    return Results.Ok(new { enabled });
});

app.Use(async (context, next) =>
{
    if (failureState.Enabled && context.Request.Path.StartsWithSegments("/api/products/consume"))
    {
        context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
        await context.Response.WriteAsJsonAsync(new ProblemDetails
        {
            Status = 503,
            Title = "Falha simulada no serviço de estoque",
            Detail = "Desative a simulação e tente imprimir novamente para demonstrar a recuperação."
        });
        return;
    }

    await next();
});

app.MapControllers();
app.MapGet("/health", () => Results.Ok(new { status = "healthy", service = "stock" }));

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<StockDbContext>();
    await db.Database.EnsureCreatedAsync();
}

app.Run();

sealed class DemoFailureState
{
    public bool Enabled { get; set; }
}
