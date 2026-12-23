import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("app.js", "utf8");
const index = readFileSync("index.html", "utf8");
const serviceWorker = readFileSync("sw.js", "utf8");
const energyCalculations = readFileSync("energy-calculations.js", "utf8");
const styles = readFileSync("styles.css", "utf8");
const firestoreRules = readFileSync("firestore.rules", "utf8");
const tenantPortalStyles = readFileSync("inquilino/portal.css", "utf8");
const tenantPortalIndex = readFileSync("inquilino/index.html", "utf8");
const tenantPortal = readFileSync("inquilino/portal.js", "utf8");
const tenantServiceWorker = readFileSync("inquilino/sw.js", "utf8");
const tenantPaymentAlerts = readFileSync("inquilino/payment-alerts.js", "utf8");
const tenantLateCharges = readFileSync("inquilino/late-charge-calculations.js", "utf8");
const tenantManifest = JSON.parse(readFileSync("inquilino/manifest.webmanifest", "utf8"));
const adminManifest = JSON.parse(readFileSync("manifest.json", "utf8"));

assert.doesNotThrow(() => new Function(app), "app.js precisa manter sintaxe válida");
assert.match(
    app,
    /activeMobileShortcut === "charges"[\s\S]{0,100}closeMobileShortcut\(\)/,
    "Ocultar Cobranças no celular deve retornar ao menu, sem deixar painel vazio"
);
assert.match(app, /for \(var index = stack\.length - 1; index >= 0;/, "O último modal aberto deve ser tratado como o modal ativo");
assert.match(app, /modal\.style\.zIndex = String\(1000 \+ stack\.length \* 10\)/, "Modais encadeados devem ocupar camadas crescentes");
assert.match(app, /hasModalOpen\.removeAttribute\("aria-hidden"\)/, "Ao fechar um modal, o anterior deve voltar a ficar acessível");
assert.doesNotThrow(() => new Function(energyCalculations), "energy-calculations.js precisa manter sintaxe válida");
assert.doesNotThrow(() => new Function(tenantLateCharges), "late-charge-calculations.js precisa manter sintaxe válida");
assert.match(tenantPortalStyles, /:root\{[^}]*--ink:/, "Portal do inquilino deve incluir os estilos-base e tokens visuais");
assert.match(tenantPortalStyles, /\.auth-card[,{]/, "Login e ativação do portal devem ter layout aplicado");
assert.match(tenantPortalStyles, /@media\(min-width:700px\)\{body\{padding-bottom:110px\}/, "O conteúdo do portal deve terminar acima da navegação fixa no desktop");
assert.match(app, /controls\.copy\.textContent = isLocalPortalPreview\(\) \? "Copiar link de teste" : "Copiar link do convite"/, "O botão de convite deve distinguir emulador local de produção");
assert.match(app, /Copiar link para o celular/, "Após ativação, o proprietário deve conseguir compartilhar o endereço permanente com outro aparelho");
assert.match(tenantPortal, /getTenantAccessStatus\(state\.db, state\.user\.uid, null, state\.auth\)[\s\S]{0,260}state\.invitationId = null/, "Um link de uso único já consumido deve abrir os contratos que pertencem à conta autenticada");
assert.match(tenantPortal, /já ativou o acesso em outro aparelho/, "Falhas de convite devem explicar como entrar em outro dispositivo após a ativação");
assert.match(tenantPortalIndex, /id="installButton"[^>]*>Instalar app<\/button>/, "O portal deve oferecer instalação visível sem depender do navegador");
assert.match(tenantPortalIndex, /Adicionar à Tela de Início/, "O portal deve explicar a instalação no iPhone");
assert.match(tenantPortalIndex, /menu <strong>⋮<\/strong> e escolha <strong>Instalar app/, "O portal deve explicar a instalação no Android");
assert.match(tenantPortal, /beforeinstallprompt[\s\S]{0,100}installPrompt = event/, "Android deve abrir o instalador nativo quando disponível");
assert.match(tenantPortal, /showInstallHelp\(\)/, "Navegadores sem instalador nativo devem exibir instruções manuais");
assert.match(tenantPortal, /Ajuda para instalar/, "Uma janela PWA genérica não deve ser identificada falsamente como Portal instalado");
assert.doesNotMatch(tenantPortal, /installButton\.textContent = "App instalado"/, "O modo standalone pode pertencer a outro app e não confirma a instalação do portal");
assert.match(tenantPortalIndex, /ícone Duster/, "As instruções devem explicar como abrir o link fora de um app PWA que o contenha");
assert.match(tenantServiceWorker, /meu-aluguel-tenant-v23/, "Mudanças no portal devem disparar atualização da PWA do inquilino");
assert.match(tenantPortalIndex, /manifest\.webmanifest\?v=23/, "O Chrome deve buscar a identidade atual do portal, sem reutilizar o manifesto antigo");
assert.match(index, /manifest\.json\?v=368/, "O app administrativo deve renovar a identidade PWA em cache");
assert.match(index, /tenant-invitations\.js\?v=20261223-1/, "O administrativo deve carregar a projeção de portal atualizada");
assert.match(serviceWorker, /tenant-invitations\.js\?v=20261223-1/, "O cache administrativo deve incluir a projeção atualizada");
assert.match(index, /inquilino\/late-charge-calculations\.js\?v=2/, "O administrativo deve carregar a regra compartilhada de encargos");
assert.match(serviceWorker, /inquilino\/late-charge-calculations\.js\?v=2/, "O app administrativo deve manter a regra compartilhada disponível offline");
assert.match(tenantPortalIndex, /late-charge-calculations\.js\?v=2/, "O portal deve carregar a mesma regra de encargos do administrativo");
assert.match(tenantServiceWorker, /late-charge-calculations\.js\?v=2/, "O portal instalado deve manter a regra compartilhada disponível offline");
assert.match(tenantPortal, /TenantLateCharges\.refreshProjection/, "O portal deve recalcular encargos ao mostrar a projeção");
assert.match(tenantPortal, /Desconto concedido/, "Parcelas do inquilino devem mostrar desconto sem somá-lo ao dinheiro recebido");
assert.match(tenantPortal, /Desconto no principal/, "Comprovantes do inquilino devem separar abatimento do valor recebido");
assert.match(tenantPortal, /data-return-portal/, "O comprovante deve oferecer retorno claro ao Portal");
assert.match(tenantPortal, /window\.addEventListener\("afterprint"/, "Após imprimir ou cancelar, o comprovante deve fechar e devolver o usuário ao Portal");
assert.match(tenantPortal, /function scheduleChargeRefresh\(/, "A tela aberta deve atualizar os encargos após a virada do dia");
assert.match(tenantPortal, /Em parcelas abertas, juros e multa são recalculados até hoje/, "O portal deve explicar a data usada no cálculo atualizado");
assert.match(index, /id="accountGateProgress"[^>]*role="status"/, "A atualização deve exibir progresso enquanto a sessão do app é verificada");
assert.match(app, /accountGate\.classList\.toggle\("is-verifying"/, "A inicialização autenticada não pode deixar a janela toda branca durante a verificação");
assert.match(styles, /\.account-gate\.is-verifying\s*\{\s*opacity:\s*1/s, "A camada de progresso de acesso deve permanecer visível após atualizar o PWA");
assert.match(app, /pwaUpdateAccepted = false;\s*window\.location\.reload\(\)/, "A troca do service worker deve provocar apenas uma recarga do app");
assert.equal(tenantManifest.id, "/controle-alugueis/inquilino/", "Portal do inquilino deve ter identidade PWA exclusiva no Android");
assert.equal(adminManifest.id, "/controle-alugueis/", "App administrativo deve ter identidade PWA própria, separada do Duster");
assert.notEqual(tenantManifest.id, adminManifest.id, "App administrativo e portal do inquilino devem instalar como apps independentes");
assert.notEqual(new URL(tenantManifest.id, "https://brunourias.github.io").href, new URL(adminManifest.id, "https://brunourias.github.io").href, "IDs resolvidos pelo Chrome não podem apontar para a mesma PWA");
assert.notEqual(new URL(adminManifest.id, "https://brunourias.github.io").href, "https://brunourias.github.io/", "App administrativo não pode compartilhar o ID raiz do Duster");
assert.notEqual(new URL(tenantManifest.id, "https://brunourias.github.io").href, "https://brunourias.github.io/", "Portal do inquilino não pode compartilhar o ID raiz implícito do Duster");
assert.equal(tenantManifest.short_name, "Portal Inquilino", "Nome curto do portal deve diferenciá-lo no celular");
assert.match(tenantPortalIndex, /payment-alerts\.js/, "A lógica de alertas deve carregar no portal");
assert.match(tenantServiceWorker, /payment-alerts\.js/, "A lógica de alertas deve funcionar após instalar o portal");
assert.match(tenantPaymentAlerts, /function daysUntilDue[\s\S]{0,850}function list\(/, "Portal deve calcular alertas por data civil e saldo em aberto");
assert.match(tenantPortal, /\["avisos", "✉", "Avisos"\]/, "A navegação do Portal deve manter a área de avisos acessível");
assert.match(tenantPortal, /data-open-tab="parcelas"/, "O resumo inicial deve oferecer atalho para conferir as parcelas");
assert.match(tenantPortalIndex, /id="homeButton"/, "O ícone de casinha deve ser um controle de início do portal");
assert.match(tenantPortal, /homeButton\.addEventListener\("click"[\s\S]{0,150}renderPortal\("inicio"\)/, "A casinha deve navegar para a página inicial");
assert.match(tenantPortal, /showOpeningPaymentNotice = true;\s*renderPortal\(state\.tab\)/, "O aviso de pagamento deve reaparecer ao retornar ao portal");
assert.match(tenantPortal, /function renderOpeningPaymentNotice\(/, "A abertura do portal deve exibir resumo do vencimento");
assert.match(tenantPortal, /function renderHomePaymentCard\(/, "A Home deve apresentar a parcela em um cartão financeiro dedicado");
assert.match(tenantPortalStyles, /\.receipt-copy\{[^}]*display:grid;gap:4px/, "Competência e data do pagamento devem ocupar linhas separadas nos recibos");
assert.match(tenantPortal, /data-open-tab="parcelas"/, "A parcela destacada deve permitir abrir os detalhes");
assert.match(tenantPortalStyles, /\.home-payment-card\.is-late/, "A parcela em atraso deve ter tratamento visual próprio na Home");
assert.match(tenantPortal, /priorityKind === "late" \? "Em atraso"/, "A parcela destacada deve identificar como atrasada mesmo se o status armazenado estiver desatualizado");
assert.match(tenantPortalStyles, /\.payment-opening-notice\{/, "O aviso de parcela vencida deve receber destaque visual próprio");
assert.doesNotMatch(tenantPortal, /Os dados desta tela são uma projeção limitada/, "A mensagem de privacidade repetida não deve aparecer na tela inicial");
assert.equal((tenantPortal.match(/class="account-footer"/g) || []).length, 1, "O e-mail e botão sair devem aparecer somente na seção de contrato");
assert.match(tenantPortalStyles, /body\.portal-home-screen\{height:100dvh;overflow:hidden\}/, "A tela inicial mobile não deve exigir rolagem da página");
assert.match(tenantPortal, /Mensagem do proprietário/, "Portal deve exibir comunicados enviados pelo proprietário");
assert.match(tenantPortal, /Saldo publicado:/, "Alertas financeiros devem mostrar o saldo projetado publicado");
assert.match(tenantPortal, /recordTenantPortalAccess/, "Cada sessão autorizada deve registrar uso no contrato ativo");
assert.match(app, /sessões nos últimos 30 dias/, "Cadastro da unidade deve resumir sessões iniciadas, sem chamar isso de tempo de uso");
assert.match(index, /data-report-destination="portal-usage"/, "Relatórios deve oferecer consulta consolidada de cadastro e uso do portal");
assert.match(app, /refreshTenantPortalUsageReport\(existing\)/, "A consulta consolidada deve buscar o estado de cada unidade autorizada");
assert.match(firestoreRules, /match \/tenantUsage\//, "Eventos de uso precisam de regras Firestore específicas");
assert.match(tenantPortal, /data-action="print-receipt"/, "O inquilino deve conseguir imprimir/salvar cada comprovante como PDF");
assert.match(tenantPortal, /não contém assinatura digital/, "O comprovante automático não pode se apresentar como recibo assinado");
assert.match(tenantPortalStyles, /\.nav-alert-count/, "A navegação deve destacar avisos disponíveis");
assert.doesNotMatch(tenantPortal, /state\.invitation\.unitId\}\}<\/strong>/, "A tela de ativação não deve expor identificador técnico da unidade");
assert.doesNotMatch(index, /Juros \(% ao dia\)/, "A interface não deve apresentar a taxa mensal como juros ao dia");
assert.match(index, /Juros de mora \(% ao mês\)/, "A unidade da taxa de juros deve estar explícita");
assert.match(app, /previousReading:/, "Sincronização deve preservar a leitura anterior");
assert.match(
    app,
    /<output class="energy-reading-value"[\s\S]{0,300}data-energy-previous-unit/,
    "A leitura anterior automática deve ser exibida como informação, sem controle editável"
);
assert.match(app, /meterReading:/, "Sincronização deve preservar a leitura atual");
assert.match(app, /Consumo total por mês/, "Rateio deve exibir a evolução mensal do consumo total");
assert.match(app, /monthTotals[\s\S]*reading\.kwh/, "Evolução total deve somar o consumo das unidades");
assert.match(app, /dueDate: isValidDateValue\(item\.dueDate\)/, "Sincronização deve preservar o vencimento da energia");
assert.match(app, /persistEnergyAllocationNow\(savedAllocation\)/, "Salvamento do rateio deve aguardar confirmação dedicada");
assert.match(app, /\(!existing && !el\.dueDate\.value\)/, "Rateios antigos sem vencimento devem continuar editáveis");
assert.match(app, /ref\.doc\(allocation\.id\)\.set\(granularClone\(allocation\)\)/, "Rateio deve ser persistido diretamente na coleção granular");
assert.match(app, /Auth\.Persistence\.LOCAL/, "Autenticação deve persistir após atualizações");
assert.doesNotMatch(app, /var isOwnerEmail\s*=/, "O portal não deve apagar o e-mail de teste do próprio proprietário");
assert.match(app, /rememberPwaUpdateSession\(\)/, "Atualização deve preservar a sessão desbloqueada");
assert.match(
    app,
    /return candidate < start \? start : candidate;/,
    "Primeiro vencimento não pode anteceder a locação nem duplicar a parcela seguinte"
);

const ids = [...index.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
const duplicateIds = [...new Set(ids.filter((id, position) => ids.indexOf(id) !== position))];
assert.deepEqual(duplicateIds, [], "IDs do HTML devem ser únicos");

const buttonsWithoutType = [...index.matchAll(/<button\b[^>]*>/gi)]
    .filter((match) => !/\btype\s*=/.test(match[0]));
assert.deepEqual(buttonsWithoutType, [], "Todo botão deve declarar type para evitar envio implícito de formulário");

const unsafeBlankLinks = [...index.matchAll(/<a\b[^>]*target="_blank"[^>]*>/gi)]
    .filter((match) => !/\brel="[^"]*noopener[^"]*"/i.test(match[0]));
assert.deepEqual(unsafeBlankLinks, [], "Links externos em nova aba devem usar noopener");

assert.match(styles, /\.account-gate-actions \.btn\s*\{[^}]*min-height:\s*44px/s, "Ações de acesso devem ter alvo de toque adequado");
assert.match(styles, /\.account-gate-link\s*\{[^}]*min-height:\s*44px/s, "Recuperação de senha deve ter alvo de toque adequado");
assert.match(
    styles,
    /\.operations-row\.action-priority-row > div:first-child strong,[\s\S]{0,320}white-space:\s*normal/,
    "A central de ações deve permitir quebra de texto no celular"
);
assert.match(
    styles,
    /\.operations-row\.action-priority-row > div:first-child[\s\S]{0,80}display:\s*block/,
    "O conteúdo da ação deve ocupar uma linha própria no celular"
);

assert.doesNotMatch(
    firestoreRules,
    /function\s+canWrite[^}]*viewer/s,
    "O perfil somente leitura não pode receber permissão de escrita"
);
assert.match(firestoreRules, /request\.auth\s*!=\s*null/, "Regras devem exigir autenticação");
assert.match(firestoreRules, /subscriptionStatus|subscription/, "Regras devem proteger o estado da assinatura");
const invalidViewBoxes = [...index.matchAll(/viewBox="([^"]+)"/g)]
    .filter((match) => match[1].trim().split(/\s+/).length !== 4);
assert.deepEqual(invalidViewBoxes, [], "Todo SVG deve declarar quatro valores no viewBox");

const appVersion = (index.match(/app\.js\?v=(\d+)/) || [])[1];
const styleVersion = (index.match(/styles\.css\?v=(\d+)/) || [])[1];
const cacheVersion = (serviceWorker.match(/controle-alugueis-v(\d+)/) || [])[1];

assert.ok(appVersion && styleVersion && cacheVersion, "Versões do cache devem estar declaradas");
assert.equal(appVersion, styleVersion, "app.js e styles.css devem usar a mesma versão");
assert.equal(appVersion, cacheVersion, "O cache do Service Worker deve acompanhar os arquivos publicados");
assert.match(serviceWorker, new RegExp('app\\.js\\?v=' + appVersion), "Service Worker deve precachear o app atual");
assert.match(serviceWorker, new RegExp('styles\\.css\\?v=' + styleVersion), "Service Worker deve precachear o CSS atual");
assert.match(index, new RegExp('energy-calculations\\.js\\?v=' + appVersion), "Motor do rateio deve acompanhar a versão do app");
assert.match(serviceWorker, new RegExp('energy-calculations\\.js\\?v=' + appVersion), "Service Worker deve precachear o motor do rateio");

assert.match(app, /function partialPaymentInfo\(/, "O app deve calcular o saldo de pagamentos parciais");
assert.match(index, /id="tenantPortalPixStatus"[^>]*role="status"/, "A chave Pix deve exibir o resultado do salvamento");
assert.match(app, /tenantPortalPixKey\.addEventListener\("input"[\s\S]{0,100}queueTenantPortalPixAutoSave\(false\)/, "A chave Pix de uma unidade existente deve salvar automaticamente durante a edição");
assert.match(app, /tenantPortalPixSyncPending[\s\S]{0,260}confirmada na nuvem/, "A interface deve distinguir salvamento local de confirmação na nuvem");
assert.match(app, /partialPayments:\s*entries/, "Cada baixa parcial deve preservar o histórico de recebimentos");
assert.match(app, /unit\.status\[key\]\s*=\s*settled\s*\?\s*"pago"\s*:\s*"pendente"/, "A parcela só pode ser quitada quando o saldo chegar a zero");
assert.match(app, /metrics\.received \+= partialOpen\.received/, "O painel deve contabilizar o valor já recebido parcialmente");
assert.match(index, /id="paymentAdjustSummary"/, "O modal deve exibir valor da parcela, recebido e saldo");
assert.match(index, /class="payment-core-fields"[\s\S]{0,900}id="paymentAdjustInterest"/, "A baixa deve manter data, valor, multa e juros visíveis no fluxo principal");
assert.match(index, /id="paymentAdjustAdvanced"[\s\S]{0,2600}paymentAdjustNotes/, "Acordo, dispensas, memória e observação devem ficar em opções avançadas");
assert.match(app, /advancedPanel\.open = !!\(/, "Opções avançadas devem abrir automaticamente apenas ao corrigir uma exceção existente");
assert.match(index, /id="mobileChargesNav"[^>]*hidden/, "Cobranças deve permanecer integrada ao Início e às unidades");
assert.match(index, /id="mobileExpensesNav"[^>]*data-app-nav-key="expenses"(?![^>]*hidden)/, "Gastos deve permanecer disponível diretamente na tela inicial");
assert.match(index, /id="mobileTaxNav"[^>]*hidden/, "Imposto de Renda deve permanecer na central de relatórios");
assert.match(styles, /\.status-btn\.is-partial/, "A grade deve diferenciar visualmente pagamento parcial");

assert.match(app, /function openPartialPaymentReceipt\(/, "Cada baixa parcial deve gerar seu próprio comprovante");
assert.match(app, /Saldo principal restante:/, "O comprovante parcial deve informar o saldo após a baixa");
assert.match(tenantLateCharges, /const balance = Math\.max\(0, originalRent - receivedPrincipal - discountedPrincipal\)/, "Encargos devem considerar pagamentos e descontos concedidos no saldo principal");
assert.match(tenantLateCharges, /const hasFineSettlement = payments\.some/, "A multa não deve ser sugerida novamente após recebimento ou dispensa");
assert.match(index, /id="paymentAdjustPolicy"/, "A política de encargos após baixa parcial deve estar explícita");

assert.match(app, /function editPartialPayment\(/, "Baixas parciais devem permitir correção");
assert.match(app, /function deletePartialPayment\(/, "Baixas parciais devem permitir exclusão");
assert.match(app, /applyPartialPaymentEntries\(unit, month, key, entries, payment\.balanceDueDate\)/, "Excluir uma baixa deve recalcular saldo, status e preservar o acordo");
assert.match(app, /mode === "edit-partial"/, "A edição deve atualizar a baixa existente sem criar outra");
assert.match(app, /data-partial-delete/, "O histórico deve oferecer a ação Excluir");

const monetaryInputs = [...index.matchAll(/<input\b[^>]*data-money="true"[^>]*>/gi)].map((match) => match[0]);
assert.ok(monetaryInputs.length >= 10, "Campos monetários devem declarar a máscara brasileira");
assert.deepEqual(
    monetaryInputs.filter((tag) => /type="number"/i.test(tag)),
    [],
    "Campos monetários formatados não podem usar input number"
);
assert.match(app, /function parseMoneyValue\(/, "A máscara deve converter valores brasileiros com segurança");
const parseMoneySource = app.slice(app.indexOf("function parseMoneyValue"), app.indexOf("function moneyInputValue"));
const parseMoneyValue = new Function(`${parseMoneySource}; return parseMoneyValue;`)();
assert.equal(parseMoneyValue("1.500,00"), 1500, "Moeda brasileira completa deve ser convertida corretamente");
assert.equal(parseMoneyValue("1.500"), 1500, "Milhar brasileiro sem centavos não pode virar R$ 1,50");
assert.equal(parseMoneyValue("1500.00"), 1500, "Valor decimal técnico deve continuar compatível");
assert.match(app, /function maskMoneyInput\(/, "A máscara monetária deve ser aplicada durante a digitação");
assert.match(app, /minimumFractionDigits:\s*2,[\s\S]{0,80}maximumFractionDigits:\s*2/, "Valores monetários devem manter duas casas decimais");
assert.match(app, /moneyInputValue\(expenseAmount\)/, "Gastos formatados devem ser convertidos antes de salvar");
assert.match(app, /moneyInputValue\(el\.invoice\)/, "A fatura de energia formatada deve ser convertida antes do rateio");

assert.match(index, /Juros[\s\S]{0,160}id="paymentAdjustInterest"/, "O campo deve identificar claramente os juros");
assert.match(index, /id="paymentAdjustChargeCalculation"/, "O modal deve reservar espaço para a memória de cálculo");
assert.match(app, /function recalculatePaymentCharges\(/, "Alterar a data deve recalcular os encargos");
assert.match(app, /paymentAdjustDate"[\s\S]{0,100}addEventListener\("change", recalculatePaymentCharges\)/, "A data real deve acionar o recálculo");
assert.match(app, /Saldo após esta baixa<strong id="paymentAdjustBalanceAfter"/, "O resumo deve antecipar o saldo restante");
assert.match(app, /Juros: "[\s\S]{0,220}" ÷ 30 = "/, "A memória deve explicar a fórmula diária dos juros");


assert.doesNotMatch(index, /Pendente[\s\S]{0,80}Pago[\s\S]{0,80}Pago \(atraso\)/, "A interface não deve orientar alternância cíclica de estados");
assert.match(app, /function mergeCloudData\(/, "Conflitos devem oferecer mesclagem automática compatível");
assert.match(app, /Nuvem: "[\s\S]{0,180}versionDate/, "Conflitos devem informar data das versões");
assert.match(app, /var informed = !!/, "Leitura vazia deve permanecer neutra");
assert.match(app, /<output class="energy-reading-value"/, "Leitura anterior deve ser informação não editável");
assert.match(app, /className = "mobile-view-back"/, "Telas móveis devem ter retorno explícito");
assert.match(styles, /\.app-view \{ width: 100%; max-width: 1500px/, "Painéis analíticos devem aproveitar a largura");
assert.ok((index.match(/class="report-card"/g) || []).length >= 7, "Central de relatórios deve reunir as análises principais");
assert.match(styles, /\.modal-backdrop:has\(\.unit-modal\)/, "Edição extensa deve usar painel lateral no desktop");
assert.match(styles, /#mobileEnergyRateNav[\s\S]{0,180}grid-column: 1 \/ -1/, "Atalhos móveis devem possuir hierarquia visual");
assert.match(styles, /min-width: 44px !important;[\s\S]{0,80}min-height: 44px !important/, "Ações móveis pequenas devem possuir alvo de toque adequado");
assert.match(styles, /scroll-padding-bottom: calc\(110px/, "Modais móveis devem reservar espaço para rodapé e teclado");
assert.doesNotMatch(app, /\balert\(/, "Mensagens comuns não devem usar alertas nativos");
assert.match(app, /function notifyUser\(/, "Mensagens transitórias devem usar feedback unificado");
assert.match(app, /Salvo neste aparelho · sincronizando/, "O estado de salvamento deve ser visível");
assert.match(app, /data-empty-expense/, "Estados vazios devem oferecer uma próxima ação");

assert.doesNotMatch(index, /id="mobileToggleYear"/, "A grade móvel não deve alternar para uma visão mensal separada");
assert.match(styles, /overflow-x: auto !important/, "A grade anual deve permitir rolagem horizontal no celular");

assert.match(styles, /\.status-cell \.receipt-btn,[\s\S]{0,220}width: 22px !important/, "Ícones mensais devem permanecer compactos sem sobreposição");

assert.match(styles, /\.app-navigation:not\(\.is-launcher\)[\s\S]{0,80}display: none !important/, "Ao abrir uma área no celular, os atalhos devem sair de cena");

assert.match(styles, /data-app-nav-key="expenses"\][^{]*\{ order: 2;/, "Gastos deve ocupar a posição anterior de Cobranças");
assert.match(styles, /data-app-nav-key="charges"\][^{]*\{ order: 5;/, "Cobranças deve ocupar a posição anterior de Gastos");

assert.match(app, /function paymentOccursAfterDueDay\(/, "Atraso deve comparar apenas o dia civil");
assert.match(app, /return paidDay > dueDay;/, "Pagamento no próprio vencimento não pode ser marcado como atrasado");
assert.match(index, /data-app-nav-key="home"/, "A navegação móvel deve ter um ponto de entrada Hoje");
assert.match(index, /id="homeAlertBadge"/, "Hoje deve indicar pendências sem exigir abertura");
assert.match(styles, /fundação única da navegação móvel/, "A navegação móvel deve ter uma camada final padronizada");
assert.match(styles, /grid-template-rows: 58px repeat\(2, 76px\)/, "O menu móvel deve usar uma grade compacta previsível");
assert.match(app, /function openMobileToday\(/, "Hoje deve tratar o retorno móvel como destino principal");
assert.doesNotMatch(app, /date > due/, "A classificação não deve comparar o horário do pagamento com o início do vencimento");
assert.match(index, /id="openRescissionCalculator"/, "Ações do contrato devem abrir o cálculo de multa rescisória");
assert.match(index, /id="rescissionExtras"/, "O cálculo rescisório deve permitir itens adicionais");
assert.match(app, /function rescissionValues\(/, "A multa rescisória deve calcular seus valores de forma centralizada");
assert.match(app, /A leitura remota pode omitir campos opcionais antigos/, "A sincronização deve normalizar unidades antes de verificar conflitos");
assert.match(app, /"order" faz parte do documento gravado/, "A ordem do contrato deve participar da comparação de sincronização");
assert.match(app, /contractualFine \* remainingDays \/ totalDays/, "A multa deve ser proporcional ao prazo restante do contrato");
assert.match(app, /unit\.rescissionCalculations\.unshift/, "O cálculo rescisório deve ser salvo no histórico da unidade");
assert.match(index, /id="rescissionStatementModal"/, "A simulação deve ter demonstrativo próprio para o inquilino");
assert.match(app, /function shareRescissionStatement\(/, "O demonstrativo deve poder ser compartilhado");
assert.match(app, /function drawRescissionStatementCanvas\(/, "O demonstrativo deve gerar uma imagem compartilhável");
assert.match(app, /files: \[file\]/, "O compartilhamento deve anexar a imagem gerada");
assert.match(app, /function recoverLatestRescission\(/, "A última simulação deve poder ser recuperada");
assert.match(app, /isDraft: incomplete/, "Uma rescisão incompleta deve poder ser salva como rascunho");
assert.match(app, /entry\.isDraft === true/, "Rascunhos de rescisão não podem ser descartados ao salvar o estado");
assert.match(index, /id="keyHandoverStatus"/, "O termo de chaves deve mostrar erros dentro do próprio modal");
assert.match(app, /archiveCurrentContract\(activeRescissionStatement\)/, "O demonstrativo deve permitir encerrar o contrato com a rescisão registrada");
assert.match(index, /id="unitDeposit"/, "O contrato deve permitir registrar caução opcional");
assert.match(app, /depositApplied: Math\.round\(values\.depositApplied/, "A simulação deve registrar o abatimento da caução");
assert.match(app, /function rescissionInstallmentSchedule\(/, "A rescisão deve poder gerar acordo parcelado");
assert.match(index, /id="keyHandoverModal"/, "A rescisão deve gerar termo de entrega de chaves");
assert.match(index, /id="openStandaloneKeyHandover"/, "A unidade deve gerar termo de chaves sem rescisão");
assert.match(app, /function openStandaloneKeyHandover\(/, "O termo independente deve ter fluxo próprio");
assert.match(app, /parcela do acordo/, "Parcelas de acordo devem gerar lembretes operacionais");
assert.match(app, /data-rescission-installment/, "O lembrete deve permitir dar baixa na parcela do acordo");
assert.match(app, /function printDepositReturnReceipt\(/, "O saldo de caução deve gerar comprovante de devolução");
assert.match(index, /data-report-destination="closures"/, "Relatórios devem incluir encerramentos");
assert.match(app, /function exitUtilitiesPending\(/, "A rescisão deve conferir pendências de utilidades");
assert.match(app, /Rateio ou leitura de energia da competência da saída/, "A saída deve alertar sobre leitura de energia ausente");
assert.match(app, /Leitura final de água ainda não registrada/, "A saída deve alertar sobre leitura final de água");

console.log("Verificações de integridade concluídas.");

const mergeCloudDataSource = app.slice(app.indexOf("function mergeCloudData"), app.indexOf("function chooseCloudData"));
assert.match(mergeCloudDataSource, /cloudGranularBaseline = granularSnapshot\(remoteForMerge\);/, "Mesclagem deve atualizar a base remota antes de salvar");
assert.doesNotMatch(mergeCloudDataSource, /subscribeCloud\(\)/, "Mesclagem não deve reiniciar a assinatura antes de concluir a gravação");

assert.match(app, /var actualExpenseMonth =/, "Gastos devem identificar o mês corrente");
assert.match(app, /is-current-expense-month/, "Gastos devem destacar o mês corrente");
assert.match(app, /openCurrentMonth/, "O mês corrente de gastos deve abrir por padrão");
assert.match(styles, /grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/, "Histórico de gastos deve usar grade compacta no desktop");

assert.match(app, /if \(cards\) cards\.hidden = false;/, "Indicadores financeiros devem permanecer visíveis");
assert.match(app, /toggleExpensesButton\.hidden = true;[\s\S]*?expensesList\.hidden = false;/, "Cobranças não devem exibir controle de ocultar");
assert.match(app, /detail\.hidden = false;[\s\S]*?toggle\.hidden = true;/, "Conferência do IR deve permanecer aberta");
assert.match(app, /lateReport\.hidden = false;/, "Atrasos da visão geral devem permanecer visíveis");
assert.doesNotMatch(app, /id="toggleActionCenter"[^>]*>Ocultar/, "Cobranças não devem renderizar botão Ocultar");

assert.match(styles, /expense-month:not\(\.is-current-expense-month\) \.expense-month-header/, "Meses anteriores devem usar cartões próprios no celular");
assert.match(styles, /grid-template-columns: minmax\(0, 1fr\) auto 30px;/, "Lançamentos do mês atual devem ter colunas legíveis no celular");

assert.doesNotMatch(app, /Últimos lançamentos/, "Gastos não devem repetir o mês atual em uma prévia");
assert.match(app, /expensesPreview\.hidden = true;/, "A prévia redundante de gastos deve permanecer oculta");
assert.match(app, /if \(!yearExpenses\.length\)[\s\S]{0,100}expensesPreview\.hidden = false;/, "O estado vazio de gastos deve continuar visível");

assert.match(app, /function paidLateOccurrenceIsValid\(/, "Contador de atrasos deve revalidar ocorrências históricas");
assert.match(app, /function lateReportBreakdown\(/, "Relatório de inadimplência deve separar o contrato atual do histórico");
assert.match(app, /late-contract-line/, "Atrasos devem listar cada contrato sem cortar o inquilino no celular");
assert.match(app, /Unidades ordenadas por mais ocorrências/, "O relatório deve indicar a prioridade das unidades com mais atrasos");
assert.match(app, /history\[key\] === true && paidLateOccurrenceIsValid\(unit, y, m\)/, "Marcador antigo não pode criar atraso sem validar o pagamento");
assert.match(app, /new Date\(paid\.getFullYear\(\), paid\.getMonth\(\), paid\.getDate\(\)\)\.getTime\(\)/, "Recorrência deve comparar somente o dia civil do pagamento");

assert.match(index, /id="paymentAdjustAgreement"/, "Baixa parcial deve permitir acordo para o saldo");
assert.match(index, /id="paymentAdjustAgreementDueDate"/, "Acordo deve registrar novo vencimento do saldo");
assert.match(app, /function dueDateForCollection\(/, "Cobrança deve respeitar o vencimento específico do saldo");
assert.match(app, /balanceDueDate: settled \? ""/, "Quitação deve encerrar o vencimento do acordo");
assert.match(app, /function historicPaymentOccurredLate\(/, "Baixa histórica deve validar atraso pela data real");
assert.match(app, /delete historicUnit\.lateLedger\[historicPaymentAdjustContext\.key\]/, "Baixa histórica pontual deve remover marcador de atraso");
assert.match(app, /statuses\[key\] === "atrasado" \|\|[\s\S]{0,80}y === selectedYear/, "Contador de 12 meses deve incluir atrasos persistidos de outro ano");
assert.match(tenantLateCharges, /latestInterestSettlementDate/, "Juros só devem reiniciar após encargos efetivamente recebidos");
assert.match(app, /hasBalanceAgreement \? "Acordo" : "Parcial"/, "Parcela negociada deve exibir o estado Acordo");

assert.match(app, /agreementToggle && agreementToggle\.checked \? agreementDueDate : ""/, "Desmarcar o acordo deve remover o vencimento específico");

assert.match(app, /function historicalInterestAmount[\s\S]{0,500}return recordedInterestAmount\(payment\);/, "Total juros deve incluir encargos efetivamente recebidos em baixas parciais");
assert.match(app, /Juros e Multa/, "Rodapé financeiro deve identificar juros e multa");
assert.match(app, /function historicalFineAmount[\s\S]{0,180}return recordedFineAmount\(payment\);/, "Total de multa deve usar somente o valor efetivamente recebido");
assert.match(app, /Juros <strong>[\s\S]{0,150}Multa <strong>/, "Cada mês deve exibir juros e multa separadamente");
assert.match(index, /id="paymentAdjustNoInterest"/, "Baixa deve permitir dispensar juros");
assert.match(app, /interestWaived: interestWaived/, "Dispensa de juros deve ser persistida no pagamento");
assert.match(app, /entry\.interestWaived === true/, "Dispensa de juros deve reiniciar a contagem para o saldo remanescente");
assert.match(index, /id="paymentAdjustNoFine"/, "Baixa deve permitir dispensar multa");
assert.match(app, /fineWaived: fineWaived/, "Dispensa de multa deve ser persistida no pagamento");
assert.match(app, /entry\.fineWaived === true/, "Dispensa de multa não deve ser cobrada novamente no saldo remanescente");
assert.match(tenantLateCharges, /receivedPrincipal = payments\.reduce/, "O cálculo compartilhado deve descontar baixas parciais do principal");
assert.match(app, /if \(payment && isValidDateValue\(payment\.balanceDueDate\)\)/, "O total em atraso deve respeitar o vencimento acordado para o saldo");
assert.match(app, /var partialIsLate = !!partial && daysOverdue\(unit, month\) !== null/, "Parcela parcialmente paga e vencida deve entrar no total em atraso");
assert.match(app, /data-installment-adjust/, "Pagamento histórico deve poder ser ajustado");
assert.match(app, /var historicReceivedCounted = false;/, "Total recebido deve impedir duplicidade histórica");
assert.match(app, /historicPaid && !historicReceivedCounted/, "Um pagamento histórico deve ser somado somente uma vez por competência");
assert.match(app, /Contratos distintos podem gerar duas parcelas legítimas/, "Contratos distintos da mesma competência devem preservar seus recebimentos");
assert.match(app, /Valor total recebido nesta baixa/, "Baixa parcial deve receber o valor total pago pelo inquilino");
assert.match(app, /principal = Math.max\(0, rent - chargeTotal\)/, "Baixa parcial deve separar encargos do principal");
assert.match(app, /totalReceived: totalReceived/, "Cartão da parcela deve exibir o total efetivamente recebido");
assert.match(app, /balanceWithCharges: balance \+ balanceCharges/, "Saldo da baixa parcial deve incluir encargos sobre o restante");
assert.match(app, /!active && \(ledgerStatus === "paid"/, "Contrato histórico não deve duplicar recebimento do contrato ativo na mesma competência");
assert.match(app, /Não foi possível salvar neste aparelho/, "Falha de armazenamento local deve ser informada ao usuário");
assert.match(app, /Esta unidade possui histórico/, "Unidades com histórico financeiro não podem ser apagadas");
assert.match(app, /function uniqueRecordId\(/, "Registros antigos ou duplicados devem receber IDs seguros antes da sincronização");
assert.match(app, /if \(\(rent <= 0 && discount <= 0\) \|\| rent - maximumTotal > 0\.009\)/, "Baixas sem dinheiro só podem ser registradas quando houver desconto explícito no principal");
assert.doesNotMatch(app, /rent <= 0 \|\| \(paymentAdjustContext\.mode[\s\S]{0,180}\? rent - maximumTotal/, "Validação da baixa não pode misturar OR e ternário sem agrupamento");
assert.doesNotMatch(app, /console\.error\("Firebase:/, "Erros tratados da nuvem não devem poluir o console de produção");
assert.match(app, /function activateLocalStateForUser\(/, "O cache local deve ser isolado ao trocar de conta");
assert.match(app, /function renewalAlert\(endDays\)/, "Contratos próximos do fim devem seguir marcos de renovação");
assert.match(app, /Marco de 60 dias: pergunte sobre o interesse na renovação/, "O alerta de 60 dias deve iniciar a conversa de renovação");
assert.match(app, /Marco de 45 dias: apresente as condições de renovação e eventual reajuste/, "O alerta de 45 dias deve orientar a apresentação das condições");
assert.match(app, /Marco de 30 dias: formalize a renovação ou alinhe a desocupação/, "O alerta de 30 dias deve orientar a definição final");
assert.match(index, /mobile-overview-nav[\s\S]{0,280}Visão geral/, "A grade móvel deve disponibilizar Visão geral");
assert.match(styles, /\.app-navigation\.is-launcher #actionAlertNav\s*\{\s*display: none !important;/, "Ações não deve duplicar o atalho Hoje no celular");
assert.match(styles, /\[data-app-nav-key="overview"\]\s*\{[\s\S]{0,180}display: grid !important;[\s\S]{0,180}order: 5;/, "Visão geral deve ocupar o lugar de Ações na grade móvel");
assert.match(styles, /\.desktop-home-nav\.has-alert\s*\{[\s\S]{0,240}background: #fff3f4;/, "Hoje deve receber um destaque vermelho suave quando houver pendências");
assert.match(app, /querySelectorAll\("\[data-open-tax-dashboard\]"\)[\s\S]{0,360}showAppView\("tax"\)/, "Revisar a classificação fiscal deve abrir a tela de Imposto de Renda");
assert.doesNotMatch(app, /\(activeAppView === "units" \|\| activeAppView === "tax"\)/, "A tela fiscal deve poder abrir no desktop");
assert.match(app, /userStateStorageKey\(firebaseUser\.uid\)/, "O salvamento local autenticado deve usar uma chave por usuário");
assert.match(app, /function safeExternalUrl\(/, "Links importados de anexos devem validar o protocolo antes da renderização");
assert.match(app, /safeExternalUrl\(file\.url\)/, "A lista de anexos deve usar somente URLs externas validadas");
assert.match(app, /function pushMobileNavigationState\(/, "Telas móveis devem criar entradas próprias no histórico");
assert.match(app, /function restoreMobileNavigationState\(/, "Voltar no celular deve restaurar a tela anterior do app");
assert.match(app, /current\.controleAlugueisNavigation/, "Navegação móvel não deve duplicar o mesmo estado no histórico");
assert.doesNotMatch(app, /event\.state && event\.state\.controleAlugueisRoot[\s\S]{0,180}history\.back\(\)/, "A raiz não pode forçar um segundo Voltar e fechar o app");
assert.match(app, /function mobileSection\(title, items, empty, tone\)/, "Hoje deve usar seções compactas no celular");
assert.match(app, /items\.slice\(0, 3\)/, "Hoje deve limitar as prioridades visíveis por categoria");
assert.match(app, /Ocupação<\/small><b>' \+ occupancyRate \+ '% \(' \+ occupied \+ ' de ' \+ units\.length/, "A ocupação móvel deve informar percentual e quantidade de unidades");
assert.match(app, /action-today-groups/, "Hoje deve agrupar prioridades antes de exibir detalhes opcionais");
assert.match(index, /id="closeRescissionStatementTop"/, "Demonstrativo de rescisão deve ter Voltar no topo móvel");
assert.match(index, /id="closeContractInstallmentsTop"/, "Lista de parcelas deve ter Voltar no topo móvel");
assert.match(styles, /\.action-center\.is-today-mobile/, "Hoje deve receber densidade própria no celular");
assert.match(styles, /\.charge-modal, \.expense-modal, \.key-handover-modal/, "Formulários curtos devem permanecer proporcionais no celular");
assert.match(styles, /\.receipt-modal, \.contract-installments-modal, \.rescission-statement-modal/, "Listas e demonstrativos devem ocupar a tela móvel");
assert.match(app, /<span>Unidades vagas<\/span>/, "Visão geral deve acompanhar disponibilidade operacional");
assert.doesNotMatch(app, /dashboard-card-group-portfolio/, "Dashboard Financeiro não deve repetir a ocupação da Visão geral");
assert.match(index, /Acompanhamento de cobranças/, "Atrasos devem ser apresentados como acompanhamento operacional");
assert.match(index, /data-report-destination="documents"/, "Relatórios devem concentrar o acesso aos documentos");
assert.match(app, /function documentCenterMarkup\(/, "A Central de documentos deve reunir registros recuperáveis");
assert.match(app, /data-document-receipt/, "A Central deve abrir recibos disponíveis");
assert.match(app, /data-document-rescission/, "A Central deve abrir demonstrativos de rescisão");
assert.match(app, /data-document-handover/, "A Central deve abrir termos de entrega de chaves");
assert.match(styles, /UX v295 — ritmo único para títulos e cartões nas telas móveis/, "Telas móveis devem compartilhar ritmo visual");
assert.match(index, /id="paymentCollectionPanel"/, "A baixa deve concentrar cobrança e acompanhamento da parcela");
assert.match(app, /Cobrança e acompanhamento/, "O fluxo de pagamento deve exibir contato, acordo, baixa e recibo juntos");
assert.match(app, /data-document-receipt/, "A Central deve abrir recibos disponíveis");
assert.match(app, /function openCollectionWhatsapp\(/, "A parcela deve permitir cobrar pelo WhatsApp no mesmo fluxo");
assert.match(app, /handledLateKeys: \[key\]/, "A cobrança pelo WhatsApp deve ficar vinculada à parcela");
assert.match(styles, /UX v296 — painel Financeiro no mesmo sistema visual/, "Financeiro deve receber acabamento visual próprio e consistente");
assert.match(index, /id="contractsDashboard"/, "Visão geral deve conter o painel de contratos");
assert.match(index, /data-report-destination="contracts"/, "Relatórios devem levar ao painel de contratos");
assert.match(app, /function renderContractsDashboard\(/, "Contratos devem ser agrupados em painel operacional");
assert.match(app, /Renovação nos próximos 60 dias/, "Painel deve destacar renovações próximas");
assert.match(app, /data-contract-collect/, "Pendências contratuais devem abrir a cobrança da parcela");
assert.match(styles, /UX v297 — painel de contratos operacional/, "Painel de contratos deve ter layout próprio responsivo");
assert.match(app, /kind === "late" \? "Inadimplência"/, "Inadimplência deve ter relatório próprio");
assert.match(app, /kind === "contracts" \? "Contratos"/, "Contratos deve ter relatório próprio");
assert.match(app, /kind === "expenses" \? "Gastos por categoria"/, "Gastos por categoria deve abrir no padrão de relatório");
assert.match(app, /report-result-list/, "Relatórios devem usar lista de resultados padronizada em vez de tabelas inconsistentes");
assert.match(app, /destination === "contracts" \|\| destination === "late" \|\| destination === "expenses"/, "Destinos de relatório não devem redirecionar para telas operacionais duplicadas");
assert.match(index, /id="waterRateModal"/, "O rateio de água deve possuir uma tela própria");
assert.match(index, /id="mobileWaterRateNav"/, "A tela inicial deve oferecer acesso direto ao rateio de água");
assert.match(app, /function openWaterRate\(/, "O rateio de água deve abrir a tela de lançamento");
assert.match(app, /function saveWaterRate\(/, "O rateio de água deve salvar a competência calculada");
assert.match(app, /state\.waterAllocations/, "As leituras de água devem permanecer separadas das leituras de energia");
assert.match(app, /Consumo calculado[\s\S]{0,180}m³/, "O rateio de água deve exibir consumo em metros cúbicos");
assert.match(app, /mobileWaterRateNav.*openWaterRate/, "O atalho de água deve abrir o módulo correspondente");
assert.match(styles, /#desktopEnergyRateNav > svg/, "O atalho de energia deve exibir o símbolo de raio no desktop");
assert.match(styles, /#mobileEnergyRateNav,\s*[\s\S]{0,80}#mobileWaterRateNav/, "Os dois rateios devem permanecer visíveis na tela inicial móvel");
assert.match(app, /function waterRateIndicator\(/, "A grade mensal deve exibir o indicador do rateio de água");
assert.match(app, /data-water-toggle=/, "O indicador de água deve permitir baixa direta");
assert.match(app, /function waterShareImage\(/, "O rateio de água deve gerar um demonstrativo compartilhável");
assert.match(app, /cancel\.textContent = "Fechar"/, "Os modais de rateio devem usar Fechar em vez de Cancelar");
assert.match(styles, /grid-template-columns: repeat\(6, 22px\) !important/, "O celular deve reservar espaço para os rateios e comprovantes");
assert.match(app, /function toggleEnergyPayment\(/, "O raio deve alternar a baixa de energia");
assert.match(app, /data-energy-toggle=/, "Energia pendente deve poder ser marcada como paga pela grade");
assert.match(app, /function toggleWaterPayment\(/, "A gota deve alternar a baixa de água");
assert.match(app, /data-water-toggle=/, "Água pendente deve poder ser marcada como paga pela grade");
assert.match(app, /utility-proof energy-proof/, "Energia paga deve exibir atalho rápido para o comprovante");
assert.match(app, /utility-proof water-proof/, "Água paga deve exibir atalho rápido para o comprovante");
assert.match(styles, /energy-proof \{ grid-column: 4/, "Comprovante de energia deve ficar ao lado do raio");
assert.match(styles, /water-rate-indicator \{\s*grid-column: 5/, "Gota deve iniciar seu próprio par de ações");
assert.match(app, /title="Gerar recibo do aluguel"/, "Ícone de recibo deve ter dica de uso");
assert.match(app, /title="Ajustar pagamento"/, "Ícone de ajuste deve ter dica de uso");
assert.match(app, /report-detail-metrics/, "Relatórios detalhados devem exibir um resumo no padrão visual comum");
assert.match(styles, /Relatórios detalhados seguem o mesmo sistema visual do resumo anual/, "Relatórios devem compartilhar a mesma identidade visual");
assert.match(app, /data-print-report/, "Relatórios detalhados devem oferecer impressão no cabeçalho");
assert.match(styles, /report-detail-modal \{ display: flex; flex-direction: column; width: min\(1040px, 96vw\); max-height: min\(92dvh, 900px\); padding: 0;/, "Modal detalhado deve usar o mesmo encaixe do resumo anual");
assert.match(styles, /modal-backdrop:has\(\.report-detail-modal\) \{ padding: 8px; align-items: center; \}/, "Relatório detalhado deve manter margens no celular");
assert.match(styles, /\.pwa-status \{\s*position: relative;/, "Aviso do aplicativo não deve sobrepor o conteúdo");
assert.match(app, /var reportView = view === "tax";/, "A Central de Relatórios deve oferecer retorno ao início no celular");
assert.doesNotMatch(app, /report-detail-modal workspace-modal"><button class="mobile-modal-back"/, "Relatório detalhado não deve repetir Voltar no topo");
assert.match(index, /id="closeTaxReport"/, "Imposto de Renda deve ter ação de fechar");
assert.match(app, /getElementById\("closeTaxReport"\)/, "Fechar Imposto de Renda deve retornar à Central de relatórios");
assert.match(styles, /Rateios usam o mesmo cartão de consulta dos relatórios/, "Rateios devem compartilhar o padrão visual dos relatórios");
assert.match(app, /mobileEnergyRateNav.*openEnergyRate\(\)/, "Atalho de energia deve abrir o rateio sem passar o evento como referência");
assert.match(app, /mobileWaterRateNav.*openWaterRate\(\)/, "Atalho de água deve abrir o rateio sem passar o evento como referência");
assert.match(index, /id="waterRateEnterprise" disabled/, "Rateio de água deve usar o empreendimento selecionado sem permitir troca no formulário");
assert.match(app, /el\.enterprise\.disabled = true;/, "Rateios devem manter o empreendimento do cabeçalho fixo durante o lançamento");
assert.match(index, /<label class="energy-rate-due-field">Vencimento<input id="waterRateDueDate"/, "Vencimento da água deve usar a mesma largura responsiva da energia");
assert.match(app, /writeGranularState\(true\)/, "Subir dados deste aparelho deve gravar a versão escolhida imediatamente");
assert.match(app, /Dados deste aparelho enviados para a nuvem/, "Envio manual à nuvem deve confirmar o sucesso ao usuário");
assert.match(app, /function syncCriticalPaymentNow\(\)/, "Baixas financeiras devem iniciar sincronização imediata");
assert.match(app, /function contractIdForInstallment\(/, "Cada nova baixa deve registrar o contrato de origem");
assert.match(app, /localWithoutUtilities\.waterAllocations = \[\]/, "Conflitos exclusivos de água devem ser reconciliados automaticamente");
assert.match(app, /function persistWaterAllocationNow\(/, "Rateio de água deve confirmar a gravação na nuvem");
assert.match(app, /function deleteUtilityAllocationNow\(/, "A exclusão de rateio deve confirmar a remoção na nuvem");
assert.match(app, /ref\.doc\(allocation\.id\)\.delete\(\)/, "Excluir um rateio deve remover o documento granular correspondente");
assert.match(app, /data-energy-delete/, "O histórico de energia deve permitir excluir uma competência");
assert.match(app, /data-water-delete/, "O histórico de água deve permitir excluir uma competência");
assert.match(index, /id="mobileMonthToolbar"/, "Unidades deve oferecer navegação mensal no celular");
assert.match(app, /data-mobile-month-step/, "A navegação móvel deve permitir avançar e voltar meses");
assert.match(app, /if \(isMobileNavigation\(\)\) renderedMonthIndexes = \[mobileMonthIndex\]/, "A grade móvel deve exibir a competência selecionada");
assert.match(styles, /\.utility-history-delete\s*\{[\s\S]{0,180}min-height: 26px/, "Excluir mês deve ser uma ação compacta no histórico");
assert.match(app, /historicalMobileContract = isMobileNavigation\(\) && !isActive\(unit, mobileMonthIndex\)/, "O contrato atual tem prioridade na identificação quando há sobreposição");
assert.match(app, /contract-overlap-notice/, "Uma competência com dois contratos deve indicar o contrato anterior sem atribuir pagamentos automaticamente");
assert.match(app, /Contrato anterior de/, "Células históricas devem identificar o inquilino do contrato encerrado");
assert.match(styles, /\.status-cell\.is-historical/, "Contrato histórico deve permanecer legível na grade móvel");
assert.match(app, /function latestArchivedContract\(/, "Unidade vaga deve exibir o último contrato como contexto");
assert.match(app, /aria-label="Unidade vaga"/, "Meses fora do contrato devem ser identificados como unidade vaga");
assert.match(styles, /\.status-cell\.is-vacant/, "Unidade vaga deve permanecer legível na grade mensal");
assert.match(app, /saveState\(\);\s*syncCriticalPaymentNow\(\);/, "Registro de pagamento deve enviar à nuvem logo após salvar localmente");
assert.match(app, /var hideableCompletedMonths = completedMonths\.filter/, "Mês corrente concluído deve continuar visível na grade de unidades");
assert.match(app, /return index !== currentMonth;/, "Ocultação de meses concluídos só deve ocorrer após a virada do mês");
assert.match(styles, /\.status-btn\.is-partial \{\s*color: #155a82;\s*background: #e1f1ff;/, "Pagamento parcial deve ter cor própria e distinta de pago com atraso");
