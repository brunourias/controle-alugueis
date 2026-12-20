# Continuidade — 20/12/2026

## Estado atual

Branch `dev/meu-aluguel-fase1`. O Portal do Inquilino já tem fluxo funcional local entre o administrativo e a PWA: o admin habilita uma unidade/contrato no workspace fictício do Emulator, publica uma projeção mínima por contrato, cria convite de 256 bits com prazo máximo de 72 horas e pode revogar. A PWA usa uma instância Firebase separada conectada exclusivamente a Auth/Firestore Emulator.

O PWA (`inquilino/`) não usa dados fictícios de parcelas. Login Google passa pelo Auth Emulator; o token precisa corresponder ao e-mail verificado do convite. A aceitação altera convite, acesso e projeção em uma transação; a sessão persiste, a PWA lista os contratos autorizados, lê a projeção segura e acompanha revogação em tempo real. Telas implementadas: início, parcelas, recibos registrados, resumo do contrato e PIX. Se a projeção de determinado mês for ambígua, os valores são ocultados e a tela pede conferência, evitando números inventados.

O acesso local não utiliza Firebase de produção. As regras impedem o inquilino de ler o documento administrativo, acessar outro UID/contrato ou reativar acesso revogado sem convite novo. Encerrar/substituir o contrato invalida o acesso pela identidade contratual e pelo opt-in da unidade.

No administrativo, “Visualizar portal” abre o convite pendente na PWA local. Como a sessão Auth do proprietário pode ser compartilhada entre abas, a PWA descarta especificamente essa sessão de proprietário antes de permitir o login Google do inquilino. Erros de leitura por e-mail incorreto são apresentados sem expor o conteúdo do convite. Após salvar no administrativo local, uma fila debounce atualiza as projeções habilitadas no Emulator; encerramento, troca ou desativação do contrato revoga o acesso antigo. A PWA assina a projeção por contrato para refletir as mudanças sem recarregar.

PIX foi definido como uma chave de texto opcional no cadastro da unidade, sem cobrança nem integração bancária. A chave autorizada vai na projeção do contrato e o inquilino a copia para pagar no app do próprio banco.

Rateios de água e energia agora são incluídos na projeção mínima do contrato por unidade e competência. Competências que coincidem com troca no meio do mês ou cujo inquilino salvo no rateio diverge do atual são exibidas sem valores e marcadas para conferência, para evitar atribuir cobrança ao inquilino incorreto. A PWA mostra valor, consumo, vencimento e status pago/pendente/atrasado; não inicia pagamentos.

Comunicados por contrato também estão implementados localmente. O proprietário publica ou remove até 20 mensagens curtas no painel Portal do Inquilino; a projeção só compartilha avisos do contrato atual, e a tela “Avisos” no PWA os apresenta. Ao encerrar ou substituir o contrato, os comunicados locais do anterior são limpos. Não há push/SMS/e-mail: o inquilino vê os avisos ao abrir o portal.

Solicitações de manutenção estão implementadas em fluxo local pelo Emulator. Na seção Contrato do PWA, o inquilino escolhe categoria, título e descrição; os pedidos são vinculados ao UID, workspace, unidade e contrato atual. No cadastro da unidade, o proprietário consulta os pedidos, atualiza status (aberta/em andamento/concluída) e escreve uma resposta curta. A PWA acompanha as alterações via listener do Firestore. Regras impedem leitura por outra conta, escrita de status pelo inquilino e leitura do pedido antigo após troca/encerramento da identidade contratual. Não há anexos, cobrança, push, SMS ou e-mail.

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
- `git diff --check`: passou.
- `Invoke-WebRequest http://127.0.0.1:8765/inquilino/`: HTTP 200; servidor de desenvolvimento mantido ativo.

## Limitações restantes

- A interface administrativa está publicada estaticamente no GitHub Pages para validação visual. O Portal do Inquilino funcional continua restrito ao Emulator/localhost; não houve deploy de Firebase, publicação de regras nem alteração de dados reais.
- PIX é somente uma chave opcional cadastrada no cadastro da unidade: a PWA exibe a chave e copia para o inquilino colar no app do banco. Não há cobrança, início de pagamento, confirmação ou integração bancária.
- A seção de recibos apresenta baixas registradas; não gera PDF/arquivo assinado. O resumo do contrato não substitui o contrato integral assinado.
- A sincronização automática atual roda somente quando o administrativo local está conectado ao Emulator. Em produção, não é seguro deixar o cliente administrativo publicar projeções financeiras diretamente; falta backend/Cloud Functions com fonte autoritativa, revisão de custo e implantação aprovada. Não publicar financeiramente até validar reconciliação de todos os casos.
- A opção de compartilhar por WhatsApp continua desabilitada para links `localhost`; o convite local pode ser copiado para teste no mesmo ambiente.
- Login Google e instalação PWA em aparelho físico ainda exigem QA manual. Navegadores móveis precisam HTTPS para instalar fora de localhost.
- Último acesso não é gravado como auditoria confiável ainda.

## Endereços locais

- Administrativo: `http://127.0.0.1:8765/`
- Portal do Inquilino: `http://127.0.0.1:8765/inquilino/`
- Firebase Emulator UI: `http://127.0.0.1:4000/`
- Auth Emulator: `127.0.0.1:9099`; Firestore Emulator: `127.0.0.1:8787`.

O servidor e emuladores estavam ativos ao encerrar esta sessão. Para testar: no admin, conecte o proprietário fictício, edite/habilite Portal do Inquilino numa unidade com contrato e e-mail, gere convite e copie o link local. Abra o link no PWA e entre com Google usando o mesmo e-mail cadastrado no convite através da tela do Auth Emulator.

## Restrições mantidas

Foi publicado o frontend estático na branch `main` do GitHub Pages após autorização do usuário. Nenhum deploy de Firebase, merge com terceiros, publicação de regras ou leitura/escrita em Firebase de produção. Foram preservados os arquivos locais não relacionados já existentes no worktree.
