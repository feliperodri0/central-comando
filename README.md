# central-comando

Aplicativo mobile em React Native com Expo e TypeScript. O backend e o armazenamento de dados ficam no Supabase.

## Desenvolvimento

Requisitos: Node 24 (veja `.nvmrc`) e npm.

```bash
npm install
npm start
```

Abra o projeto no app Expo Go pelo QR code que o Expo exibe no terminal.

Scripts disponiveis:

| Comando | O que faz |
| --- | --- |
| `npm start` | Inicia o servidor de desenvolvimento do Expo |
| `npm run lint` | Roda o ESLint |
| `npm run typecheck` | Verifica os tipos com o TypeScript |
| `npm test` | Roda os testes com Jest |

## Banco de dados

As migrations ficam em `supabase/migrations` e os testes em `supabase/tests/database`. Para rodar localmente, com o Docker ativo:

```bash
npx supabase db start
npx supabase test db
```

Para testar tambem cadastro e login, use `npx supabase start`. Os e-mails com os codigos aparecem em `http://localhost:54324`.

Com ele no ar, o teste de sincronizacao contra o servidor real roda assim (a chave aparece em `npx supabase status`):

```bash
LOCAL_SUPABASE_KEY=<chave publicavel local> npm test -- src/sync
```

Sem a variavel, esse teste e pulado.

A senha do tema secreto e as imagens dele nao ficam no repositorio. Elas sao cadastradas direto no projeto Supabase.

Os termos do dominio estao em `GLOSSARY.md` e as decisoes de arquitetura em `docs/adr`.

## Fluxo de branches

```
feat/*  ->  develop  ->  main
```

- `main`: codigo que foi para producao. Recebe apenas pull requests vindos de `develop`.
- `develop`: integracao. Recebe pull requests das branches de feature.
- `feat/<nome>`: uma branch por funcionalidade, criada a partir de `develop`. Outros prefixos seguem o mesmo fluxo: `fix/<nome>`, `chore/<nome>`.

Commits seguem o padrao Conventional Commits, com a descricao em portugues (`feat: adiciona tela de login`).

Todo pull request e revisado por um agente que nao escreveu o codigo, e recebe merge depois da aprovacao dele e do CI verde. As especificacoes e o fluxo completo estao em `CLAUDE.md`.

## CI

O workflow `.github/workflows/ci.yml` roda em todo pull request para `develop` ou `main` e em todo push para `develop`:

- **Lint**: ESLint com a configuracao do Expo.
- **Typecheck**: `tsc --noEmit`.
- **Test**: Jest com `jest-expo`.
- **Database**: aplica as migrations em um Postgres local e roda os testes pgTAP.
- **Branch policy**: falha se um pull request para `main` nao vier de `develop`.

As branches `main` e `develop` exigem pull request e os cinco checks verdes para receber merge.

## Deploy

O workflow `.github/workflows/deploy.yml` roda quando um pull request de `develop` para `main` e mesclado. Ele gera o projeto Android com `expo prebuild`, compila o APK de release com Gradle e publica o arquivo em um GitHub Release com a tag `v<versao do app.json>-build.<numero da execucao>`.

O APK e assinado com a chave propria do projeto, guardada nos secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD` e `ANDROID_KEY_ALIAS`. O workflow falha se o APK sair com a chave de debug. Sem essa mesma chave nao da para atualizar um app ja instalado, entao mantenha uma copia dela fora do computador.

O build le `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` dos secrets do repositorio. Localmente, copie `.env.example` para `.env` e preencha os mesmos valores.

As builds 1 e 2 usavam a chave de debug. Quem tem uma delas precisa sincronizar, desinstalar e so entao instalar a nova.

O `versionCode` do Android e o numero da execucao do workflow, entao cada APK atualiza o anterior.
