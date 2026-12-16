# Plano: MF-38 — Filtro por utensílios exigidos (Sugestão 12.m)

## Contexto

- Item: `docs/regras-de-negocio.md` → Sugestão 12.m (e Sugestão 18, regra 4, no teto de 10; Sugestão 16, regra 1, na resolução por `normalizedName`); roadmap §6 → MF-38
- Padrões: `.cursor/skills/add-search-filter/SKILL.md`
- Precedente: MF-31 (`tags[]` / `tagMatch`: `SearchTagTermsResolver`, default `ANY`, termo desconhecido, dedup, id de catálogo, Prisma `some` / `AND`, espelho in-memory, Zod com teto) e MF-37 (catálogo `Utensil`, N:N em `Recipe.utensilIds`, `UtensilsRepository.findByNormalizedName`)
- `utensils` e `utensilMatch` **ainda não** estão em `SearchRecipesCatalogFilters`. A fatia declara o contrato e em seguida liga o filtro. A skill `add-search-filter` só segue depois que o campo existe no VO

## Problema

`GET /recipes` não aceita `utensils` nem `utensilMatch`. Quem tem panela de pressão só descobre a dependência no detalhe da receita. O catálogo e a associação N:N já existem (MF-37); a busca ignora os dois. Tratar nome desconhecido como find-or-create criaria `Utensil` na consulta, o que a 12.m, regra 5, proíbe. Copiar o short-circuit de ingredientes quando **nenhum** termo resolve no `ANY` esvaziaria o catálogo; em tags esse caso omite o filtro.

## Escopo

**Inclui**

- Contrato: `utensils?: string[]` e `utensilMatch?: UtensilMatchMode` (`ALL` | `ANY`) em `SearchRecipesCatalogFilters`, `normalizeCatalogFilters` (`omitEmptyArray`) e `hasCatalogFilters` (a lista conta; `utensilMatch` sozinho não conta, como `ingredientMatch`)
- Resolução no use case, no molde de `resolveTagFilters`: sem find-or-create. `SearchUtensilTermsResolver` usa `findById` quando `isUuid`, senão `findByNormalizedName`. ID sem linha segue o mesmo `hasUnresolved` do nome sem correspondência
- Default `utensilMatch=ANY` (12.m, regras 2 e 4). `ALL` devolve página vazia se houver termo sem correspondência ou se nada resolver (regra 3 e 5)
- `ANY`: termo sem correspondência é ignorado. Se pelo menos um resolve, a receita entra quando possui algum dos ids resolvidos. Se nenhum resolve, o filtro é omitido (a busca segue sem restrição de utensílio; read model volta ao do escopo se não houver outro filtro de catálogo) — o mesmo ramo de tags, não o de ingredientes
- Dedup antes da consulta, como `SearchTagTermsResolver`: chave é o UUID em minúsculas ou o `normalizedName`; o id resolvido entra uma vez. Repetir o mesmo utensílio por id e por nome não exige duas associações no `ALL`
- Lista vazia ou omitida: sem restrição (12.b, regra 3). `utensilMatch` sem `utensils` não filtra
- Receita sem utensílio fica de fora quando o filtro permanece aplicado (12.m, regra 7)
- Vale em `global` e em `mine` (12.b, regra 1). Só 12.i ignora o próprio parâmetro em `mine`
- Composição AND com os filtros já ligados (12.b, regra 1). Ordenação intacta (12.j, regra 6)
- Zod: `utensils` como `tags` (string ou array, máx. `RecipeUtensilNames.MAX_UTENSILS`). Acima de 10 → HTTP 400 (regra 6; 12.b, regra 5). `utensilMatch` fora de `ALL` / `ANY` → HTTP 400 (regra 8). Nome vazio, só espaços ou acima de 50 caracteres não passa pelo VO do create: cai em termo sem correspondência
- `utensils` definido conta para `RecipeSearchResultItem`, por analogia com tags. No short-circuit de `ALL`, o read model usa os filtros de entrada, como o use case já faz com tags
- Unit das regras 12.m + e2e de wiring e de 400 do pipe

**Não inclui**

