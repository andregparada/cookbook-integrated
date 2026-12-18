# Plano: MF-39 — Ingredientes e utensílios opcionais

## Contexto

- Item: `docs/regras-de-negocio.md` → Sugestão 19; roadmap §6 → MF-39
- Padrões: `.cursor/skills/create-use-case/SKILL.md`; HTTP: `.cursor/skills/create-controller-e2e/SKILL.md`; filtro de `GET /recipes`: `.cursor/skills/add-search-filter/SKILL.md`
- Precedente: MF-37 (`RecipeUtensilNames`, omitir preserva / lista substitui, detalhe `{ id, name }`) e MF-22 (linha de ingrediente no agregado); filtros já ligados: MF-30 (`excludeIngredients[]`), MF-28 (`ingredients[]`) e MF-38 (`utensils[]`)

## Problema

Toda linha de `RecipeIngredient` e todo vínculo em `_RecipeToUtensil` contam como necessidade da receita. O payload não tem `optional`. `excludeIngredients[]` remove por presença do `ingredientId`. `utensils[]` casa qualquer utensílio associado. Publicar exige ao menos uma linha, sem distinguir guarnição. O autor só descreve a dispensa em `note` ou `instructions`, e a busca não lê esses campos.

`pantryIngredients` está declarado em `SearchRecipesCatalogFilters` e não tem `where`, controller nem caso de uso. A regra 13 da Sugestão 19 é o contrato do MF-17 quando a despensa for ligada.

## Escopo

**Inclui**

- `optional` na linha de ingrediente e no vínculo receita–utensílio. `Ingredient` e `Utensil` globais sem o campo (regra 1)
- Omissão no create e no edit grava `optional = false`. Linhas e vínculos já persistidos nascem obrigatórios. Valor que não é booleano responde HTTP 400 (regra 2)
- `note`, `instructions` e `unit` (inclusive `TO_TASTE`) não alteram o flag (regra 3)
- Ingrediente obrigatório para a receita quando ao menos uma linha daquele `ingredientId` tem `optional = false`. Linhas do mesmo ingrediente continuam distintas (regra 4)
- Utensílio: no máximo um vínculo por `normalizedName`. Nome repetido no payload vira um vínculo; se uma ocorrência é obrigatória, o vínculo fica obrigatório (regra 5)
- Create e edit de ingrediente levam `optional` na linha, no estado desejado completo da lista. A mesma linha pode mudar de flag (regra 6)
- Create e edit de utensílio: string (contrato da Sugestão 18) significa obrigatório; objeto `{ name, optional? }` informa o nome e o flag. Omitir `utensils` na edição preserva vínculos e flags; enviar a lista substitui o conjunto, inclusive os flags; `[]` limpa (regra 7; Sugestão 18, regra 6)
- `RecipeDetails` e o presenter de `GET /recipes/:id` expõem `optional` em cada linha e em cada utensílio `{ id, name, optional }` (regra 8)
- Publicar e editar receita `PUBLISHED` exigem ao menos uma linha com `optional = false`. Só linhas opcionais produzem `RecipeNotPublishableError` (já mapeado para HTTP 400), com o issue `ingredients`. Rascunho pode ter zero linhas obrigatórias. Zero utensílios obrigatórios continua válido na publicação (regra 9)
- `excludeIngredients[]` remove a receita só quando o ingrediente excluído é obrigatório para ela. Ingrediente somente opcional mantém a receita. O curto-circuito de conflito com `ingredients[]` (12.e, regra 3) permanece: a página fica vazia, mesmo se o ingrediente for só opcional na receita (regra 10)
- `ingredients[]` (`ALL` e `ANY`) continua por presença, linha obrigatória ou opcional (regra 11)
- `utensils[]` (`ANY` e `ALL`) só é satisfeito por vínculo com `optional = false`. Receita sem utensílio obrigatório fica de fora quando o filtro está aplicado (regra 12)

