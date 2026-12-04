# Plano: MF-32 — Filtro por dificuldade (`difficultyLevel`, Sugestão 12.g)

## Contexto

- Item: `docs/regras-de-negocio.md` → Sugestão 12.g; roadmap §6 → MF-14 derivado (após MF-31)
- Padrões: `.cursor/skills/add-search-filter/SKILL.md`
- Precedente: MF-31 (`tags[]` no `where` do Prisma e no espelho in-memory; Zod string ou array)

## Problema

`difficultyLevel` já está em `SearchRecipesCatalogFilters`, entra em `normalizeCatalogFilters` (`omitEmptyArray`) e em `hasCatalogFilters` (`search-recipes-params.ts`). `GET /recipes` não lê o query param, e `PrismaRecipesRepository.findMany` / `InMemoryRecipesRepository.findMany` não restringem por ele. O enum de domínio (`easy` | `medium` | `hard` em `recipe.ts`) e a conversão Prisma (`Easy` | `Medium` | `Hard` em `enum-mappers.ts`) já existem no create/edit.

## Escopo

**Inclui**

- Semântica OR: a receita entra se `difficultyLevel` estiver na lista informada
- Lista vazia ou omitida = sem restrição (já coberto por `omitEmptyArray`; não reimplementar)
- `null` na receita não satisfaz o filtro (não está no enum informado)
- Prisma `where` com `in`, valores convertidos por `mapDifficultyLevelToPrisma`; AND com `deletedAt`, escopo, `query`, ingredientes e tags
- Espelho in-memory com a mesma regra
- Zod: `difficultyLevel` string ou array de `DifficultyLevel`; valor fora do enum → HTTP 400
- Contrato HTTP = valores do enum de domínio (`easy`, `medium`, `hard`), o mesmo de `recipeDifficultyLevelSchema` no create/edit. A regra 4 de 12.g (“maiúsculas”) significa não vazar o PascalCase do Prisma (`Easy`); a conversão continua só em `enum-mappers.ts`. Não aceitar `EASY` nem `Easy` na query
- Unit (12.g) + e2e de wiring

**Não inclui**

- Use case novo, port novo ou resolver: não há nome de catálogo para resolver; `SearchRecipesUseCase` já repassa `catalogFilters`
- Mudança em `hasCatalogFilters` / read model (`difficultyLevel` presente já escolhe `RecipeSearchResultItem`)
- 12.h–12.l, modo despensa (14), alias/fuzzy (Sugestão 16)
- Alterar o enum de domínio ou o schema Prisma

## Passos

1. Prisma: em `findMany`, compor `difficultyLevel: { in: … }` mapeado por `mapDifficultyLevelToPrisma`, sem sobrescrever as chaves dos filtros já existentes.
2. In-memory: mesma condição OR; `null` fica de fora.
3. Zod + controller: query `difficultyLevel` (string ou array) e repasse para `searchRecipes.execute`.
4. Specs unitários e e2e.

## Arquivos principais

- `src/infra/database/prisma/repositories/prisma-recipes-repository.ts`
- `src/infra/database/prisma/mappers/enum-mappers.ts` (só reusar `mapDifficultyLevelToPrisma`)
- `test/repositories/in-memory-recipes-repository.ts`
- `src/infra/http/controllers/search-recipes.controller.ts`
- `src/domain/application/use-cases/search-recipes/search-recipes.spec.ts`
- `src/infra/http/controllers/search-recipes.controller.e2e-spec.ts`

## Testes

- Unit: um valor; dois valores em OR (o terceiro fica de fora); `null` excluído; omitido não restringe; AND com um filtro já existente (`query` ou `tags`); escopo e soft-delete intactos
- E2E: `GET /recipes?difficultyLevel=easy` — 200, `items` e `meta`; fixture mínima em que a única publicada não é `easy` → `items: []`. `difficultyLevel=expert` → 400 (pipe). Sem repetir OR, `null` nem AND no e2e

## Verificação (obrigatória antes de concluir)

```bash
pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm test:e2e
```

## Critério de pronto

- `difficultyLevel` filtra conforme 12.g (OR interno, AND com os demais, inválido → 400); escopo, soft-delete e filtros 12.c–12.f intactos
- lint / typecheck / build / unit / e2e verdes

## Execução com o harness

Modo **Agent**. Um filtro por turno. Prompt:

```
implementa o @docs/plans/mf-32-filtro-dificuldade.md
```

`add-search-filter` entra pela description (filtro já declarado em `SearchRecipesCatalogFilters`). Não citar a skill no prompt e não colar `AGENTS.md`. Trabalho em `src/domain` e `src/infra` deve ir para o `backend-engineer`. Não usar `create-use-case`: não há use case nem port novo.

Em outro turno, depois da implementação:

```
verifica o que foi implementado
```

O `verifier` é readonly e roda o gate sem `--fix`. Não pedir essa checagem ao agente que escreveu o código.

## Ao concluir

1. Em `docs/regras-de-negocio.md`: marcar o título da Sugestão 12.g com ✅; na §5, incluir **MF-32** ✅ (12.g) na linha de filtros de busca e tirar 12.g do “restante”; na §6, tirar `12.g difficultyLevel` da linha do MF-14.
2. Em `docs/contexto-para-ias.md`: mover dificuldade para “implementado na busca hoje” e tirá-la de “o que ainda falta” (12.h–12.l permanecem).
3. Mover este plano para `docs/plans/completed/` (`git mv`). Não reescrever o arquivo movido e não editar `docs/plans/completed/plano-melhorias-fundacao.md`.
