BEGIN;

SET LOCAL search_path = pg_catalog;
SET LOCAL lock_timeout = '8s';

CREATE SCHEMA IF NOT EXISTS mimo;

CREATE OR REPLACE FUNCTION mimo.normalizar_texto(valor text)
RETURNS text
LANGUAGE sql
IMMUTABLE STRICT PARALLEL SAFE
AS $$
    SELECT lower(
        btrim(
            regexp_replace(
                regexp_replace(normalize(valor, NFD), U&'[\0300-\036F]', '', 'g'),
                '[[:space:]]+', ' ', 'g'
            )
        )
    )
$$;

CREATE OR REPLACE FUNCTION mimo.inicio_do_mes(valor date)
RETURNS date
LANGUAGE sql
IMMUTABLE STRICT PARALLEL SAFE
AS $$
    SELECT valor - (extract(day FROM valor)::integer - 1)
$$;

CREATE TABLE IF NOT EXISTS mimo.temas (
    id text
        CONSTRAINT chave_temas PRIMARY KEY,
    nome text NOT NULL
        CONSTRAINT nome_tema_unico UNIQUE,
    ordem smallint NOT NULL
        CONSTRAINT ordem_tema_unica UNIQUE
);

CREATE TABLE IF NOT EXISTS mimo.estampas_cartao (
    id text
        CONSTRAINT chave_estampas PRIMARY KEY,
    nome text NOT NULL
        CONSTRAINT nome_estampa_unico UNIQUE,
    ordem smallint NOT NULL
        CONSTRAINT ordem_estampa_unica UNIQUE
);

CREATE TABLE IF NOT EXISTS mimo.categorias (
    id text
        CONSTRAINT chave_categorias PRIMARY KEY,
    nome text NOT NULL,
    tipo text NOT NULL
        CONSTRAINT tipo_categoria_valido CHECK (tipo IN ('entrada', 'saida')),
    ordem smallint NOT NULL,
    CONSTRAINT ordem_por_tipo_unica UNIQUE (tipo, ordem),
    CONSTRAINT nome_por_tipo_unico UNIQUE (tipo, nome),
    CONSTRAINT categoria_e_tipo_unicos UNIQUE (id, tipo)
);

INSERT INTO mimo.temas (id, nome, ordem) VALUES
    ('snoopy', 'Agenda do Snoopy', 1),
    ('hello_kitty', 'Hello Kitty', 2),
    ('happy', 'Happy', 3),
    ('homem_aranha', 'Homem-Aranha', 4),
    ('talitah_sampaio', 'Talitah Sampaio', 5)
ON CONFLICT (id) DO NOTHING;

INSERT INTO mimo.estampas_cartao (id, nome, ordem) VALUES
    ('roxinho', 'Roxinho', 1),
    ('grafite', 'Grafite', 2),
    ('laranja', 'Laranja', 3),
    ('azul', 'Azul', 4),
    ('vermelho', 'Vermelho', 5),
    ('verde', 'Verde', 6),
    ('rosa', 'Rosa', 7),
    ('prata', 'Prata', 8),
    ('marinho', 'Marinho', 9),
    ('amarelo', 'Amarelo', 10),
    ('dourado', 'Dourado', 11),
    ('vinho', 'Vinho', 12),
    ('aurora', 'Aurora', 13),
    ('lavanda', 'Lavanda', 14),
    ('turquesa', 'Turquesa', 15),
    ('jardim', 'Jardim', 16),
    ('preto', 'Preto', 17),
    ('branco', 'Branco', 18)
ON CONFLICT (id) DO NOTHING;

INSERT INTO mimo.categorias (id, nome, tipo, ordem) VALUES
    ('alimentacao', 'Alimentação', 'saida', 1),
    ('mercado', 'Mercado', 'saida', 2),
    ('transporte', 'Transporte', 'saida', 3),
    ('lazer', 'Lazer', 'saida', 4),
    ('compras', 'Compras', 'saida', 5),
    ('moradia', 'Moradia', 'saida', 6),
    ('saude', 'Saúde', 'saida', 7),
    ('estudos', 'Estudos', 'saida', 8),
    ('outras_saidas', 'Outros', 'saida', 9),
    ('salario', 'Salário', 'entrada', 1),
    ('freelance', 'Freelance', 'entrada', 2),
    ('vendas', 'Vendas', 'entrada', 3),
    ('reembolso', 'Reembolso', 'entrada', 4),
    ('beneficios', 'Benefícios', 'entrada', 5),
    ('rendimentos', 'Rendimentos', 'entrada', 6),
    ('bonus', 'Bônus', 'entrada', 7),
    ('presentes', 'Presentes', 'entrada', 8),
    ('outras_entradas', 'Outros', 'entrada', 9)
ON CONFLICT (id) DO NOTHING;

