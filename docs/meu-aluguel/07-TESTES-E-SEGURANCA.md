# Testes e segurança

Últimos resultados conhecidos: `node tests/integrity.mjs`, `node tests/energy-rate.mjs` e `node tests/tenant-access-policy.cjs` passaram; o último verifica apenas funções locais. `tests/firestore-isolation.cjs` foi executado contra Firestore Emulator e bloqueou leitura/escrita administrativa de usuário fictício sem permissão. Isso não valida convites nem acesso do portal.

Antes de liberar: emulador com ao menos dois proprietários e três inquilinos; convite válido, expirado, reutilizado, e-mail divergente e duas ativações concorrentes; revogação e encerramento inclusive em sessão já aberta; substituição e sobreposição de contratos; leitura de outro workspace/unidade/contrato; tentativa de alterar valores e documentos; testes de URLs, caches e anexos.

Financeiro: confrontar administrador, projeção e recibo para valores pagos, parciais, juros, multa, desconto, reajuste, histórico e datas/meses diferentes. Testar offline, concorrência, falha e recuperação de sincronização. Fazer QA mobile/desktop, teclado, leitores de tela, iPhone/Android e regressão do app existente.

O módulo experimental de convite e a simulação não são controles de segurança. Manter portal real desabilitado até regras e fluxo serem implementados e validados independentemente.
