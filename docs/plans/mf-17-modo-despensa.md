# Plano: MF-17 — Modo despensa

## Contexto

- Item: `docs/regras-de-negocio.md` → Sugestão 14 (e Sugestão 19, regra 13, na conta só do obrigatório); roadmap §6 → MF-17
- Padrões: `.cursor/skills/create-use-case/SKILL.md`; HTTP: `.cursor/skills/create-controller-e2e/SKILL.md`; filtro de `GET /recipes`: `.cursor/skills/add-search-filter/SKILL.md`
- Precedente: MF-28 (`SearchIngredientTermsResolver`, ID ou `normalizedName`, sem find-or-create, dedup, Zod string ou array) e MF-39 (só linha com `optional = false` conta como dependência). `pantryIngredients` já está em `SearchRecipesCatalogFilters`, passa por `omitEmptyArray` e já conta em `hasCatalogFilters`. `minCoveragePercent` também está no VO e a regra 16 o proíbe no contrato da Fase 1

## Problema

`GET /recipes` não lê `pantryIngredients` nem `maxMissingIngredients`. Prisma, in-memory e Zod ignoram os dois. `RecipeSearchResultItem` não tem `coveragePercent` nem `missingIngredients[]`. Sem o modo, “o que faço só com o que tenho” não existe: `ingredients[]` só exige presença (12.d) e devolve receita que ainda pede compra. O VO declara `minCoveragePercent`, que a Fase 1 não aceita.

## Escopo

**Inclui**

- Query `pantryIngredients` (string ou array) em `GET /recipes`. ID de `Ingredient` ou nome resolvido por `normalizedName`, sem criar registro (regras 1 e 3; Sugestão 16, regra 1). Reusa `SearchIngredientTermsResolver`
- Lista omitida ou vazia: busca sem modo despensa (regra 2). Dedup por ID ou `normalizedName` antes da consulta (regra 4)
- Termo sem catálogo: ignorado, sem HTTP 400 e sem esvaziar o resultado por si só (regra 3)
- Lista original com ao menos um termo e nenhum resolvido: modo despensa permanece ligado com conjunto resolvido vazio. Não equivale a omitir o parâmetro (regra 5). Depois da resolução, `pantryIngredients: []` continua modo ligado; `undefined` é modo desligado
- Numerador, denominador, `coveragePercent` e `missingIngredients[]` usam só `ingredientId` distinto com ao menos uma linha `optional = false` (regra 6; Sugestão 19, regras 4 e 13). Item só opcional não entra, presente ou ausente na despensa
- `coveragePercent` inteiro 0–100: zero presentes → `0`; todos presentes → `100`; demais casos arredondam ao inteiro mais próximo, `,5` sobe (regra 20)
- `missingIngredients[]` é `{ id, name }[]` (`name` de exibição do catálogo), na ordem da `position` da primeira linha obrigatória daquele `ingredientId` (regras 18 e 19)
- Padrão: `pantryIngredients` presente e `maxMissingIngredients` omitido → a receita só entra se `missingIngredients[]` estiver vazio. `items: []` com `meta` coerente é resposta válida. Sem fallback automático para consulta parcial (regras 7 e 13)
- Cada item do modo despensa é `RecipeSearchResultItem` com `coveragePercent` e `missingIngredients[]` (regra 11; 12.b, regra 6). Fora do modo, esses campos não entram no item. `RecipeCatalogCard` e `RecipeAuthorWorkspaceItem` não ganham os campos
- No padrão da regra 7, vale `sortBy` de 12.j (regra 12)
- `maxMissingIngredients` (inteiro `>= 1`) inclui receitas com `missingIngredients[].length <= maxMissingIngredients`, inclusive cobertura total (regra 8). Ordena por quantidade de faltantes ASC, depois `coveragePercent` inteiro DESC, depois `id` ASC. Essa ordem prevalece sobre `sortBy` (regras 12 e 20)
- `maxMissingIngredients` sem `pantryIngredients` é ignorado e não conta em `hasCatalogFilters` (regra 9). Valor fora de inteiro `>= 1` → HTTP 400, inclusive quando a lista está omitida (regra 10; 12.b, regra 5: validação de entrada antes do domínio)
- Combina por AND com os demais filtros, inclusive `ingredients[]` (regras 14 e 15). Vale em `global` e em `mine`, com exclusões implícitas (12.a, 12.k). Rascunho sem ingrediente obrigatório no `mine` fica com `coveragePercent = 100` e `missingIngredients[]` vazio (Sugestão 19, regra 13)
- Tirar `minCoveragePercent` de `SearchRecipesCatalogFilters` e de `normalizeCatalogFilters`

**Não inclui**