DO $migracao$
BEGIN
    IF to_regclass('mimo.profiles') IS NOT NULL OR to_regclass('mimo.transactions') IS NOT NULL THEN
        RAISE EXCEPTION 'Esquema em inglês ou duplicado. Confira a base antes da migração.';
    END IF;
    IF to_regclass('mimo.perfis') IS NULL THEN
        IF to_regclass('mimo.familias') IS NOT NULL THEN
            RAISE EXCEPTION 'Esquema incompleto. Confira a versão do banco.';
        END IF;
        RETURN;
    END IF;
    IF to_regclass('mimo.usuarios') IS NOT NULL THEN
        RAISE EXCEPTION 'Existem perfis e usuários no mesmo banco. Confira a versão do banco.';
    END IF;

    LOCK TABLE mimo.familias, mimo.perfis, mimo.cartoes, mimo.metas_economia, mimo.lancamentos
        IN ACCESS EXCLUSIVE MODE;
    IF EXISTS (SELECT 1 FROM mimo.perfis GROUP BY mimo.normalizar_texto(nome) HAVING count(*) > 1) THEN
        RAISE EXCEPTION 'Há perfis com apelidos iguais. Diferencie os nomes antes de migrar.';
    END IF;

    DROP FUNCTION IF EXISTS mimo.dados_familia(uuid, text);
    DROP FUNCTION IF EXISTS mimo.salvar_lancamento(text, jsonb);
    DROP FUNCTION IF EXISTS mimo.simular_compra(text, date, integer, date);
    DROP FUNCTION IF EXISTS mimo.orcamento(text, date, date);
    DROP VIEW IF EXISTS mimo.extrato, mimo.gastos_mensais_por_cartao,
        mimo.gastos_mensais_por_categoria, mimo.resumo_mensal;

    ALTER TABLE mimo.perfis RENAME TO usuarios;
    ALTER TABLE mimo.usuarios DROP COLUMN id_familia, ADD COLUMN versao bigint NOT NULL DEFAULT 0;
    ALTER TABLE mimo.usuarios RENAME CONSTRAINT chave_perfis TO chave_usuarios;
    ALTER TABLE mimo.usuarios RENAME CONSTRAINT tema_do_perfil TO tema_do_usuario;
    ALTER TABLE mimo.usuarios RENAME CONSTRAINT identificador_perfil_valido TO identificador_usuario_valido;
    ALTER TABLE mimo.usuarios RENAME CONSTRAINT nome_perfil_valido TO nome_usuario_valido;
    DROP TABLE mimo.familias;

    ALTER TABLE mimo.cartoes RENAME COLUMN id_perfil TO id_usuario;
    ALTER TABLE mimo.cartoes RENAME CONSTRAINT perfil_do_cartao TO usuario_do_cartao;
    ALTER INDEX mimo.apelido_unico_por_perfil RENAME TO apelido_unico_por_usuario;
    ALTER TABLE mimo.metas_economia RENAME COLUMN id_perfil TO id_usuario;
    ALTER TABLE mimo.metas_economia RENAME CONSTRAINT perfil_da_meta TO usuario_da_meta;
    ALTER TABLE mimo.lancamentos RENAME COLUMN id_perfil TO id_usuario;
    ALTER TABLE mimo.lancamentos RENAME CONSTRAINT perfil_do_lancamento TO usuario_do_lancamento;
    ALTER TABLE mimo.lancamentos RENAME CONSTRAINT meta_do_perfil_e_mes TO meta_do_usuario_e_mes;
    ALTER TABLE mimo.lancamentos DROP CONSTRAINT cartao_do_perfil,
        DROP CONSTRAINT pagamento_unico, DROP CONSTRAINT forma_recebimento_valida,
        DROP COLUMN id_pagamento, ALTER COLUMN id_categoria DROP NOT NULL,
        ADD COLUMN id_conta_destino text;
    ALTER TABLE mimo.lancamentos RENAME COLUMN id_cartao TO id_conta;
    ALTER TABLE mimo.lancamentos DISABLE TRIGGER atualizar_data_alteracao;
    UPDATE mimo.lancamentos SET id_conta = 'sem_cartao' WHERE id_conta IS NULL;
    ALTER TABLE mimo.lancamentos ENABLE TRIGGER atualizar_data_alteracao;
    ALTER TABLE mimo.lancamentos ALTER COLUMN id_conta SET NOT NULL,
        ALTER COLUMN id_conta SET DEFAULT 'sem_cartao';
    DROP INDEX mimo.lancamentos_por_cartao;
END;
$migracao$;

CREATE TABLE IF NOT EXISTS mimo.usuarios (
    id text
        CONSTRAINT chave_usuarios PRIMARY KEY DEFAULT gen_random_uuid()::text,
    versao bigint NOT NULL DEFAULT 0,
    nome text NOT NULL,
    id_tema text NOT NULL DEFAULT 'hello_kitty'
        CONSTRAINT tema_do_usuario REFERENCES mimo.temas (id),
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT identificador_usuario_valido CHECK (id ~ '^[a-zA-Z0-9_-]{1,80}$'),
    CONSTRAINT nome_usuario_valido CHECK (length(nome) <= 28 AND mimo.normalizar_texto(nome) <> '')
);


CREATE UNIQUE INDEX IF NOT EXISTS apelido_unico_usuario ON mimo.usuarios (mimo.normalizar_texto(nome));

CREATE TABLE IF NOT EXISTS mimo.cartoes (
    id_usuario text NOT NULL
        CONSTRAINT usuario_do_cartao REFERENCES mimo.usuarios (id) ON DELETE CASCADE,
    id text NOT NULL DEFAULT gen_random_uuid()::text,
    nome text NOT NULL,
    id_estampa text NOT NULL
        CONSTRAINT estampa_do_cartao REFERENCES mimo.estampas_cartao (id),
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT chave_cartoes PRIMARY KEY (id_usuario, id),
    CONSTRAINT identificador_cartao_valido CHECK (id ~ '^[a-zA-Z0-9_-]{1,80}$' AND id NOT IN ('pix', 'dinheiro', 'sem_cartao')),
    CONSTRAINT apelido_cartao_valido CHECK (length(nome) <= 22 AND mimo.normalizar_texto(nome) <> ''),
    CONSTRAINT cartao_apenas_apelido CHECK (length(regexp_replace(nome, '[^0-9]', '', 'g')) < 7)
);

CREATE UNIQUE INDEX IF NOT EXISTS apelido_unico_por_usuario
    ON mimo.cartoes (id_usuario, mimo.normalizar_texto(nome));

CREATE TABLE IF NOT EXISTS mimo.contas (
    id_usuario text NOT NULL REFERENCES mimo.usuarios (id) ON DELETE CASCADE,
    id text NOT NULL,
    id_cartao text,
    saldo_inicial_centavos integer NOT NULL DEFAULT 0 CHECK (saldo_inicial_centavos BETWEEN 0 AND 999999999),
    CONSTRAINT chave_contas PRIMARY KEY (id_usuario, id),
    CONSTRAINT conta_do_cartao FOREIGN KEY (id_usuario, id_cartao)
        REFERENCES mimo.cartoes (id_usuario, id) ON DELETE CASCADE,
    CONSTRAINT conta_valida CHECK (id = coalesce(id_cartao, 'sem_cartao'))
);

CREATE OR REPLACE FUNCTION mimo.criar_conta()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_TABLE_NAME = 'usuarios' THEN
        INSERT INTO mimo.contas (id_usuario, id) VALUES (NEW.id, 'sem_cartao');
    ELSE
        INSERT INTO mimo.contas (id_usuario, id, id_cartao) VALUES (NEW.id_usuario, NEW.id, NEW.id);
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER criar_conta AFTER INSERT ON mimo.usuarios
    FOR EACH ROW EXECUTE FUNCTION mimo.criar_conta();
