# Progresso — 20/12/2026

| Item | Estado real | Evidência / pendência |
|---|---|---|
| PWA instalável | Implementada localmente; QA pendente | Manifest, ícones, service worker isolado, telas responsivas. Instalação Android/iPhone não validada em aparelho/HTTPS. |
| Login e sessão | Implementado no Emulator | Google Auth via instância dedicada, persistência local, logout, validação de e-mail verificado. |
| Ciclo do convite | Implementado e testado no Emulator | Token aleatório 256-bit, 72h, e-mail, transação de uso único, um UID por contrato, replay bloqueado. |
| Portal administrativo | Implementado para teste local | Habilitar/atualizar, gerar/copiar link local, status, revogar. WhatsApp desativado para localhost. |
| Visão do inquilino | Implementada sobre projeção mínima | Início, parcelas, recibos registrados, resumo contratual, PIX. A projeção acompanha alterações locais por listener; revogação limpa a UI. |
| Rateio de água/energia | Implementado localmente | PWA exibe consumo, valor, vencimento e status somente da unidade. Competências em transição contratual ou com nome divergente ficam sem valores e pedem conferência. |
| Comunicados | Implementados localmente, in-app | Proprietário publica/remove textos no cadastro da unidade; PWA mostra somente os avisos da projeção do contrato ativo. Testado ler/remover/sincronizar; sem push, SMS ou e-mail. |
| Solicitações de manutenção | Implementadas no Emulator | Inquilino envia categoria, título e descrição no contrato ativo; proprietário acompanha, responde e atualiza status (aberta/em andamento/concluída). Regras isolam UID/contrato e impedem edição do pedido pelo inquilino. Sem anexos e sem notificações externas. |
| Consistência financeira | Parcial; revisão ainda necessária | Projeção usa funções existentes do admin e sincroniza após salvamentos no Emulator. Mês ambíguo é marcado para conferência e não apresenta valores; reconciliação abrangente ainda não validada. |
| PIX | Implementado localmente como cópia de chave | Campo opcional no cadastro da unidade; a PWA copia a chave. Não inicia pagamento, não confirma transação e não integra com banco. |
| Recibos | Extrato dos lançamentos | Exibe baixas detalhadas; PDF/recibo formal ainda não é gerado. |
| Documento de contrato | Parcial | Exibe resumo permitido; não publica PDF integral assinado. |
| Último acesso | Pendente | Status pode ser consultado; falta trilha confiável de acesso. |
| Firebase real/produção | Intencionalmente desabilitado | A interface está publicada como site estático no GitHub Pages para revisão visual. Nenhuma regra, função Firebase ou dado real foi publicado/alterado; as ações do Portal seguem limitadas ao Emulator e ao localhost. Sincronização via cliente não deve ser habilitada em produção; requer backend confiável e revisão de segurança. |
| Testes | Passaram no ambiente atual | SDK compat + Auth/Firestore Emulator; além dos controles já listados, teste de manutenção cobre criação/leitura, conta divergente, atualização somente pelo proprietário, resposta e bloqueio após troca de contrato. |

Preservar todo o worktree e validar mais casos financeiros antes de considerar a Fase 1 completa. Base e arquivos preexistentes não devem ser sobrescritos.
