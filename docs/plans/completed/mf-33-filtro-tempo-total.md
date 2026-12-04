# Plano: MF-33 — Filtro por tempo total (Sugestão 12.h)

## Contexto

- Item: `docs/regras-de-negocio.md` → Sugestão 12.h; roadmap §6 → MF-14 derivado (após MF-32)
- Padrões: `.cursor/skills/add-search-filter/SKILL.md`
- Precedente: MF-32 (`where` no Prisma e espelho in-memory; Zod no controller; `AND` com filtros já existentes)
- Contrato já existe em `src/domain/application/use-cases/search-recipes/search-recipes-params.ts`: `maxTotalTimeInMinutes` e `includeUnspecifiedTime` passam por `normalizeCatalogFilters`; só `maxTotalTimeInMinutes` conta em `hasCatalogFilters` (read model `RecipeSearchResultItem`). Não reimplementar isso.

## Problema

`GET /recipes` não lê os query params, e `PrismaRecipesRepository.findMany` / `InMemoryRecipesRepository.findMany` não aplicam a soma de `prepTime` + `cookTime`. Tratar `null` como `0` faria receita sem tempo declarado passar em “até N minutos” (Sugestão 7).

O `where` do Prisma não soma duas colunas. Coluna gerada só no banco evita `$queryRaw` e mantém `findMany` tipado, paginação e `count` no mesmo `where`.

## Escopo

**Inclui**

- Predicado, quando `maxTotalTimeInMinutes` está definido:
  - tempo total = o tempo informado, se o outro for `null`; soma, se os dois existirem
  - a receita entra se o total `<= maxTotalTimeInMinutes`
  - os dois `null`: fora do resultado, salvo `includeUnspecifiedTime=true`
  - `0` + `0` entra em qualquer limite, inclusive `0` (ausência real de etapa)
- `includeUnspecifiedTime` omitido ou sem `maxTotalTimeInMinutes` não restringe e não muda o read model
- Coluna Postgres `total_time_minutes` em `recipes`, `GENERATED ALWAYS AS (CASE WHEN prep_time IS NULL AND cook_time IS NULL THEN NULL ELSE COALESCE(prep_time, 0) + COALESCE(cook_time, 0) END) STORED`, mapeada no Prisma e **omitida** em create/update (`toPrisma` e o `data` de `save`). Postgres rejeita escrita em coluna gerada
- Getter `totalTimeInMinutes` em `src/domain/enterprise/entities/recipe.ts` com a mesma fórmula, usado só pelo espelho in-memory
- `where` de `findMany` como lista `AND` de fragmentos, para o `OR` do tempo (limite **ou** ambos `null`) não apagar o `OR` de `query` nem o `AND` de ingredientes/tags
- Zod: `maxTotalTimeInMinutes` inteiro `>= 0` (`z.coerce.number().int().min(0)`); `includeUnspecifiedTime` só `"true"` / `"false"` (não usar `z.coerce.boolean()`, que trata `"false"` como true). Fora disso → HTTP 400
- Unit das regras 12.h + e2e de wiring

**Não inclui**

- Use case, port ou resolver novos. `SearchRecipesUseCase` já repassa `catalogFilters`
- Alterar `hasCatalogFilters` / presenters
- 12.i `authorUserName`, 12.j `sortBy` (a coluna serve a `totalTime ASC` depois; não ordenar agora), 12.l `minServings`, despensa, utensílios
- Mudar a semântica de `null` no create/edit

```mermaid
flowchart TD
  start[maxTotalTime definido]
  bothNull{"prep e cook null?"}
  escape{"includeUnspecifiedTime true?"}
  compare{"total menor ou igual ao max?"}
  inResult[entra]
  outResult[fica de fora]
  start --> bothNull
  bothNull -->|sim| escape
  escape -->|sim| inResult
  escape -->|nao| outResult
  bothNull -->|nao| compare
  compare -->|sim| inResult
  compare -->|nao| outResult
```

## Passos

