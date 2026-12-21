# Roadmap aprovado — em desenvolvimento

Estados: Não iniciado, Em desenvolvimento, Implementado, Em validação, Validado, Bloqueado. Implementado não significa validado.

| Fase | Entrega vertical e prioridade | Dependências | Aceite e testes | Estado / próxima ação |
|---|---|---|---|---|
| 0 | Base segura e inventário — crítica | branch atual e emuladores | preservar alterações, registrar baseline, testes de regressão e riscos | Em validação; baseline e testes executados, alterações locais preservadas |
| 1 | Identidade e convite — crítica | modelo de contrato estável, autorização no servidor | criar convite, ativar uma vez, revogar e bloquear encerramento/substituição; testes de concorrência e isolamento no emulador | Regras publicadas em produção; ciclo real de convite ainda sem validação ponta a ponta com inquilino |
| 2 | Portal + dados básicos — alta | fase 1 validada | login, vínculo e dados mínimos do contrato; PWA independente; testes de acesso e dispositivos | Frontend publicado no GitHub Pages e Firebase de produção configurado; testes de emulador passaram; QA de Google Auth e instalação em aparelho físico pendente |
| 3 | Financeiro confiável — crítica | fases 1–2 e modelo financeiro reconciliado | projeção automática por contrato, pagamentos parciais, encargos, descontos, reajustes e recibos confrontados ao administrador; casos com dois contratos no mês | Em desenvolvimento; o cálculo puro de multa/juros é compartilhado entre administrativo e portal, que atualiza a exibição pela data local sem gravar no Firestore. Falta reconciliar a matriz completa, validar a versão em produção e definir desconto explícito |
| 4 | Pagamentos e documentos — alta | acesso seguro e custos conhecidos | Pix claramente identificado; comprovante aguardando confirmação; documentos com autorização individual | Parcial; comprovantes podem ser salvos como PDF pelo navegador, mas não têm assinatura digital. PDF integral do contrato ainda depende de armazenamento e acesso privado validados; nenhum Storage pago foi ativado |
| 5 | Água, energia e comunicados — média | projeção segura e regras por recurso | dados por contrato/unidade e avisos segmentados sem vazamento; testes de sincronização | Rateios e comunicados implementados no Emulator/PWA; avisos são in-app, sem push; divergências ficam para conferência |
| 6 | Manutenção e notificações — média | proteção de anexos e infraestrutura de envio | chamados e histórico; notificações apenas com infraestrutura validada e consentimento | Solicitações de manutenção implementadas no Emulator (sem anexos); notificações externas continuam pendentes |
| 7 | SaaS e preparação comercial — média | fases anteriores validadas | limites por plano, branding, observabilidade, privacidade e recuperação; sem cobrança nesta fase | Não iniciado |

Em cada fase: implementar, testar automaticamente, validar UX mobile/desktop, documentar limitações e solicitar aprovação para qualquer deploy ou migração real. O frontend e as regras do Portal já foram publicados; isso não equivale a validação financeira ou de autenticação ponta a ponta com contas reais. Não criar dados de teste em produção.
