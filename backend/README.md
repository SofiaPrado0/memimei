# memimei · API e banco

A API usa ASP.NET Core, .NET 10 e Npgsql. Use PostgreSQL 15 ou superior com banco UTF-8. Os comandos abaixo partem da raiz do repositório no PowerShell.

## 1. Preparar o banco

No pgAdmin, selecione o banco do memimei e faça um **Backup** no formato **Custom**. Confira o banco e a estrutura no **Query Tool** antes de aplicar a atualização.

```sql
SELECT current_database() AS banco,
       to_regclass('mimo.perfis') AS anterior,
       to_regclass('mimo.usuarios') AS atual,
       to_regclass('mimo.lancamentos') AS lancamentos;
```

O [script completo](database/001_usuarios.sql) funciona em banco vazio e na última versão em português do memimei com `familias` e `perfis`. Ele converte os perfis em usuários, remove a tabela de famílias e o vínculo de grupo e mantém os IDs, lançamentos, cartões, metas e temas. A conta sem cartão e as contas dos cartões antigos começam com saldo inicial zero. O histórico já compõe o saldo.

Se a base já tem `mimo.usuarios`, o mesmo script acrescenta rendas, débitos, entradas automáticas e os vínculos dos lançamentos. Atualize a base com `--migrar` antes de iniciar a nova API, mesmo se já tiver a versão com débitos. Os lançamentos avulsos existentes continuam avulsos. A marca memimei mantém os nomes técnicos do esquema e da conexão. Não é preciso renomear o banco.

Se uma execução anterior parou com o erro `42701` em `numero_parcela`, atualize o código e rode `--migrar` novamente. Mantenha a coluna e os lançamentos existentes. Para bases que receberam `001__cartoes_e_parcelas.sql`, o script confere as parcelas, converte as compras em débitos e reutiliza os lançamentos originais. O primeiro vencimento vem da primeira parcela. A tabela `mimo.compras_parceladas_legado` guarda a compra original para consulta. As edições posteriores ficam em `mimo.debitos_automaticos`.

Se a conferência indicar parcelas incompletas ou divergentes, a transação é cancelada. Confira os registros da compra antes de tentar novamente.

Feche o app durante a migração. Se houver nomes de perfil repetidos entre famílias, diferencie os apelidos antes de migrar. A operação usa uma transação e interrompe a atualização se detectar tabelas em inglês misturadas às brasileiras. Reaplicar o script no esquema atualizado preserva os registros existentes.

## 2. Configurar e migrar

No PowerShell, ajuste o nome do banco e o usuário. Use o proprietário do esquema para migrar. A senha é solicitada no terminal e fica apenas na sessão. O exemplo usa `mimo`. Se a sua base se chama `mimo_novo`, altere o nome na string.

```powershell
$credencial = Get-Credential -UserName postgres -Message "Informe a senha do PostgreSQL"
$senha = $credencial.GetNetworkCredential().Password.Replace('"', '""')
$env:ConnectionStrings__Mimo = 'Host=localhost;Port=5432;Database=mimo;Username=postgres;Password="' + $senha + '"'
dotnet run --project backend/src/Mimo.Api -- --migrar
```

O comando `--migrar` executa o SQL inteiro e encerra. Se preferir usar o **pgAdmin**, abra `backend/database/001_usuarios.sql` pelo botão de pasta no Query Tool do banco correto, desmarque qualquer seleção e execute o arquivo inteiro com **F5**. Se houver erro dentro da transação, execute `ROLLBACK;` antes de tentar novamente. Basta escolher um dos métodos.

Confira os saldos no pgAdmin ou DBeaver.

```sql
SELECT u.nome, c.nome AS cartao, s.saldo_inicial_centavos / 100.0 AS inicial,
       s.saldo_centavos / 100.0 AS saldo_atual
FROM mimo.saldos_contas s
JOIN mimo.usuarios u ON u.id = s.id_usuario
LEFT JOIN mimo.cartoes c ON c.id_usuario = s.id_usuario AND c.id = s.id_cartao
ORDER BY u.nome, c.nome;

SELECT id_usuario, saldo_centavos / 100.0 AS saldo_total
FROM mimo.saldos_usuarios;

SELECT u.nome, p.renda_centavos / 100.0 AS renda,
       p.debitos_centavos / 100.0 AS debitos,
       p.outras_saidas_centavos / 100.0 AS outras_saidas,
       p.percentual_comprometido, p.sobra_prevista_centavos / 100.0 AS sobra
FROM mimo.usuarios u
CROSS JOIN LATERAL mimo.previsao_mensal(u.id, current_date) p;
```