- Entidade `Pantry` / `PantryItem`, estoque persistido, `minCoveragePercent` (regras 16 e 17)
- Fallback automático quando a regra 7 devolve `items: []` (regra 13)
- Rota nova, use case novo ou port novo. A orquestração fica em `SearchRecipesUseCase`, no molde da resolução de ingredientes
- `GET /chefs/:userName/recipes` (continua `RecipeCatalogCard` sem despensa)
- Alterar create, edit, detalhe, publicação ou o flag `optional`
- Alias, plural ou grupo alimentar (Sugestão 16, regra 5)
- Teto de itens em `pantryIngredients[]` (a Sugestão 14 não define; `ingredients[]` também não tem)
- Devolver `optional` em `RecipeSearchResultItem` (Sugestão 19, regra 8)

## Fatias

### Fatia 1 — Buscar receitas que dá para fazer só com a despensa

- **Estado:** feita
- **Comportamento:** `GET /recipes?pantryIngredients=` devolve só receitas cujos ingredientes obrigatórios estão todos na lista. Cada item é `RecipeSearchResultItem` com `coveragePercent = 100` e `missingIngredients[]` vazio. Lista omitida ou vazia não liga o modo. Termo sem catálogo não cria `Ingredient`. Se nenhum termo resolve, o modo permanece ligado e a página vem vazia no global. Ingrediente só opcional não impede a cobertura total. `sortBy` de 12.j ordena o resultado. O modo combina por AND com os outros filtros e vale em `global` e em `mine`
- **Regra:** `docs/regras-de-negocio.md` → Sugestão 14, regras 1–7, 11, 12 (padrão), 13–16, 18–20; Sugestão 19, regras 4 e 13; Sugestão 12.b, regras 1, 3 e 6; Sugestão 12.a; Sugestão 12.k; Sugestão 13; Sugestão 16, regra 1
- **Dados:** sem mudança de schema
- **Prova:** unit em `search-recipes-pantry.spec.ts` (cobertura total; opcional fora da conta; lista vazia; termo desconhecido; despensa resolvida vazia; `{ id, name }` e ordem por `position`; `coveragePercent` inteiro no metadado mesmo com 100; `scope=mine` com rascunho sem obrigatório; AND com um filtro já existente; um caso de visibilidade). Unit de params: `minCoveragePercent` sai do VO; `pantryIngredients` vazio continua omitido. E2e de wiring: `GET /recipes?pantryIngredients=` → 200, `items`/`meta`, item com `coveragePercent` e `missingIngredients`. Sem repetir resolução, opcional, `mine` nem AND no e2e
- **Receita:** `add-search-filter`
- **Passos:**
  1. Em `search-recipes-params.ts`: remover `minCoveragePercent`. Manter `pantryIngredients` e o `omitEmptyArray` da entrada. `hasCatalogFilters` continua verdadeiro quando `pantryIngredients !== undefined`, inclusive lista resolvida vazia.
  2. Helper de cobertura: a partir das linhas da receita e do conjunto resolvido, devolver `coveragePercent` inteiro (regra 20) e `missingIngredients[]` `{ id, name }` na ordem da regra 19. Só `ingredientId` distinto obrigatório. Denominador 0 → `coveragePercent = 100` e lista vazia.
  3. `SearchRecipesUseCase`: depois das resoluções atuais, se `pantryIngredients` veio na entrada normalizada, resolver com `SearchIngredientTermsResolver` e gravar os ids resolvidos, inclusive `[]`. Não short-circuitar despensa vazia e não chamar find-or-create. Não ligar `maxMissingIngredients` nesta fatia.
  4. Prisma: no `findMany`, quando o modo está ligado, restringir a receitas sem linha obrigatória cujo `ingredientId` está fora do conjunto resolvido. Conjunto vazio exclui receita com ao menos um obrigatório. `include` das linhas e do `Ingredient` para montar o metadado. Ordenação continua `buildOrderBy(sortBy)`. Paginação e `totalItems` depois do filtro.
  5. In-memory: o mesmo filtro e o mesmo helper. Injetar `InMemoryIngredientsRepository` para o `name` de catálogo. Atualizar o construtor no harness e nos outros testes que instanciam o repositório.
  6. `RecipeSearchResultItem` ganha `coveragePercent` e `missingIngredients` só no modo despensa. Mapper Prisma, mapper in-memory e `RecipeSearchResultItemPresenter` expõem os campos quando presentes.
  7. Zod + controller: `pantryIngredients` no mesmo `stringOrStringArraySchema` de `ingredients`. Sem `maxMissingIngredients` e sem `minCoveragePercent`.
  8. Specs da fatia. Gate completo, incluindo e2e (HTTP + Prisma).

### Fatia 2 — Aceitar receitas a que faltam poucos ingredientes