**Não inclui**

- Modo despensa (Sugestão 14, MF-17): numerador, denominador, `coveragePercent` e `missingIngredients[]` (regra 13). Não há consulta de despensa para adaptar
- Parâmetro de exclusão de utensílios (regra 14; Sugestão 18, regra 9)
- Ler `optional` em `query`, tags, dificuldade, tempo, porções, autor, ordenação, paginação ou visibilidade (regra 15)
- `optional` em `RecipeCatalogCard`, `RecipeAuthorWorkspaceItem` ou `RecipeSearchResultItem` (regra 8)
- Reescrever o texto das regras formalizadas das sugestões 4, 9, 12.d, 12.e, 12.m e 18. Onde a Sugestão 19 diverge, vale a 19
- Inferir o flag a partir de “opcional”, “se quiser” ou “pode usar panela comum” em `note` ou `instructions` (regra 3)
- Alias de catálogo, rota própria de utensílio ou ingrediente, e coluna `optional` no catálogo global

## Fatias

### Fatia 1 — Gravar o flag ao criar a receita e devolvê-lo no detalhe

- **Estado:** pendente
- **Comportamento:** no `POST /recipes`, cada linha aceita `optional` e cada item de `utensils` aceita string ou `{ name, optional? }`. Campo omitido ou string grava obrigatório. `GET /recipes/:id` devolve `optional` na linha e no utensílio. Valor que não é booleano responde 400. Nome de utensílio repetido vira um vínculo, obrigatório se qualquer ocorrência for obrigatória. `TO_TASTE` com flag omitido grava obrigatório. Publicar, despublicar e soft delete não apagam o flag nem o catálogo. A busca, até as fatias 4 e 5, continua casando qualquer linha e qualquer vínculo.
- **Regra:** `docs/regras-de-negocio.md` → Sugestão 19, regras 1–5 e 8; regra 6 só no create; regra 7 só no create
- **Dados:** coluna `optional BOOLEAN NOT NULL DEFAULT false` em `recipe_ingredients`. A N:N implícita `_RecipeToUtensil` não cabe flag: vira o model explícito `RecipeUtensil` (`recipe_utensils`: `id`, `recipeId`, `utensilId`, `optional` default `false`, `@@unique([recipeId, utensilId])`). A migration copia `"A"` → `recipe_id`, `"B"` → `utensil_id`, `optional = false`, e remove `_RecipeToUtensil`.
- **Prova:** unit do VO de utensílios (string e objeto, dedup com ocorrência obrigatória vencendo, teto de 10 depois do dedup); unit do `CreateRecipeUseCase` (omissão grava `false`, linha opcional persiste, duas linhas do mesmo ingrediente com flags diferentes, `TO_TASTE` não liga o flag); unit do mapper HTTP 400; e2e do `POST` + `GET` com flag `true`, do 400 do pipe, e de publish seguido de `GET` ainda com o flag
- **Receita:** `create-use-case`
- **Passos:**
  1. `RecipeIngredient.optional` (default `false` no `create` e nas factories). Mapper Prisma lê e grava a coluna. `updateRecipeIngredients` ainda pode omitir o campo até a fatia 2: o `update` do Prisma não zera coluna ausente.
  2. Trocar `Recipe.utensilIds` por vínculos `{ utensilId, optional }`. Call sites que só precisam do id derivam da lista. `RecipeUtensilNames.create` passa a receber `{ name, optional }[]` já normalizado (string e `optional` omitido viram `false` antes do VO). No dedup, ocorrência obrigatória torna o vínculo obrigatório.
  3. `RecipeCatalogResolver.resolveUtensilLinks` devolve o id do catálogo e o flag. Create grava os vínculos. `RecipeDetails` expõe utensílio como `{ id, name, optional }` — o flag não entra na entidade `Utensil`. Presenter e linhas de ingrediente incluem `optional`.
  4. Prisma: `include` do join no `findById` e no detalhe; `save` / create regravam o join com `optional`, para publish, unpublish e soft delete não caírem no default. In-memory no mesmo contrato. A busca in-memory e o `where` de `utensils[]` / `excludeIngredients[]` seguem sobre todos os vínculos e todas as linhas.
  5. Zod: `optional: z.boolean().optional()` na linha; `utensils` como união de string trimada (1–50) ou `{ name, optional? }`. `InvalidRecipeUtensilsError` continua 400.
  6. Specs da fatia. Gate completo, incluindo e2e (HTTP + Prisma).