## 3. Ligar a API e o app

No mesmo terminal que recebeu `ConnectionStrings__Mimo`, execute o comando abaixo. Para uso diário, prefira uma credencial própria da API com acesso a dados e sem permissão para alterar a estrutura.

```powershell
dotnet run --project backend/src/Mimo.Api
```

O endereço padrão é `http://localhost:5237`. O app web pode acessar a API a partir de `http://localhost:8081` ou `http://127.0.0.1:8081`. Em outro terminal, na raiz, execute o seguinte.

```powershell
cd frontend
npm ci
$env:EXPO_PUBLIC_API_URL = "http://localhost:5237"
npm run web
```

Para manter a configuração do Expo, salve apenas `EXPO_PUBLIC_API_URL=http://localhost:5237` em `frontend/.env.local` e reinicie o Expo. A senha do PostgreSQL pertence somente ao servidor. Variáveis com prefixo `EXPO_PUBLIC_` são públicas no aplicativo.

No celular físico, `localhost` aponta para o próprio celular. Em uma rede privada confiável, use o IP local do computador nos dois comandos abaixo. Inicie a API no terminal com a conexão e o Expo no outro.

```powershell
dotnet run --project backend/src/Mimo.Api --no-launch-profile --urls http://192.168.1.10:5237
```

```powershell
cd frontend
$env:EXPO_PUBLIC_API_URL = "http://192.168.1.10:5237"
npm start
```

A seleção de usuário continua sem senha. Qualquer pessoa com acesso à API pode consultar ou alterar qualquer usuário. Mantenha a porta restrita aos dispositivos de confiança. A comunicação HTTP local não é criptografada. Antes de expor o serviço, implemente autenticação, autorização por usuário e HTTPS.

## Estrutura e regras

| Objeto no esquema `mimo` | Papel |
| --- | --- |
| `usuarios` | Nome, tema e versão para evitar gravações concorrentes sobre dados antigos |
| `contas` | Saldo inicial em centavos, uma conta `sem_cartao` por usuário e uma por cartão |
| `cartoes` | Apelido e estampa, sem dados bancários |
| `lancamentos` | Uma linha por entrada, saída ou transferência. A chave combina usuário e ID |
| `rendas_mensais` | Renda líquida prevista por usuário e mês de início. Vale até o próximo ajuste |
| `debitos_automaticos` | Compras e cobranças de 1 a 120 meses, com conta de origem, categoria de saída e primeiro vencimento |
| `entradas_automaticas` | Recebimentos mensais de 1 a 120 meses, com conta de destino, categoria de entrada, valor mensal e primeira data |
| `previsao_mensal` | Compara a renda vigente com as parcelas e demais saídas do mês. Sem ajuste vigente, usa a soma das entradas automáticas do mês. O percentual fica nulo quando a renda é zero ou desconhecida |
| `metas_economia` | Uma meta por usuário e mês, com reserva para contas previstas |
| `categorias`, `temas` e `estampas_cartao` | Catálogos compartilhados |
| `movimentos` | Uma parcela com sinal para cada conta afetada pelo lançamento |
| `saldos_contas` e `saldos_usuarios` | Saldo inicial mais movimentos até a data atual, por conta e no total |
| `extrato` e `resumo_mensal` | Histórico e resultado de cada mês |
| `gastos_mensais_por_categoria` e `gastos_mensais_por_cartao` | Apenas saídas |
| `orcamento` e `simular_compra` | Cálculos do modo economia |

Os valores são inteiros em centavos. Os saldos atuais são calculados a partir dos registros persistidos. A edição e a exclusão de um lançamento alteram as contas envolvidas na mesma transação. Lançamentos futuros entram no resultado do mês escolhido e só afetam o saldo atual quando chega sua data. Mantenha o fuso horário do PostgreSQL alinhado ao do aparelho.

Em uma transferência, `id_conta` é a origem e `id_conta_destino` é o destino. As chaves estrangeiras incluem `id_usuario`. Ambas as contas devem existir, pertencer à mesma pessoa e ser diferentes. A transferência gera dois movimentos opostos, sem categoria e sem efeito no orçamento. É possível registrar saldo negativo. O app avisa quando a origem de uma transferência ficará negativa. A remoção de cartão exige saldo inicial zero e nenhuma transferência vinculada. Entradas e saídas desse cartão passam para a conta sem cartão após confirmação, mantendo o saldo total.

