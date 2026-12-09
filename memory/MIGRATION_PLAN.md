# Plano de ação — migração gradual de automações para backend
## Objetivo
Reduzir carga do orquestrador sem interromper produção. Meta preliminar de redução de 80–95% das execuções, condicionada à medição; não é previsão comprovada.
## Fase 0 — diagnóstico (antes de implementar)
- [ ] Medir 7 dias de execuções por workflow, status, duração p50/p95, concorrência, volume e limites de retenção; distinguir dados ausentes de zero.
- [ ] Medir CPU/RAM/disco e conexões PostgreSQL nos ambientes atuais e destino; confirmar capacidade e arquitetura da máquina.
- [ ] Cruzar webhooks e chamadas internas com todas as branches e confirmar deploys ativos. Identificar polling, retries e agendamentos.
- [ ] Produzir ranking por volume e custo; definir baseline de latência, erros e disponibilidade. Manter inventário detalhado local/privado, pois o repositório é público.
## Fase 1 — fundação
- [ ] Backend modular TypeScript/Fastify, Docker Compose, proxy HTTPS, configuração por ambiente, secrets fora do Git, autenticação/autorização por usuário e tenant.
- [ ] PostgreSQL com pool limitado; Redis/BullMQ se necessário, filas persistentes, backpressure, limites de concorrência, logs sem dados pessoais, métricas e alertas.
- [ ] Preservar contratos HTTP existentes; testes de contrato e integração com dados sintéticos. Criar staging e feature flags por rota; backups e rollback testados.
## Fase 2 — leituras do painel
- [ ] Migrar consultas de estado, dados, leads, BI e comissões de leitura por ordem de carga medida. Comparar respostas e permissões com legado; otimizar SQL e cache.
- [ ] Reduzir polling com SSE/WebSocket, reconexão, fallback e invalidação por evento. Migrar autenticação somente após testes de sessão e autorização.
## Fase 3 — mensagens
- [ ] Migrar entrada/saída e filas com idempotência por evento, ordenação por conversa, persistência, retries limitados e DLQ. Preservar sessões existentes; nunca operar dois consumidores de envio simultaneamente.
## Fase 4 — motor e contratos
- [ ] Adaptadores por provedor, limites de concorrência, timeout, circuit breaker, testes de contrato e reconciliação. Migrar consultas antes de operações de escrita.
- [ ] Digitação e pagamentos somente após validação humana, idempotência e reconciliação; sem shadow writes.
## Fase 5 — IA e lotes
- [ ] Extrair ferramentas, contexto e regras de atendimento para módulos testáveis; medir tokens, latência e qualidade antes/depois.
- [ ] Migrar higienização, disparos e acompanhamento para jobs com checkpoints, deduplicação, limites e agendamentos; respeitar consentimento e opt-out.
## Fase 6 — corte e operação
- [ ] Canary por rota/usuário, comparar erros e latência com baseline; rollback imediato se houver regressão ou duplicidade. Desativar workflows antigos somente após aprovação explícita, reconciliação e janela de observação.
- [ ] Manter automações administrativas de baixo volume no n8n. Documentar ownership e runbooks.
## Handoff para Claude Code
Começar pela fase 0; não migrar às cegas. Ler memory/INDEX.md, identificar branch e verificar código e deploy. Entregar inventário e ranking privado, proposta de PR pequeno e critérios de aceite. Não alterar produção, executar operações financeiras, publicar dados internos ou realizar merge sem autorização. Atualizar memória com resumo não sensível e próximos passos. O diagnóstico atual é parcial; não há métricas reais de carga nem confirmação de capacidade disponível.
