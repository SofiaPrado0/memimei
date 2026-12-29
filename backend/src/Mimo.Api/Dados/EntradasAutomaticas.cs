namespace Mimo.Api.Dados;

public sealed partial class DadosUsuario
{
    public Task SalvarEntrada(EntradaAutomatica entrada, string? id = null)
    {
        ConferirId(entrada.Id, id);
        var sql = id is null
            ? """
              INSERT INTO mimo.entradas_automaticas (
                  id_usuario, id, descricao, id_conta, id_categoria, primeiro_recebimento,
                  valor_centavos, quantidade_meses, meses_ativos, forma_recebimento
              ) VALUES (@usuario, @id, @descricao, @conta, @categoria, @inicio, @valor, @meses, @ativos, @forma)
              """
            : """
              UPDATE mimo.entradas_automaticas SET
                  descricao = @descricao, id_conta = @conta, id_categoria = @categoria,
                  primeiro_recebimento = @inicio, valor_centavos = @valor,
                  quantidade_meses = @meses, meses_ativos = @ativos, forma_recebimento = @forma
              WHERE id_usuario = @usuario AND id = @id
              """;
        return Executar(sql, ("id", entrada.Id), ("descricao", entrada.Descricao.Trim()),
            ("conta", entrada.IdConta), ("categoria", entrada.IdCategoria),
            ("inicio", entrada.PrimeiroRecebimento), ("valor", entrada.ValorCentavos),
            ("meses", entrada.QuantidadeMeses), ("ativos", entrada.MesesAtivos ?? entrada.QuantidadeMeses),
            ("forma", entrada.FormaRecebimento));
    }

    public Task ExcluirEntrada(string id) =>
        Executar("DELETE FROM mimo.entradas_automaticas WHERE id_usuario = @usuario AND id = @id", ("id", id));
}
