using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Npgsql;

namespace Mimo.Api.Tests;

public partial class FluxoFinanceiroTests
{
    private readonly DebitoAutomatico computador = new(
        "pc", "Computador", "a", "compras", new DateOnly(2099, 1, 31), 100000, 9);

    [BancoFact]
    public async Task CalculaPrevisaoComRendaVigenteSemDuplicarSalarioOuTransferencia()
    {
        var dia = new DateOnly(2099, 2, 15);
        await Enviar(HttpMethod.Put, "/rendas/2099-01", 0, new RendaMensal(300000));
        await Enviar(HttpMethod.Put, "/rendas/2099-03", 1, new RendaMensal(0));
        await Enviar(HttpMethod.Post, "/debitos", 2, computador with { TotalCentavos = 270000 });
        await Enviar(HttpMethod.Post, "/lancamentos", 3,
            new Lancamento("s", dia, "Salário", 300000, "entrada", "a", IdCategoria: "salario"));
        await Enviar(HttpMethod.Post, "/lancamentos", 4,
            new Lancamento("t", dia, "Transferência", 45000, "transferencia", "a", "b"));
        await Enviar(HttpMethod.Post, "/lancamentos", 5,
            new Lancamento("g", dia, "Mercado", 19000, "saida", "b", IdCategoria: "mercado"));

        await using var db = NpgsqlDataSource.Create(conexao);
        await using var comando = db.CreateCommand("""
            SELECT p.sobra_prevista_centavos, p.percentual_comprometido
            FROM (VALUES (date '2098-12-10'), (date '2099-02-15'), (date '2099-03-01')) meses(dia)
            CROSS JOIN LATERAL mimo.previsao_mensal(@id, meses.dia) p
            ORDER BY meses.dia
            """);
        comando.Parameters.AddWithValue("id", id);
        await using var resultado = await comando.ExecuteReaderAsync();
        Assert.True(await resultado.ReadAsync());
        Assert.True(resultado.IsDBNull(0));
        Assert.True(await resultado.ReadAsync());
        Assert.Equal(251000, resultado.GetInt64(0));
        Assert.Equal(10m, resultado.GetDecimal(1));
        Assert.True(await resultado.ReadAsync());
        Assert.Equal(-30000, resultado.GetInt64(0));
        Assert.True(resultado.IsDBNull(1));
    }

    [BancoFact]
    public async Task GravaRendaEParcelasExatasSemAnteciparSaidas()
    {
        await Enviar(HttpMethod.Put, "/rendas/2099-01", 0, new RendaMensal(350000));
        await Enviar(HttpMethod.Put, "/rendas/2099-04", 1, new RendaMensal(420000));
        await Enviar(HttpMethod.Post, "/debitos", 2, computador);
        var leitura = await client.GetFromJsonAsync<JsonElement>(Url);
        var rendas = leitura.GetProperty("rendas_mensais");
        Assert.Equal(350000, rendas.GetProperty("2099-01").GetInt32());
        Assert.Equal(420000, rendas.GetProperty("2099-04").GetInt32());
        Assert.Equal(10000, Saldo(leitura, "a"));
        Assert.Equal(1, leitura.GetProperty("debitos").GetArrayLength());

        var parcelas = leitura.GetProperty("lancamentos").EnumerateArray()
            .OrderBy(t => t.GetProperty("numero_parcela").GetInt32()).ToArray();
        Assert.Equal(9, parcelas.Length);
        Assert.Equal(100000, parcelas.Sum(t => t.GetProperty("valor_centavos").GetInt32()));
        Assert.Equal(11112, parcelas[0].GetProperty("valor_centavos").GetInt32());
        Assert.Equal("2099-02-28", parcelas[1].GetProperty("data_lancamento").GetString());
        Assert.Equal("2099-03-31", parcelas[2].GetProperty("data_lancamento").GetString());
        Assert.All(parcelas, p => Assert.Equal("pc", p.GetProperty("id_debito").GetString()));

        var parcela = parcelas[0].GetProperty("id").GetString();
        await Enviar(HttpMethod.Delete, "/lancamentos/" + parcela, 3, esperado: HttpStatusCode.NotFound);
        var ajustado = await Enviar(HttpMethod.Put, "/debitos/pc", 3, computador with { TotalCentavos = 180000 });
        Assert.Equal(9, ajustado.GetProperty("lancamentos").GetArrayLength());
        Assert.All(ajustado.GetProperty("lancamentos").EnumerateArray(),
            p => Assert.Equal(20000, p.GetProperty("valor_centavos").GetInt32()));
        var removido = await Enviar(HttpMethod.Delete, "/debitos/pc", 4);
        Assert.Equal(0, removido.GetProperty("lancamentos").GetArrayLength());
        var final = await Enviar(HttpMethod.Delete, "/rendas/2099-04", 5);
        Assert.False(final.GetProperty("rendas_mensais").TryGetProperty("2099-04", out _));
    }

