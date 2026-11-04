# Plano: MF-30 — Filtro por ingredientes excluídos (`excludeIngredients[]`, Sugestão 12.e)

## Contexto

- Item: `docs/regras-de-negocio.md` → Sugestão 12.e; roadmap §6 → MF-14 derivado (após MF-28)
- Padrões: `.cursor/skills/add-search-filter/SKILL.md`
- Precedente: MF-28 (`ingredients[]`, `SearchIngredientTermsResolver`, `resolveIngredientFilters`)

## Problema

`excludeIngredients[]` já existe no contrato (`SearchRecipesCatalogFilters`), mas Prisma, in-memory, Zod e resolução no use case ignoram o filtro.

## Escopo

**Inclui**

- Resolução de termos via `SearchIngredientTermsResolver` (sem find-or-create)
- Semântica NOT ANY; termos não cadastrados ignorados; precedência sobre `ingredients[]` (interseção → página vazia)
- Prisma `where` + in-memory mirror
- Zod `excludeIngredients` (string ou array)
- Unit (12.e) + e2e de wiring (sem repetir cenários do unit)

**Não inclui**

- 12.f–12.l, modo despensa (14), alias/fuzzy (Sugestão 16)

## Passos

1. Helper `recipeMatchesExcludedIngredients` (NOT ANY).
2. Estender `resolveIngredientFilters` para `excludeIngredients` + overlap short-circuit.
3. Prisma: compor inclusão e exclusão sem colidir na chave `ingredients`.
4. In-memory mirror.
5. Zod + controller.
6. Specs unitários e e2e.

## Arquivos principais

- `src/domain/application/use-cases/search-recipes/search-recipes.ts`
- `src/domain/application/use-cases/search-recipes/recipe-excluded-ingredients-match.ts`
- `src/infra/database/prisma/repositories/prisma-recipes-repository.ts`
- `test/repositories/in-memory-recipes-repository.ts`
- `src/infra/http/controllers/search-recipes.controller.ts`
- `src/domain/application/use-cases/search-recipes/search-recipes.spec.ts`
- `src/infra/http/controllers/search-recipes.controller.e2e-spec.ts`

## Testes

- Unit: NOT ANY, unknown term, dedup, catalog id, overlap com `ingredients[]`, AND inclusão+exclusão distintos
- E2E: `GET /recipes?excludeIngredients=…` — 200 + shape; fixture mínima (ex.: uma receita excluída → `items: []`); sem assert de regras 12.e já cobertas no unit

## Verificação (obrigatória antes de concluir)

```bash
pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm test:e2e
```

## Critério de pronto

- `excludeIngredients[]` filtra conforme 12.e; precedência sobre inclusão; escopo / soft-delete / `query` intactos
- lint / typecheck / build / unit / e2e verdes

## Ao concluir

1. Atualizar backlog §5 e roadmap §6 em `docs/regras-de-negocio.md`.
2. Atualizar `docs/contexto-para-ias.md`.
3. Mover este plano para `docs/plans/completed/` (`git mv`).