1. Schema + migration `add_recipe_total_time_minutes`. Ajustar o SQL gerado para `GENERATED ALWAYS … STORED` se o Prisma emitir coluna comum. `pnpm prisma format`. Não incluir a coluna no payload de escrita.
2. Prisma: `buildMaxTotalTimeFiltersWhere` — `{ totalTimeMinutes: { lte } }`, e com escape `{ OR: [{ totalTimeMinutes: { lte } }, { totalTimeMinutes: null }] }`. Compor `findMany` com `AND` de fragmentos.
3. In-memory: a mesma regra via `recipe.totalTimeInMinutes`.
4. Zod + controller: ler e repassar os dois params para `searchRecipes.execute`.
5. Specs. Gate completo, incluindo e2e (HTTP + Prisma).

## Arquivos principais

- `prisma/schema.prisma` e a migration nova
- `src/domain/enterprise/entities/recipe.ts`
- `src/infra/database/prisma/repositories/prisma-recipes-repository.ts`
- `src/infra/database/prisma/mappers/prisma-recipe-mapper.ts` (só garantir que a coluna não é escrita)
- `test/repositories/in-memory-recipes-repository.ts`
- `src/infra/http/controllers/search-recipes.controller.ts`
- `src/domain/application/use-cases/search-recipes/search-recipes.spec.ts`
- `src/infra/http/controllers/search-recipes.controller.e2e-spec.ts`

## Testes

- Unit: soma dentro e fora do limite; só um tempo informado; ambos `null` excluídos; ambos `null` incluídos com `includeUnspecifiedTime=true`; `0`+`0` incluído; param omitido não restringe; `includeUnspecifiedTime` sozinho não é filtro de catálogo; AND com um filtro já existente (`query` ou `difficultyLevel`); escopo e soft-delete intactos
- E2E: `GET /recipes?maxTotalTimeInMinutes=30` — 200, `items` e `meta`; única publicada com soma acima de 30 → `items: []`. `maxTotalTimeInMinutes=-1` (ou não inteiro) → 400. Sem repetir null parcial, escape nem AND no e2e

## Verificação (obrigatória antes de concluir)

```bash
pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm test:e2e
```

## Critério de pronto

- Filtro conforme 12.h; escopo, soft-delete e filtros 12.c–12.g intactos; create/update de receita continuam sem escrever `total_time_minutes`
- lint / typecheck / build / unit / e2e verdes

## Execução com o harness

Modo **Agent**, um filtro por turno. O arquivo do plano precisa existir antes do prompt.

Prompt de implementação:

```
implementa o @docs/plans/mf-33-filtro-tempo-total.md
```

`add-search-filter` entra pela description (filtro já declarado em `SearchRecipesCatalogFilters`). Não citar a skill no prompt e não colar `AGENTS.md`. Trabalho em `src/domain` e `src/infra` vai para o subagente `backend-engineer`. Não usar `create-use-case`: não há use case nem port novo.

Em outro turno, depois da implementação:

```
verifica o que foi implementado
```

O `verifier` é readonly, roda ESLint sem `--fix`, typecheck, build, unit e e2e, e não altera código. Não pedir essa checagem ao agente que escreveu o código. Só seguir para a documentação com o gate verde.

## Ao concluir

1. Em `docs/regras-de-negocio.md`: marcar o título da Sugestão 12.h com ✅; na §5, incluir **MF-33** ✅ (12.h) na linha de filtros e tirar 12.h do restante; na §6, tirar `12.h maxTotalTimeInMinutes` da linha do MF-14.
2. Em `docs/contexto-para-ias.md`: mover tempo total (`maxTotalTimeInMinutes`, `includeUnspecifiedTime`, ambos `null` fora salvo escape) para “implementado na busca hoje” e tirá-lo de “o que ainda falta” (12.i, 12.j e 12.l permanecem).
3. Mover este plano para `docs/plans/completed/` (`git mv`). Não reescrever o arquivo movido e não editar `docs/plans/completed/plano-melhorias-fundacao.md`.