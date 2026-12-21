# Continuidade — 21/12/2026

## Estado atual

Branch `dev/meu-aluguel-fase1`. O Portal tem fluxo validado no Emulator e frontend publicado no GitHub Pages. O administrativo sincroniza a projeção mínima por contrato e cria/revoga convites com token de 256 bits e validade máxima de 72 horas. Em `localhost`, o Firebase aponta só para os emuladores; no domínio publicado, usa o projeto Firebase de produção e suas regras já publicadas. O ciclo real ainda aguarda validação ponta a ponta controlada.

O PWA (`inquilino/`) não contém parcelas fictícias. No Emulator, login Google e convite são simulados; em produção, o mesmo fluxo usa Firebase Auth/Firestore do projeto. O token precisa corresponder ao e-mail verificado. A aceitação altera convite, acesso e projeção em uma transação; a sessão persiste, a PWA lista contratos autorizados, lê a projeção segura e acompanha revogação. Telas: início, parcelas, rateios, avisos, recibos, contrato/manutenção e PIX. Se uma competência for ambígua, os valores são ocultados e a tela pede conferência.

O acesso local não utiliza Firebase de produção. As regras impedem o inquilino de ler o documento administrativo, acessar outro UID/contrato ou reativar acesso revogado sem convite novo. Encerrar/substituir o contrato invalida o acesso pela identidade contratual e pelo opt-in da unidade.

No administrativo, “Visualizar portal” abre o convite na PWA. Em prévia local, a sessão usa os emuladores. A PWA descarta a sessão do proprietário de demonstração antes do login do inquilino. Erros de e-mail incorreto não expõem o convite. Ao salvar, o administrativo agenda uma sincronização das unidades habilitadas no Firebase selecionado; encerramento/troca/desativação revoga o vínculo antigo. A sincronização faz uma varredura de unidades em cada salvamento, então deve ser reduzida a mudanças por unidade antes de escalar.

O cadastro da unidade e o novo relatório “Uso do Portal do Inquilino” mostram se o convite está pendente ou se o acesso foi ativado, a última sessão registrada e o total de acessos nos últimos 30 dias. O relatório percorre as unidades do empreendimento selecionado. Ao carregar contratos autorizados, a PWA grava um evento mínimo (UID, contrato e horário de servidor), uma vez por contrato em cada sessão da aba. Só o próprio UID pode criar o evento; somente gestores do workspace podem consultá-lo; o evento não pode ser editado e novos eventos são bloqueados após revogação. O painel consulta até 100 eventos recentes por contrato.

PIX foi definido como uma chave de texto opcional no cadastro da unidade, sem cobrança nem integração bancária. A chave autorizada vai na projeção do contrato e o inquilino a copia para pagar no app do próprio banco.

Rateios de água e energia agora são incluídos na projeção mínima do contrato por unidade e competência. Competências que coincidem com troca no meio do mês ou cujo inquilino salvo no rateio diverge do atual são exibidas sem valores e marcadas para conferência, para evitar atribuir cobrança ao inquilino incorreto. A PWA mostra valor, consumo, vencimento e status pago/pendente/atrasado; não inicia pagamentos.

Comunicados por contrato também estão implementados localmente. O proprietário publica ou remove até 20 mensagens curtas no painel Portal do Inquilino; a projeção só compartilha avisos do contrato atual, e a tela “Avisos” no PWA os apresenta. Ao encerrar ou substituir o contrato, os comunicados locais do anterior são limpos. Não há push/SMS/e-mail: o inquilino vê os avisos ao abrir o portal.

Solicitações de manutenção estão implementadas em fluxo local pelo Emulator. Na seção Contrato do PWA, o inquilino escolhe categoria, título e descrição; os pedidos são vinculados ao UID, workspace, unidade e contrato atual. No cadastro da unidade, o proprietário consulta os pedidos, atualiza status (aberta/em andamento/concluída) e escreve uma resposta curta. A PWA acompanha as alterações via listener do Firestore. Regras impedem leitura por outra conta, escrita de status pelo inquilino e leitura do pedido antigo após troca/encerramento da identidade contratual. Não há anexos, cobrança, push, SMS ou e-mail.

