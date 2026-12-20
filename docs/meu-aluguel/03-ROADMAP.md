# Roadmap aprovado — em desenvolvimento

Estados: Não iniciado, Em desenvolvimento, Implementado, Em validação, Validado, Bloqueado. Implementado não significa validado.

| Fase | Entrega vertical e prioridade | Dependências | Aceite e testes | Estado / próxima ação |
|---|---|---|---|---|
| 0 | Base segura e inventário — crítica | branch atual e emuladores | preservar alterações, registrar baseline, testes de regressão e riscos | Em validação; baseline e testes executados, alterações locais preservadas |
| 1 | Identidade e convite — crítica | modelo de contrato estável, autorização no servidor | criar convite, ativar uma vez, revogar e bloquear encerramento/substituição; testes de concorrência e isolamento no emulador | Implementado no Emulator; produção ainda não conectada |
| 2 | Portal + dados básicos — alta | fase 1 validada | login, vínculo e dados mínimos do contrato; PWA independente; testes de acesso e dispositivos | Implementado localmente sobre projeção mínima; login/dispositivos físicos e último acesso ainda precisam QA |
| 3 | Financeiro confiável — crítica | fases 1–2 e modelo financeiro reconciliado | projeção automática por contrato, pagamentos parciais, encargos, descontos, reajustes e recibos confrontados ao administrador; casos com dois contratos no mês | Em desenvolvimento; dados provêm dos cálculos atuais do admin; ambiguidade oculta valores, falta reconciliação de toda matriz financeira |
| 4 | Pagamentos e documentos — alta | acesso seguro e custos conhecidos | Pix claramente identificado; comprovante aguardando confirmação; documentos com autorização individual | Não iniciado; avaliar serviços e custo antes de ativar |
| 5 | Água, energia e comunicados — média | projeção segura e regras por recurso | dados por contrato/unidade e avisos segmentados sem vazamento; testes de sincronização | Rateios e comunicados implementados no Emulator/PWA; avisos são in-app, sem push; divergências ficam para conferência |
| 6 | Manutenção e notificações — média | proteção de anexos e infraestrutura de envio | chamados e histórico; notificações apenas com infraestrutura validada e consentimento | Solicitações de manutenção implementadas no Emulator (sem anexos); notificações externas continuam pendentes |
| 7 | SaaS e preparação comercial — média | fases anteriores validadas | limites por plano, branding, observabilidade, privacidade e recuperação; sem cobrança nesta fase | Não iniciado |

Em cada fase: implementar, testar automaticamente, validar UX mobile/desktop, documentar limitações e solicitar aprovação para qualquer deploy ou migração real. O acesso à produção depende de revisão explícita de segurança, testes de emulador, controle de custos e aprovação do proprietário.