CREATE OR REPLACE TRIGGER criar_conta AFTER INSERT ON mimo.cartoes
    FOR EACH ROW EXECUTE FUNCTION mimo.criar_conta();

INSERT INTO mimo.contas (id_usuario, id)
SELECT id, 'sem_cartao' FROM mimo.usuarios ON CONFLICT DO NOTHING;
INSERT INTO mimo.contas (id_usuario, id, id_cartao)
SELECT id_usuario, id, id FROM mimo.cartoes ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS mimo.metas_economia (
    id_usuario text NOT NULL
        CONSTRAINT usuario_da_meta REFERENCES mimo.usuarios (id) ON DELETE CASCADE,
    id text NOT NULL DEFAULT gen_random_uuid()::text,
    mes_referencia date NOT NULL,
    nome text NOT NULL DEFAULT '',
    meta_centavos integer NOT NULL
        CONSTRAINT valor_meta_valido CHECK (meta_centavos BETWEEN 1 AND 999999999),
    reserva_contas_centavos bigint NOT NULL DEFAULT 0
        CONSTRAINT reserva_contas_valida CHECK (reserva_contas_centavos BETWEEN 0 AND 9007199254740991),
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT chave_metas PRIMARY KEY (id_usuario, id),
    CONSTRAINT uma_meta_por_mes UNIQUE (id_usuario, mes_referencia),
    CONSTRAINT meta_e_mes_unicos UNIQUE (id_usuario, id, mes_referencia),
    CONSTRAINT identificador_meta_valido CHECK (id ~ '^[a-zA-Z0-9_-]{1,80}$'),
    CONSTRAINT nome_meta_valido CHECK (length(nome) <= 32),
    CONSTRAINT periodo_meta_valido CHECK (mes_referencia BETWEEN DATE '1900-01-01' AND DATE '2199-12-01'),
    CONSTRAINT meta_no_inicio_do_mes CHECK (mes_referencia = mimo.inicio_do_mes(mes_referencia))
);

CREATE TABLE IF NOT EXISTS mimo.rendas_mensais (
    id_usuario text NOT NULL REFERENCES mimo.usuarios (id) ON DELETE CASCADE,
    mes_inicio date NOT NULL,
    valor_centavos integer NOT NULL CHECK (valor_centavos BETWEEN 0 AND 999999999),
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (id_usuario, mes_inicio),
    CHECK (mes_inicio = mimo.inicio_do_mes(mes_inicio)
        AND mes_inicio BETWEEN DATE '1900-01-01' AND DATE '2199-12-01')
);

CREATE TABLE IF NOT EXISTS mimo.debitos_automaticos (
    id_usuario text NOT NULL REFERENCES mimo.usuarios (id) ON DELETE CASCADE,
    id text NOT NULL DEFAULT gen_random_uuid()::text CHECK (id ~ '^[a-zA-Z0-9_-]{1,80}$'),
    descricao text NOT NULL CHECK (length(descricao) <= 60 AND mimo.normalizar_texto(descricao) <> ''),
    id_conta text NOT NULL,
    id_categoria text NOT NULL,
    tipo text GENERATED ALWAYS AS ('saida'::text) STORED,
    primeiro_vencimento date NOT NULL,
    total_centavos integer NOT NULL,
    quantidade_parcelas integer NOT NULL CHECK (quantidade_parcelas BETWEEN 1 AND 120),
    parcelas_ativas integer NOT NULL CHECK (parcelas_ativas BETWEEN 1 AND quantidade_parcelas),
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (id_usuario, id),
    CONSTRAINT conta_do_debito FOREIGN KEY (id_usuario, id_conta) REFERENCES mimo.contas (id_usuario, id),
    CONSTRAINT categoria_do_debito FOREIGN KEY (id_categoria, tipo) REFERENCES mimo.categorias (id, tipo),
    CONSTRAINT total_do_debito CHECK (total_centavos BETWEEN quantidade_parcelas AND 999999999),
    CONSTRAINT periodo_do_debito CHECK (primeiro_vencimento >= DATE '1900-01-01'
        AND primeiro_vencimento + (quantidade_parcelas - 1) * interval '1 month' < DATE '2200-01-01')
);

CREATE INDEX IF NOT EXISTS debitos_por_conta ON mimo.debitos_automaticos (id_usuario, id_conta);

CREATE TABLE IF NOT EXISTS mimo.entradas_automaticas (
    id_usuario text NOT NULL REFERENCES mimo.usuarios (id) ON DELETE CASCADE,
    id text NOT NULL DEFAULT gen_random_uuid()::text CHECK (id ~ '^[a-zA-Z0-9_-]{1,80}$'),
    descricao text NOT NULL CHECK (length(descricao) <= 60 AND mimo.normalizar_texto(descricao) <> ''),
    id_conta text NOT NULL,
    id_categoria text NOT NULL,
    tipo text GENERATED ALWAYS AS ('entrada'::text) STORED,
    forma_recebimento text CHECK (forma_recebimento IN ('pix', 'dinheiro')),
    primeiro_recebimento date NOT NULL,
    valor_centavos integer NOT NULL CHECK (valor_centavos BETWEEN 1 AND 999999999),
    quantidade_meses integer NOT NULL CHECK (quantidade_meses BETWEEN 1 AND 120),
    meses_ativos integer NOT NULL CHECK (meses_ativos BETWEEN 1 AND quantidade_meses),
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (id_usuario, id),
    CONSTRAINT conta_da_entrada FOREIGN KEY (id_usuario, id_conta) REFERENCES mimo.contas (id_usuario, id),
    CONSTRAINT categoria_da_entrada FOREIGN KEY (id_categoria, tipo) REFERENCES mimo.categorias (id, tipo),
    CONSTRAINT periodo_da_entrada CHECK (primeiro_recebimento >= DATE '1900-01-01'
        AND primeiro_recebimento + (quantidade_meses - 1) * interval '1 month' < DATE '2200-01-01')
);