Na aba Recibos, cada baixa registrada tem uma ação para imprimir ou salvar em PDF. O comprovante mostra empreendimento, unidade, inquilino, competência, data e composição publicada; declara que é informativo e não tem assinatura digital. O PDF integral do contrato não foi liberado, porque o upload de anexos segue desabilitado e um link público não provaria autorização por contrato.

A revisão da projeção financeira adicionou testes determinísticos de reajuste, baixa paga com multa/juros, baixa parcial, saldo com encargos e pagamento potencialmente associado a contrato anterior. A projeção continua chamando os cálculos administrativos e oculta valores ambíguos. Limitação: o modelo de baixa não contém campo próprio de desconto de aluguel; um valor menor não é automaticamente rotulado como desconto, pois pode ser uma baixa parcial ou dado incorreto.

## Validação desta sessão

- `node --check app.js`, `node --check inquilino/portal.js`, `node --check inquilino/tenant-invitations.js`: passaram.
- `npm run portal:test-service`: passou no Emulator o ciclo SDK compat, inclusive Auth Google Emulator (credencial simulada verificada), validação do e-mail, ativação única, leitura da projeção e bloqueio após revogação.
- O mesmo teste verifica atualização de aluguel/projeção após sincronização do admin e revogação automática quando o estado do contrato deixa de estar autorizado.
- O teste também confirma que a chave PIX é publicada na projeção mínima ao sincronizar e fica disponível à conta autorizada.
- `portal:test-service` também verifica que um rateio de energia na projeção mínima é entregue ao contrato autorizado; os testes de regras confirmam o allowlist de campos da projeção.
- `portal:test-service` verifica que um comunicado entra na projeção mínima autorizada. Os textos são escapados na interface; envio por push/notificação externa não foi criado.
- `node tests/firestore-isolation.cjs`: passou convite de 72h, expiração, e-mail divergente/não verificado, ativação transacional, replay, corrida de duas contas, isolamento administrativo/entre proprietários, revogação e substituição. Os logs `PERMISSION_DENIED` são casos negativos intencionais.
- O mesmo teste cobre manutenção: criação e listagem autorizadas, bloqueio a outra conta, atualização/resposta apenas pelo proprietário e bloqueio ao inquilino após substituição do contrato.
- A suíte de regras também valida leitura de PIX/rateios/comunicados pelo inquilino autorizado, bloqueia tentativas de edição desses dados, bloqueia projeção de outro proprietário e bloqueia a projeção antiga após trocar contrato.
- O teste SDK confirma remoção de um comunicado na sincronização posterior.
- `node tests/contract-identity.cjs`, `node tests/tenant-access-policy.cjs`, `node tests/integrity.mjs`, `node tests/energy-rate.mjs`: passaram.
- `node tests/tenant-financial-projection.cjs`: passou reajuste, pagamento integral com encargos, pagamento parcial, saldo e ocultação de sobreposição ambígua.
- A suíte financeira também cobre vencimento acordado de saldo parcial: removida uma chamada recursiva entre vencimento, informação de baixa parcial e encargos; os encargos passam a contar da data acordada nessa competência.
- O administrativo e a PWA agora carregam `inquilino/late-charge-calculations.js`, o mesmo cálculo puro para multa e juros. A PWA recalcula parcelas abertas ao renderizar, ao retornar para a aba e após a virada do dia; não grava o resultado dinâmico no Firestore.
- A projeção mínima inclui somente percentuais de multa/juros e os marcadores de dispensa necessários; as regras validam os percentuais de 0 a 100. Valores/taxas novos do proprietário dependem da sincronização da projeção.
- `node tests/tenant-live-charges.cjs`: passou vencido sem baixa, saldo parcial, multa/juros dispensados, atualização de um dia para o outro, preservação de pagamento quitado e competência ambígua.
- `npm run test:unit`: passou toda a suíte unitária consolidada. `npm run test:emulator`: passou seed, serviços do portal e regras de isolamento no Auth/Firestore Emulator.
- O serviço agora resolve o `ownerId` pelo documento autorizado do workspace, para que administrador delegado não grave o próprio UID como proprietário do contrato; caso incluído no teste de serviço.
- O workflow de CI agora executa `npm ci` e a suíte completa `npm test`, incluindo o Emulator Suite com Java 21.
- `npm run portal:seed-emulator` e `npm run portal:test-service`: passaram o ciclo de convite e a consulta de último acesso/uso no Emulator.
- `node tests/firestore-isolation.cjs`: passou regras de evento de uso, leitura administrativa, imutabilidade, UID incorreto e bloqueio após revogação.
- `git diff --check`: passou.
- `Invoke-WebRequest http://127.0.0.1:8765/inquilino/`: HTTP 200; servidor de desenvolvimento mantido ativo.