- Use case ou rota novos. A mudança em `SearchRecipesUseCase` é só a orquestração de resolução, a exceção já usada por tags. Sem `create-use-case`
- `RecipeCatalogResolver.resolveUtensilIds` (find-or-create da Sugestão 18)
- Reescrever o texto das regras da Sugestão 12.b. A análise da 12.m manda estender o contrato por analogia
- Utensílios em `RecipeCatalogCard`, `RecipeAuthorWorkspaceItem` ou `RecipeSearchResultItem` (12.b, regra 6, não lista o campo; MF-37 já deixou a lista de fora)
- Migration: a N:N de `utensils` já existe
- Filtro de exclusão (“não tenho panela de pressão”), estoque do usuário e inferência a partir de `instructions` (Sugestão 18, regra 9)
- Alias (`"panela de pressão"` e `"pressão"` continuam distintos; Sugestão 18, regra 5)
- Modo despensa (Sugestão 14) e `GET /utensils`
- Alterar create, edit ou o detalhe da receita

## Fatias

### Fatia 1 — Buscar receitas que exigem um utensílio

- **Estado:** feita
- **Comportamento:** `GET /recipes?utensils=` devolve receitas que possuem pelo menos um dos utensílios informados (`ANY`). `utensilMatch=ALL` exige todos. Nome ou id sem catálogo não cria `Utensil`: no `ANY` o termo sai da consulta; no `ALL` a página vem vazia. Mais de 10 utensílios ou modo inválido responde 400. O filtro combina por AND com os demais e vale em `global` e em `mine`
- **Regra:** `docs/regras-de-negocio.md` → Sugestão 12.m, regras 1–8; Sugestão 12.b, regras 1, 3 e 5; Sugestão 16, regra 1; Sugestão 18, regra 4
- **Dados:** sem mudança de schema
- **Prova:** unit em `search-recipes-utensils.spec.ts` (ramos da regra) e no resolver; `hasCatalogFilters` em `search-recipes-params.spec.ts`; e2e de wiring e de 400 do pipe em `search-recipes.controller.e2e-spec.ts`
- **Receita:** `add-search-filter`
- **Passos:**
  1. Em `search-recipes-params.ts`: enum `UtensilMatchMode`, campos no VO, `omitEmptyArray` / repasse do modo em `normalizeCatalogFilters`, e `params.utensils !== undefined` em `hasCatalogFilters`. Spec: lista presente conta; `utensilMatch` sozinho não conta; array vazio normaliza para ausente.
  2. `findById` no port `UtensilsRepository`, no Prisma e no in-memory, no molde de `TagsRepository`.
  3. `SearchUtensilTermsResolver` + spec, cópia do contrato de `SearchTagTermsResolver` (dedup, uuid vs `normalizedName`, `hasUnresolved`). Registrar o provider em `http.module.ts`.
  4. `recipeMatchesRequiredUtensils`, cópia de `recipe-required-tags-match.ts`.
  5. `SearchRecipesUseCase`: depois de `resolveTagFilters`, `resolveUtensilFilters` com os mesmos ramos (default `ANY`; `ALL` + `hasUnresolved` ou zero ids → short-circuit; `ANY` com zero ids → apagar `utensils` e `utensilMatch`). O construtor recebe o resolver. Não chamar `RecipeCatalogResolver`.
  6. Prisma: `buildUtensilFiltersWhere` no molde de `buildTagFiltersWhere` (`utensils.some.id`), via `appendWhereFragment`. In-memory: no `findMany`, se `utensils` restou na params, filtrar `recipe.utensilIds` com o helper. Os dois escopos.
  7. Zod + controller: `utensils` com `.max(RecipeUtensilNames.MAX_UTENSILS)` e `utensilMatch` enum opcional; desestruturar e repassar em `execute`.
  8. Harness `search-recipes-sut.ts`: a mesma instância de `InMemoryUtensilsRepository` no repositório de receitas e no resolver; `seedUtensil` no molde de `seedTag`.
  9. Specs (ver **Testes**). Gate completo, incluindo e2e (HTTP + Prisma).

## Arquivos principais