CREATE INDEX IF NOT EXISTS entradas_por_conta ON mimo.entradas_automaticas (id_usuario, id_conta);

CREATE TABLE IF NOT EXISTS mimo.lancamentos (
    id_usuario text NOT NULL
        CONSTRAINT usuario_do_lancamento REFERENCES mimo.usuarios (id) ON DELETE CASCADE,
    id text NOT NULL DEFAULT gen_random_uuid()::text,
    data_lancamento date NOT NULL,
    mes_referencia date NOT NULL
        CONSTRAINT mes_corresponde_a_data CHECK (mes_referencia = mimo.inicio_do_mes(data_lancamento)),
    descricao text NOT NULL,
    valor_centavos integer NOT NULL
        CONSTRAINT valor_lancamento_valido CHECK (valor_centavos BETWEEN 1 AND 999999999),
    id_categoria text,
    tipo text NOT NULL,
    forma_pagamento text
        CONSTRAINT forma_pagamento_valida CHECK (forma_pagamento IN ('pix', 'dinheiro')),
    id_conta text NOT NULL DEFAULT 'sem_cartao',
    id_conta_destino text,
    id_meta_contas text,
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT chave_lancamentos PRIMARY KEY (id_usuario, id),
    CONSTRAINT identificador_lancamento_valido CHECK (id ~ '^[a-zA-Z0-9_-]{1,80}$'),
    CONSTRAINT data_lancamento_valida CHECK (data_lancamento BETWEEN DATE '1900-01-01' AND DATE '2199-12-31'),
    CONSTRAINT descricao_lancamento_valida CHECK (length(descricao) <= 60 AND mimo.normalizar_texto(descricao) <> ''),
    CONSTRAINT categoria_do_tipo_correto FOREIGN KEY (id_categoria, tipo)
        REFERENCES mimo.categorias (id, tipo),
    CONSTRAINT meta_do_usuario_e_mes FOREIGN KEY (id_usuario, id_meta_contas, mes_referencia)
        REFERENCES mimo.metas_economia (id_usuario, id, mes_referencia)
        ON DELETE SET NULL (id_meta_contas)
);

DO $parcelas$
BEGIN
    IF NOT EXISTS (
        SELECT FROM pg_constraint
        WHERE conrelid = 'mimo.lancamentos'::regclass AND conname = 'parcela_da_compra'
    ) THEN
        RETURN;
    END IF;

    LOCK TABLE mimo.compras_parceladas, mimo.lancamentos IN ACCESS EXCLUSIVE MODE;
    IF EXISTS (
        SELECT FROM mimo.compras_parceladas c
        LEFT JOIN mimo.lancamentos l
            ON l.id_usuario = c.id_perfil AND l.id_compra_parcelada = c.id
        GROUP BY c.id_perfil, c.id
        HAVING count(l.id) <> c.quantidade_parcelas
            OR sum(l.valor_centavos) <> c.valor_total_centavos
            OR bool_or(l.total_parcelas <> c.quantidade_parcelas OR l.id_conta <> c.id_cartao
                OR l.id_categoria <> c.id_categoria OR l.data_lancamento <> l.data_vencimento_fatura)
    ) THEN
        RAISE EXCEPTION 'Há compras antigas com parcelas incompletas ou divergentes. Confira os lançamentos antes de migrar.';
    END IF;

    DROP TRIGGER IF EXISTS agendar_parcelas ON mimo.debitos_automaticos;
    INSERT INTO mimo.debitos_automaticos (
        id_usuario, id, descricao, id_conta, id_categoria, primeiro_vencimento,
        total_centavos, quantidade_parcelas, parcelas_ativas, criado_em, atualizado_em
    )
    SELECT c.id_perfil, c.id, c.descricao, c.id_cartao, c.id_categoria, l.data_lancamento,
           c.valor_total_centavos, c.quantidade_parcelas, c.quantidade_parcelas, c.criado_em, c.criado_em
    FROM mimo.compras_parceladas c
    JOIN mimo.lancamentos l ON l.id_usuario = c.id_perfil AND l.id_compra_parcelada = c.id
    WHERE l.numero_parcela = 1;

    ALTER TABLE mimo.lancamentos DROP CONSTRAINT dados_parcela_validos, DROP CONSTRAINT parcela_da_compra;
    DROP INDEX IF EXISTS mimo.parcela_unica_por_compra;
    ALTER TABLE mimo.lancamentos RENAME COLUMN id_compra_parcelada TO id_debito;
    ALTER TABLE mimo.lancamentos RENAME COLUMN total_parcelas TO total_parcelas_original;
    ALTER TABLE mimo.compras_parceladas DROP CONSTRAINT compra_parcelada_cartao;
    ALTER TABLE mimo.compras_parceladas RENAME TO compras_parceladas_legado;
END;
$parcelas$;