### Fatia 2 — Preservar ou substituir o flag na edição

- **Estado:** pendente
- **Comportamento:** no `PUT /recipes/:id`, omitir `utensils` mantém vínculos e flags; enviar a lista substitui os dois; `[]` remove todos. A lista de ingredientes continua o estado desejado completo: a mesma linha muda de flag. O ator continua o autor.
- **Regra:** `docs/regras-de-negocio.md` → Sugestão 19, regras 6 e 7
- **Dados:** sem mudança de schema
- **Prova:** unit do `EditRecipeUseCase` (omitir preserva, lista substitui inclusive o flag, `[]` limpa, linha com o mesmo id muda `optional`, nome inválido → `left`); e2e de wiring: `PUT` sem `utensils` preserva `optional` no detalhe
- **Receita:** `create-use-case`
- **Passos:**
  1. `EditRecipeUseCaseRequest.utensils` no mesmo contrato da fatia 1. `undefined` não chama o resolver; lista presente passa pelo VO e por `resolveUtensilLinks`.
  2. `RecipeIngredientInput.optional?: boolean`. O resolver grava `false` quando o campo vem omitido. `updateRecipeIngredients` persiste `optional` junto de `ingredientId`, `amount`, `unit`, `position` e `note`. O `WatchedList` já trata o mesmo id como item atualizado.
  3. Zod do edit igual ao do create.
  4. Specs da fatia. Gate completo, incluindo e2e.

### Fatia 3 — Publicar e gravar publicada exige uma linha obrigatória

- **Estado:** pendente
- **Comportamento:** `POST` de publicação e `PUT` de receita `PUBLISHED` falham com `RecipeNotPublishableError` quando toda linha é opcional ou quando não há linha. Rascunho só com linhas opcionais grava. Receita com uma linha obrigatória e outras opcionais publica. Utensílio só opcional, ou zero utensílios, não bloqueia a publicação.
- **Regra:** `docs/regras-de-negocio.md` → Sugestão 19, regra 9 (e Sugestão 4 no piso de publicação, que a 19 restringe)
- **Dados:** sem mudança de schema
- **Prova:** unit de `getPublishabilityIssues` / `PublishRecipeUseCase` / `EditRecipeUseCase` (só opcionais → `left` e o rascunho permanece; mistura com uma linha obrigatória → publica; rascunho só opcional → `right`; zero utensílios obrigatórios → publica); e2e: publicar rascunho só com linhas opcionais → 400. Os outros ramos ficam no unit
- **Receita:** `create-use-case`
- **Passos:**
  1. `getPublishabilityIssues` também emite `ingredients` quando nenhuma linha tem `optional = false`. Zero linhas continua emitindo `ingredients`. Não criar erro novo. Não olhar utensílio.
  2. O piso já passa por `recipe.publish()` e por `validateRecipeContentForPersist` na edição de `PUBLISHED`. Rascunho segue sem `checkPublishability`.
  3. Specs da fatia. Gate completo, incluindo e2e.

### Fatia 4 — Excluir só ingrediente obrigatório

