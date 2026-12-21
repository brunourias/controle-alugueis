# Progresso — 21/12/2026

| Item | Estado real | Evidência / pendência |
|---|---|---|
| PWA instalável | Implementada localmente; QA pendente | Manifest, ícones, service worker isolado, telas responsivas. Instalação Android/iPhone não validada em aparelho/HTTPS. |
| Login e sessão | Implementado no Emulator | Google Auth via instância dedicada, persistência local, logout, validação de e-mail verificado. |
| Ciclo do convite | Implementado e testado no Emulator | Token aleatório 256-bit, 72h, e-mail, transação de uso único, um UID por contrato, replay bloqueado. |
| Portal administrativo | Implementado para teste local | Habilitar/atualizar, gerar/copiar link local, status, revogar. WhatsApp desativado para localhost. |
| Visão do inquilino | Implementada sobre projeção mínima | Início, parcelas, recibos registrados, resumo contratual, PIX. Cada baixa tem ação “Salvar / imprimir PDF”; o arquivo é informativo e não tem assinatura digital. A projeção acompanha alterações locais por listener; revogação limpa a UI. |
| Rateio de água/energia | Implementado localmente | PWA exibe consumo, valor, vencimento e status somente da unidade. Competências em transição contratual ou com nome divergente ficam sem valores e pedem conferência. |
| Comunicados | Implementados localmente, in-app | Proprietário publica/remove textos no cadastro da unidade; PWA mostra somente os avisos da projeção do contrato ativo. Testado ler/remover/sincronizar; sem push, SMS ou e-mail. |
| Solicitações de manutenção | Implementadas no Emulator | Inquilino envia categoria, título e descrição no contrato ativo; proprietário acompanha, responde e atualiza status (aberta/em andamento/concluída). Regras isolam UID/contrato e impedem edição do pedido pelo inquilino. Sem anexos e sem notificações externas. |
| Consistência financeira | Parcial; revisão ainda necessária | Teste da projeção cobre reajuste, pagamento integral com multa/juros, baixa parcial e competência ambígua. O portal usa os mesmos resultados do admin e oculta conflitos. A matriz completa ainda precisa de validação; o modelo atual não tem campo explícito para desconto de aluguel e não se deve inferi-lo de uma baixa menor. |
| PIX | Implementado localmente como cópia de chave | Campo opcional no cadastro da unidade; a PWA copia a chave. Não inicia pagamento, não confirma transação e não integra com banco. |
| Recibos | Comprovante imprimível, sem assinatura | O inquilino pode imprimir ou salvar cada baixa como PDF pelo navegador. O documento informa que reproduz um lançamento publicado pelo proprietário e não substitui recibo assinado. |
| Documento de contrato | Parcial | Exibe resumo permitido; não publica PDF integral assinado. |
| Cadastro e uso do inquilino | Implementado e testado no Emulator | O cadastro da unidade e o relatório consolidado “Uso do Portal do Inquilino” distinguem convite pendente, acesso ativado/revogado, último acesso e quantidade de sessões nos últimos 30 dias. O portal grava uma sessão por contrato e aba de navegação; o administrador consulta no máximo 100 eventos recentes para evitar leituras sem limite. |
| Firebase real/produção | Não validado nesta entrega | As regras alteradas permanecem somente locais e não foram publicadas. O fluxo de produção não deve ser considerado pronto até revisar/publicar regras com autorização e validar a nova trilha de uso; esta execução não acessou nem alterou dados reais. |
| Testes | Passaram no ambiente atual | SDK compat e Auth/Firestore Emulator: convite/ativação, registro de sessão, consulta administrativa, isolamento de UID, leitura do proprietário, adulteração e bloqueio após revogação. Também passaram testes financeiros de projeção, alertas, integridade, identidade contratual e rateio. |

Preservar todo o worktree e validar mais casos financeiros antes de considerar a Fase 1 completa. Base e arquivos preexistentes não devem ser sobrescritos.
