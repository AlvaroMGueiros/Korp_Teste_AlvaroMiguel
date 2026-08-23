# Korp — Sistema de Emissão de Notas Fiscais

Implementação do desafio técnico usando **Angular 22 + C#/.NET 8**, organizada em dois microsserviços independentes e persistência real em PostgreSQL.

## Arquitetura

```text
Angular (porta 4200)
  ├── StockService   (.NET 8 / porta 5001) ── PostgreSQL StockDB
  └── BillingService (.NET 8 / porta 5002) ── PostgreSQL BillingDB
                  │
                  └──────── HTTP resiliente ────────> StockService
```

### Microsserviços

- **StockService**: cadastro de produtos, consulta de estoque, baixa de saldo, concorrência e idempotência.
- **BillingService**: criação sequencial de notas, itens, status Aberta/Fechada e processo de impressão.

## Requisitos implementados

- Cadastro de produtos: código, descrição e saldo.
- Cadastro de notas fiscais com vários produtos e quantidades.
- Numeração sequencial gerada no backend.
- Status inicial `Open` (Aberta).
- Botão de impressão disponível apenas para notas abertas.
- Indicador de processamento durante impressão.
- Impressão fecha a nota e reduz o saldo dos produtos.
- Persistência física em PostgreSQL.
- Dois microsserviços independentes.
- Tratamento de falha entre microsserviços com mensagem amigável no frontend.
- Retry/timeout usando o resilience handler do .NET.
- **Opcional: idempotência** na baixa de estoque com chave `invoice:{id}`.
- **Opcional: concorrência** usando transação `Serializable` e token de concorrência.
- Validação autoritativa dos produtos pelo StockService ao criar a nota.
- Contrato JSON tipado, com status `Open`/`Closed` consistente entre C# e TypeScript.
- Swagger nos dois microsserviços e testes automatizados com xUnit.
- Dependências de produção do frontend auditadas sem vulnerabilidades conhecidas.

## Como executar

Pré-requisito: Docker Desktop/Engine com Docker Compose.

```bash
docker compose up --build
```

Depois acesse:

- Frontend: http://localhost:4200
- StockService: http://localhost:5001/health
- BillingService: http://localhost:5002/health
- Swagger do StockService: http://localhost:5001/swagger
- Swagger do BillingService: http://localhost:5002/swagger

Para zerar os bancos e iniciar novamente:

```bash
docker compose down -v
docker compose up --build
```

## Fluxo sugerido para testar

1. Abra **Produtos** e cadastre, por exemplo:
   - `PROD-001` / Teclado Mecânico / saldo 10
   - `PROD-002` / Mouse Gamer / saldo 5
2. Abra **Notas**.
3. Adicione mais de um produto e crie a nota.
4. Clique em **Imprimir**.
5. Observe o spinner, a alteração de status para **Fechada** e a redução do estoque.
6. Crie outra nota aberta.
7. Ative **Falha no Estoque** no cartão de demonstração.
8. Tente imprimir. O BillingService recebe a indisponibilidade e o frontend mostra feedback sem fechar a nota.
9. Desative a falha e imprima novamente. A operação se recupera normalmente.

## Decisões importantes

### Por que C#/.NET?

Foi escolhido ASP.NET Core pela boa adequação a APIs REST e microsserviços, integração madura com Entity Framework Core/PostgreSQL e recursos de resiliência no `HttpClient`.

### Consistência entre microsserviços

A baixa no estoque recebe uma `IdempotencyKey`. Assim, se o BillingService chamar novamente o StockService após uma falha de rede, o estoque não é reduzido duas vezes. Depois da confirmação do estoque, a nota é fechada no banco de faturamento.

### Concorrência

A baixa de estoque é executada em transação com isolamento `Serializable`. Antes de alterar o saldo, todos os itens são validados. Isso protege o cenário em que duas notas tentam consumir simultaneamente a última unidade do mesmo produto.

### Tratamento de erros

Os dois serviços usam `ProblemDetails`, logs e handler global para exceções inesperadas. Falhas conhecidas (saldo insuficiente, nota já fechada, serviço indisponível) retornam códigos HTTP apropriados e mensagens próprias para a interface.

## Estrutura

```text
Korp_Teste_AlvaroMiguel/
├── backend/
│   ├── StockService/
│   └── BillingService/
├── frontend/
├── tests/
├── KorpTeste.sln
├── docker-compose.yml
├── DETALHAMENTO_TECNICO.md
└── ROTEIRO_VIDEO.md
```

## Testes e verificações

```bash
dotnet test KorpTeste.sln --configuration Release
docker compose build
```

O projeto possui testes unitários para validação/normalização de produtos e para os contratos HTTP usados na comunicação BillingService → StockService. O fluxo completo também pode ser validado pelos endpoints via Docker Compose.

## Observação

Para produção, os próximos passos seriam autenticação/autorização, migrations versionadas, tracing distribuído e mensageria/outbox. Para o escopo do desafio, a solução prioriza consistência, funcionamento, segurança de dependências e facilidade de demonstração.