O gatilho `agendar_parcelas` grava as parcelas em `lancamentos` na mesma transação do débito. Cada combinação de usuário, débito e número de parcela é única. Uma compra de R$ 100 em três vezes gera R$ 33,34, R$ 33,33 e R$ 33,33. Se o dia escolhido não existir em um mês, o vencimento cai no último dia desse mês e volta ao dia original assim que possível. O saldo usa as datas gravadas, mesmo com o aplicativo fechado.

Uma edição ajusta as parcelas já gravadas. Para cancelar as futuras, o aplicativo reduz `parcelas_ativas` e conserva `quantidade_parcelas` e `total_centavos`. Excluir o débito também exclui suas parcelas. Para remover um cartão vinculado, troque a conta nos débitos primeiro.

O gatilho `agendar_recebimentos` grava um lançamento por mês ativo na conta escolhida, com o mesmo `valor_centavos` a cada mês. Ele segue a mesma regra de datas das parcelas. As edições preservam os IDs dos recebimentos mantidos. Para cancelar os próximos, reduza `meses_ativos` sem alterar `quantidade_meses`. Excluir a série remove todos os seus recebimentos. Antes de remover um cartão vinculado, troque a conta de destino na série.

## Contrato HTTP

| Recurso | Métodos |
| --- | --- |
| `/usuarios` | GET lista ID, apelido e tema. POST cria ou importa um usuário inteiro em uma transação |
| `/usuarios/{usuario}` | GET devolve dados, saldos e versão. PUT altera nome, tema e saldo inicial sem cartão |
| `/usuarios/{usuario}/cartoes` | POST cria um cartão e sua conta |
| `/usuarios/{usuario}/cartoes/{id}` | PUT edita. DELETE remove o cartão e preserva as entradas e saídas |
| `/usuarios/{usuario}/lancamentos` | POST cria uma entrada, saída ou transferência |
| `/usuarios/{usuario}/lancamentos/{id}` | PUT corrige um lançamento existente. DELETE exclui |
| `/usuarios/{usuario}/rendas/{AAAA-MM}` | PUT registra `valor_centavos`. DELETE remove o ajuste desse mês |
| `/usuarios/{usuario}/debitos` | POST cria a série e suas parcelas |
| `/usuarios/{usuario}/debitos/{id}` | PUT edita a série ou cancela as parcelas finais. DELETE remove a série |
| `/usuarios/{usuario}/entradas-automaticas` | POST cria a série e seus recebimentos mensais |
| `/usuarios/{usuario}/entradas-automaticas/{id}` | PUT edita a série ou reduz os meses ativos. DELETE remove a série |
| `/usuarios/{usuario}/metas/{AAAA-MM}` | PUT grava a meta. DELETE a desativa e preserva os lançamentos |

A API usa JSON com os campos em português e datas `AAAA-MM-DD`. Para alterar um usuário existente ou seus dados, envie o número de `versao` retornado pela leitura no cabeçalho `If-Match` entre aspas. Uma gravação bem-sucedida devolve o usuário atualizado. Uma versão antiga retorna HTTP 412. Reabra o usuário antes de editar novamente.

Na criação ou importação de um usuário, envie `rendas_mensais` como objeto de meses `AAAA-MM` e valores em centavos, `debitos` e `entradas_automaticas` como listas de séries e `lancamentos` apenas com os registros manuais. Na leitura, cada parcela vem em `lancamentos` com `id_debito` e `numero_parcela`. Cada recebimento automático traz `id_entrada_automatica` e `numero_recebimento`. Para alterar um lançamento automático, use a rota da série.

## Testes

Use uma base **separada** e vazia, por exemplo `mimo_testes`. Configure `ConnectionStrings__Mimo` para essa base no terminal de testes e execute os comandos abaixo. Os testes usam o PostgreSQL real, criam usuários temporários com IDs exclusivos e removem esses usuários ao terminar. Sem `MIMO_TEST_CONNECTION`, os testes de integração ficam marcados como ignorados.

```powershell
dotnet run --project backend/src/Mimo.Api -- --migrar
$env:MIMO_TEST_CONNECTION = $env:ConnectionStrings__Mimo
dotnet test backend/Mimo.slnx
```