DO $integridade$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid = 'mimo.lancamentos'::regclass AND conname = 'debito_da_parcela') THEN
        DROP VIEW IF EXISTS mimo.extrato;
        ALTER TABLE mimo.lancamentos
            ADD COLUMN IF NOT EXISTS id_debito text,
            ADD COLUMN IF NOT EXISTS numero_parcela integer,
            ADD CONSTRAINT debito_da_parcela FOREIGN KEY (id_usuario, id_debito)
                REFERENCES mimo.debitos_automaticos (id_usuario, id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid = 'mimo.lancamentos'::regclass AND conname = 'parcela_unica') THEN
        ALTER TABLE mimo.lancamentos
            ADD CONSTRAINT parcela_unica UNIQUE (id_usuario, id_debito, numero_parcela);
    END IF;

    IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid = 'mimo.lancamentos'::regclass AND conname = 'parcela_valida') THEN
        ALTER TABLE mimo.lancamentos
            ADD CONSTRAINT parcela_valida CHECK (
                (id_debito IS NULL AND numero_parcela IS NULL) OR
                (id_debito IS NOT NULL AND numero_parcela IS NOT NULL AND numero_parcela BETWEEN 1 AND 120
                    AND tipo = 'saida' AND forma_pagamento IS NULL AND id_meta_contas IS NULL)
            );
    END IF;

    IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid = 'mimo.lancamentos'::regclass AND conname = 'entrada_do_recebimento') THEN
        DROP VIEW IF EXISTS mimo.extrato;
        DROP FUNCTION IF EXISTS mimo.previsao_mensal(text, date);
        ALTER TABLE mimo.lancamentos
            ADD COLUMN IF NOT EXISTS id_entrada_automatica text,
            ADD COLUMN IF NOT EXISTS numero_recebimento integer,
            ADD CONSTRAINT entrada_do_recebimento FOREIGN KEY (id_usuario, id_entrada_automatica)
                REFERENCES mimo.entradas_automaticas (id_usuario, id) ON DELETE CASCADE,
            ADD CONSTRAINT recebimento_unico UNIQUE (id_usuario, id_entrada_automatica, numero_recebimento),
            ADD CONSTRAINT recebimento_valido CHECK (
                (id_entrada_automatica IS NULL AND numero_recebimento IS NULL) OR
                (id_entrada_automatica IS NOT NULL AND numero_recebimento IS NOT NULL
                    AND numero_recebimento BETWEEN 1 AND 120 AND tipo = 'entrada' AND id_debito IS NULL)
            );
    END IF;

    IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid = 'mimo.lancamentos'::regclass AND conname = 'operacao_valida') THEN
        ALTER TABLE mimo.lancamentos
            ADD CONSTRAINT conta_de_origem FOREIGN KEY (id_usuario, id_conta)
                REFERENCES mimo.contas (id_usuario, id),
            ADD CONSTRAINT conta_de_destino FOREIGN KEY (id_usuario, id_conta_destino)
                REFERENCES mimo.contas (id_usuario, id),
            ADD CONSTRAINT operacao_valida CHECK (
                (tipo IN ('entrada', 'saida') AND id_categoria IS NOT NULL
                    AND id_conta_destino IS NULL AND (tipo = 'saida' OR id_meta_contas IS NULL))
                OR (tipo = 'transferencia' AND id_conta_destino IS NOT NULL
                    AND id_conta <> id_conta_destino AND id_categoria IS NULL
                    AND id_meta_contas IS NULL AND forma_pagamento IS NULL)
            );
    END IF;
END;
$integridade$;

CREATE INDEX IF NOT EXISTS lancamentos_por_data
    ON mimo.lancamentos (id_usuario, data_lancamento DESC, criado_em DESC);

CREATE INDEX IF NOT EXISTS lancamentos_por_categoria
    ON mimo.lancamentos (id_usuario, mes_referencia, id_categoria);

CREATE INDEX IF NOT EXISTS lancamentos_por_conta
    ON mimo.lancamentos (id_usuario, id_conta, mes_referencia);
CREATE INDEX IF NOT EXISTS lancamentos_por_destino
    ON mimo.lancamentos (id_usuario, id_conta_destino, mes_referencia)
    WHERE id_conta_destino IS NOT NULL;

CREATE INDEX IF NOT EXISTS lancamentos_por_meta
    ON mimo.lancamentos (id_usuario, id_meta_contas, mes_referencia)
    WHERE id_meta_contas IS NOT NULL;

CREATE OR REPLACE FUNCTION mimo.definir_mes_lancamento()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.mes_referencia := mimo.inicio_do_mes(NEW.data_lancamento);
    RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER preencher_mes BEFORE INSERT OR UPDATE OF data_lancamento ON mimo.lancamentos
    FOR EACH ROW EXECUTE FUNCTION mimo.definir_mes_lancamento();

CREATE OR REPLACE FUNCTION mimo.registrar_atualizacao()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.atualizado_em := clock_timestamp();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER atualizar_data_alteracao BEFORE UPDATE ON mimo.usuarios
    FOR EACH ROW EXECUTE FUNCTION mimo.registrar_atualizacao();

CREATE OR REPLACE TRIGGER atualizar_data_alteracao BEFORE UPDATE ON mimo.cartoes
    FOR EACH ROW EXECUTE FUNCTION mimo.registrar_atualizacao();

CREATE OR REPLACE TRIGGER atualizar_data_alteracao BEFORE UPDATE ON mimo.metas_economia
    FOR EACH ROW EXECUTE FUNCTION mimo.registrar_atualizacao();

CREATE OR REPLACE TRIGGER atualizar_data_alteracao BEFORE UPDATE ON mimo.lancamentos
    FOR EACH ROW EXECUTE FUNCTION mimo.registrar_atualizacao();

CREATE OR REPLACE TRIGGER atualizar_data_alteracao BEFORE UPDATE ON mimo.rendas_mensais
    FOR EACH ROW EXECUTE FUNCTION mimo.registrar_atualizacao();

CREATE OR REPLACE TRIGGER atualizar_data_alteracao BEFORE UPDATE ON mimo.debitos_automaticos
    FOR EACH ROW EXECUTE FUNCTION mimo.registrar_atualizacao();

CREATE OR REPLACE TRIGGER atualizar_data_alteracao BEFORE UPDATE ON mimo.entradas_automaticas
    FOR EACH ROW EXECUTE FUNCTION mimo.registrar_atualizacao();

CREATE OR REPLACE FUNCTION mimo.agendar_recebimentos()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    DELETE FROM mimo.lancamentos
    WHERE id_usuario = NEW.id_usuario AND id_entrada_automatica = NEW.id
        AND numero_recebimento > NEW.meses_ativos;

    INSERT INTO mimo.lancamentos AS atual (
        id_usuario, id_entrada_automatica, numero_recebimento, data_lancamento, descricao,
        valor_centavos, tipo, id_conta, id_categoria, forma_pagamento
    )
    SELECT NEW.id_usuario, NEW.id, n, (NEW.primeiro_recebimento + (n - 1) * interval '1 month')::date,
           NEW.descricao, NEW.valor_centavos, 'entrada', NEW.id_conta, NEW.id_categoria, NEW.forma_recebimento
    FROM generate_series(1, NEW.meses_ativos) AS recebimentos(n)
    ON CONFLICT ON CONSTRAINT recebimento_unico DO UPDATE
    SET data_lancamento = excluded.data_lancamento, descricao = excluded.descricao,
        valor_centavos = excluded.valor_centavos, id_conta = excluded.id_conta,
        id_categoria = excluded.id_categoria, forma_pagamento = excluded.forma_pagamento
    WHERE (atual.data_lancamento, atual.descricao, atual.valor_centavos,
           atual.id_conta, atual.id_categoria, atual.forma_pagamento)
        IS DISTINCT FROM (excluded.data_lancamento, excluded.descricao, excluded.valor_centavos,
                          excluded.id_conta, excluded.id_categoria, excluded.forma_pagamento);
    RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER agendar_recebimentos AFTER INSERT OR UPDATE ON mimo.entradas_automaticas
    FOR EACH ROW EXECUTE FUNCTION mimo.agendar_recebimentos();

