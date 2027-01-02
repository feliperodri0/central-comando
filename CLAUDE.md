# Central de Comando

App Android pessoal para organizar áreas da vida em tópicos, páginas e itens. React Native com Expo e TypeScript, Supabase no backend. O repositório é **público**.

Leia antes de mexer na área:

- `GLOSSARY.md`: vocabulário do domínio. Use esses termos em código, testes e textos.
- `docs/adr/`: decisões de arquitetura. Leia antes de mudar sincronização ou tema secreto.
- `README.md`: comandos, CI e deploy.

## Manter este arquivo atualizado

Todo PR que muda uma especificação, regra de arquitetura, fluxo ou situação de entrega atualiza este arquivo no mesmo PR. O revisor confere isso.

## Estado atual

O que um agente sem o histórico da conversa precisa para continuar. Atualize ao fim de cada entrega e antes de compactar o contexto.

- **Situação:** a primeira versão completa saiu como `v1.0.0-build.3`. As entregas 9 a 11 levam ao app a versão 6 do protótipo, aprovada pelo usuário, e terminam com um novo APK. Só abra o PR para `main` depois de aplicar a migration da entrega 10 no projeto hospedado: sem ela, o app novo não conclui a sincronização.
- **Tema secreto no projeto hospedado:** hash da senha e as 5 imagens (`<chave>.jpg`) cadastrados em 02/01/2027.
- **Falta o usuário testar:** instalação em celular, envio real do código por e-mail e desbloqueio do tema secreto no projeto hospedado.
- **Bibliotecas de animação:** `react-native-reanimated` e `react-native-worklets` ficam nas versões que o Expo indica (`npx expo install --check`). Versões mais novas, trazidas por dependência indireta, quebram a compilação nativa.
- **Node 24:** local, CI e deploy usam a versão do `.nvmrc`. No Node 22, desmontar a barra de status do React Native nos testes pode travar o Jest para sempre.
- **Conferido no emulador (Android, Supabase local, código até a entrega 7):** cadastro com código, recuperação de senha, início, menu, listas, edição em modo avião e envio ao voltar a rede, notas, posts, finanças, temas, tema secreto com as imagens e reabertura sem internet. Falta ver o APK de release em um celular.
- **Emulador com 2 GB:** o Android pode fechar o app por falta de memória (`LOW_MEMORY` em `dumpsys activity exit-info`). Não é falha do app.
- **Memória do computador:** rode uma tarefa pesada por vez (compilação, emulador ou testes), com `npx jest --maxWorkers=2`. Tudo junto já derrubou a sessão.
- **Projeto hospedado:** migrations da entrega 1 e configuração aplicadas: e-mail com SMTP do Brevo e regra de senha forte. Falta a migration do perfil (entrega 10), a aplicar logo depois do merge. O envio real de um código ainda não foi testado por uma pessoa.
- **Autonomia:** o usuário pediu trabalho contínuo até a entrega 8. Decisão sem resposta dele: siga a especificação e o protótipo, escolha a opção mais fácil de reverter e registre aqui em "Decisões para o usuário confirmar".
- **Protótipo de referência:** artifact "Vida da Vitória", prancheta `project/V6.dc.html` (slug `ea6e27de-1423-4e6f-a8e0-58c4ed2ba964`).
- **Chave de assinatura:** já gerada, com cópia local do usuário fora do repositório. Secrets do GitHub: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD` e `ANDROID_KEY_ALIAS`. Usados em `deploy.yml`, que falha se o APK sair com a chave de teste.

### Decisões para o usuário confirmar

- A tela Conta, aberta pelo menu, reúne e-mail, situação da sincronização e Sair. Não existia no protótipo.
- Os itens de uma página aparecem por data e horário, com os sem data no fim.
- O resumo de um tópico com páginas de tipos diferentes segue o protótipo: finanças, depois listas, posts e anotações. O saldo mostrado é o do mês atual.
- Um lançamento novo começa com a data de hoje, ou com o dia 1 se outro mês estiver aberto.
- O ícone é um vaso com flores no tom do tema Vinho.
- Um lançamento pode ter valor zero.

## Contexto da sessão

Ao chegar a cerca de 88% do contexto, ou antes disso no fim de uma etapa:

1. Atualize "Estado atual" com a etapa, o que falta, os erros já entendidos e as decisões. Siga o formato da skill `handoff` do mattpocock: aponte para PRs, ADRs e arquivos em vez de repetir o conteúdo, liste as skills da próxima etapa e omita dados sensíveis.
2. Faça commit na branch atual.
3. Compacte e retome por este arquivo, `git status` e os PRs abertos.

Compacte entre etapas, nunca no meio de uma correção. A skill `handoff` só pode ser chamada pelo usuário (`/handoff`); o agente segue o formato dela neste arquivo.

## Especificação

### Contas

- Individuais, com e-mail e senha (mínimo de 8 caracteres, com maiúscula, minúscula e número). A regra vale ao criar ou trocar a senha, não ao entrar. Cada pessoa só vê os próprios dados.
- Código de 6 dígitos por e-mail confirma o cadastro e recupera a senha.
- No primeiro uso, a pessoa diz como quer ser chamada (até 30 caracteres). O nome é da conta, aparece na saudação e no topo, e pode ser trocado em Conta, mesmo sem internet. Enquanto o aparelho não sabe se a conta já tem nome, o app abre sem perguntar.
- Conta nova recebe Rotina, Estudos e Finanças, todos editáveis. Só Rotina e Estudos vêm com itens de exemplo.
- Sair da conta apaga os dados locais e avisa antes se houver algo por enviar.

### Organização

- Página tem um tipo: lista, notas, finanças ou posts. O tipo só muda enquanto a página não tem itens.
- Data e hora são reais e opcionais. Em finanças, a data é obrigatória.
- Finanças mostra entradas, saídas e saldo por mês, com navegação entre meses. Valores em centavos inteiros.
- Posts têm situação: ideia, rascunho ou publicado.

### Offline

- Ler e editar funcionam sem internet. A última edição vence.
- Sincroniza ao abrir o app, ao voltar a rede, ao voltar ao primeiro plano e após editar.
- Falha de rede mantém a fila. Erro permanente aparece para a pessoa e o dado é preservado.

### Temas

- Livres: Vinho, Oceano, Floresta, Lavanda e Pôr do sol. Todo tema tem modo claro e escuro. A escolha fica no aparelho.
- Tema secreto: cadeado, senha conferida no servidor, janela de parabéns e opção de trancar de novo. O desbloqueio vale para a conta. São 5 tentativas a cada 15 minutos, certas ou erradas.
- No tema secreto, a pessoa escolhe uma das 5 imagens ao criar ou editar um tópico. Depois do desbloqueio, o tema abre sem internet.

### Fora da primeira versão

Lembretes, categorias e dados compartilhados.

## Arquitetura

| Pasta | Papel |
| --- | --- |
| `src/app/` | Rotas do Expo Router, grupos `(auth)` e `(app)` |
| `src/features/` | Telas e componentes por área |
| `src/data/` | Consultas e regras de tópicos, páginas e itens |
| `src/sync/` | SQLite, fila, envio e recebimento, atrás de `write`, `syncNow` e `status` |
| `src/theme/` | Tokens, tema escolhido e tema secreto: desbloqueio e imagens salvas no aparelho |
| `src/ui/` | Componentes visuais compartilhados |
| `src/testing/` | Apoio aos testes: servidor de login, servidor de dados e aparelho falsos |
| `src/lib/supabase.ts` | Cliente Supabase para login, RPC e Storage |
| `supabase/` | Migrations, configuração e testes pgTAP |

- Telas leem e gravam por `src/data/`, que é o único caminho até o SQLite e a sincronização.
- O app abre com a conta salva no aparelho, sem consultar a rede. `supabase.auth.getSession()` não serve para isso: sem internet e com o acesso vencido, ele demora e devolve vazio.
- Toda gravação local passa por `write` de `src/sync`. Dados novos vindos da tela usam `useOrganizer()`, que também atualiza a tela quando algo muda.
- O acesso ao SQLite é pela interface `Database`, para os testes usarem o SQLite do Node.
- Cada conversa com o servidor de dados tem limite de 30 segundos, porque o React Native não impõe nenhum e uma conexão morta travaria a sincronização.
- Cada edição grava o dado e a entrada da fila na mesma transação.
- Toda rota nova de `(app)` é declarada no primeiro `Stack.Protected` de `src/app/(app)/_layout.tsx`. Rota não declarada escapa da pergunta do nome e prende a pessoa nela.
- Excluir é marcar `deleted_at`, também nos filhos.
- O perfil usa o id da conta e nasce no servidor com nome vazio e `edited_at` de 1970, para qualquer nome digitado vencer. Linha ausente no aparelho quer dizer "ainda não sei", e não "sem nome".
- Toda tabela do schema `public` tem RLS por `auth.uid()` e teste pgTAP de isolamento entre contas. O schema `private` não é acessível aos papéis da API.
- Migration já aplicada no projeto hospedado é imutável: corrija com uma nova.
- Desenvolva e teste no Supabase local. Depois do merge, aplique no hospedado, conferindo a simulação antes. Se algo puder apagar dados, pergunte ao usuário.
  - Migrations: `npx supabase db push --remote --dry-run`, depois `npx supabase db push --remote`. Sem `--remote`, o alvo é o banco local.
  - Configuração, se `supabase/config.jsonc` mudou: `npx supabase config diff`, depois `npx supabase config push`.
  - O SMTP fica em `remotes.hosted`, para o ambiente local nunca enviar e-mail real. Localmente, os e-mails caem em `http://localhost:54324`.
  - Sem terminal interativo, a aplicação exige `--yes`. Use só depois de conferir a simulação.
