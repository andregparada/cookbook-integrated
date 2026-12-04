# Plano: MF-34 — Ordenação e desempate estável (Sugestão 12.j)

## Contexto

- Item: `docs/regras-de-negocio.md` → Sugestão 12.j; roadmap §6 → MF-14 derivado (após MF-33)
- Padrões: `.cursor/skills/add-search-filter/SKILL.md`
- Precedente: MF-33 (Zod no controller; mesma semântica no Prisma e no in-memory; unit das regras, e2e só de wiring)
- Contrato já existe em `src/domain/application/use-cases/search-recipes/search-recipes-params.ts`: enum `RecipeSearchSortBy` (`createdAtDesc`, `totalTimeAsc`, `nameAsc`) e `sortBy` em `normalizeCatalogFilters`. `hasCatalogFilters` **não** conta `sortBy` (teste em `search-recipes-params.spec.ts`). Não reimplementar isso.
- Coluna gerada `total_time_minutes` (MF-33) e o getter `Recipe.totalTimeInMinutes` já expressam a soma (um tempo `null` vira o outro; os dois `null` continuam `null`). Não criar migration.

## Problema

`GET /recipes` não lê `sortBy`. `src/infra/database/prisma/repositories/prisma-recipes-repository.ts` e `test/repositories/in-memory-recipes-repository.ts` ordenam sempre `createdAt DESC` com desempate `id ASC`. Sem `sortBy`, a paginação da Sugestão 13 fica presa a um único critério, e `totalTime ASC` colocaria receitas sem tempo declarado no início se `null` fosse tratado como mais rápido.

## Escopo

**Inclui**

- `sortBy` omitido ou `createdAtDesc`: `createdAt DESC`, depois `id ASC` (comportamento atual)
- `nameAsc`: `name ASC`, depois `id ASC`. Comparação pelo texto persistido; sem dobra de acento ou caixa (a regra não pede). Fixtures de teste com nomes ASCII, para Prisma e in-memory coincidirem
- `totalTimeAsc`: `totalTimeMinutes ASC` com nulos por último (`nulls: 'last'` no Prisma 6; no in-memory, `totalTimeInMinutes === null` depois de qualquer número). Desempate `id ASC`. Um único tempo `null` entra na ordem numérica (soma já definida no getter e na coluna)
- Empate na chave primária nunca muda de página: a ordenação ocorre antes de `skip`/`take` (Prisma) e antes do `slice` (in-memory)
- Ordenação não entra no `where` e não altera `totalItems`
- Zod: `z.enum` dos três valores de `RecipeSearchSortBy`. Qualquer outro → HTTP 400, antes do use case
- `sortBy` sozinho continua sem ser filtro de catálogo (card / workspace item intactos)

**Não inclui**

- Use case, port ou resolver novos. `SearchRecipesUseCase` já repassa `catalogFilters`, inclusive `sortBy`
- Alterar `hasCatalogFilters`, presenters ou o `where` dos filtros 12.c–12.h
- 12.i `authorUserName`, 12.l `minServings`, despensa (quando existir, `coveragePercent` prevalece sobre `sortBy` — fora deste MF), utensílios
- Migration, índice novo, escrita em `total_time_minutes`

```mermaid
flowchart TD
  start[sortBy]
  created[createdAt DESC]
  nameSort[name ASC]
  timeSort[totalTime ASC nulls last]
  tie[id ASC]
  page[paginar]
  start -->|omitido ou createdAtDesc| created
  start -->|nameAsc| nameSort
  start -->|totalTimeAsc| timeSort
  created --> tie
  nameSort --> tie
  timeSort --> tie
  tie --> page
```

## Passos

1. Persistir este plano em `docs/plans/mf-34-ordenacao-busca.md` antes do prompt de implementação.
2. Prisma: `buildOrderBy(sortBy)` em `findMany`, no lugar do `orderBy` fixo. `TOTAL_TIME_ASC` usa `{ totalTimeMinutes: { sort: 'asc', nulls: 'last' } }`.
3. In-memory: o mesmo desempate e a mesma posição dos dois tempos `null`, via `recipe.totalTimeInMinutes` e comparação de `name` por ordem de code unit (`<` / `>`), não `localeCompare`.
4. Zod + controller: ler `sortBy` e repassar em `searchRecipes.execute`.
5. Specs. Gate completo, incluindo e2e (HTTP + Prisma).

## Arquivos principais

- `src/infra/database/prisma/repositories/prisma-recipes-repository.ts`
- `test/repositories/in-memory-recipes-repository.ts`
- `src/infra/http/controllers/search-recipes.controller.ts`
- `src/domain/application/use-cases/search-recipes/search-recipes.spec.ts`
- `src/infra/http/controllers/search-recipes.controller.e2e-spec.ts`

## Testes

- Unit: omitido e `createdAtDesc` iguais (mais recente primeiro); `nameAsc`; `totalTimeAsc` com número menor primeiro; ambos os tempos `null` por último; um tempo informado ordena pelo valor; empate de nome ou de tempo desempata por `id ASC` e a página 2 não repete nem omite; `sortBy` não muda o conjunto (mesmo `totalItems` com e sem ele, inclusive junto de um filtro já existente); escopo e soft-delete intactos
- E2E: `GET /recipes?query=<prefixo único>&sortBy=nameAsc` com duas publicadas de nomes ASCII em ordem invertida à da criação — 200, `items` e `meta`, primeira com o nome que vem antes. `sortBy=recent` (ou outro valor fora do enum) → 400. Sem repetir nulos, desempate nem default no e2e

## Verificação (obrigatória antes de concluir)

```bash
pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm test:e2e
```

## Critério de pronto

- Ordenação conforme 12.j; conjunto de resultados, escopo, soft-delete e filtros 12.c–12.h intactos
- lint / typecheck / build / unit / e2e verdes

## Execução com o harness

Modo **Agent**, um critério por turno. O arquivo do plano precisa existir antes do prompt.

Prompt de implementação:

```
implementa o @docs/plans/mf-34-ordenacao-busca.md
```

`add-search-filter` entra pela description (`sortBy` já está em `SearchRecipesCatalogFilters`). Não citar a skill no prompt e não colar `AGENTS.md`. Trabalho em `src/domain` e `src/infra` vai para o subagente `backend-engineer`. Não usar `create-use-case`: não há use case nem port novo.

Em outro turno, depois da implementação:

```
verifica o que foi implementado
```

O `verifier` é readonly, roda ESLint sem `--fix`, typecheck, build, unit e e2e, e não altera código. Não pedir essa checagem ao agente que escreveu o código. Só seguir para a documentação com o gate verde.

## Ao concluir

1. Em `docs/regras-de-negocio.md`: marcar o título da Sugestão 12.j com ✅; na §5, incluir **MF-34** ✅ (12.j) na linha de filtros e tirar 12.j do restante (ficam 12.i e 12.l); na §6, tirar `12.j sortBy` da linha do MF-14.
2. Em `docs/contexto-para-ias.md`: na frase “Implementado na busca hoje”, acrescentar `sortBy` (`createdAtDesc` padrão, `totalTimeAsc` com ambos os tempos `null` por último, `nameAsc`, desempate `id ASC`; valor fora do enum → 400; `sortBy` sozinho não muda o read model). Tirar sort de “já declara … ainda não ligados” e de “o que ainda falta” (12.i `authorUserName` e 12.l `minServings` permanecem).
3. Mover este plano para `docs/plans/completed/` (`git mv`). Não reescrever o arquivo movido e não editar `docs/plans/completed/plano-melhorias-fundacao.md`.