    [BancoFact]
    public async Task ValidaVinculosEImpedeDuplicacaoOuEdicaoConcorrente()
    {
        var titular = new NovoUsuario(outro, outro[..20], "happy",
            Cartoes: [new("privado", "Outro", "rosa")]);
        (await client.PostAsJsonAsync("/usuarios", titular, Json)).EnsureSuccessStatusCode();
        foreach (var invalido in new[] {
            computador with { IdConta = "privado" }, computador with { IdCategoria = "salario" },
            computador with { TotalCentavos = 8 }, computador with { QuantidadeParcelas = 121 },
            computador with { ParcelasAtivas = 10 }, computador with { PrimeiroVencimento = new DateOnly(2199, 12, 1) }
        })
            await Enviar(HttpMethod.Post, "/debitos", 0, invalido, HttpStatusCode.BadRequest);

        await Enviar(HttpMethod.Put, "/rendas/2026-10", 0, new RendaMensal(-1), HttpStatusCode.BadRequest);
        await Enviar(HttpMethod.Post, "/debitos", 0, computador);
        await Enviar(HttpMethod.Post, "/debitos", 1, computador, HttpStatusCode.Conflict);
        await Enviar(HttpMethod.Delete, "/debitos/pc", 0, esperado: HttpStatusCode.PreconditionFailed);
        var alheio = await client.GetFromJsonAsync<JsonElement>("/usuarios/" + outro);
        Assert.Equal(0, alheio.GetProperty("debitos").GetArrayLength());
        var atual = await client.GetFromJsonAsync<JsonElement>(Url);
        Assert.Equal(9, atual.GetProperty("lancamentos").GetArrayLength());
        Assert.Equal(1, atual.GetProperty("versao").GetInt32());
    }

    [BancoFact]
    public async Task ImportaAgendaAtomicamenteECancelaSemApagarParcelasAnteriores()
    {
        var antigo = computador with { PrimeiroVencimento = new DateOnly(2024, 1, 31), IdConta = "sem_cartao" };
        var novo = new NovoUsuario(outro, outro[..20], "happy", RendasMensais: new() { ["2024-01"] = 230000 },
            Debitos: [antigo, antigo with { Id = "erro", TotalCentavos = 0 }]);
        var falha = await client.PostAsJsonAsync("/usuarios", novo, Json);
        Assert.Equal(HttpStatusCode.BadRequest, falha.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/usuarios/" + outro)).StatusCode);
        var importado = novo with { Debitos = [antigo with { ParcelasAtivas = 2 }] };
        (await client.PostAsJsonAsync("/usuarios", importado, Json)).EnsureSuccessStatusCode();
        var leitura = await client.GetFromJsonAsync<JsonElement>("/usuarios/" + outro);
        Assert.Equal(230000, leitura.GetProperty("rendas_mensais").GetProperty("2024-01").GetInt32());
        Assert.Equal(-22223, Saldo(leitura, "sem_cartao"));

        await Enviar(HttpMethod.Post, "/debitos", 0, antigo);
        var cancelado = await Enviar(HttpMethod.Put, "/debitos/pc", 1, antigo with { ParcelasAtivas = 2 });
        Assert.Equal(2, cancelado.GetProperty("lancamentos").GetArrayLength());
        Assert.Equal(5000 - 22223, Saldo(cancelado, "sem_cartao"));
    }
}