- O identificador Android é `com.centralcomando.app`, confirmado pelo usuário.
- O backup automático do Android fica desligado (`allowBackup`): os dados já estão na conta do app, e a sessão não deve ir para outro lugar.

## Segredos

- Valores ficam no `.env` local e nos secrets do GitHub. Variável nova entra em `.env.example` sem valor.
- A senha do tema secreto, o hash e as imagens ficam só no Supabase, fora do repositório, do APK, de testes e de PRs.
- Ao inspecionar o `.env`, mostre só os nomes das variáveis.

## Entregas

Uma branch e um PR para `develop` por entrega. Um PR de `develop` para `main`, que gera o APK, depois das entregas 3, 5, 8 e 11. A primeira release para teste do usuário é a versão completa, na entrega 8. O keystore próprio entra antes dela.

| # | Branch | Conteúdo | Situação |
| --- | --- | --- | --- |
| 1 | `feat/database-schema` | Migrations, RLS, conteúdo inicial, testes pgTAP | Concluída |
| 2 | `feat/auth` | Expo Router, cadastro, código, login, recuperação, saída | Concluída |
| 3 | `feat/offline-lists` | Sincronização, início, tópicos, páginas e listas | Concluída |
| 4 | `feat/notes-and-posts` | Notas e posts | Concluída |
| 5 | `feat/finances` | Lançamentos e visão por mês | Concluída |
| 6 | `feat/themes` | Temas livres, claro e escuro | Concluída |
| 7 | `feat/secret-theme` | Desbloqueio, imagens e imagem do tópico | Concluída |
| 8 | `chore/release-prep` | Ícone, `versionCode` automático, keystore próprio | Concluída |
| 9 | `feat/strong-password` | Senha forte no cadastro e na recuperação | Concluída |
| 10 | `feat/person-name` | Perfil com o nome da pessoa, pergunta no primeiro uso e saudação | Concluída |
| 11 | `feat/header-and-menu` | Paleta e claro/escuro no topo, rodapé do menu e Configurações | A fazer |

