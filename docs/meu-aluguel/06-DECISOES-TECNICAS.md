# Decisões técnicas

- **2026-12-20 — Segurança primeiro:** não conectar o módulo experimental de convites a dados reais enquanto regras, concorrência e revogação não forem validados no emulador.
- **2026-12-20 — Preservação:** manter alterações e arquivos não rastreados; não realizar merge ou deploy.
- **2026-12-20 — Fonte financeira:** não duplicar a fórmula no portal; conciliar valores antes de projetar. Resolver identidade de parcela/contrato como requisito anterior à publicação.
- **2026-12-20 — Projeção autorizada:** proposta de dados minimizados por contrato, com atualização confiável e revogação no servidor; tecnologia definitiva depende de protótipo e custo.
- **2026-12-20 — Ambiente:** projeto `demo-meu-aluguel` exclusivamente local; CLI 13.35.1 e Java Corretto 21 portátil. Não aplicar automaticamente atualizações incompatíveis.
- **2026-12-20 — Convites em emulador:** convite separado e minimizado, token aleatório de 256 bits, UID/e-mail verificado, vínculo de workspace/unidade/contrato e aceitação atômica por `getAfter/existsAfter`; exige opt-in explícito e igualdade entre `tenantPortalContractId` e `currentContractId`. O formulário ainda não oferece o opt-in.
- **2026-12-20 — Compatibilidade de identidade:** `currentContractId` usa ID legado determinístico quando contrato tem data de início; pagamentos históricos não são remapeados. Contrato legado sem início mantém ambiguidade e não recebe identificação retroativa automática.
- **Pendente:** definir política de acesso após encerramento, retenção de documentos, prazo e regra de cobrança em sobreposição, com o proprietário quando necessário.
