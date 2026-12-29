using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Npgsql;

namespace Mimo.Api.Tests;

public partial class FluxoFinanceiroTests
{
    private const string Entradas = "/entradas-automaticas";
    private readonly EntradaAutomatica salario = new(
        "sal", "Salário", "b", "salario", new DateOnly(2099, 1, 31), 320099, 3, FormaRecebimento: "pix");

    [BancoFact]
    public async Task AgendaRecebimentosEProtegeCadaLancamentoSemAdiantarOSaldo()
    {
        await Enviar(HttpMethod.Post, Entradas, 0, salario);
        var perfil = await client.GetFromJsonAsync<JsonElement>(Url);
        Assert.Equal(1, perfil.GetProperty("entradas_automaticas").GetArrayLength());
        Assert.Equal(0, Saldo(perfil, "b"));
        var registros = perfil.GetProperty("lancamentos").EnumerateArray()
            .OrderBy(t => t.GetProperty("numero_recebimento").GetInt32()).ToArray();
        Assert.Equal(3, registros.Length);
        Assert.Equal("2099-02-28", registros[1].GetProperty("data_lancamento").GetString());
        Assert.Equal("2099-03-31", registros[2].GetProperty("data_lancamento").GetString());
        Assert.All(registros, t =>
        {
            Assert.Equal("entrada", t.GetProperty("tipo").GetString());
            Assert.Equal("pix", t.GetProperty("forma_pagamento").GetString());
            Assert.Equal("sal", t.GetProperty("id_entrada_automatica").GetString());
            Assert.Equal(320099, t.GetProperty("valor_centavos").GetInt32());
        });

        var registro = registros[0].GetProperty("id").GetString()!;
        await Enviar(HttpMethod.Delete, "/lancamentos/" + registro, 1, esperado: HttpStatusCode.NotFound);
        var avulso = new Lancamento(registro, data, "Teste", 3000, "entrada", "a", IdCategoria: "salario");
        await Enviar(HttpMethod.Put, "/lancamentos/" + registro, 1, avulso, HttpStatusCode.NotFound);
        await Enviar(HttpMethod.Delete, "/cartoes/b", 1, esperado: HttpStatusCode.BadRequest);
        await Enviar(HttpMethod.Delete, Entradas + "/sal", 0, esperado: HttpStatusCode.PreconditionFailed);
        await Enviar(HttpMethod.Post, Entradas, 1, salario, HttpStatusCode.Conflict);

        var alterada = salario with { PrimeiroRecebimento = data, ValorCentavos = 120050, IdConta = "a",
            IdCategoria = "freelance", FormaRecebimento = "dinheiro" };
        var editado = await Enviar(HttpMethod.Put, Entradas + "/sal", 1, alterada);
        Assert.Equal(370150, Saldo(editado, "a"));
        Assert.Equal(3, editado.GetProperty("lancamentos").GetArrayLength());
        var parado = await Enviar(HttpMethod.Put, Entradas + "/sal", 2, alterada with { MesesAtivos = 1 });
        Assert.Equal(130050, Saldo(parado, "a"));
        var mantido = Assert.Single(parado.GetProperty("lancamentos").EnumerateArray());
        Assert.Equal(registro, mantido.GetProperty("id").GetString());
        Assert.Equal("dinheiro", mantido.GetProperty("forma_pagamento").GetString());
        var excluido = await Enviar(HttpMethod.Delete, Entradas + "/sal", 3);
        Assert.Equal(10000, Saldo(excluido, "a"));
        Assert.Equal(0, excluido.GetProperty("lancamentos").GetArrayLength());
    }

    [BancoFact]
    public async Task UsaEntradasAutomaticasNaAusenciaDeRendaDefinidaSemSomarDuasVezes()
    {
        await Enviar(HttpMethod.Post, Entradas, 0, salario);
        await Enviar(HttpMethod.Post, "/debitos", 1, computador with { Id = "sal", TotalCentavos = 90000 });
        await Enviar(HttpMethod.Put, "/rendas/2099-02", 2, new RendaMensal(350000));
        await Enviar(HttpMethod.Put, "/rendas/2099-03", 3, new RendaMensal(0));

        await using var db = NpgsqlDataSource.Create(conexao);
        await using var comando = db.CreateCommand("""
            SELECT array_agg(p.sobra_prevista_centavos ORDER BY meses.dia)
            FROM (VALUES (date '2099-01-01'), (date '2099-02-01'), (date '2099-03-01')) meses(dia)
            CROSS JOIN LATERAL mimo.previsao_mensal(@id, meses.dia) p
            """);
        comando.Parameters.AddWithValue("id", id);
        Assert.Equal(new long[] { 310099, 340000, -10000 }, (long[])(await comando.ExecuteScalarAsync())!);
        var excluido = await Enviar(HttpMethod.Delete, Entradas + "/sal", 4);
        Assert.Equal(9, excluido.GetProperty("lancamentos").GetArrayLength());
        Assert.Equal(1, excluido.GetProperty("debitos").GetArrayLength());
    }

    [BancoFact]
    public async Task ImportaSerieUmaVezEValidaTitularidadeCategoriaPrazoEValor()
    {
        var titular = new NovoUsuario(outro, outro[..20], "happy", Cartoes: [new("extra", "Meu", "rosa")],
            EntradasAutomaticas: [salario with { IdConta = "extra" }]);
        (await client.PostAsJsonAsync("/usuarios", titular, Json)).EnsureSuccessStatusCode();
        foreach (var invalida in new[] {
            salario with { IdConta = "extra" }, salario with { IdCategoria = "compras" },
            salario with { ValorCentavos = 0 }, salario with { QuantidadeMeses = 121 },
            salario with { MesesAtivos = 4 }, salario with { FormaRecebimento = "outro" },
            salario with { PrimeiroRecebimento = new DateOnly(2199, 12, 1) }
        })
            await Enviar(HttpMethod.Post, Entradas, 0, invalida, HttpStatusCode.BadRequest);

        await Enviar(HttpMethod.Delete, Entradas + "/sal", 0, esperado: HttpStatusCode.NotFound);
        var alheio = await client.GetFromJsonAsync<JsonElement>("/usuarios/" + outro);
        Assert.Equal(3, alheio.GetProperty("lancamentos").GetArrayLength());
        var atual = await client.GetFromJsonAsync<JsonElement>(Url);
        Assert.Equal(0, atual.GetProperty("versao").GetInt32());
    }
}