- **Estado:** pendente
- **Comportamento:** `excludeIngredients[]` tira a receita quando o ingrediente excluído tem ao menos uma linha obrigatória. Ingrediente só opcional deixa a receita no resultado. `ingredients[]` continua incluindo a receita pela presença, seja a linha obrigatória ou opcional. O mesmo termo em `ingredients[]` e `excludeIngredients[]` continua esvaziando a página, mesmo quando a receita só tem linha opcional daquele ingrediente.
- **Regra:** `docs/regras-de-negocio.md` → Sugestão 19, regras 4, 10 e 11
- **Dados:** sem mudança de schema
- **Prova:** unit em `search-recipes-ingredients.spec.ts` (a família já cobre inclusão e exclusão): só opcional mantém a receita na exclusão; linha obrigatória remove; o mesmo `ingredientId` com uma linha obrigatória e outra opcional remove; linha opcional satisfaz `ALL` e `ANY`; composição AND com um filtro já existente; um caso de visibilidade (publicado permanece, rascunho e soft-delete saem). Unit do curto-circuito: termo nas duas listas → página vazia com receita só opcional. E2E existente de `excludeIngredients` segue o wiring; sem e2e novo do ramo
- **Receita:** `add-search-filter`
- **Passos:**
  1. No `where` do Prisma, a exclusão passa a ser `none` de linha com `ingredientId` na lista **e** `optional = false`. `ingredients[]` permanece `some` por `ingredientId`, sem ler `optional`.
  2. No in-memory, os ids entregues a `recipeMatchesExcludedIngredients` são só os `ingredientId` com ao menos uma linha obrigatória. `recipeMatchesRequiredIngredients` continua recebendo todo id presente.
  3. Não alterar o curto-circuito de interseção em `search-recipes.ts` (linhas que comparam `resolvedIncludeIds` e `resolvedExcludeIds`).
  4. Estender o harness de busca para gravar `optional` na linha. Specs da fatia. Gate completo, incluindo e2e (o adapter Prisma da busca muda).

### Fatia 5 — Busca por utensílio só casa vínculo obrigatório

- **Estado:** pendente
- **Comportamento:** `utensils[]` com `ANY` ou `ALL` só é satisfeito por vínculo `optional = false`. Vínculo só opcional não entra. Receita sem utensílio obrigatório fica de fora quando o filtro está aplicado. Nome ou id sem catálogo, teto de 10, default `ANY` e `utensilMatch` inválido → 400 permanecem os da Sugestão 12.m.
- **Regra:** `docs/regras-de-negocio.md` → Sugestão 19, regra 12
- **Dados:** sem mudança de schema
- **Prova:** unit em `search-recipes-utensils.spec.ts`: vínculo obrigatório satisfaz `ANY` e `ALL`; só opcional não satisfaz; receita sem vínculo obrigatório fica de fora; composição AND com um filtro já existente; um caso de visibilidade. E2E existente de `utensils` segue o wiring; sem e2e novo do ramo. O 400 de `utensilMatch` inválido já existe
- **Receita:** `add-search-filter`
- **Passos:**
  1. No `where` do Prisma, `some` do join exige o utensílio **e** `optional = false`, em `ANY` e em cada termo de `ALL`.
  2. No in-memory, os ids entregues a `recipeMatchesRequiredUtensils` são só os vínculos com `optional = false`.
  3. Estender o harness para gravar `optional` no vínculo. Specs da fatia. Gate completo, incluindo e2e.

## Arquivos principais