- **Estado:** pendente
- **Comportamento:** `GET /recipes?pantryIngredients=&maxMissingIngredients=` inclui receitas com até N obrigatórios faltando, inclusive as de cobertura total. A lista ordena por faltantes ASC, `coveragePercent` inteiro DESC e `id` ASC, mesmo se `sortBy` vier na query. Cada item traz `coveragePercent` e `missingIngredients[]`. `maxMissingIngredients` sem a lista é ignorado. `0`, negativo ou não inteiro responde 400. A API não dispara essa consulta sozinha quando a fatia 1 devolve página vazia
- **Regra:** `docs/regras-de-negocio.md` → Sugestão 14, regras 8–13 e 20; Sugestão 13
- **Dados:** sem mudança de schema
- **Prova:** unit em `search-recipes-pantry.spec.ts` (N faltantes entra; N+1 fica de fora; cobertura total continua; ordem faltantes / percentual inteiro / `id`; `2/3` na frente de `1/2` com o mesmo número de faltantes; `sortBy` ignorado; modificador sem lista não filtra; rascunho `mine` sem obrigatório entra com 100). E2e: um `GET` com os dois params → 200 e shape; `maxMissingIngredients=0` → 400. Sem repetir ranking nem o ignorar no e2e
- **Receita:** `add-search-filter`
- **Passos:**
  1. `maxMissingIngredients?: number` em `SearchRecipesCatalogFilters` e em `normalizeCatalogFilters`. Não entra em `hasCatalogFilters`. Sem lista de despensa, o use case apaga o campo antes do read model e do `findMany`.
  2. Com modo ligado e `maxMissingIngredients` presente, o repositório inclui receita cuja quantidade de faltantes é `<=` o teto. Ordena por faltantes ASC, `coveragePercent` DESC, `id` ASC, depois pagina. `totalItems` conta o conjunto filtrado.
  3. Prisma e in-memory no mesmo contrato. Sem `maxMissingIngredients`, permanece o filtro e a ordem da fatia 1.
  4. Zod: `maxMissingIngredients` inteiro `>= 1` opcional. Controller repassa o query param.
  5. Specs da fatia. Gate completo, incluindo e2e.

## Arquivos principais

- `src/domain/application/use-cases/search-recipes/search-recipes-params.ts` (+ spec)
- `src/domain/application/use-cases/search-recipes/search-recipes.ts`
- `src/domain/application/use-cases/search-recipes/search-recipes-sut.ts`
- `src/domain/application/use-cases/search-recipes/search-recipes-pantry.spec.ts` (novo)
- helper de cobertura da despensa (novo, ao lado dos `recipe-*-match.ts`)
- `src/domain/enterprise/entities/value-objects/recipe-search-result-item.ts`
- `src/infra/database/prisma/repositories/prisma-recipes-repository.ts`
- `src/infra/database/prisma/mappers/prisma-recipe-list-mapper.ts`
- `test/repositories/in-memory-recipes-repository.ts`
- `src/infra/http/controllers/search-recipes.controller.ts` (+ e2e)
- `src/infra/http/presenters/recipe-search-result-item-presenter.ts`
- `src/domain/application/services/search-ingredient-terms-resolver.ts` (reuso)

## Testes

- Unit: regras da Sugestão 14 e da regra 13 da Sugestão 19; cobertura, metadado, resolução, `mine`, AND, ranking da segunda consulta
- E2E: happy path do `GET /recipes` com `pantryIngredients`; na fatia 2, happy path com `maxMissingIngredients` e 400 do pipe. Sem duplicar branches de use case

## Verificação (obrigatória antes de concluir)

```bash
pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm check:docs && pnpm test:e2e
```

## Critério de pronto

- Padrão só cobertura total; segunda consulta só com `maxMissingIngredients`; cada item do modo traz `coveragePercent` inteiro e `missingIngredients[]` `{ id, name }`
- Conta só ingrediente obrigatório; termo sem catálogo não cria `Ingredient`; lista omitida não liga o modo; despensa resolvida vazia liga o modo
- Sem `minCoveragePercent`; sem fallback automático; `GET /chefs/:userName/recipes` intacto
- lint / typecheck / build / unit / e2e / check:docs verdes

## Ao concluir

1. Em `docs/regras-de-negocio.md`: marcar o título da Sugestão 14 com ✅. Na §2, tirar das lacunas o que a despensa cobria se ainda estiver listado junto da busca. Na §4, a linha **Modo despensa** permanece. Na §5, incluir linha do modo despensa com o contrato entregue e **MF-17** ✅. Na §6, tirar a linha do MF-17 da tabela “Ainda falta”; se a tabela ficar vazia, o parágrafo de Fase 1 diz que o modo despensa também está no código.
2. Em `docs/contexto-para-ias.md`: em “Implementado na busca hoje”, acrescentar o modo despensa (`pantryIngredients[]`, padrão só cobertura total; `maxMissingIngredients`; `coveragePercent` inteiro; `missingIngredients[]` `{ id, name }`; só obrigatório; termo sem catálogo ignorado; modificador sem lista ignorado; sem `minCoveragePercent`). Tirar o bullet de “O que ainda falta”. Tirar pantry da frase de filtros declarados e ainda não ligados.
3. Mover este plano para `docs/plans/completed/` (`git mv`). Não reescrever o arquivo movido e não editar `docs/plans/completed/plano-melhorias-fundacao.md`.