## Fluxo de trabalho

O usuário autorizou commit, push, PR, correção do CI e merge neste repositório, inclusive de `develop` para `main`, sem nova confirmação, desde que sigam os passos abaixo. Isso prevalece sobre os pedidos de confirmação de `no-unsolicited-commits` e `gh-fix-ci`.

1. Crie a branch a partir de `develop` atualizada.
2. Desenvolva em TDD a lógica de domínio, a sincronização e o banco.
3. Rode `npm run lint`, `npm run typecheck` e `npm test`. Se mudou `supabase/`, rode também `npx supabase test db`.
4. Faça commits no padrão Conventional Commits, **escritos em português**, com o tipo em inglês: `feat: adiciona cadastro com código por e-mail`. Mensagens de commit e PRs não levam linhas de atribuição a ferramentas.
5. Abra o PR, com título e descrição em português.
6. Peça a revisão a **outro agente**, com contexto próprio, que não escreveu o código. Ele confere correção, segurança e aderência a este arquivo.
7. Corrija os achados e devolva ao revisor. Repita até ele aprovar o último commit do PR.
8. Com a aprovação do revisor e todos os checks do CI verdes, faça o merge.

Decisão que não está aqui, no glossário ou nos ADRs é do usuário: pergunte antes, com `AskUserQuestion`.

## Skills

| Quando | Skill |
| --- | --- |
| Decisão não especificada | `ask-before-deciding` |
| Rodada de perguntas para fechar um desenho | `mattpocock-skills:grilling` com `entrevista-interativa` |
| Implementar funcionalidade ou corrigir bug | `mattpocock-skills:tdd` |
| Desenhar a interface de um módulo | `mattpocock-skills:codebase-design` |
| Mudar termos ou registrar ADR | `mattpocock-skills:domain-modeling` |
| Bug difícil ou lentidão | `mattpocock-skills:diagnosing-bugs` |
| Escolher biblioteca, estrutura ou padrão | `market-standard-conventions` |
| Escrever comentário no código | `no-narrative-code-comments` |
| Commit | `conventional-commits` e `no-co-authored-commits` |
| Descrição de PR | `mattpocock-skills:pr` e `no-co-authored-commits` |
| Revisar PR | `mattpocock-skills:code-review`; `security-review` se tocar login, RLS ou segredos |
| CI vermelho | `gh-fix-ci` |
| Conteúdo que vai para o repositório | `no-ips-em-repositorios` |
| Texto para pessoas | `no-emojis` e `no-excessive-em-dash` |
| Editar este arquivo | `mattpocock-skills:writing-for-agents` |
