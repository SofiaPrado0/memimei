using Npgsql;

namespace Mimo.Api;

public sealed class ErroDaOperacao(int status, string mensagem) : Exception(mensagem)
{
    public int Status { get; } = status;
}

public sealed class ErrosDaApi(RequestDelegate next, ILogger<ErrosDaApi> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            context.Response.Headers.CacheControl = "no-store";
            await next(context);
        }
        catch (ErroDaOperacao erro)
        {
            await Responder(context, erro.Status, erro.Message);
        }
        catch (PostgresException erro) when (erro.SqlState.StartsWith("23") || erro.SqlState.StartsWith("22"))
        {
            var mensagem = erro.ConstraintName switch
            {
                "apelido_unico_usuario" => "Esse nome de usuário já existe.",
                "apelido_unico_por_usuario" => "Já existe um cartão com esse apelido.",
                "operacao_valida" => "Confira o tipo, a categoria, a origem e o destino.",
                "conta_de_origem" or "conta_de_destino" => "Confira as contas deste usuário e seus vínculos.",
                "categoria_do_tipo_correto" => "A categoria não corresponde ao tipo de lançamento.",
                "conta_do_debito" => "Confira a conta e os débitos automáticos vinculados a ela.",
                "categoria_do_debito" => "Escolha uma categoria de saída.",
                "total_do_debito" => "O total deve cobrir ao menos um centavo por parcela.",
                "periodo_do_debito" => "Confira as datas de vencimento das parcelas.",
                "conta_da_entrada" => "Confira a conta e as entradas automáticas vinculadas a ela.",
                "categoria_da_entrada" => "Escolha uma categoria de entrada.",
                "periodo_da_entrada" => "Confira as datas dos recebimentos.",
                _ when erro.SqlState == "23505" => "Este registro já existe.",
                _ => "Confira os valores e os vínculos informados."
            };
            await Responder(context, erro.SqlState == "23505" ? 409 : 400, mensagem);
        }
        catch (NpgsqlException erro)
        {
            logger.LogError("Falha do PostgreSQL. Código {Codigo}", erro.SqlState);
            await Responder(context, 503, "Não foi possível acessar o banco do memimei.");
        }
    }

    private static Task Responder(HttpContext context, int status, string mensagem) =>
        Results.Problem(statusCode: status, detail: mensagem).ExecuteAsync(context);
}