- `prisma/schema.prisma` e a migration do flag + `recipe_utensils`
- `src/domain/enterprise/entities/recipe-ingredient.ts`
- `src/domain/enterprise/entities/recipe.ts`
- `src/domain/enterprise/entities/value-objects/recipe-utensil-names.ts` (+ spec)
- `src/domain/enterprise/entities/value-objects/recipe-details.ts`
- `src/domain/application/services/recipe-catalog-resolver.ts`
- `src/domain/application/use-cases/create-recipe.ts` (+ spec)
- `src/domain/application/use-cases/edit-recipe.ts` (+ spec)
- `src/domain/application/use-cases/publish-recipe.ts` (+ spec)
- `src/domain/application/use-cases/search-recipes/search-recipes.ts` (+ spec do curto-circuito)
- `src/domain/application/use-cases/search-recipes/recipe-excluded-ingredients-match.ts`
- `src/domain/application/use-cases/search-recipes/recipe-required-utensils-match.ts`
- `src/domain/application/use-cases/search-recipes/search-recipes-ingredients.spec.ts`
- `src/domain/application/use-cases/search-recipes/search-recipes-utensils.spec.ts`
- `src/infra/database/prisma/repositories/prisma-recipes-repository.ts`
- `src/infra/database/prisma/mappers/prisma-recipe-ingredient-mapper.ts`
- `src/infra/database/prisma/mappers/prisma-recipe-details-mapper.ts`
- `src/infra/database/prisma/mappers/prisma-recipe-mapper.ts`
- `test/repositories/in-memory-recipes-repository.ts`
- `src/infra/http/schemas/recipe-request.schemas.ts`
- `src/infra/http/controllers/create-recipe.controller.ts` (+ e2e)
- `src/infra/http/controllers/edit-recipe.controller.ts` (+ e2e)
- `src/infra/http/controllers/publish-recipe.controller.ts` (+ e2e)
- `src/infra/http/presenters/recipe-details-presenter.ts`

## Testes

- Unit: flag default, dedup de utensílio, publicação (`Either`) e ramos de exclusão / `utensils[]` / presença em `ingredients[]`
- E2E: happy path de create, detalhe, edit sem o campo, e o 400 de publicar só com linhas opcionais (wiring). Sem repetir os ramos de busca nem os de `EditRecipeUseCase` no e2e

## Verificação (obrigatória antes de concluir)

```bash
pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm check:docs && pnpm test:e2e
```

## Critério de pronto

- Create, edit e detalhe persistem e expõem `optional`; omissão e string de utensílio gravam obrigatório; dados já gravados permanecem obrigatórios
- Publicar e editar `PUBLISHED` exigem uma linha obrigatória; rascunho aceita só linhas opcionais; utensílio não entra nesse piso
- `excludeIngredients[]` e `utensils[]` usam só o vínculo obrigatório; `ingredients[]` segue por presença; conflito inclusão+exclusão continua com página vazia
- Listagens sem `optional`; filtros neutros sem ler o flag
- lint / typecheck / build / unit / e2e / check:docs verdes

## Ao concluir

1. Em `docs/regras-de-negocio.md`: marcar o título da Sugestão 19 com ✅. Não reescrever as regras formalizadas das sugestões 4, 9, 12.d, 12.e, 12.m, 14 e 18. Na §4, a linha **Vínculo opcional** permanece. Na §5, a linha de ingrediente / utensílio `optional` descreve o flag entregue e troca o plano por **MF-39** ✅. Na §6, tirar a linha do MF-39 da tabela “Ainda falta” e renumerar (MF-15 e MF-17 continuam). O parágrafo de filtros entregues cita que exclusão e `utensils[]` consideram só o vínculo obrigatório e que `ingredients[]` segue por presença.
2. Em `docs/contexto-para-ias.md`: na publicação, o piso passa a ser uma linha com `optional = false`. No bullet de utensílios, o payload aceita string (obrigatório) ou `{ name, optional? }`, omitir preserva flags, e o detalhe expõe `{ id, name, optional }`. No bullet de ingredientes, `optional` na linha (default `false`). Em “Implementado na busca hoje”, `excludeIngredients[]` remove só ingrediente obrigatório e `utensils[]` só casa vínculo obrigatório; `ingredients[]` continua por presença. A despensa segue em “O que ainda falta”, com a regra 13 da Sugestão 19 como contrato do MF-17.
3. Mover este plano para `docs/plans/completed/` (`git mv`). Não reescrever o arquivo movido e não editar `docs/plans/completed/plano-melhorias-fundacao.md`.
