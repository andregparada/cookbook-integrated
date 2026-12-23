# Roadmap — API 1.0, portfólio e início do frontend 1.0

> **Para que serve:** dizer o que falta, em que ordem e o que já foi decidido. Cada item é o ponto de partida de uma conversa curta, em um chat próprio.
>
> **O que não é:** plano de implementação nem regra de negócio. O comportamento do produto vem de [regras-de-negocio.md](regras-de-negocio.md); o passo a passo vem dos planos em [plans/](plans/).
>
> **Precedência:** para a **ordem** do trabalho, vale este arquivo, inclusive sobre a §6 das regras. Para o **comportamento**, valem as regras.

## Objetivo

1. Concluir a API 1.0 (a Fase 1 do produto), com contrato pronto para um frontend.
2. Publicar o backend como portfólio para vagas **full stack**: demo no ar, README e documentação.
3. Iniciar o frontend 1.0, mínimo, consumindo essa API.

A Fase 2 (favoritar, avaliar, seguir, feed, subreceitas) fica fora da 1.0.

---

## Como usar (agente)

**Um item por chat.** O chat de reflexão não implementa.

1. Leia esta seção, os [princípios](#princípios-já-decididos) e **apenas o seu item**. Abra só os arquivos citados nele.
2. Confirme no código o que está em **Hoje**. Foi observado em 23/12/2026 e pode ter mudado.
3. Converse com o autor: questione a proposta, mostre trade-offs e resolva o que está **Em aberto**. Discordar é bem-vindo.
4. Não invente regra de produto. Sem resposta do autor, o ponto continua em aberto.
5. Com o aceite do autor, registre o resultado:
   - regra de produto → `regras-de-negocio.md`;
   - decisão técnica → no próprio item, até existirem ADRs (item 3.2);
   - estado do item → na tabela abaixo.
6. Pare. O plano (`write-mf-plan`) e a execução (`execute-plan`) são outros chats.

**Rótulos dos itens**

- **Decidido:** o autor já concordou. Só reabra com um motivo novo.
- **Proposta:** ponto de partida, ainda sem aceite. Valide cada linha.
- **Em aberto:** precisa de resposta antes do plano.

**Estados:** `a refletir` → `refletido` → `em execução` → `feito`

**Molde para abrir o chat**

```text
Leia "Como usar" e os princípios de @docs/roadmap.md e reflita comigo sobre o item X.Y.
Não implemente e não escreva arquivos até eu aceitar.
```

---

## Visão geral

| Item | Tema | Depende de | Estado |
| :--- | :--- | :--- | :--- |
| **Etapa 1** | **Contrato da API** | | |
| 1.1 | MF-40: consistência do contrato | — | em execução |
| 1.2 | CI | — | a refletir |
| 1.3 | MF-43: listas com formato estável | 1.1 | a refletir |
| 1.4 | MF-44: rótulos e permissões | 1.3 | a refletir |
| 1.5 | MF-45: erros | 1.1 | a refletir |
| 1.6 | MF-46: conta e sessão | 1.5 | a refletir |
| 1.7 | MF-47: autocomplete dos catálogos | 1.1 | a refletir |
| 1.8 | MF-41: OpenAPI, entradas e autenticação | 1.3 a 1.7 | a refletir |
| 1.9 | MF-42: OpenAPI, respostas e erros | 1.8 | a refletir |
| **Etapa 2** | **No ar** | | |
| 2.1 | Segurança e integridade | 1.6 | a refletir |
| 2.2 | Dockerfile e ambiente local | 1.2 | a refletir |
| 2.3 | Dados de exemplo | 1.3 | a refletir |
| 2.4 | Deploy da API | 1.9, 2.1, 2.2, 2.3 | a refletir |
| **Etapa 3** | **Documentação e portfólio** | | |
| 3.1 | Reorganizar as regras de negócio | 1.9 | a refletir |
| 3.2 | ADRs | — | a refletir |
| 3.3 | Visão do produto e diagramas | 3.1 | a refletir |
| 3.4 | Contexto para IAs | 3.1, 3.2 | a refletir |
| 3.5 | Limpeza do código | 1.9 | a refletir |
| 3.6 | README em dois idiomas | 2.4, 3.1 a 3.4 | a refletir |
| 3.7 | Lançamento `v1.0.0` | todos acima | a refletir |
| **Etapa 4** | **Frontend 1.0** | | |
| 4.1 | Escopo e telas | 3.7 | a refletir |
| 4.2 | Stack, repositório e hospedagem | 4.1 | a refletir |
| 4.3 | Fundação e primeira tela | 4.2 | a refletir |

Os MF-43 a MF-47 vêm **antes** do MF-41 e do MF-42: documentar primeiro consolidaria um contrato que ainda vai mudar. A numeração fica fora de ordem porque o plano do MF-40 já cita o 41 e o 42.

---

## Princípios já decididos

1. **A API diz o que a coisa é; o cliente decide como ela aparece.** Regra, permissão, contagem e texto de domínio vêm prontos. Cor, ícone, layout e nome de componente nunca vêm da API.
2. **Critério de divisão:** se o cliente errar e o dado ficar errado, a lógica é da API. Se só a tela ficar ruim, é do cliente. Estado de tela, formulário, cache e feedback imediato são do cliente.
3. **Tipos do cliente são gerados do OpenAPI.** Por isso a resposta não usa envelope e as respostas também precisam estar documentadas.
4. **A arquitetura em camadas permanece.** Não migrar para *vertical slice* na 1.0; registrar o trade-off em ADR.
5. **Documento só existe se tiver dono e uso.** Prefira gerar ou verificar a manter à mão. Uma informação mora em um lugar só.
6. **O uso de IA aparece no portfólio** como processo de engenharia.

---

## Etapa 1 — Contrato da API

### 1.1 MF-40: consistência do contrato

- **Objetivo:** terminar o [plano existente](plans/mf-40-consistencia-do-contrato.md). O estado de cada fatia está nele; use `execute-plan`, sem nova reflexão.
- **No fechamento:** fazer a §6 das regras apontar para este roadmap. Hoje ela diz que a Fase 2 vem logo depois do MF-42.

### 1.2 CI

- **Objetivo:** provar publicamente que o projeto passa, e proteger os itens seguintes.
- **Hoje:** não existe `.github/`. O gate roda só na máquina do autor.
- **Proposta:** GitHub Actions em push e pull request, com lint, typecheck, build, unit, `check:docs` e e2e com Postgres. Selo no README.
- **Em aberto:** como o CI obtém as chaves JWT de teste; se `main` exige o CI verde; se haverá cobertura.
- **Atenção:** `pnpm lint` usa `--fix` e altera arquivos. O CI precisa de uma variante que só verifique.
- **Pronto quando:** um commit com teste quebrado deixa o CI vermelho.

### 1.3 MF-43: listas com formato estável

- **Objetivo:** o formato do item não depender dos filtros usados.
- **Hoje:** `resolveRecipeListReadModel`, em `search-recipes-params.ts`, escolhe entre três formatos. Com `scope=mine`, qualquer filtro troca o item por `RecipeSearchResultItem`, que não tem `status`. A tela "minhas receitas" deixa de distinguir rascunho de publicada.
- **Decidido:** um item único no catálogo e na busca, sempre com autor, tempos e dificuldade; `status` sempre presente em `mine`.
- **Proposta:**
  - o mesmo item em `GET /chefs/:userName/recipes`;
  - `coveragePercent` e `missingIngredients` só no modo despensa;
  - filtro por rascunho ou publicada em `mine`, porque filtrar no cliente quebraria a paginação.
- **Em aberto:** aceitar o filtro de status; se `servings` entra no item; quais read models deixam de existir.
- **Regras afetadas:** Sugestão 12.b (regra 6), que tirou esses campos do card de propósito; Sugestões 13 e 15.

### 1.4 MF-44: rótulos e permissões

- **Objetivo:** o cliente não traduzir termos de domínio nem deduzir o que o usuário pode fazer.
- **Hoje:** `src/infra/i18n/measurement-units/` tem rótulos em pt-BR, mas nenhuma rota os usa. `formatMeasurementUnitLabel` põe no plural tudo que não é 1, então `0.5` gera "xícaras".
- **Decidido:** a API devolve código e rótulo, como `unit` e `unitLabel`, só em pt-BR na 1.0.
- **Proposta:**
  - rótulo também para dificuldade e status;
  - unidade no singular abaixo de 2;
  - `canEdit`, `canPublish`, `canUnpublish` e `canDelete` no detalhe;
  - `publishabilityIssues` só para o autor.
- **Em aberto:** permissões também nas listas ou só no detalhe; se `canPublish` é falso quando há pendência ou se indica apenas autoria.
- **Regras afetadas:** Sugestão 8, cuja análise deixa a tradução com o frontend.

### 1.5 MF-45: erros

- **Objetivo:** o cliente reagir ao erro sem interpretar texto.
- **Hoje:** `map-domain-error-to-http-exception.ts` devolve só mensagem e transforma qualquer `Error` desconhecido em 400. `RecipeNotPublishableError` lista os campos dentro da frase. O erro de validação do Zod tem outro formato.
- **Proposta:**
  - todo erro com `statusCode`, `code` e `message`;
  - `code` estável, definido pelo erro de domínio (ex.: `RECIPE_NOT_PUBLISHABLE`), nunca derivado da URL;
  - `issues[]` com o caminho do campo, igual para Zod e domínio;
  - erro inesperado responde 500, sem detalhe interno.
- **Em aberto:** idioma de `message`; se os códigos são um enum documentado; se dado bem formado mas recusado pela regra continua 400 ou vira 422.

### 1.6 MF-46: conta e sessão

- **Objetivo:** o cliente carregar a própria conta e manter a sessão com segurança.
- **Hoje:** só existe `PUT /user/me`. O JWT é assinado sem expiração em `auth.module.ts`, e não há renovação nem logout.
- **Decidido:** token de acesso curto e renovação em cookie `httpOnly`.
- **Proposta:**
  - `GET /user/me` com os dados da conta, sem senha;
  - acesso de 15 minutos e renovação de 7 dias, trocada a cada uso;
  - logout revoga a sessão; trocar a senha revoga as outras.
- **Em aberto:** onde guardar as sessões (tabela nova?); o que fazer quando uma renovação já usada reaparece; se trocar a senha exige a atual.
- **Atenção:** cookie entre domínios diferentes exige `SameSite=None; Secure` e proteção contra CSRF. API e front sob o mesmo domínio simplificam isso; pense junto com 2.4 e 4.2.

### 1.7 MF-47: autocomplete dos catálogos

- **Objetivo:** alimentar os campos de ingrediente, tag e utensílio.
- **Hoje:** não há rota que liste os catálogos. A Sugestão 11 (regra 3) deixa as tags sugeridas com o frontend.
- **Decidido:** as tags sugeridas passam a vir da API.
- **Proposta:**
  - consulta pública por texto nos três catálogos, com até 10 resultados;
  - tags sem texto devolve as sugeridas;
  - só aparecem termos usados em receita publicada, para não expor palavras de rascunhos alheios.
- **Em aberto:** busca por prefixo ou por trecho; ordem dos resultados; onde fica a lista de tags sugeridas; se o autor vê também os termos dos próprios rascunhos.

### 1.8 MF-41: OpenAPI, entradas e autenticação

- **Objetivo:** Sugestão 21, regras 1, 2 e 4, e a regra 3 na parte de entrada e autenticação.
- **Decidido:** gerar a partir dos schemas Zod, com `nestjs-zod` e `@nestjs/swagger` 11 (a versão 12 exige Nest 12). A página é **pública em produção**, porque será a demo enquanto não houver frontend. Isso responde à regra 6 da Sugestão 21.
- **Em aberto:** interface da página; exemplos por rota; como a página trata o cookie de sessão.

### 1.9 MF-42: OpenAPI, respostas e erros

- **Objetivo:** Sugestão 21, regra 5, e a regra 3 na parte de respostas e erros.
- **Hoje:** as respostas saem de presenters sem schema.
- **Em aberto:** como garantir que o presenter e o schema documentado não divirjam; como falhar quando uma rota não está documentada.
- **Pronto quando:** um cliente TypeScript gerado do OpenAPI tem todas as respostas tipadas, sem tipo escrito à mão.

---

## Etapa 2 — No ar

### 2.1 Segurança e integridade

- **Objetivo:** poder expor a API na internet.
- **Hoje:**
  - CORS aberto em `main.ts` e nenhum rate limit;
  - custo do bcrypt em 8;
  - `email` e `userName` são comparados sem diferenciar maiúsculas no domínio, mas o índice único do banco diferencia. Cadastros simultâneos podem duplicar a identidade, e a violação de unicidade não é tratada.
- **Proposta:** CORS por ambiente, rate limit (mais rígido em login e cadastro), cabeçalhos de segurança, índice único sem diferenciar maiúsculas, com conflito respondendo 409, e revisão do custo do hash.
- **Em aberto:** limites por rota; se vira um MF ou mais de um.

### 2.2 Dockerfile e ambiente local

- **Objetivo:** qualquer pessoa subir o projeto com um comando, e o CI testar a imagem que vai ao ar.
- **Hoje:** o `docker-compose.yml` sobe só o Postgres, sem versão fixa e com o banco chamado `nest-clean`. Não há `Dockerfile` nem `.env.example`.
- **Proposta:** `Dockerfile` da API, compose com API e banco, versão do Postgres fixada, `.env.example` com instruções para gerar as chaves.
- **Atenção:** o volume local `data/pg` pertence à versão atual do Postgres. Descubra qual é antes de fixar.

### 2.3 Dados de exemplo

- **Objetivo:** a demo mostrar a busca e a despensa funcionando, não uma lista vazia.
- **Proposta:** seed repetível, com receitas reais em português que cubram ingrediente opcional, utensílio, tempo nulo e despensa com faltantes; um chef de demonstração.
- **Em aberto:** quantidade; origem e direito de uso dos textos; se o seed passa pelos use cases ou vai direto ao banco.

### 2.4 Deploy da API

- **Objetivo:** URL pública e estável, citada no README.
- **Decidido:** visitantes podem criar conta e receita, com rate limit e restauração periódica dos dados.
- **Proposta:** deploy automático após o CI, migrations no processo de deploy, health check e logs estruturados.
- **Em aberto:** hospedagem da API e do banco (conferir preço e limites atuais); domínio próprio; frequência da restauração; o que fazer com conteúdo impróprio.
- **Atenção:** planos gratuitos podem suspender a aplicação ociosa, e o primeiro acesso do avaliador fica lento.

---

## Etapa 3 — Documentação e portfólio

### Mapa de destino

| Pergunta | Documento | Onde |
| :--- | :--- | :--- |
| O que é e por que importa? | README | GitHub |
| Para quem, qual problema, o que fica fora? | Visão do produto | GitHub |
| O que o sistema deve fazer? | Regras de negócio, só o estado atual | GitHub |
| Por que foi feito assim? | ADRs | GitHub |
| Como as peças se encaixam? | Diagramas C4 (contexto e contêineres) e ER | GitHub |
| Como consumir? | OpenAPI | Gerado |
| O que vem depois? | Este roadmap; depois da 1.0, issues ou milestones | GitHub |
| Ideias, pesquisa e estudo | Notas livres | Notion |

Dispensados: casos de uso em UML e documento de arquitetura longo.

### 3.1 Reorganizar as regras de negócio

- **Objetivo:** um documento que descreva só o comportamento vigente.
- **Hoje:** `regras-de-negocio.md` mistura regra, histórico, backlog e roadmap. A §2 ainda diz que faltam busca, exclusão e paginação. A Sugestão 19 vale sobre várias anteriores, que continuam com o texto antigo.
- **Proposta:** organizar por assunto; incorporar as exceções ao texto de cada regra; trocar "Sugestão" por identificador estável; tirar backlog e histórico; adicionar glossário.
- **Atenção:** `scripts/check-docs`, `execute-plan`, `write-mf-plan`, `pr-review` e os planos dependem da §5, da §6 e dos números das Sugestões. Mude o documento e as ferramentas juntos.
- **Em aberto:** um arquivo ou um por assunto; destino do backlog; se `docs/plans/completed/` permanece visível.

### 3.2 ADRs

- **Objetivo:** registrar o porquê das escolhas, para entrevista e para agentes.
- **Proposta:** uma página por decisão, com contexto, decisão, alternativas e consequências. Candidatos:
  - Clean Architecture e DDD neste tamanho de projeto, e por que não *vertical slice*;
  - `Either` em vez de exceções;
  - repositórios in-memory espelhando o Prisma;
  - `@Injectable` nos use cases;
  - soft delete e URL `{id}-{slug}`;
  - `total_time_minutes` como coluna gerada;
  - despensa com faltantes calculada em memória antes de paginar, e o limite disso;
  - Zod como fonte do OpenAPI;
  - modelo de sessão (1.6).
- **Em aberto:** idioma; quais merecem ADR. As razões precisam ser as do autor: pergunte, não deduza.

### 3.3 Visão do produto e diagramas

- **Proposta:** uma página de visão (público, problema, diferencial, fora de escopo), C4 de contexto e contêineres e ER, em Mermaid. Requisitos não funcionais curtos, só os que são verificados.
- **Em aberto:** se o ER é gerado do schema Prisma.

### 3.4 Contexto para IAs

- **Objetivo:** contexto pequeno, sem cópia que envelhece.
- **Hoje:** `contexto-para-ias.md` repete regras e rotas à mão. `guia-utilitarios-ia.md` é longo e mistura guia, inventário e histórico.
- **Proposta:** `AGENTS.md` como mapa curto, apontando para regras e ADRs; aposentar ou gerar o contexto portátil; enxugar o guia. Manter o que já funciona: fatias, revisor diferente do autor, hooks e verificação automática.
- **Em aberto:** se o autor ainda usa o contexto portátil fora do Cursor.
- **Referência:** [TLC Spec-Driven v3](https://www.techleads.club/c/blog/tlc-spec-driven-v3-precisao-de-escopo-e-qualidade-com-simplicidade), que defende menos cerimônia, verificador independente e nada de documento de mapeamento que envelhece.

### 3.5 Limpeza do código

- **Hoje:** `DomainEvents` sem uso em produção; um `TODO` sem conteúdo em `recipe-ingredient.ts`; `package.json` sem descrição e autor, na versão `0.0.1`.
- **Em aberto:** remover `DomainEvents` ou manter para a Fase 2.

### 3.6 README em dois idiomas

- **Objetivo:** em uma leitura rápida, o avaliador entender o produto, ver a demo e saber onde olhar no código.
- **Hoje:** não cita busca, despensa, utensílios nem perfis, e se declara projeto privado.
- **Decidido:** inglês e português; seção sobre o uso de IA.
- **Proposta:** `README.md` em inglês e `README.pt-BR.md`, ambos curtos. Demo, destaques de engenharia com link para o código, diagrama, como rodar, ADRs e roadmap.
- **Em aberto:** licença; o que contar sobre o processo com IA.

### 3.7 Lançamento `v1.0.0`

- **Proposta:** tag e release no GitHub, descrição e tópicos do repositório, varredura de segredos no histórico do git antes de tornar público, teste do README em uma máquina limpa.
- **Pronto quando:** alguém de fora abre o link, usa a demo e roda o projeto sem ajuda.
- **Em aberto:** nome público do repositório, hoje `cookbook-integrated`; texto para currículo e LinkedIn.

---

## Etapa 4 — Frontend 1.0

Só começa depois do lançamento do backend. Os itens são curtos de propósito: detalhar agora seria adivinhar.

### 4.1 Escopo e telas

- **Objetivo:** o menor front que prove o perfil full stack.
- **Proposta:** busca com filtros e despensa, detalhe da receita, perfil do chef, conta, criar, editar e publicar.
- **Em aberto:** o que cabe na primeira versão; referência visual; prioridade para celular.

### 4.2 Stack, repositório e hospedagem

- **Referência:** o frontend do Ventus usa React, Vite, TanStack Router e Query, React Hook Form e Zod. É referência de padrão, não código a copiar.
- **Em aberto:** SPA ou renderização no servidor (receita pública se beneficia de SEO e prévia de link); mesmo repositório ou separado; domínio, que afeta o cookie de 1.6.

### 4.3 Fundação e primeira tela

- **Proposta:** cliente gerado do OpenAPI, sessão, tratamento de erro por `code` e uma tela completa de ponta a ponta, já publicada. Sugestão: a busca.
- **Pronto quando:** a tela está no ar sem regra de negócio no cliente. O que faltar na API vira item aqui, não remendo no front.

---

## Fora da 1.0

- Fase 2, na ordem da Sugestão 17
- Upload de avatar e de foto da receita
- Rótulos em outros idiomas
- Sinônimos e plurais no catálogo
- Recuperação de senha
- Migração para *vertical slice*
