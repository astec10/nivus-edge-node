# Nivus — contexto comum para agentes de IA

Este arquivo é a entrada curta para qualquer ferramenta de IA que trabalhe neste repositório. Use os documentos ligados abaixo como fontes de verdade; não deduza que uma ideia planejada já está implementada.

## Objetivo

Criar uma plataforma local-first, modular e econômica para monitorar nós x86_64 com Ubuntu Server minimal, integrar automação residencial com limites explícitos e, em fases futuras, distribuir dados e tarefas entre nós com identidade e capacidade declaradas.

## Estado e escopo

Registro revisado em 06/12/2026 a partir do GitHub. Nenhum notebook foi sondado nesta revisão.

- A `main` consultada está no commit `a5ae8f9` (29/11). O desenvolvimento ativo foi pausado em 06/12, conforme a [Issue #164](https://github.com/astec10/nivus-edge-node/issues/164).
- A Issue #164 registra a release `bd81ebc`, HTTPS 200 e telemetria ativa no CCE. Isso é relato do operador; não foi confirmado por uma conexão ao host nesta revisão.
- Registro, ingestão e histórico visual de nós estão integrados na `main` pelos PRs #66, #96, #97 e #99. A Issue #164 registra ensaios com dois agentes em contêineres; a validação com dois computadores físicos continua pendente.
- O chat local Qwen está no PR #163, aberto e sem merge ou implantação. Os testes de conversa real pela Dashboard servida e a pesquisa externa permanecem pendentes na Issue #137. O PR #162 contém a mesma alteração do teste de retenção `backend/test_node_telemetry.py`; consulte a Issue #137 para a relação entre os dois PRs.
- O pacote instalável USB está na Issue #142, fora da `main`; instalação e boot em mídia física continuam pendentes. Não declare compatibilidade com Ventoy sem esse ensaio.
- O executor runtime de provedores (#82) e o executor de desenvolvimento via GitHub Actions são componentes separados.
- Para estado detalhado, evidências históricas de CI e pendências, leia [`PROJECT_STATUS.md`](PROJECT_STATUS.md). Para fases e critérios, leia [`PROJECT_ROADMAP.md`](PROJECT_ROADMAP.md).

## Regras invariáveis

1. Preserve autenticação, isolamento, dados persistentes, backup e rollback.
2. Não publique segredos, chaves, banco real, telemetria doméstica, câmeras, rostos ou endereços privados.
3. Não coloque transcrições integrais de vídeos/livros protegidos no repositório. Publique resumo próprio, metadados, links e trechos mínimos quando necessários.
4. Separe alegação do autor, demonstração observada, verificação independente e inferência. Indique a fonte e o nível de confiança.
5. Não instale Hermes, OmniRoute, Jira ou Discord no runtime do nó sem uma decisão separada. Orquestração de desenvolvimento e scheduler Nivus são sistemas diferentes.
6. Ações físicas críticas exigem regras determinísticas, intertravamentos e possibilidade de intervenção humana; IA não deve ser a única autoridade.
7. Não alegue teste, publicação, instalação ou compatibilidade sem saída/evidência correspondente.

## Mapa de leitura

| Pergunta | Fonte |
| --- | --- |
| O que o projeto faz e como contribuir? | [`../README.md`](../README.md), [`../CONTRIBUTING.md`](../CONTRIBUTING.md) |
| Quais módulos dependem de quais? | [`ARCHITECTURE.md`](ARCHITECTURE.md), [`MODULE_MAP.md`](MODULE_MAP.md) |
| Como funciona identidade e heartbeat multi-nó? | [`NODE_REGISTRY.md`](NODE_REGISTRY.md) |
| Qual é a visão e o roadmap? | [`VISION.md`](VISION.md), [`PROJECT_ROADMAP.md`](PROJECT_ROADMAP.md) |
| Como recuperar ou instalar? | [`../deploy/README.md`](../deploy/README.md), [`VM_VALIDATION.md`](VM_VALIDATION.md) |
| Como a biblioteca e os dados de vídeo são curados? | [`AI_WORKFLOW.md`](AI_WORKFLOW.md), [`VIDEO_RESEARCH_INDEX.md`](VIDEO_RESEARCH_INDEX.md), [`../knowledge/README.md`](../knowledge/README.md) |
| Como coordenar agentes externos, dividir módulos e usar o notebook? | [`AI_DEVELOPMENT_ORCHESTRATION.md`](AI_DEVELOPMENT_ORCHESTRATION.md) |
| Como decompor peças paralelas e integrá-las? | [`AI_MODULE_WORKPLAN.md`](AI_MODULE_WORKPLAN.md) |
| Qual executor está disponível e o que ainda requer configuração? | [`AI_EXECUTOR_IMPLEMENTATION.md`](AI_EXECUTOR_IMPLEMENTATION.md) |

## Regra para mudanças

Leia `AGENTS.md`, este contexto, `PROJECT_STATUS.md` e o documento da área antes de editar. Faça uma mudança pequena, preserve contratos, atualize documentação e execute somente validações aplicáveis. Use branch/PR e mantenha aprovação humana antes de produção.
