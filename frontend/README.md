# memimei · Frontend

Aplicativo de gestão financeira pessoal em React Native, Expo SDK 58 e TypeScript. No modo local, o memimei 2.0 guarda os perfis em JSON no celular ou no armazenamento do navegador. O uso da API com PostgreSQL é opcional.

## Rodar o projeto

Use o Node.js 24 LTS atualizado e o npm. O arquivo `.nvmrc` seleciona a versão 24 em ambientes com nvm.

1. Abra a pasta `frontend`, onde fica o `package.json`.
2. Execute os comandos abaixo no terminal.

```sh
npm ci
npm start
```

No celular, use o Expo Go compatível com o SDK 58. Mantenha o computador e o aparelho na mesma rede. Leia o QR Code pelo Expo Go no Android ou pela Câmera no iPhone. Se a versão do Expo Go instalada não aceitar o SDK 58, confira a compatibilidade em [expo.dev/go](https://expo.dev/go) ou execute `npm run web` para testar no navegador.

O Expo CLI também aceita `a` para Android, `i` para o simulador do iOS no macOS e `w` para a web. Sem `EXPO_PUBLIC_API_URL`, o modo local é ativado. Para usar PostgreSQL, siga o [guia da API](../backend/README.md) e configure essa variável antes de iniciar o Expo.

## Como gerar o APK

O perfil `apk` de [eas.json](eas.json) gera um instalador Android de uso interno pelo EAS Build. O Expo recebe o código do projeto e compila o APK na nuvem. É preciso ter internet e uma conta do [Expo](https://expo.dev/signup) para gerar o arquivo. O APK instalado funciona offline, sem Expo Go, computador ou PostgreSQL.

Na pasta `frontend`, com Node.js 24, rode no PowerShell

```powershell
npm ci
npx eas-cli@latest login
npm run apk
```

1. Na primeira vez, confirme a criação ou vinculação do projeto Expo. O identificador Android configurado é `com.sofiaprado.memimei`.
2. Se for a primeira assinatura desse aplicativo, aceite gerar uma chave Android quando o Expo perguntar. Para atualizar uma instalação anterior, use a mesma chave e o mesmo identificador.
3. Quando a compilação terminar, abra o link do Expo no celular, baixe o arquivo `.apk` e toque em **Instalar**. Se necessário, permita a instalação pelo navegador usado e revogue essa permissão depois.
4. Abra o memimei e crie um perfil ou escolha **Importar JSON**. Se usava Expo Go ou o navegador, exporte seu perfil nele antes de importar no APK. Cada instalação tem armazenamento próprio.

Guarde o vínculo com o projeto Expo registrado em `app.json` na primeira compilação. Nos próximos builds com a mesma conta conectada, basta repetir `npm run apk`. O perfil define `EXPO_PUBLIC_OFFLINE=1` para priorizar o armazenamento local mesmo se uma URL da API estiver configurada. Mantenha uma cópia externa dos seus perfis antes de desinstalar.

## Primeiro passeio

1. Informe seu nome, escolha um tema e toque em **Criar meu perfil**. O perfil começa sem lançamentos. Use **+** para registrar uma entrada ou **Importar JSON** para recuperar uma cópia existente.
2. Em **Modo economia**, defina uma meta e informe quanto falta pagar em contas. Em **Essa compra cabe?**, teste um valor sem criar uma despesa.
3. Toque em **+** para registrar uma saída. Marque **Conta prevista na meta** quando pagar uma conta já incluída na previsão. O valor reservado diminui à medida que os pagamentos são registrados.
4. Em **Cartões**, escolha entre 18 estampas. Use apenas apelidos. O app não solicita número, validade ou código de segurança.
5. Toque no mês para consultar um dia ou outro período. Abra **Resumo** e toque em uma categoria para conferir seus lançamentos no extrato.
6. Use a inicial no topo para criar um perfil vazio ou trocar de pessoa. A paleta troca o tema. No modo local, também permite restaurar os exemplos ou zerar o perfil ativo após confirmação.

## Entradas automáticas, renda e débitos

Na barra inferior, o **+** fica entre **Débitos** e **Entradas**. Nessas abas ele abre o cadastro da respectiva série. Nas outras abas, abre um lançamento avulso.

Em **Entradas**, agende um salário, um freela fixo ou outro recebimento mensal. Informe o valor de cada mês, a duração de 1 a 120 meses, a primeira data, a categoria e a conta de destino. A descrição assume o nome da categoria quando fica em branco. Pix e dinheiro são opcionais. Se o dia escolhido não existir em um mês, o app usa o último dia e volta ao dia original assim que possível.

Confira **Recebido** e **A receber** no mês ou veja todas as séries em **Todas as entradas**. Toque na série ou no respectivo lançamento do extrato para abrir os detalhes. **Editar entrada** recalcula também os meses anteriores. **Cancelar futuras** preserva os recebimentos até hoje. **Excluir entrada automática** remove todos os recebimentos da série após confirmação.

Em **Débitos**, registre sua renda líquida prevista ou ajuste o valor de um mês. O ajuste mantém os meses anteriores e vale até a próxima alteração. Para informar um período sem renda, use zero. Para desfazer um ajuste, escolha **Remover ajuste deste mês**.

Em **Novo débito**, informe o valor total de uma compra parcelada ou o valor de uma cobrança mensal de duração definida. Escolha de 1 a 120 meses. O app exibe a divisão em centavos e a previsão do primeiro mês antes de salvar. Cada parcela é registrada no extrato da conta selecionada. O saldo de hoje só inclui as parcelas vencidas até hoje. Em **Próximos meses**, toque em um mês para ver o que já foi agendado.

O percentual compara os débitos do mês com a renda prevista. Sem ajuste de renda vigente, o app usa a soma das entradas automáticas do mês. Uma renda definida, inclusive zero, tem prioridade e serve apenas para planejar. A sobra prevista desconta também as demais saídas registradas no mês. O saldo inicial, as entradas avulsas e as transferências ficam fora dessa previsão. No modo economia, deixe os débitos já agendados fora da reserva manual para evitar duplicidade.

Toque no débito ou na parcela para ver os vencimentos. **Editar débito** recalcula a série inteira. **Cancelar futuras** mantém as parcelas já lançadas quando há vencimentos passados e futuros. **Excluir débito** remove toda a série após confirmação.

## Backup por perfil

Em **Usuários**, toque no perfil desejado e abra a inicial dele no topo. **Exportar JSON** cria uma cópia do perfil ativo. Ela guarda nome, tema, cartões, saldos iniciais, movimentações, renda prevista, metas e séries automáticas. Os saldos atuais são recalculados com base no histórico e na data do aparelho.

- No Android, escolha uma pasta fora do app. Se o sistema bloquear a pasta principal de downloads, crie uma subpasta em Documentos.
- No iOS, use **Salvar em Arquivos** e escolha uma pasta que continue acessível após a desinstalação.
- Na web, confira a pasta de downloads do navegador.

Antes de desinstalar, exporte novamente cada perfil que tiver alterações. Guarde os arquivos em local privado. Qualquer pessoa que tenha acesso ao JSON pode ler os dados.

Na primeira tela ou em **Usuários**, toque em **Importar JSON**, escolha a cópia e confira os dados. O app usa o identificador do perfil para reconhecer uma restauração. Se apenas o nome coincidir, escolha outro apelido. Se o identificador já existir no aparelho, exporte o perfil atual antes de confirmar a substituição. O app não mescla lançamentos.

O formato de backup tem os campos `app`, `version`, `exportedAt` e `profile`. A versão inicial do formato é 1. O limite por arquivo é 8 MB. A importação verifica valores, datas, vínculos, duplicatas e agendamentos antes de salvar. O arquivo interno `memimei.json` reúne os usuários locais. Para transferir uma pessoa, use sempre a cópia individual gerada pelo botão.

## Usar dados existentes

No primeiro uso da versão 2.0 no celular, o app lê os dados locais anteriores do AsyncStorage se ainda estiverem na mesma instalação. Atualize sem desinstalar para preservar esses dados. Na web, a chave de armazenamento permanece a mesma.

Com a API configurada, o seletor exibe os usuários do PostgreSQL. Para trazê-los para o modo local, exporte cada perfil com a API ligada, remova `EXPO_PUBLIC_API_URL`, reinicie o Expo e importe os arquivos. A importação de um JSON no modo conectado só aceita perfis novos. Para enviar um perfil local ao banco diretamente, escolha **Importar do aparelho** na tela de criação de perfil.

O processo mantém a cópia local intacta e ignora IDs já presentes no banco. Se dois nomes forem iguais, diferencie os apelidos antes de importar. As duas cópias ficam independentes. Uma falha de conexão mantém o formulário aberto. Se houver dúvida sobre uma gravação, selecione o mesmo usuário novamente e confira o extrato.

## Onde alterar

| Caminho | Conteúdo |
| --- | --- |
| `App.tsx` e `index.ts` | Inicialização, fontes e escolha do perfil ativo |
| `src/navigation` | Abas, cabeçalho, navegação e janelas |
| `src/features` | Início, cartões, débitos, entradas automáticas, extrato, resumo, calendário, economia, perfis e personalização |
| `src/components` | Controles de formulário, botões, ícones, tipografia e componentes compartilhados |
| `src/domain` | Modelos, regras financeiras, filtros, datas e alterações de cada perfil |
| `src/data/mockLedger.ts` | Cartões e lançamentos fictícios |
| `src/data/userStorage.ts` e `legacy.ts` | Persistência local e migração dos perfis antigos |
| `src/data/localStore*` e `backupFile*` | Arquivos do celular e armazenamento do navegador |
| `src/features/backup`, `src/data/backupSchema.ts` e `profileBackup.ts` | Exportação, conferência e restauração de um perfil |
| `src/data/userApi.ts` e `apiCodec.ts` | Requisições à API e correspondência dos códigos do catálogo |
| `src/state` | Estado dos perfis, da tela atual e da data local |
| `src/theme` | Cores, fontes e associação dos temas às imagens |
| `assets` | Marca, cartões, categorias, personagens, adesivos e fontes locais |
| `tests` | Testes das regras financeiras e dos perfis |

Para ver alterações nos dados de exemplo, abra a paleta e selecione **Restaurar exemplo** em um perfil de teste. Isso substitui todos os dados financeiros desse perfil.

## Personalização no Figma

Importe [kit-memimei.svg](assets/design/kit-memimei.svg) no Figma. O kit contém a marca, os personagens, as capas, os cartões, as categorias e o cofrinho. Também pode ser salvo pelo menu da paleta.

O app usa as imagens em `assets/themes`, `assets/cards` e `assets/categories`. Para trocar uma arte, exporte a nova versão em PNG com as proporções da original e substitua o arquivo correspondente. Alterar o SVG no Figma não atualiza os PNGs automaticamente. As fontes Fredoka, Nunito e DM Serif Display e suas licenças estão em `assets/fonts`.

### Talitah Sampaio

Selecione **Talitah Sampaio** na criação do perfil ou em **Personalizar**. A foto com fundo transparente veio do material enviado para o projeto. Em [assets/themes/talitah](assets/themes/talitah), o retrato fica separado da estampa, da renda e dos outros elementos da agenda.

Se o app usa a API, atualize o catálogo com `dotnet run --project backend/src/Mimo.Api -- --migrar` na raiz do repositório, com a conexão configurada conforme o [guia da API](../backend/README.md). No modo local, a escolha do tema já fica salva no aparelho.

## Dados e limites

- Os perfis locais compartilham o aparelho. Qualquer pessoa com acesso ao app pode alternar entre eles. Os arquivos JSON não têm senha nem criptografia própria.
- No modo local, os dados ficam na instalação do app ou no navegador em uso. Limpar o armazenamento pode apagar os perfis. Não há sincronização entre dispositivos nem importação automática do protótipo HTML.
- Os valores são inteiros em centavos. Datas usam o calendário local e as metas são identificadas pelo mês e pelo perfil.
- O saldo de hoje inclui os saldos iniciais e o histórico de todas as contas até hoje. O resultado mensal considera o mês selecionado. Transferências não alteram os totais de entradas ou saídas. A sugestão de economia do mês atual só conta entradas recebidas até hoje e já desconta as saídas registradas, a meta e as contas restantes. O valor livre no início do dia é dividido pelos dias restantes, incluindo hoje. As compras do dia reduzem a sugestão. O app não movimenta dinheiro.
- O modo conectado aguarda a confirmação da API antes de atualizar o extrato. O seletor de usuário não exige senha. Restrinja o acesso à API a pessoas de confiança.

## Verificar e formatar

| Comando | Resultado |
| --- | --- |
| `npm run check` | Executa TypeScript, ESLint e testes |
| `npm test` | Executa os testes de domínio com o executor do Node |
| `npm run format` | Formata o código com Prettier |
| `npx expo-doctor` | Confere a configuração e as bibliotecas do Expo |
| `npx expo export --platform all` | Gera os pacotes JavaScript e assets na pasta `dist` |

Os pacotes gerados por `expo export` são para distribuição do código e das imagens. A geração de um instalador Android ou iOS exige uma compilação nativa separada.
