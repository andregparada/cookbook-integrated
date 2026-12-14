# Plano: MF-37 — Utensílios exigidos na receita

## Contexto

- Item: `docs/regras-de-negocio.md` → Sugestão 18 (e Sugestão 16 na integridade do catálogo; Sugestão 11, regra 7, na semântica de edição); roadmap §6 → MF-37
- Padrões: `.cursor/skills/create-use-case/SKILL.md`; HTTP: `.cursor/skills/create-controller-e2e/SKILL.md`
- Precedente: MF-24 (`RecipeTagNames`, omitir preserva / lista substitui / `[]` limpa, `InvalidRecipeTagsError` → 400) e o catálogo de `Tag` (`RecipeCatalogResolver.resolveTagsIds`, N:N implícito, `Recipe.tagsIds`, `RecipeDetails.tags` como `{ id, name }`)

## Problema

A receita não declara equipamento exigido. `POST /recipes` e `PUT /recipes/:id` só aceitam tags e ingredientes; `GET /recipes/:id` não devolve utensílio. Quem segue a receita só descobre a panela de pressão lendo `instructions`. Não existe entidade `Utensil`, tabela, nem associação N:N.

## Escopo

**Inclui**

- Entidade `Utensil` e catálogo global: `name` (`CatalogDisplayName`), `normalizedName` único, `createdAt` / `updatedAt` (Sugestão 18, regra 1)
- N:N opcional na receita. Zero utensílios é válido em rascunho e na publicação (regra 2)
- Find-or-create por `normalizedName`; o `name` persistido é o do primeiro cadastro (regra 3; Sugestão 16)
- Payload `utensils` como lista de nomes, no mesmo lugar de `tags`. Máximo 10 por receita, cada nome até 50 caracteres já trimado, dedup por `normalizedName`, rejeitar vazio, só espaços ou texto que normaliza para vazio (regras 3 e 4)
- Edição: omitir `utensils` preserva; enviar a lista substitui; `[]` limpa (regra 6)
- `RecipeDetails` e o presenter de `GET /recipes/:id` expõem `utensils: [{ id, name }]` (regra 7)
- `InvalidRecipeUtensilsError` → HTTP 400
- `findById` / `save` carregam e regravam a associação, para publish, unpublish e soft delete não apagarem o vínculo. Soft delete da receita não apaga a linha em `utensils` (regra 3)

**Não inclui**

- Filtro 12.m (`utensils[]`, `utensilMatch`) — MF derivado depois que o catálogo existir
- Filtro de exclusão (“não tenho panela de pressão”), estoque de utensílios do usuário e inferência a partir de `instructions` (regra 9)
- Alias ou sinônimo (`"panela de pressão"` e `"pressão"` continuam entradas distintas; regra 5)
- Bloquear utensílio genérico (faca, colher, tábua): isso fica a critério do autor e no texto de `instructions` (regra 8)
- Rota própria de catálogo (`GET /utensils` ou CRUD isolado)
- Utensílios em `RecipeCatalogCard`, `RecipeAuthorWorkspaceItem` ou `RecipeSearchResultItem` (12.b não lista o campo)
- Tornar utensílio obrigatório para publicar (regra 2)
- Colunas de timestamp em `Tag` e `Ingredient`, que o Prisma hoje não persiste
- `.max(10)` no array do Zod: o teto de 10 e o dedup ficam no VO, como em `RecipeTagNames`

## Fatias

### Fatia 1 — Declarar utensílios ao criar a receita e vê-los no detalhe

- **Estado:** feita
- **Comportamento:** o autor envia `utensils` (nomes) no `POST /recipes`. O sistema cria ou reusa o catálogo e grava a associação. `GET /recipes/:id` devolve `{ id, name }` de cada utensílio. Lista omitida grava zero utensílios e a receita continua publicável. Nome inválido ou mais de 10 nomes (depois do dedup) responde 400. Publicar não apaga a associação. Soft delete da receita deixa a linha em `utensils`.
- **Regra:** `docs/regras-de-negocio.md` → Sugestão 18, regras 1–5 e 7; regra 6 só no create (lista de nomes resolvida pelo catálogo); regra 3 na sobrevivência do catálogo
- **Dados:** migration `utensils` (`id`, `name`, `normalized_name` único, `created_at`, `updated_at`) e N:N implícito com `Recipe`, no molde de `Tag`. Sem `position`.
- **Prova:** unit do VO e do `CreateRecipeUseCase` (limites, dedup, find-or-create, `name` do primeiro cadastro, lista omitida); unit do mapper HTTP 400; e2e do `POST` + `GET` do detalhe, do 400 do pipe, de publish sem apagar o vínculo e de soft delete sem apagar o catálogo
- **Receita:** `create-use-case`
- **Passos:**
  1. `CatalogDisplayName.MAX_LENGTH_UTENSIL = 50`. VO `RecipeUtensilNames` e `InvalidRecipeUtensilsError`, espelhando `RecipeTagNames` (issues `utensils[i]`).
  2. Entidade `Utensil`, port `UtensilsRepository` (`findByNormalizedName`, `create`), adapter Prisma e in-memory. `createdAt` / `updatedAt` entram no mapper (o `PrismaTagMapper` não persiste esses campos; aqui persistem). Bind em `DatabaseModule`.
  3. `Recipe.utensilIds` no mesmo contrato de `tagsIds`. `RecipeCatalogResolver` recebe o port e ganha `resolveUtensilIds`. `CreateRecipeUseCase`: `utensils = []`, VO, resolver, ids no `Recipe.create`.
  4. Prisma: `include` de utensílios no `findById` e no detalhe; `set` da relação no create e no `save`, ao lado de `tagsSetInput`. In-memory: `findDetailsById` resolve utensílios como `resolveTags`, sem colocá-los nos read models de lista. O construtor do in-memory de receitas passa a receber o repositório de utensílios.
  5. `RecipeDetails.utensils` e presenter `{ id, name }`. Zod `utensils` como `recipeTagsSchema` (array opcional, string trimada, `min(1)`, `max(50)`), no create. Mapear `InvalidRecipeUtensilsError` para 400.
  6. Specs da fatia. Gate completo, incluindo e2e (HTTP + Prisma).