CREATE OR REPLACE FUNCTION mimo.agendar_parcelas()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    DELETE FROM mimo.lancamentos
    WHERE id_usuario = NEW.id_usuario AND id_debito = NEW.id AND numero_parcela > NEW.parcelas_ativas;

    INSERT INTO mimo.lancamentos AS atual (
        id_usuario, id_debito, numero_parcela, data_lancamento, descricao,
        valor_centavos, tipo, id_conta, id_categoria
    )
    SELECT NEW.id_usuario, NEW.id, n, (NEW.primeiro_vencimento + (n - 1) * interval '1 month')::date,
        NEW.descricao, NEW.total_centavos / NEW.quantidade_parcelas
            + CASE WHEN n <= NEW.total_centavos % NEW.quantidade_parcelas THEN 1 ELSE 0 END,
        'saida', NEW.id_conta, NEW.id_categoria
    FROM generate_series(1, NEW.parcelas_ativas) AS parcelas(n)
    ON CONFLICT ON CONSTRAINT parcela_unica DO UPDATE
    SET data_lancamento = excluded.data_lancamento, descricao = excluded.descricao,
        valor_centavos = excluded.valor_centavos, id_conta = excluded.id_conta,
        id_categoria = excluded.id_categoria
    WHERE (atual.data_lancamento, atual.descricao, atual.valor_centavos, atual.id_conta, atual.id_categoria)
        IS DISTINCT FROM (excluded.data_lancamento, excluded.descricao, excluded.valor_centavos,
                          excluded.id_conta, excluded.id_categoria);
    RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER agendar_parcelas AFTER INSERT OR UPDATE ON mimo.debitos_automaticos
    FOR EACH ROW EXECUTE FUNCTION mimo.agendar_parcelas();

CREATE OR REPLACE VIEW mimo.movimentos AS
SELECT id_usuario, id AS id_lancamento, data_lancamento, id_conta,
       CASE WHEN tipo = 'entrada' THEN valor_centavos ELSE -valor_centavos END AS valor_centavos
FROM mimo.lancamentos
UNION ALL
SELECT id_usuario, id, data_lancamento, id_conta_destino, valor_centavos
FROM mimo.lancamentos WHERE tipo = 'transferencia';

CREATE OR REPLACE VIEW mimo.saldos_contas AS
SELECT c.id_usuario, c.id AS id_conta, c.id_cartao, c.saldo_inicial_centavos,
       c.saldo_inicial_centavos + coalesce(sum(m.valor_centavos), 0) AS saldo_centavos
FROM mimo.contas c
LEFT JOIN mimo.movimentos m ON m.id_usuario = c.id_usuario AND m.id_conta = c.id
    AND m.data_lancamento <= current_date
GROUP BY c.id_usuario, c.id;

CREATE OR REPLACE VIEW mimo.saldos_usuarios AS
SELECT id_usuario, sum(saldo_centavos)::bigint AS saldo_centavos
FROM mimo.saldos_contas GROUP BY id_usuario;

CREATE OR REPLACE VIEW mimo.extrato AS
SELECT t.*, coalesce(c.nome, 'Transferência') AS nome_categoria,
       coalesce(o.nome, 'Sem cartão') AS nome_conta,
       CASE WHEN t.tipo = 'transferencia' THEN coalesce(d.nome, 'Sem cartão') END AS nome_destino,
       CASE t.tipo WHEN 'entrada' THEN t.valor_centavos WHEN 'saida' THEN -t.valor_centavos
            ELSE 0 END AS valor_com_sinal_centavos,
       mimo.normalizar_texto(concat_ws(' ', t.descricao, c.nome, o.nome, d.nome, t.forma_pagamento, t.tipo)) AS texto_busca
FROM mimo.lancamentos t
LEFT JOIN mimo.categorias c ON c.id = t.id_categoria
LEFT JOIN mimo.cartoes o ON o.id_usuario = t.id_usuario AND o.id = t.id_conta
LEFT JOIN mimo.cartoes d ON d.id_usuario = t.id_usuario AND d.id = t.id_conta_destino;

CREATE OR REPLACE VIEW mimo.resumo_mensal AS
WITH totais AS (
    SELECT
        id_usuario,
        mes_referencia,
        coalesce(sum(valor_centavos) FILTER (WHERE tipo = 'entrada'), 0) AS entradas_centavos,
        coalesce(sum(valor_centavos) FILTER (WHERE tipo = 'saida'), 0) AS saidas_centavos
    FROM mimo.lancamentos
    GROUP BY id_usuario, mes_referencia
)
SELECT
    id_usuario,
    mes_referencia,
    coalesce(t.entradas_centavos, 0) AS entradas_centavos,
    coalesce(t.saidas_centavos, 0) AS saidas_centavos,
    coalesce(t.entradas_centavos - t.saidas_centavos, 0) AS saldo_centavos,
    p.id AS id_meta,
    coalesce(p.meta_centavos, 0) AS meta_centavos
FROM totais t
FULL JOIN mimo.metas_economia p USING (id_usuario, mes_referencia);

