# Plano: MF-31 — Filtro por tags (`tags[]`, `tagMatch`, Sugestão 12.f)

## Contexto

- Item: `docs/regras-de-negocio.md` → Sugestão 12.f; roadmap §6 → MF-14 derivado (após MF-30)
- Padrões: `.cursor/skills/add-search-filter/SKILL.md`
- Precedente: MF-28 (`ingredients[]`, `SearchIngredientTermsResolver`, ALL/ANY)

## Problema

`tags[]` e `tagMatch` já existem no contrato (`SearchRecipesCatalogFilters`), mas Prisma, in-memory, Zod e resolução no use case ignoram o filtro.

## Escopo

**Inclui**

- `TagsRepository.findById` + `SearchTagTermsResolver` (sem find-or-create)
- Default `tagMatch=ANY`; short-circuit vazio em ALL com termo desconhecido
- ANY: termos desconhecidos ignorados; se nenhum resolve, filtro omitido
- Prisma `where` + in-memory mirror
- Zod `tags` (string ou array, máx. 10) + `tagMatch`
- Unit (12.f) + e2e de wiring

**Não inclui**

- 12.g–12.l, modo despensa (14), alias/fuzzy (Sugestão 16)

## Passos

1. `findById` no port e adapters de `Tag`.
2. `SearchTagTermsResolver` + spec.
3. `recipeMatchesRequiredTags` helper.
4. `SearchRecipesUseCase`: resolução + short-circuit / omit.
5. Prisma e in-memory `findMany`.
6. Zod + controller.
7. Specs unitários e e2e.

## Arquivos principais

- `src/domain/application/repositories/tags-repository.ts`
- `src/domain/application/services/search-tag-terms-resolver.ts`
- `src/domain/application/use-cases/search-recipes/search-recipes.ts`
- `src/domain/application/use-cases/search-recipes/recipe-required-tags-match.ts`
- `src/infra/database/prisma/repositories/prisma-recipes-repository.ts`
- `test/repositories/in-memory-recipes-repository.ts`
- `src/infra/http/controllers/search-recipes.controller.ts`
- `src/domain/application/use-cases/search-recipes/search-recipes.spec.ts`
- `src/infra/http/controllers/search-recipes.controller.e2e-spec.ts`

## Testes

- Unit: ALL/ANY defaults, unknown tag, dedup, catalog id, receita sem tags, AND com query/ingredients
- E2E: `GET /recipes?tags=…` — 200 + shape; fixture mínima; `tagMatch` inválido → 400

## Verificação (obrigatória antes de concluir)

```bash
pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm test:e2e
```

## Critério de pronto

- `tags[]` + `tagMatch` filtram conforme 12.f; escopo / soft-delete / demais filtros intactos
- lint / typecheck / build / unit / e2e verdes

## Ao concluir

1. Atualizar backlog §5 e roadmap §6 em `docs/regras-de-negocio.md`.
2. Atualizar `docs/contexto-para-ias.md`.
3. Mover este plano para `docs/plans/completed/` (`git mv`).
