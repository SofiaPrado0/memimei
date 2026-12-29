namespace Mimo.Api.Dados;

public sealed partial class DadosUsuario
{
    public Task SalvarRenda(string mes, int valor) =>
        Executar("""
            INSERT INTO mimo.rendas_mensais (id_usuario, mes_inicio, valor_centavos)
            VALUES (@usuario, @mes, @valor)
            ON CONFLICT (id_usuario, mes_inicio) DO UPDATE SET valor_centavos = excluded.valor_centavos
            """, ("mes", InicioDoMes(mes)), ("valor", valor));

    public Task ExcluirRenda(string mes) =>
        Executar("DELETE FROM mimo.rendas_mensais WHERE id_usuario = @usuario AND mes_inicio = @mes",
            ("mes", InicioDoMes(mes)));

    public Task SalvarDebito(DebitoAutomatico debito, string? id = null)
    {
        ConferirId(debito.Id, id);
        var sql = id is null
            ? """
              INSERT INTO mimo.debitos_automaticos (
                  id_usuario, id, descricao, id_conta, id_categoria, primeiro_vencimento,
                  total_centavos, quantidade_parcelas, parcelas_ativas
              ) VALUES (@usuario, @id, @descricao, @conta, @categoria, @inicio, @total, @quantidade, @ativas)
              """
            : """
              UPDATE mimo.debitos_automaticos SET
                  descricao = @descricao, id_conta = @conta, id_categoria = @categoria,
                  primeiro_vencimento = @inicio, total_centavos = @total,
                  quantidade_parcelas = @quantidade, parcelas_ativas = @ativas
              WHERE id_usuario = @usuario AND id = @id
              """;
        return Executar(sql, ("id", debito.Id), ("descricao", debito.Descricao.Trim()),
            ("conta", debito.IdConta), ("categoria", debito.IdCategoria),
            ("inicio", debito.PrimeiroVencimento), ("total", debito.TotalCentavos),
            ("quantidade", debito.QuantidadeParcelas), ("ativas", debito.ParcelasAtivas ?? debito.QuantidadeParcelas));
    }

    public Task ExcluirDebito(string id) =>
        Executar("DELETE FROM mimo.debitos_automaticos WHERE id_usuario = @usuario AND id = @id", ("id", id));
}