CREATE OR REPLACE FUNCTION mimo.previsao_mensal(p_id_usuario text, p_mes date)
RETURNS TABLE (
    renda_centavos bigint,
    debitos_centavos bigint,
    outras_saidas_centavos bigint,
    apos_debitos_centavos bigint,
    sobra_prevista_centavos bigint,
    percentual_comprometido numeric
)
LANGUAGE sql STABLE STRICT
AS $$
    WITH movimentos AS (
        SELECT coalesce(sum(valor_centavos) FILTER (WHERE id_debito IS NOT NULL), 0) AS debitos,
               coalesce(sum(valor_centavos) FILTER (WHERE tipo = 'saida' AND id_debito IS NULL), 0) AS outras,
               sum(valor_centavos) FILTER (WHERE id_entrada_automatica IS NOT NULL) AS recebimentos
        FROM mimo.lancamentos
        WHERE id_usuario = p_id_usuario AND mes_referencia = mimo.inicio_do_mes(p_mes)
    ), renda AS (
        SELECT debitos, outras, coalesce((
            SELECT valor_centavos FROM mimo.rendas_mensais
            WHERE id_usuario = p_id_usuario AND mes_inicio <= p_mes
            ORDER BY mes_inicio DESC LIMIT 1
        ), recebimentos) AS valor
        FROM movimentos
    )
    SELECT valor, debitos, outras, valor - debitos, valor - debitos - outras,
           round(100.0 * debitos / nullif(valor, 0), 1)
    FROM renda
    WHERE EXISTS (SELECT FROM mimo.usuarios WHERE id = p_id_usuario)
$$;

CREATE OR REPLACE VIEW mimo.gastos_mensais_por_categoria AS
WITH gastos AS (
    SELECT id_usuario, mes_referencia, id_categoria, sum(valor_centavos) AS valor_centavos
    FROM mimo.lancamentos
    WHERE tipo = 'saida'
    GROUP BY id_usuario, mes_referencia, id_categoria
)
SELECT
    s.id_usuario,
    s.mes_referencia,
    s.id_categoria,
    c.nome AS nome_categoria,
    s.valor_centavos,
    round(100.0 * s.valor_centavos / sum(s.valor_centavos) OVER (
        PARTITION BY s.id_usuario, s.mes_referencia
    ), 1) AS percentual
FROM gastos s
JOIN mimo.categorias c ON c.id = s.id_categoria;

CREATE OR REPLACE VIEW mimo.gastos_mensais_por_cartao AS
WITH gastos AS (
    SELECT
        id_usuario,
        mes_referencia,
        id_conta AS id_cartao,
        count(*) AS compras,
        sum(valor_centavos) AS valor_centavos
    FROM mimo.lancamentos
    WHERE tipo = 'saida' AND id_conta <> 'sem_cartao'
    GROUP BY id_usuario, mes_referencia, id_conta
)
SELECT
    m.id_usuario,
    m.mes_referencia,
    c.id AS id_cartao,
    c.nome AS nome_cartao,
    c.id_estampa,
    coalesce(s.compras, 0) AS compras,
    coalesce(s.valor_centavos, 0) AS valor_centavos
FROM mimo.resumo_mensal m
JOIN mimo.cartoes c ON c.id_usuario = m.id_usuario
LEFT JOIN gastos s
    ON s.id_usuario = m.id_usuario
    AND s.mes_referencia = m.mes_referencia
    AND s.id_cartao = c.id;

CREATE OR REPLACE FUNCTION mimo.orcamento(
    p_id_usuario text,
    p_mes date,
    p_hoje date DEFAULT current_date
)
RETURNS TABLE (
    id_usuario text,
    mes_referencia date,
    id_meta text,
    entradas_centavos bigint,
    entradas_futuras_centavos bigint,
    gastos_centavos bigint,
    meta_centavos integer,
    reserva_contas_centavos bigint,
    contas_pagas_centavos bigint,
    contas_pendentes_centavos bigint,
    disponivel_centavos bigint,
    livre_centavos bigint,
    dias_restantes integer,
    sugestao_diaria_centavos bigint,
    gasto_hoje_centavos bigint,
    restante_hoje_centavos bigint,
    proporcao_utilizada numeric
)
LANGUAGE sql
STABLE STRICT
AS $$
    WITH periodo AS (
        SELECT
            mimo.inicio_do_mes(p_mes) AS primeiro_dia,
            (mimo.inicio_do_mes(p_mes) + interval '1 month')::date AS proximo_mes,
            mimo.inicio_do_mes(p_hoje) AS mes_atual
    ),
    base AS (
        SELECT
            pessoa.id AS titular,
            d.primeiro_dia,
            d.primeiro_dia > d.mes_atual AS mes_futuro,
            greatest(0, d.proximo_mes - greatest(p_hoje, d.primeiro_dia)) AS dias_ate_fim,
            plano.id AS meta_vigente,
            coalesce(plano.meta_centavos, 0) AS meta,
            coalesce(plano.reserva_contas_centavos, 0) AS reserva
        FROM mimo.usuarios pessoa
        CROSS JOIN periodo d
        LEFT JOIN mimo.metas_economia plano
            ON plano.id_usuario = pessoa.id AND plano.mes_referencia = d.primeiro_dia
        WHERE pessoa.id = p_id_usuario
    ),
    totais AS (
        SELECT b.*, a.*
        FROM base b
        CROSS JOIN LATERAL (
            SELECT
                coalesce(sum(t.valor_centavos) FILTER (
                    WHERE t.tipo = 'entrada' AND (b.mes_futuro OR t.data_lancamento <= p_hoje)
                ), 0) AS entradas,
                coalesce(sum(t.valor_centavos) FILTER (
                    WHERE t.tipo = 'entrada' AND NOT b.mes_futuro AND t.data_lancamento > p_hoje
                ), 0) AS a_receber,
                coalesce(sum(t.valor_centavos) FILTER (
                    WHERE t.tipo = 'saida'
                ), 0) AS gastos,
                coalesce(sum(t.valor_centavos) FILTER (
                    WHERE t.id_meta_contas = b.meta_vigente
                ), 0) AS contas_pagas,
                coalesce(sum(t.valor_centavos) FILTER (
                    WHERE t.id_meta_contas = b.meta_vigente AND t.data_lancamento < p_hoje
                ), 0) AS pago_antes,
                coalesce(sum(t.valor_centavos) FILTER (
                    WHERE t.id_meta_contas = b.meta_vigente AND t.data_lancamento = p_hoje
                ), 0) AS pago_hoje,
                coalesce(sum(t.valor_centavos) FILTER (
                    WHERE t.tipo = 'saida' AND t.data_lancamento = p_hoje
                ), 0) AS saidas_hoje
            FROM mimo.lancamentos t
            WHERE t.id_usuario = b.titular AND t.mes_referencia = b.primeiro_dia
        ) a
    ),
    reservas AS (
        SELECT
            totais.*,
            greatest(0, reserva - contas_pagas) AS pendente,
            saidas_hoje - least(pago_hoje, greatest(0, reserva - pago_antes)) AS usado_hoje
        FROM totais
    ),
    saldos AS (
        SELECT
            reservas.*,
            entradas - pendente - meta AS disponivel,
            entradas - pendente - meta - gastos AS livre
        FROM reservas
    ),
    limite_diario AS (
        SELECT
            saldos.*,
            coalesce(greatest(0, livre + usado_hoje) / nullif(dias_ate_fim, 0), 0) AS sugestao_diaria
        FROM saldos
    )
    SELECT
        titular, primeiro_dia, meta_vigente, entradas, a_receber, gastos, meta,
        reserva, contas_pagas, pendente, disponivel, livre, dias_ate_fim, sugestao_diaria,
        usado_hoje, greatest(0, sugestao_diaria - usado_hoje),
        CASE
            WHEN disponivel > 0 THEN least(1, gastos::numeric / disponivel)
            WHEN gastos > 0 THEN 1::numeric
            ELSE 0::numeric
        END
    FROM limite_diario