## Limitações restantes

- O frontend e as regras do Firestore foram publicados em 21/12/2026. O ciclo real de autenticação/convite e o uso em Android/iPhone não foram validados ponta a ponta com contas reais. A suíte do Emulator passou; não foram criados ou alterados documentos reais durante os testes. Como o portal usa o Firebase de produção no GitHub Pages, só fazer uma validação controlada com conta e contrato autorizados, sem dados fictícios no banco real.
- PIX é somente uma chave opcional cadastrada no cadastro da unidade: a PWA exibe a chave e copia para o inquilino colar no app do banco. Não há cobrança, início de pagamento, confirmação ou integração bancária.
- O PDF de comprovante é gerado pelo diálogo de impressão do navegador, sem assinatura digital. O resumo do contrato não substitui o contrato integral assinado; a área de anexos segue desabilitada e não há documento privado disponível para publicação ao inquilino.
- A sincronização é iniciada pelo cliente administrativo autenticado e protegida pelas regras Firestore; não há backend/Cloud Functions. A tela do inquilino recalcula localmente a multa/juros com taxas e pagamentos da última projeção, mas uma nova taxa, baixa ou dispensa só chega após sincronização do administrativo. O comportamento financeiro ainda não foi validado ponta a ponta com conta real; as regras novas não foram publicadas.
- A opção de compartilhar por WhatsApp continua desabilitada para links `localhost`; o convite local pode ser copiado para teste no mesmo ambiente.
- Login Google e instalação PWA em aparelho físico ainda exigem QA manual. Navegadores móveis precisam HTTPS para instalar fora de localhost.
- A frequência é aproximada por sessões autenticadas de aba, não por minutos de uso; o histórico consultado é limitado aos 100 eventos mais recentes. A trilha é protegida por regras, mas não é uma auditoria legal/antifraude.

## Endereços locais

- Administrativo: `http://127.0.0.1:8765/`
- Portal do Inquilino: `http://127.0.0.1:8765/inquilino/`
- Firebase Emulator UI: `http://127.0.0.1:4000/`
- Auth Emulator: `127.0.0.1:9099`; Firestore Emulator: `127.0.0.1:8787`.

O servidor e emuladores estavam ativos ao encerrar esta sessão. Para testar: no admin, conecte o proprietário fictício, edite/habilite Portal do Inquilino numa unidade com contrato e e-mail, gere convite e copie o link local. Abra o link no PWA e entre com Google usando o mesmo e-mail cadastrado no convite através da tela do Auth Emulator.

## Restrições mantidas

Frontend publicado na branch `main` do GitHub Pages e regras Firestore publicadas no projeto `controle-alugueis-38871`, após autorização do usuário. Nenhum documento real foi criado ou alterado e não houve merge com terceiros. Foram preservados os arquivos locais não relacionados já existentes no worktree.
