# memimei 2.0

Agenda financeira pessoal em [React Native e Expo](frontend/README.md). O modo local salva os dados no aparelho e permite levar cada perfil para outra instalação com um arquivo JSON. A [API .NET 10 e o PostgreSQL](backend/README.md) são opcionais.

## Começar sem servidor

Na raiz do repositório, use o PowerShell com Node.js 24. Se houver um arquivo `.env` no frontend, retire dele a configuração de `EXPO_PUBLIC_API_URL` para usar o modo local.

```powershell
cd frontend
Remove-Item Env:EXPO_PUBLIC_API_URL -ErrorAction SilentlyContinue
npm ci
npm start
```

Abra o projeto no Expo Go ou pressione `w` para testar no navegador. A versão instalada salva as alterações automaticamente. A cópia externa é manual.

Para instalar a 2.0 no Android sem depender do computador, veja [Como gerar o APK](frontend/README.md#como-gerar-o-apk).

## Levar um perfil para outro aparelho

1. Toque na inicial no topo do app. Confira o perfil ativo e toque em **Exportar JSON**. No Android, escolha uma pasta como Documentos, fora do app.
2. Confira se o arquivo foi salvo antes de desinstalar. Se houver mais de um usuário, repita a exportação em cada perfil que quiser preservar.
3. Depois de reinstalar, toque em **Importar JSON** na primeira tela. Se já tiver criado um perfil, use a mesma opção em **Usuários**.
4. Confira o nome, a data e os totais antes de confirmar. Um backup do mesmo perfil substitui os dados dele apenas após confirmação. Os outros perfis continuam no aparelho.

O JSON inclui dados financeiros sem criptografia. Mantenha a cópia em um local privado. Veja os [detalhes da restauração](frontend/README.md#backup-por-perfil).

## Agendar recebimentos

Em **Entradas → +**, informe o valor mensal, o primeiro recebimento, a quantidade de meses (1 a 120), a categoria e a conta de destino. Para receber R$ 3.000 por mês durante um ano, informe R$ 3.000 e 12 meses. A aba separa o que já entrou do que ainda falta receber. O saldo muda na data de cada lançamento.

Se já registrou o salário deste mês no extrato, agende a primeira entrada para o próximo pagamento. O memimei registra movimentações no app e não faz operações bancárias.

## Planejar uma compra

1. A previsão usa a soma das entradas automáticas do mês. Se informar sua renda líquida ao criar o perfil ou em **Débitos → Definir renda**, esse valor tem prioridade até o próximo ajuste.
2. Em **Novo débito**, escolha **Valor total** para dividir uma compra ou **Valor por mês** para repetir uma cobrança. Informe a quantidade, o primeiro vencimento, a categoria e a conta.
3. Confira a previsão antes de salvar. Com renda de R$ 3.000, um computador de R$ 2.700 em 9 vezes compromete R$ 300 por mês (10%). Após as parcelas, sobram R$ 2.700. Se houver mais R$ 500 em saídas no mês, a sobra prevista será de R$ 2.200.

## Usar com PostgreSQL

Faça um backup antes de atualizar um banco existente. A [migração](backend/database/001_usuarios.sql) aceita um banco vazio, a versão com `mimo.usuarios` e a versão anterior em português com `mimo.perfis` e `mimo.familias`. Nesta última, preserve a cópia para recuperar os nomes dos antigos grupos, que serão removidos. O passo a passo para Windows está no [guia da API](backend/README.md).

A mudança de nome para **memimei** preserva o esquema `mimo`, a configuração da conexão, os identificadores do Expo e as chaves dos dados locais. Atualize o banco com `--migrar` antes de iniciar a nova API. Apenas iniciar o servidor não aplica a migração.

1. Configure `ConnectionStrings__Mimo` no terminal da API.
2. Na raiz do projeto, execute os comandos abaixo.

```powershell
dotnet run --project backend/src/Mimo.Api -- --migrar
dotnet run --project backend/src/Mimo.Api
```

3. Em outro terminal, ainda na raiz, conecte o Expo à API.

```powershell
cd frontend
npm ci
$env:EXPO_PUBLIC_API_URL = "http://localhost:5237"
npm run web
```

Sem `EXPO_PUBLIC_API_URL`, o memimei usa apenas o armazenamento local do aparelho. Para copiar um perfil local ao PostgreSQL, inicie o app com a API configurada e escolha **Importar do aparelho** na tela de criação de usuário.

## Conferir os valores

- **Início → Ver saldos** mostra quanto há em cada conta hoje e permite ajustar os saldos iniciais.
- **Início → + → Entrada** registra um recebimento avulso. **Saída** registra um gasto. Escolha a conta e, se quiser, indique Pix ou dinheiro.
- **Início → + → Transferir** registra uma movimentação entre duas contas do mesmo usuário. Ela aparece uma vez no extrato e afeta os dois saldos.
- **Extrato → lápis** permite corrigir ou excluir lançamentos manuais. Toque em um recebimento automático ou em uma parcela para editar a série, cancelar os lançamentos futuros ou excluir a série inteira.
- **Resultado do mês** considera as entradas e saídas do mês escolhido. O **saldo de hoje** inclui os valores iniciais e todo o histórico até hoje.
