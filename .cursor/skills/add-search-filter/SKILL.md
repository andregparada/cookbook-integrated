---
name: add-search-filter
description: >-
  Wires one catalog search filter already declared in SearchRecipesCatalogFilters
  through Prisma where, in-memory mirror, Zod query params, and unit/e2e specs.
  Use when adding or enabling a GET /recipes filter (filtro de busca, MF-14 item
  12.x) such as excludeIngredients, tags, difficultyLevel, or sortBy. Do not use
  when adding a new use case, repository port, or HTTP route outside search
  (create-use-case) or when only scaffolding a controller without filter logic
  (create-controller-e2e).
---

# Add a search catalog filter

One filter per task. Skip steps for files already updated.

## 0. Preconditions

- The product rule is in `docs/regras-de-negocio.md`.
- The field exists on `SearchRecipesCatalogFilters` and is normalized in `normalizeCatalogFilters` / counted in `hasCatalogFilters` (`src/domain/application/use-cases/search-recipes/search-recipes-params.ts`).
- If the field is missing from the VO, stop — define the contract first (plan or code), then return to this skill.

## 1. Domain use case (only when needed)

Most filters do **not** need a new use case or port.

Change `search-recipes.ts` only when the filter adds **domain orchestration** beyond passing params to the repository — precedent: unresolved ingredient names with `ingredientMatch` (`search-recipes.ts`).

Otherwise `SearchRecipesUseCase` already forwards `catalogFilters` to `RecipesRepository.search`.

## 2. Repository `where` (Prisma)

`src/infra/database/prisma/repositories/prisma-recipes-repository.ts` — extend the search `where` for the new filter. Keep `deletedAt: null`, status/scope rules, and AND composition with existing filters.

Precedents: MF-27 (`query` substring), MF-28 (`ingredients[]` + `ingredientMatch`).

## 3. In-memory mirror

`test/repositories/in-memory-recipes-repository.ts` — apply the same filter semantics so unit specs stay honest without Prisma.

## 4. HTTP query (Zod)

`src/infra/http/controllers/search-recipes.controller.ts` — add query fields to `searchRecipesQuerySchema`, pass through to `searchRecipes.execute({ … })`.

Use the same coercion patterns as `ingredients` (string or array) when the filter is a list.

## 5. Tests

Harness compartilhado: `test/sut/search-recipes-sut.ts` (`makeSearchRecipesSut`, `seedChef`, `seedPublishedRecipe`, `seedIngredient`, `seedTag`).

- **Unit — família do filtro:** novo caso em `search-recipes-<família>.spec.ts` (crie o arquivo se a família ainda não existir). Use o harness. Famílias atuais: `search-recipes-query.spec.ts`, `search-recipes-ingredients.spec.ts`, `search-recipes-tags.spec.ts`, `search-recipes-difficulty.spec.ts`, `search-recipes-total-time.spec.ts`, `search-recipes-sort.spec.ts`.
- **Unit — orquestração:** `search-recipes.spec.ts` só quando a regra é escopo, paginação, read model ou short-circuit do use case — não filtro de catálogo.
- **Unit — params:** normalização e `hasCatalogFilters` continuam em `search-recipes-params.spec.ts`.
- Por filtro novo: cubra os ramos da regra; um caso de composição AND com filtro já existente quando a regra combina filtros; um único caso de visibilidade (publicado permanece, rascunho e soft-delete saem) — sem duplicar o par copiado de escopo.
- **E2E:** wiring smoke em `search-recipes.controller.e2e-spec.ts` — um `GET /recipes?…` com status 200, `items`/`meta`, e param chegando no Prisma (fixture mínima). Regras 12.x ficam só no unit. E2E negativo só quando pipe/guard (ex.: `ingredientMatch` inválido → 400). Nomes de fixture seguem `.cursor/rules/test-pyramid.mdc`.

## 6. Verify

Run the full gate in `AGENTS.md`, including `pnpm test:e2e` (HTTP + Prisma adapter changed).
