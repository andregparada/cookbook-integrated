# Plano: MF-35 — Filtro por autor (Sugestão 12.i)

## Contexto

- Item: [docs/regras-de-negocio.md](docs/regras-de-negocio.md) → Sugestão 12.i; roadmap §6 → MF-14 derivado (após MF-34)
- Padrão: [.cursor/skills/add-search-filter/SKILL.md](.cursor/skills/add-search-filter/SKILL.md)
- Precedente: [docs/plans/completed/mf-34-ordenacao-busca.md](docs/plans/completed/mf-34-ordenacao-busca.md) (Zod no controller; mesma semântica no Prisma e no in-memory; unit das regras, e2e só de wiring)
- Contrato já existe em [src/domain/application/use-cases/search-recipes/search-recipes-params.ts](src/domain/application/use-cases/search-recipes/search-recipes-params.ts): `authorUserName` passa por `omitEmptyString` em `normalizeCatalogFilters` e **já conta** em `hasCatalogFilters` (read model `RecipeSearchResultItem`). Não reimplementar isso
- Comparação de `userName` no cadastro já é case-insensitive (`mode: 'insensitive'` em [src/infra/database/prisma/repositories/prisma-chefs-repository.ts](src/infra/database/prisma/repositories/prisma-chefs-repository.ts), `findByUserName`). Reusar o mesmo critério; não normalizar caixa na persistência

## Problema

`GET /recipes` não lê `authorUserName`. [src/infra/database/prisma/repositories/prisma-recipes-repository.ts](src/infra/database/prisma/repositories/prisma-recipes-repository.ts) e [test/repositories/in-memory-recipes-repository.ts](test/repositories/in-memory-recipes-repository.ts) ignoram o campo. Sem o filtro, “ver mais deste autor” não existe na busca, e a listagem do perfil público (Sugestão 15) não teria a fonte única de visibilidade que a regra 5 pede.

## Escopo

**Inclui**

- Query `authorUserName` (string opcional). Espaço nas pontas e string vazia já saem em `omitEmptyString` — tratados como omitidos
- Escopo global: restringe a receitas do chef cujo `userName` coincide, comparação case-insensitive. O `where` de escopo já exige `PUBLISHED` e `deletedAt: null`; o filtro não amplia visibilidade. Rascunho do autor não entra
- Chef sem correspondência: página vazia (`items: []`, `totalItems: 0`), `right` do use case. Sem `ResourceNotFoundError` e sem consulta prévia a `ChefsRepository` — a ausência cai do próprio `where` / filtro in-memory
- `scope=mine`: o parâmetro é ignorado (12.i, regra 3). O use case remove `authorUserName` **antes** de `resolveRecipeListReadModel` e de `findMany`, para o read model não virar `RecipeSearchResultItem` só por um filtro que não se aplica. Os adapters também não aplicam o filtro quando `scope` é `mine`, para o port não esvaziar a lista do autor se o campo ainda vier preenchido
- Composição AND com os filtros já ligados (12.b). Ordenação (12.j) intacta
- No global, `authorUserName` presente continua filtro de catálogo (`RecipeSearchResultItem`, que já expõe `author`)

**Não inclui**

- Use case, port ou rota novos. Sem `create-use-case`. Sem `GET /chefs/:userName` nem perfil público (Sugestão 15 / MF-15); a regra 5 só registra o reuso futuro deste mesmo filtro
- `minServings` (12.l), despensa, utensílios
- Migration, validação de formato de `userName` no Zod (nome malformado ou inexistente é página vazia, não HTTP 400) e alteração de `hasCatalogFilters` / presenters

```mermaid
flowchart TD
  query[authorUserName]
  mine{scope mine}
  drop[remove o campo]
  readModel[resolveRecipeListReadModel]
  repo[findMany]
  match["userName case-insensitive AND published"]
  empty[pagina vazia]
  query --> mine
  mine -->|sim| drop --> readModel --> repo
  mine -->|nao| readModel
  repo --> match
  match -->|sem chef| empty
```

## Passos

