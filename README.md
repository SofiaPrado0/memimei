# memimei

Agenda financeira pessoal em [React Native e Expo](frontend/README.md), com [API .NET 10 e PostgreSQL](backend/README.md). Cada pessoa tem seus próprios saldos, cartões, lançamentos, renda prevista, débitos automáticos, metas e tema. O seletor de usuários continua sem senha. Use o app em um ambiente privado.

## Planejar uma compra

1. Informe sua renda líquida ao criar o perfil ou abra **Débitos → Definir renda**. O valor vale a partir do mês selecionado, até o próximo ajuste.
2. Em **Novo débito**, escolha **Valor total** para dividir uma compra ou **Valor por mês** para repetir uma cobrança. Informe a quantidade, o primeiro vencimento, a categoria e a conta.
3. Confira a previsão antes de salvar. Com renda de R$ 3.000, um computador de R$ 2.700 em 9 vezes compromete R$ 300 por mês (10%). Após as parcelas, sobram R$ 2.700. Se houver mais R$ 500 em saídas no mês, a sobra prevista será de R$ 2.200.

A renda serve para planejar. Registre o salário recebido no extrato para atualizar o saldo. O memimei registra os débitos internamente e não realiza pagamentos bancários.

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

Sem `EXPO_PUBLIC_API_URL`, o memimei usa apenas o armazenamento local do aparelho e permite explorar os exemplos. Se já houver registros locais, escolha **Importar do aparelho** na tela de criação de usuário para copiá-los ao PostgreSQL.

## Conferir os valores

- **Início → Ver saldos** mostra quanto há em cada conta hoje e permite ajustar os saldos iniciais.
- **+ → Entrada** registra dinheiro recebido. **Saída** registra um gasto. Escolha a conta e, se quiser, indique Pix ou dinheiro.
- **+ → Transferir** registra uma movimentação entre duas contas do mesmo usuário. Ela aparece uma vez no extrato e afeta os dois saldos.
- **Extrato → lápis** permite corrigir ou excluir lançamentos manuais. Toque em uma parcela para abrir o débito correspondente, editar a série, cancelar as futuras ou excluir a compra inteira.
- **Resultado do mês** considera as entradas e saídas do mês escolhido. O **saldo de hoje** inclui os valores iniciais e todo o histórico até hoje.
