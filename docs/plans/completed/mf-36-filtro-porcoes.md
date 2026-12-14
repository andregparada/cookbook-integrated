# Plano: MF-36 — Filtro por porções mínimas (Sugestão 12.l)

## Contexto

- Item: `docs/regras-de-negocio.md` → Sugestão 12.l (e Sugestão 7, regra 4); roadmap §6 → MF-14 derivado (após MF-35), último filtro da busca
- Padrões: `.cursor/skills/add-search-filter/SKILL.md`
- Precedente: MF-33 (`maxTotalTimeInMinutes`: escalar numérico, `null` fora do resultado, Zod `z.coerce.number().int()`, fragmento no `AND` do Prisma e espelho in-memory) e MF-32 (coluna escalar direta no `where`, sem migration)
- Contrato já existe em `src/domain/application/use-cases/search-recipes/search-recipes-params.ts`: `minServings` está em `SearchRecipesCatalogFilters`, passa por `normalizeCatalogFilters` e **já conta** em `hasCatalogFilters` (read model `RecipeSearchResultItem`). Não reimplementar isso
- Coluna `servings Int?` já existe em `recipes`; o domínio garante `servings` `null` ou inteiro `>= 1` (`Recipe`, Sugestão 7, regra 3)

## Problema

`GET /recipes` não lê `minServings`. `PrismaRecipesRepository.findMany` e `InMemoryRecipesRepository.findMany` ignoram o campo, então “receitas que sirvam pelo menos 4” não existe na busca. Tratar `servings` `null` como “qualquer quantidade” faria receita sem porções declaradas aparecer no filtro, o que a 12.l, regra 2, proíbe.

## Escopo

**Inclui**

- Predicado, quando `minServings` está definido: a receita entra se `servings >= minServings` (12.l, regra 1)
- `servings` `null`: fora do resultado sempre que o filtro é aplicado; sem escape (12.l, regra 2; a análise de domínio só prevê escape “futuro”)
- `minServings` omitido: sem restrição; receitas com `servings` `null` continuam no resultado (12.b, regra 3)
- Vale nos dois escopos, como os demais filtros de catálogo (12.b, regra 1). Só 12.i tem exceção para `mine`; 12.l não tem
- Composição AND com os filtros já ligados (12.b) e ordenação (12.j) intacta (12.j, regra 6)
- Zod: `minServings: z.coerce.number().int().min(1).optional()`. Não inteiro, `< 1` ou vazio (`?minServings=` vira `0`) → HTTP 400 (12.l, regra 3; 12.b, regra 5)
- Unit das regras 12.l + e2e de wiring e de 400 do pipe

**Não inclui**

- Use case, port ou resolver novos. `SearchRecipesUseCase` já repassa `catalogFilters`. Sem `create-use-case`
- Migration ou índice: `servings` já é coluna escalar comparável no `where`
- `maxServings` (12.l, regra 4) e escape tipo `includeUnspecifiedServings`
- Expor `servings` em `RecipeSearchResultItem` / presenters: 12.b, regra 6 não lista o campo. Alterar `hasCatalogFilters`
- Alterar `servings` na entidade, no create ou no edit (12.l, regra 5)
- Despensa (Sugestão 14) e utensílios (12.m)

## Fatias

### Fatia 1 — Buscar receitas que servem pelo menos N porções

- **Comportamento:** `GET /recipes?minServings=N` devolve só receitas com `servings >= N`, excluindo as sem porções declaradas, combinado por AND com os demais filtros, em `global` e em `mine`
- **Regra:** `docs/regras-de-negocio.md` → Sugestão 12.l, regras 1–3 e 5; Sugestão 7, regra 4; Sugestão 12.b, regras 1, 3 e 5
- **Dados:** sem mudança de schema
- **Prova:** unit em `search-recipes-servings.spec.ts` (ramos da regra); e2e de wiring + 400 do pipe em `search-recipes.controller.e2e-spec.ts`
- **Receita:** `add-search-filter`
- **Passos:**
  1. Prisma: `buildMinServingsFiltersWhere` em `prisma-recipes-repository.ts` — `{}` quando `minServings` é `undefined`; senão `{ servings: { gte: minServings } }` (`gte` já descarta `NULL` no Postgres). Acrescentar via `appendWhereFragment` no `AND` de `findMany`.
  2. In-memory: em `findMany`, se `minServings !== undefined`, rejeitar `recipe.servings === null` ou `recipe.servings < minServings`. Aplicar nos dois escopos.
  3. Zod + controller em `search-recipes.controller.ts`: campo `minServings` no schema, desestruturar e repassar em `searchRecipes.execute`.
  4. Specs (ver **Testes**). Gate completo, incluindo e2e (HTTP + Prisma).

## Arquivos principais

- `src/infra/database/prisma/repositories/prisma-recipes-repository.ts`
- `test/repositories/in-memory-recipes-repository.ts`
- `src/infra/http/controllers/search-recipes.controller.ts`
- `src/domain/application/use-cases/search-recipes/search-recipes-servings.spec.ts` (novo, família do filtro)
- `src/infra/http/controllers/search-recipes.controller.e2e-spec.ts`

## Testes

- Unit (`search-recipes-servings.spec.ts`, harness `search-recipes-sut.ts`): `servings` acima e igual a `minServings` entram, abaixo fica de fora; `servings` `null` fora com o filtro; `minServings` omitido não restringe e mantém a receita `null`; read model `RecipeSearchResultItem` com o filtro; `scope=mine` aplica o filtro (inclusive sobre `DRAFT` do ator); AND com um filtro já existente (`maxTotalTimeInMinutes` ou `difficultyLevel`); um caso de visibilidade no global (publicada fica, rascunho e soft-delete saem)
- E2E: uma publicada com `servings: 2` e `GET /recipes?query=<nome>&minServings=4` → 200, `items` e `meta`, `items: []`. `minServings=0` → 400; `minServings=2.5` → 400. Sem repetir `null`, `mine` nem AND no e2e

## Verificação (obrigatória antes de concluir)

```bash
pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm check:docs && pnpm test:e2e
```

## Critério de pronto

- Filtro conforme 12.l; escopo, soft-delete, ordenação e filtros 12.c–12.j intactos; create/edit de receita sem mudança
- lint / typecheck / build / unit / e2e / check:docs verdes

## Ao concluir

1. Em `docs/regras-de-negocio.md`: marcar o título da Sugestão 12.l com ✅; na §5, trocar `MF-36 (12.l)` por **MF-36** ✅ (12.l) na linha de filtros, acrescentar `minServings` (12.l) ao estado atual e tirar “Filtro 12.l restante”; na §6, tirar a linha do MF-14 da tabela “Ainda falta” e incluir `minServings` (12.l) na lista de filtros entregues.
2. Em `docs/contexto-para-ias.md`: acrescentar `minServings` (inteiro `>= 1`; `servings` `null` fora; vale em `global` e `mine`) em “Implementado na busca hoje”, tirar `servings` de “já declara … ainda não ligados” e tirar a linha “Restante dos filtros de busca (12.l …)” de “O que ainda falta”.
3. Mover este plano para `docs/plans/completed/` (`git mv`). Não reescrever o arquivo movido e não editar `docs/plans/completed/plano-melhorias-fundacao.md`.