- `src/domain/application/use-cases/search-recipes/search-recipes-params.ts` (+ spec)
- `src/domain/application/repositories/utensils-repository.ts`
- `src/infra/database/prisma/repositories/prisma-utensils-repository.ts`
- `test/repositories/in-memory-utensils-repository.ts`
- `src/domain/application/services/search-utensil-terms-resolver.ts` (+ spec)
- `src/domain/application/use-cases/search-recipes/recipe-required-utensils-match.ts`
- `src/domain/application/use-cases/search-recipes/search-recipes.ts`
- `src/domain/application/use-cases/search-recipes/search-recipes-sut.ts`
- `src/domain/application/use-cases/search-recipes/search-recipes-utensils.spec.ts` (novo)
- `src/infra/database/prisma/repositories/prisma-recipes-repository.ts`
- `test/repositories/in-memory-recipes-repository.ts`
- `src/infra/http/http.module.ts`
- `src/infra/http/controllers/search-recipes.controller.ts`
- `src/infra/http/controllers/search-recipes.controller.e2e-spec.ts`

## Testes

- Unit (`search-recipes-utensils.spec.ts`, harness): default `ANY` devolve quem tem um dos utensílios; `ALL` exige todos; nome resolvido por `normalizedName`; id de catálogo; receita sem utensílio fica de fora quando o filtro permanece; nome desconhecido ignorado no `ANY` se outro termo resolve; `ALL` com nome ou id desconhecido → página vazia e read model de resultado; `ANY` com todos os termos desconhecidos omite o filtro (read model do escopo, receita sem utensílio continua); dedup de id e nome não quebra o `ALL`; lista vazia não restringe; read model `RecipeSearchResultItem` com o filtro; `scope=mine` aplica o filtro, inclusive sobre `DRAFT` do ator; AND com um filtro já existente (`tags` ou `minServings`); um caso de visibilidade no global (publicada fica, rascunho e soft-delete saem)
- Unit (resolver): dedup, uuid vs nome, termo sem linha marca `hasUnresolved` e não chama `create`
- Unit (params): `hasCatalogFilters` e normalização da lista vazia
- E2E: uma publicada ligada a um utensílio e `GET /recipes?utensils=<nome normalizado>` → 200, `items` com essa receita e `meta`. `utensilMatch=PARTIAL` → 400; onze utensílios → 400. Sem repetir `ALL`, desconhecido, `mine`, dedup nem AND no e2e

## Verificação (obrigatória antes de concluir)

```bash
pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm check:docs && pnpm test:e2e
```

## Critério de pronto

- `utensils[]` + `utensilMatch` filtram conforme 12.m; escopo, soft-delete, ordenação e filtros 12.c–12.l intactos; create/edit e o detalhe da receita sem mudança; busca não cria `Utensil`
- lint / typecheck / build / unit / e2e / check:docs verdes

## Ao concluir

1. Em `docs/regras-de-negocio.md`: marcar o título da Sugestão 12.m com ✅. Na análise da Sugestão 12, tirar a frase de que 12.m é extensão futura fora de MF-25…MF-31 e incluir `utensils[]` (12.m) na frase dos filtros que combinam por AND (12.c–12.m). Não reescrever as regras formalizadas da 12.b. Na §5, acrescentar `utensils[]`/`utensilMatch` (12.m) e **MF-38** ✅ na linha de filtros de busca, e trocar “filtro 12.m em MF-38” da linha de `Utensil` por **MF-38** ✅ (12.m). Na §6, incluir `utensils[]` (12.m) na lista de filtros entregues, tirar a linha do MF-38 da tabela “Ainda falta” e renumerar as linhas restantes.
2. Em `docs/contexto-para-ias.md`: acrescentar `utensils[]` + `utensilMatch` (default `ANY`; nome ou id sem catálogo não cria `Utensil`; `ANY` ignora o termo e, se nenhum resolve, omite o filtro; `ALL` com termo sem correspondência devolve página vazia; máx. 10; vale em `global` e `mine`) em “Implementado na busca hoje”.
3. Mover este plano para `docs/plans/completed/` (`git mv`). Não reescrever o arquivo movido e não editar `docs/plans/completed/plano-melhorias-fundacao.md`.
