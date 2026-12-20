# Custos e infraestrutura

Desenvolvimento deve usar dados fictícios e emuladores locais. Hospedagem estática existente, Authentication, Firestore e eventual armazenamento/execução de backend possuem limites e preços variáveis. Não presumir gratuidade ou disponibilidade de execução agendada, envio push e anexos; consultar documentação oficial atual e estimar uso antes de uma decisão. Não ativar faturamento ou serviços pagos sem aprovação.

Controlar leituras por projeção, evitar listeners desnecessários, definir retenção para anexos e comprovantes e monitorar consumo. Não colocar dados privados em URLs, logs ou cache público.

Na última auditoria local npm, foram reportadas 20 vulnerabilidades de desenvolvimento: 14 moderadas, 5 altas e 1 crítica; `npm audit --omit=dev` apontou zero na árvore npm de produção. Isso não cobre scripts carregados de CDN nem prova ausência de riscos. A cadeia inclui `tar` e dependências do Firebase CLI; atualizar versões e/ou isolar ferramentas após testar compatibilidade, sem `npm audit fix --force` automático.