### Fatia 2 — Preservar ou substituir utensílios na edição

- **Estado:** pendente
- **Comportamento:** no `PUT /recipes/:id`, omitir `utensils` mantém o conjunto; enviar nomes substitui; `[]` remove todos. Nome inválido ou mais de 10 responde 400. O ator continua o autor da receita.
- **Regra:** `docs/regras-de-negocio.md` → Sugestão 18, regra 6 (e Sugestão 11, regra 7)
- **Dados:** sem mudança de schema
- **Prova:** unit do `EditRecipeUseCase` (omitir, substituir, `[]`, nome inválido); e2e de wiring: edit sem o campo preserva a associação
- **Receita:** `create-use-case`
- **Passos:**
  1. `EditRecipeUseCaseRequest.utensils?: string[]`. `undefined` não chama o resolver e não manda `utensilIds` no `updateContent`; lista presente passa pelo VO e por `resolveUtensilIds`.
  2. Zod opcional no edit, o mesmo schema da fatia 1.
  3. Specs da fatia. Gate completo, incluindo e2e.

## Arquivos principais

- `prisma/schema.prisma` e a migration de `utensils`
- `src/domain/enterprise/entities/utensil.ts`
- `src/domain/enterprise/entities/recipe.ts`
- `src/domain/enterprise/entities/value-objects/recipe-utensil-names.ts` (+ spec)
- `src/domain/enterprise/entities/value-objects/recipe-details.ts`
- `src/domain/enterprise/entities/value-objects/catalog-display-name.ts`
- `src/domain/enterprise/errors/invalid-recipe-utensils-error.ts`
- `src/domain/application/repositories/utensils-repository.ts`
- `src/domain/application/services/recipe-catalog-resolver.ts`
- `src/domain/application/use-cases/create-recipe.ts` (+ spec)
- `src/domain/application/use-cases/edit-recipe.ts` (+ spec)
- `src/infra/database/prisma/repositories/prisma-utensils-repository.ts`
- `src/infra/database/prisma/repositories/prisma-recipes-repository.ts`
- `src/infra/database/prisma/mappers/prisma-utensil-mapper.ts`
- `src/infra/database/prisma/mappers/prisma-recipe-mapper.ts`
- `src/infra/database/prisma/mappers/prisma-recipe-details-mapper.ts`
- `src/infra/database/database.module.ts`
- `test/repositories/in-memory-utensils-repository.ts`
- `test/repositories/in-memory-recipes-repository.ts`
- `src/infra/http/schemas/recipe-request.schemas.ts`
- `src/infra/http/controllers/create-recipe.controller.ts` (+ e2e)
- `src/infra/http/controllers/edit-recipe.controller.ts` (+ e2e)
- `src/infra/http/presenters/recipe-details-presenter.ts`
- `src/infra/http/errors/map-domain-error-to-http-exception.ts` (+ spec)

## Testes

- Unit (VO): trim, vazio, só espaços, texto que normaliza para vazio, 50 e 51 caracteres, dedup por `normalizedName`, teto de 10 depois do dedup
- Unit (create): lista omitida grava zero ids; o segundo cadastro do mesmo `normalizedName` reusa o id e mantém o `name` do primeiro; nome inválido → `InvalidRecipeUtensilsError`
- Unit (edit): omitir preserva `utensilIds`; lista substitui; `[]` limpa; nome inválido → `left`
- Unit (mapper): `InvalidRecipeUtensilsError` → 400
- E2E fatia 1: `POST /recipes` com um utensílio → 201; `GET /recipes/:id` traz `utensils: [{ id, name }]`; publish e o GET seguinte ainda trazem o utensílio; `DELETE` e a linha em `utensils` continua. Nome vazio ou com 51 caracteres → 400 do pipe
- E2E fatia 2: `PUT` sem `utensils` preserva a associação. Sem repetir substituir, `[]` nem o teto de 10

## Verificação (obrigatória antes de concluir)

```bash
pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm check:docs && pnpm test:e2e
```

## Critério de pronto

- Create, edit e detalhe seguem a Sugestão 18; publicação não exige utensílio; publish / unpublish / soft delete não apagam o vínculo nem o catálogo
- Listagens e `GET /recipes` sem `utensils[]`
- lint / typecheck / build / unit / e2e / check:docs verdes

## Ao concluir

1. Em `docs/regras-de-negocio.md`: marcar o título da Sugestão 18 com ✅; na tabela de vocabulário, tirar “A implementar” de `Utensil`; na §5, descrever o catálogo e o N:N como entregues e trocar o plano por **MF-37** ✅, deixando o filtro 12.m em aberto; na §6, tirar a linha do MF-37 (12.m, MF-15 e MF-17 continuam).
2. Em `docs/contexto-para-ias.md`: acrescentar o bullet de utensílios ao lado do de tags (opcionais, máx. 10, máx. 50, dedup, omitir no edit preserva, detalhe expõe `{ id, name }`).
3. Mover este plano para `docs/plans/completed/` (`git mv`). Não reescrever o arquivo movido e não editar `docs/plans/completed/plano-melhorias-fundacao.md`.