1. Persistir este plano em `docs/plans/mf-35-filtro-autor.md` antes do prompt de implementação.
2. Use case em [src/domain/application/use-cases/search-recipes/search-recipes.ts](src/domain/application/use-cases/search-recipes/search-recipes.ts): depois de `resolveCatalogFilters`, se `scope` é `mine`, apagar `authorUserName` do objeto de filtros usado no read model e no `findMany`. Não short-circuitar chef inexistente.
3. Prisma: em `findMany`, se `scope` é global e `authorUserName` está presente, acrescentar fragmento `author: { userName: { equals, mode: 'insensitive' } }` ao `AND` existente (`deletedAt`, status, demais filtros).
4. In-memory: a mesma condição, comparando `resolveAuthor(recipe).userName` com `toLowerCase()` nos dois lados; não aplicar em `mine`.
5. Zod + controller em [src/infra/http/controllers/search-recipes.controller.ts](src/infra/http/controllers/search-recipes.controller.ts): `authorUserName: z.string().optional()` e repasse em `searchRecipes.execute`.
6. Specs. Gate completo, incluindo e2e (HTTP + Prisma).

## Arquivos principais

- [src/domain/application/use-cases/search-recipes/search-recipes.ts](src/domain/application/use-cases/search-recipes/search-recipes.ts)
- [src/infra/database/prisma/repositories/prisma-recipes-repository.ts](src/infra/database/prisma/repositories/prisma-recipes-repository.ts)
- [test/repositories/in-memory-recipes-repository.ts](test/repositories/in-memory-recipes-repository.ts)
- [src/infra/http/controllers/search-recipes.controller.ts](src/infra/http/controllers/search-recipes.controller.ts)
- [src/domain/application/use-cases/search-recipes/search-recipes.spec.ts](src/domain/application/use-cases/search-recipes/search-recipes.spec.ts)
- [src/infra/http/controllers/search-recipes.controller.e2e-spec.ts](src/infra/http/controllers/search-recipes.controller.e2e-spec.ts)

## Testes

- Unit: global devolve só as `PUBLISHED` daquele `userName`; caixa diferente encontra o mesmo chef; rascunho do autor fica de fora; outro autor fica de fora; `userName` sem chef → `items` vazio e `isRight()` (não `left`); string vazia ou só espaços não restringe; `scope=mine` com `authorUserName` de outro chef ainda devolve as receitas do ator, inclusive `DRAFT`, e o read model segue o de `mine` sem outros filtros de catálogo; AND com um filtro já existente (`query` ou `difficultyLevel`); soft-delete intacto
- E2E: uma publicada do chef A e `GET /recipes?authorUserName=<userName de outro chef, ou inexistente>` → 200, `items` e `meta`, `items: []`. Sem repetir caixa, rascunho, `mine` nem chef inexistente vs 404 no e2e. Sem caso 400: este filtro não tem enum inválido

## Verificação (obrigatória antes de concluir)

```bash
pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm test:e2e
```

## Critério de pronto

- Filtro conforme 12.i; escopo, soft-delete, ordenação e filtros 12.c–12.h intactos
- lint / typecheck / build / unit / e2e verdes

## Execução com o harness

Modo **Agent**, um filtro por turno. O arquivo do plano precisa existir antes do prompt.

Prompt de implementação:

```
implementa o @docs/plans/mf-35-filtro-autor.md
```

`add-search-filter` entra pela description (`authorUserName` já está em `SearchRecipesCatalogFilters`). Não citar a skill no prompt e não colar `AGENTS.md`. Trabalho em `src/domain` e `src/infra` vai para o subagente `backend-engineer`. Não usar `create-use-case`: não há use case nem port novo. A exceção prevista pela skill — o use case muda — está no passo 2 (orquestração do `mine`); o agente não deve procurar chef para devolver 404.

Em outro turno, depois da implementação:

```
verifica o que foi implementado
```

O `verifier` é readonly, roda ESLint sem `--fix`, typecheck, build, unit e e2e, e não altera código. Não pedir essa checagem ao agente que escreveu o código. Só seguir para a documentação com o gate verde.

## Ao concluir

1. Em [docs/regras-de-negocio.md](docs/regras-de-negocio.md): marcar o título da Sugestão 12.i com ✅; na §5, incluir **MF-35** ✅ (12.i) na linha de filtros e tirar 12.i do restante (fica 12.l); na §6, tirar `12.i authorUserName` da linha do MF-14.
2. Em [docs/contexto-para-ias.md](docs/contexto-para-ias.md): na frase “Implementado na busca hoje”, acrescentar `authorUserName` (case-insensitive; global só `PUBLISHED`; `scope=mine` ignora o parâmetro; chef inexistente → página vazia, sem 404). Tirar autor de “já declara … ainda não ligados” e de “o que ainda falta” (12.l `minServings` permanece).
3. Mover este plano para `docs/plans/completed/` (`git mv`). Não reescrever o arquivo movido e não editar `docs/plans/completed/plano-melhorias-fundacao.md`.