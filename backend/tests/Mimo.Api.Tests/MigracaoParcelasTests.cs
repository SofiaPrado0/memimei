using Npgsql;

namespace Mimo.Api.Tests;

public class MigracaoParcelasTests
{
    [BancoFact]
    public async Task ConverteComprasAntigasSemRelancarParcelasMesmoNaSegundaExecucao()
    {
        var caminho = Path.Combine(AppContext.BaseDirectory, "database", "001_usuarios.sql");
        var arquivo = (await File.ReadAllTextAsync(caminho)).Trim();
        Assert.StartsWith("BEGIN;", arquivo);
        Assert.EndsWith("COMMIT;", arquivo);
        var esquema = "teste_" + Guid.NewGuid().ToString("N");
        var migracao = arquivo["BEGIN;".Length..^"COMMIT;".Length].Replace("mimo", esquema);

        await using var db = new NpgsqlConnection(Environment.GetEnvironmentVariable("MIMO_TEST_CONNECTION"));
        await db.OpenAsync();
        await using var transacao = await db.BeginTransactionAsync();

        async Task Executar(string sql)
        {
            await using var comando = new NpgsqlCommand(sql, db, transacao);
            await comando.ExecuteNonQueryAsync();
        }

        await Executar($"""
            CREATE SCHEMA {esquema};
            CREATE TABLE {esquema}.usuarios (LIKE mimo.usuarios INCLUDING ALL);
            CREATE TABLE {esquema}.cartoes (LIKE mimo.cartoes INCLUDING ALL);
            CREATE TABLE {esquema}.compras_parceladas (
                id_perfil text, id text, id_cartao text, data_compra date, descricao text,
                valor_total_centavos integer, id_categoria text, quantidade_parcelas smallint,
                criado_em timestamptz DEFAULT now(), PRIMARY KEY (id_perfil, id),
                CONSTRAINT compra_parcelada_cartao FOREIGN KEY (id_perfil, id_cartao)
                    REFERENCES {esquema}.cartoes (id_usuario, id)
            );
            CREATE TABLE {esquema}.lancamentos AS
                SELECT id_usuario, id, data_lancamento, mes_referencia, descricao, valor_centavos,
                       id_categoria, tipo, forma_pagamento, id_conta, id_conta_destino, id_meta_contas,
                       criado_em, atualizado_em FROM mimo.lancamentos WITH NO DATA;
            ALTER TABLE {esquema}.lancamentos
                ALTER COLUMN id SET DEFAULT gen_random_uuid()::text,
                ADD PRIMARY KEY (id_usuario, id),
                ADD COLUMN id_compra_parcelada text,
                ADD COLUMN numero_parcela smallint,
                ADD COLUMN total_parcelas smallint,
                ADD COLUMN data_vencimento_fatura date,
                ADD CONSTRAINT dados_parcela_validos CHECK (
                    (id_compra_parcelada IS NULL AND numero_parcela IS NULL AND total_parcelas IS NULL)
                    OR (id_compra_parcelada IS NOT NULL AND total_parcelas IS NOT NULL
                        AND numero_parcela BETWEEN 1 AND total_parcelas AND data_vencimento_fatura IS NOT NULL)
                ),
                ADD CONSTRAINT parcela_da_compra FOREIGN KEY (id_usuario, id_compra_parcelada)
                    REFERENCES {esquema}.compras_parceladas (id_perfil, id) ON DELETE CASCADE;
            INSERT INTO {esquema}.usuarios (id, nome) VALUES ('u', 'Teste');
            INSERT INTO {esquema}.cartoes (id_usuario, id, nome, id_estampa) VALUES ('u', 'a', 'Roxo', 'roxinho');
            INSERT INTO {esquema}.compras_parceladas
                VALUES ('u', 'pc', 'a', '2024-01-21', 'Computador', 10001, 'compras', 2, now());
            INSERT INTO {esquema}.lancamentos (
                id_usuario, id, id_conta, descricao, valor_centavos, tipo, id_categoria, data_lancamento,
                mes_referencia, data_vencimento_fatura, id_compra_parcelada, numero_parcela, total_parcelas
            ) VALUES
                ('u','p1','a','Computador',5001,'saida','compras','2024-02-10','2024-02-01','2024-02-10','pc',1,2),
                ('u','p2','a','Computador',5000,'saida','compras','2024-03-10','2024-03-01','2024-03-10','pc',2,2),
                ('u','sal','sem_cartao','Salário',25000,'entrada','salario','2024-02-01','2024-02-01',NULL,NULL,NULL,NULL);
            """);

        await Executar(migracao);
        await Executar(migracao);
        await using var verificar = new NpgsqlCommand($"""
            SELECT (SELECT saldo_centavos FROM {esquema}.saldos_usuarios WHERE id_usuario = 'u') = 14999
                AND (SELECT count(*) FROM {esquema}.lancamentos) = 3
                AND (SELECT array_agg(id ORDER BY numero_parcela) FROM {esquema}.lancamentos
                     WHERE id_debito = 'pc') = ARRAY['p1','p2']
                AND (SELECT primeiro_vencimento = DATE '2024-02-10' AND parcelas_ativas = 2
                     FROM {esquema}.debitos_automaticos WHERE id = 'pc')
            """, db, transacao);
        Assert.Equal(true, await verificar.ExecuteScalarAsync());

        await Executar($"""
            UPDATE {esquema}.debitos_automaticos
            SET total_centavos = 12000, quantidade_parcelas = 3, parcelas_ativas = 3
            WHERE id_usuario = 'u' AND id = 'pc';
            """);
        await using var saldo = new NpgsqlCommand(
            $"SELECT saldo_centavos FROM {esquema}.saldos_usuarios WHERE id_usuario = 'u'", db, transacao);
        Assert.Equal(13000L, await saldo.ExecuteScalarAsync());
        await transacao.RollbackAsync();
    }
}