$$;

CREATE OR REPLACE FUNCTION mimo.simular_compra(
    p_id_usuario text,
    p_mes date,
    p_valor_centavos integer,
    p_hoje date DEFAULT current_date
)
RETURNS TABLE (
    saldo_apos_compra_centavos bigint,
    excesso_diario_centavos bigint
)
LANGUAGE sql
STABLE STRICT
AS $$
    SELECT
        b.livre_centavos - p_valor_centavos,
        CASE WHEN b.mes_referencia > mimo.inicio_do_mes(p_hoje) THEN 0::bigint
             ELSE greatest(0, p_valor_centavos - b.restante_hoje_centavos)
        END
    FROM mimo.orcamento(p_id_usuario, p_mes, p_hoje) b
    WHERE b.id_meta IS NOT NULL
      AND b.dias_restantes > 0
      AND p_valor_centavos BETWEEN 1 AND 999999999
$$;

CREATE OR REPLACE FUNCTION mimo.dados_usuario(p_id_usuario text)
RETURNS jsonb
LANGUAGE sql
STABLE STRICT
AS $$
    SELECT jsonb_build_object(
        'id', u.id, 'nome', u.nome, 'id_tema', u.id_tema, 'versao', u.versao,
        'saldo_centavos', s.saldo_centavos,
        'rendas_mensais', coalesce((
            SELECT jsonb_object_agg(to_char(r.mes_inicio, 'YYYY-MM'), r.valor_centavos)
            FROM mimo.rendas_mensais r WHERE r.id_usuario = u.id
        ), '{}'::jsonb),
        'debitos', coalesce((
            SELECT jsonb_agg(jsonb_build_object(
                'id', d.id, 'descricao', d.descricao, 'id_conta', d.id_conta, 'id_categoria', d.id_categoria,
                'primeiro_vencimento', d.primeiro_vencimento, 'total_centavos', d.total_centavos,
                'quantidade_parcelas', d.quantidade_parcelas, 'parcelas_ativas', d.parcelas_ativas
            ) ORDER BY d.criado_em DESC, d.id)
            FROM mimo.debitos_automaticos d WHERE d.id_usuario = u.id
        ), '[]'::jsonb),
        'entradas_automaticas', coalesce((
            SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                'id', e.id, 'descricao', e.descricao, 'id_conta', e.id_conta, 'id_categoria', e.id_categoria,
                'primeiro_recebimento', e.primeiro_recebimento, 'valor_centavos', e.valor_centavos,
                'quantidade_meses', e.quantidade_meses, 'meses_ativos', e.meses_ativos,
                'forma_recebimento', e.forma_recebimento
            )) ORDER BY e.criado_em DESC, e.id)
            FROM mimo.entradas_automaticas e WHERE e.id_usuario = u.id
        ), '[]'::jsonb),
        'contas', coalesce((
            SELECT jsonb_agg(jsonb_build_object(
                'id', a.id_conta, 'nome', c.nome, 'id_estampa', c.id_estampa,
                'saldo_inicial_centavos', a.saldo_inicial_centavos, 'saldo_centavos', a.saldo_centavos
            ) ORDER BY c.criado_em DESC, a.id_conta)
            FROM mimo.saldos_contas a
            LEFT JOIN mimo.cartoes c ON c.id_usuario = a.id_usuario AND c.id = a.id_cartao
            WHERE a.id_usuario = u.id
        ), '[]'::jsonb),
        'lancamentos', coalesce((
            SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                'id', t.id, 'data_lancamento', t.data_lancamento, 'descricao', t.descricao,
                'tipo', t.tipo, 'valor_centavos', t.valor_centavos, 'id_categoria', t.id_categoria,
                'id_conta', t.id_conta, 'id_conta_destino', t.id_conta_destino,
                'forma_pagamento', t.forma_pagamento, 'id_meta_contas', t.id_meta_contas,
                'id_debito', t.id_debito, 'numero_parcela', t.numero_parcela,
                'id_entrada_automatica', t.id_entrada_automatica, 'numero_recebimento', t.numero_recebimento
            )) ORDER BY t.data_lancamento DESC, t.criado_em DESC, t.id)
            FROM mimo.lancamentos t WHERE t.id_usuario = u.id
        ), '[]'::jsonb),
        'metas', coalesce((
            SELECT jsonb_object_agg(to_char(m.mes_referencia, 'YYYY-MM'), jsonb_build_object(
                'id', m.id, 'nome', m.nome, 'meta_centavos', m.meta_centavos,
                'reserva_contas_centavos', m.reserva_contas_centavos
            ))
            FROM mimo.metas_economia m WHERE m.id_usuario = u.id
        ), '{}'::jsonb)
    )
    FROM mimo.usuarios u
    JOIN mimo.saldos_usuarios s ON s.id_usuario = u.id
    WHERE u.id = p_id_usuario
$$;

COMMIT;
