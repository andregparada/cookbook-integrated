# Plano: MF-15 — Perfil público

## Contexto

- Item: `docs/regras-de-negocio.md` → Sugestão 15; roadmap §6 → MF-15
- Padrões: `.cursor/skills/create-use-case/SKILL.md`; HTTP: `.cursor/skills/create-controller-e2e/SKILL.md`; filtro de `GET /recipes`: `.cursor/skills/add-search-filter/SKILL.md`
- Precedente: MF-11 (`GET /recipes/:id` público, `ResourceNotFoundError` → 404) e MF-35 (`authorUserName` case-insensitive em `findMany`; chef inexistente na **busca** é página vazia, não 404). `ChefsRepository.findByUserName` já existe e compara sem caixa (Prisma e in-memory)

## Problema

Não há rota nem use case para o perfil de um chef. `GET /recipes?authorUserName=` lista receitas, mas devolve `RecipeSearchResultItem` e, se o chef não existe, página vazia. A Sugestão 15 pede perfil com campos públicos, listagem em `RecipeCatalogCard` e 404 quando o `userName` não identifica um chef. Rascunho do autor não pode vazar nessas rotas, nem com JWT do próprio chef.

## Escopo

**Inclui**

- `GET /chefs/:userName` público: `userName`, `firstName`, `lastName`, `bio`, `avatarId` (nulos quando não houver). Sem `email`, `hashedPassword` nem `id` interno
- `GET /chefs/:userName/recipes` público: receitas `PUBLISHED` e não excluídas daquele chef, paginadas (`page` / `perPage` da Sugestão 13), `createdAt DESC` com desempate `id`, items em `RecipeCatalogCard`
- Lookup por `findByUserName` (case-insensitive). Chef inexistente, `userName` malformado ou reservado → `ResourceNotFoundError` (HTTP 404) nas duas rotas
- Listagem: o use case resolve o chef; se não houver, 404. Se houver, `findMany` com `scope=global`, `authorUserName` do `userName` persistido e `listReadModel=catalogCard`. Não passar por `SearchRecipesUseCase` (esse caminho marca `authorUserName` como filtro de catálogo e devolve `RecipeSearchResultItem`)
- Chef sem receita publicada: listagem 200 com `items: []` e `meta` coerente
- Rascunho e soft-delete ficam de fora mesmo com JWT do autor (Sugestão 15, regra 4; 12.k)
- `page` / `perPage` inválidos na listagem → HTTP 400, no mesmo Zod da busca

**Não inclui**

- `GET /@:userName` e `GET /@:userName/recipes`
- Alterar `GET /recipes?authorUserName=` (continua página vazia e `RecipeSearchResultItem`)
- Filtros de catálogo, `sortBy` ou `scope=mine` em `/chefs/:userName/recipes`. Combinar autor com outros filtros permanece em `GET /recipes`
- Upload ou URL de avatar (stub `avatarId`; Sugestão 1, regra 5)
- Modo despensa (MF-17), `GET /user/me`, edição de perfil
- Migration

## Fatias

### Fatia 1 — Ver o perfil público de um chef

- **Estado:** feita
- **Comportamento:** `GET /chefs/:userName` sem JWT devolve o perfil público. Caixa diferente no path encontra o mesmo chef. `userName` inexistente, curto demais, com caractere inválido ou reservado responde 404. A resposta não traz e-mail nem senha
- **Regra:** `docs/regras-de-negocio.md` → Sugestão 15, regras 1, 3, 5 e 6; Sugestão 1, regra 1 (unicidade case-insensitive)
- **Dados:** sem mudança de schema
- **Prova:** unit de `GetChefProfileUseCase` (happy path só com campos públicos; caixa diferente; inexistente / malformado / reservado → `left` `ResourceNotFoundError`); e2e do happy path sem JWT. Sem repetir o 404 no e2e
- **Receita:** `create-use-case`
- **Passos:**
  1. `GetChefProfileUseCase`: `findByUserName`; ausência → `left(new ResourceNotFoundError())`. Sucesso devolve só `userName`, `firstName`, `lastName`, `bio`, `avatarId`. Não chamar `UserName.create` para transformar formato inválido em 400
  2. Presenter HTTP com esses campos. Controller `@Public()` em `/chefs/:userName`. Registrar use case e controller no `HttpModule`
  3. Specs da fatia. Gate completo, incluindo e2e (HTTP)

### Fatia 2 — Listar as receitas publicadas do chef

- **Estado:** pendente
- **Comportamento:** `GET /chefs/:userName/recipes` sem JWT devolve `RecipeCatalogCard` paginado das `PUBLISHED` daquele chef, `createdAt DESC`. Rascunho e soft-delete não entram, inclusive para o autor autenticado. Chef inexistente, malformado ou reservado responde 404. Chef sem publicada devolve página vazia. `perPage` acima do máximo responde 400
- **Regra:** `docs/regras-de-negocio.md` → Sugestão 15, regras 2–6; Sugestão 12.i, regra 5; Sugestão 12.k, regra 5; Sugestão 12.b, regra 6 (`RecipeCatalogCard`); Sugestão 13
- **Dados:** sem mudança de schema
- **Prova:** unit de `GetChefRecipesUseCase` (só publicadas do chef; rascunho e soft-delete fora; outro autor fora; 404 nos três casos de `userName`; chef sem publicada → `items` vazio e `isRight()`; paginação; `listReadModel` de card, sem campos de `RecipeSearchResultItem`); e2e do happy path (`items` + `meta`, card sem `status` / tempos / autor) e do 400 de `perPage`. Sem repetir 404, rascunho nem página vazia no e2e
- **Receita:** `create-use-case`
- **Passos:**
  1. `GetChefRecipesUseCase`: mesmo lookup 404 da fatia 1. Com chef, `recipesRepository.findMany` em `scope=global`, `authorUserName` igual ao `userName` persistido, `listReadModel=catalogCard`, `page` e `perPage`. Sem `SearchRecipesUseCase` e sem outros filtros de catálogo
  2. Zod de query no molde de `page` / `perPage` da busca. Presenter reusa `RecipeCatalogCardPresenter`. Controller `@Public()` em `/chefs/:userName/recipes`. Registrar no `HttpModule`
  3. Specs da fatia. Gate completo, incluindo e2e (HTTP + Prisma na listagem)

## Arquivos principais

- `src/domain/application/use-cases/get-chef-profile.ts` (+ spec)
- `src/domain/application/use-cases/get-chef-recipes.ts` (+ spec)
- `src/infra/http/controllers/get-chef-profile.controller.ts` (+ e2e)
- `src/infra/http/controllers/get-chef-recipes.controller.ts` (+ e2e)
- `src/infra/http/presenters/chef-public-profile-presenter.ts`
- `src/infra/http/http.module.ts`
- `src/domain/application/repositories/chefs-repository.ts` (já tem `findByUserName`)
- `src/domain/application/repositories/recipes-repository.ts` (`findMany` já filtra `authorUserName`)

## Testes

- Unit: regras da Sugestão 15 e branches `Either` (`ResourceNotFoundError`; listagem vazia com chef existente)
- E2E: happy path das duas rotas públicas; 400 de paginação na listagem. Sem duplicar 404, caixa, rascunho nem chef sem receita

## Verificação (obrigatória antes de concluir)

```bash
pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm check:docs && pnpm test:e2e
```

## Critério de pronto

- Perfil e listagem conforme a Sugestão 15; `GET /recipes?authorUserName=` intacto
- Resposta pública sem e-mail nem senha; rascunho e soft-delete fora das duas rotas
- lint / typecheck / build / unit / e2e / check:docs verdes

## Ao concluir

1. Em `docs/regras-de-negocio.md`: marcar o título da Sugestão 15 com ✅. Na §2, tirar “Ausência de perfil público por `userName`” das lacunas. Na §4, a linha **Perfil público** permanece. Na §5, a linha de perfil público descreve as duas rotas e troca o plano por **MF-15** ✅. Na §6, tirar a linha do MF-15 da tabela “Ainda falta” e renumerar (MF-17 continua).
2. Em `docs/contexto-para-ias.md`: na tabela de rotas, `GET /chefs/:userName` e `GET /chefs/:userName/recipes` (públicas). Em “O que ainda falta”, tirar o perfil público e a listagem por autor.
3. Mover este plano para `docs/plans/completed/` (`git mv`). Não reescrever o arquivo movido e não editar `docs/plans/completed/plano-melhorias-fundacao.md`.
