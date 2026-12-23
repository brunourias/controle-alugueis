(function () {
    "use strict";

// ===============================
// Gerenciador de Modais
// ===============================

function collapseRetractablePanels() {
    document.querySelectorAll("details[open]").forEach(function (panel) {
        panel.open = false;
    });
}

const ModalManager = (() => {

    const stack = [];
    const focusOrigins = new WeakMap();

    function getOpenModal() {
        for (var index = stack.length - 1; index >= 0; index -= 1) {
            if (stack[index] && !stack[index].hidden) return stack[index];
        }
        return document.querySelector(".modal-backdrop:not([hidden])");
    }

    function closeExpandablePanels() {
        collapseRetractablePanels();
    }

    function focusableElements(container) {
        return Array.prototype.slice.call(container.querySelectorAll(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )).filter(function (element) { return !element.hidden && element.offsetParent !== null; });
    }

    function open(modal) {
        if (!modal || !modal.hidden) return;

        closeExpandablePanels();
        var previousModal = getOpenModal();
        if (previousModal) {
            previousModal.setAttribute("aria-modal", "false");
            previousModal.setAttribute("aria-hidden", "true");
        }
        focusOrigins.set(modal, document.activeElement);
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.removeAttribute("aria-hidden");
        modal.hidden = false;
        document.body.classList.add("modal-open");

        if (!stack.includes(modal)) {
            stack.push(modal);
        }
        // Cada novo modal ocupa uma camada superior à anterior.
        modal.style.zIndex = String(1000 + stack.length * 10);

        window.requestAnimationFrame(function () {
            var first = focusableElements(modal)[0];
            if (first) first.focus({ preventScroll: true });
        });

        history.pushState({
            modal: true,
            id: modal.id || null
        }, "");
    }

    function close(modal = null, options = {}) {
        const target = modal || stack[stack.length - 1] || getOpenModal();

        if (!target) return false;

        // Fechamentos por botão não devem deixar uma entrada "modal" órfã no Voltar.
        if (!options.fromHistory && history.state && history.state.modal && history.state.id === (target.id || null)) {
            history.replaceState(Object.assign({}, history.state, { modal: false, id: null }), "");
        }

        target.hidden = true;
        target.removeAttribute("aria-hidden");
        target.style.removeProperty("z-index");

        const index = stack.lastIndexOf(target);
        if (index !== -1) {
            stack.splice(index, 1);
        }

        const hasModalOpen = getOpenModal();

        if (!hasModalOpen) {
            document.body.classList.remove("modal-open");
            var origin = focusOrigins.get(target);
            if (origin && document.contains(origin) && typeof origin.focus === "function") {
                origin.focus({ preventScroll: true });
            }
        } else {
            hasModalOpen.setAttribute("aria-modal", "true");
            hasModalOpen.removeAttribute("aria-hidden");
            window.requestAnimationFrame(function () {
                var first = focusableElements(hasModalOpen)[0];
                if (first) first.focus({ preventScroll: true });
            });
        }

        return true;
    }

    document.addEventListener("keydown", function (event) {
        if (event.key !== "Tab") return;
        var modal = getOpenModal();
        if (!modal) return;
        var focusable = focusableElements(modal);
        if (!focusable.length) {
            event.preventDefault();
            return;
        }
        var current = document.activeElement;
        var index = focusable.indexOf(current);
        if (event.shiftKey && (index <= 0 || current === modal)) {
            event.preventDefault();
            focusable[focusable.length - 1].focus();
        } else if (!event.shiftKey && index === focusable.length - 1) {
            event.preventDefault();
            focusable[0].focus();
        }
    });

    // Botão Voltar: fecha primeiro o conteúdo sobreposto; na raiz, deixa o sistema sair do app.
    window.addEventListener("popstate", (event) => {
        const opened = getOpenModal();
        const annualReport = document.getElementById("annualReportModal");

        if (opened) {
            close(opened, { fromHistory: true });
            return;
        }

        // O Resumo do Ano possui seu próprio manipulador logo abaixo.
        if (annualReport && annualReport.style.display !== "none") return;

        // Sem conteúdo sobreposto, a restauração da tela interna é tratada
        // pelo histórico de navegação móvel. Na raiz, o próximo Voltar pode
        // sair normalmente do aplicativo.
    });

    return {
        open,
        close,
        getOpenModal
    };

})();

// Marca a entrada principal sem criar uma tela extra no histórico.
if (!history.state || !history.state.controleAlugueisRoot) {
    history.replaceState(Object.assign({}, history.state || {}, { controleAlugueisRoot: true }), "");
}


// Mantém a navegação previsível: qualquer ação de botão recolhe painéis expansíveis.
// O próprio botão pode abrir sua tela/modal em seguida, sempre a partir do estado limpo.
document.addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button || button.disabled) return;
    collapseRetractablePanels();
}, true);

    var STORAGE_KEY = "controle-alugueis-v1";
    var LOCAL_STATE_OWNER_KEY = "controle-alugueis-local-owner";
    var LOCK_STORAGE_KEY = "controle-alugueis-lock";
    var SETUP_FLAG_KEY = "controle-alugueis-lock-setup";
    var OFFLINE_ACCESS_KEY = "controle-alugueis-offline-access";
    var OFFLINE_ACCESS_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

    var ENTERPRISE_SELECTION_KEY = "controle-alugueis-empreendimento";
    var WORKSPACE_SELECTION_KEY = "controle-alugueis-workspace";

    var FIREBASE_CONFIG = {
        apiKey: "AIzaSyC9G72amaYJ4CiBgNcyMcNyi1MDva_8J1I",
        authDomain: "controle-alugueis-38871.firebaseapp.com",
        projectId: "controle-alugueis-38871",
        storageBucket: "controle-alugueis-38871.firebasestorage.app",
        messagingSenderId: "36592018809",
        appId: "1:36592018809:web:c4d7237fbfba0901487ba8",
    };

    var DEFAULT_ENTERPRISE_NAME = "Meu empreendimento";
    // Administrador da plataforma: aprova quem pode iniciar um espaço próprio.
    // A proteção efetiva é reforçada pelas regras do Firestore entregues junto.
    var PLATFORM_ADMIN_EMAILS = ["brunourias@gmail.com"];

    var DEFAULT_SETTINGS = {
        finePercent: 10,
        // Mantém o nome antigo do campo para compatibilidade com dados salvos.
        // O valor agora representa JUROS DE MORA AO MÊS, não ao dia.
        dailyInterestPercent: 1,
        receiverName: "",
        reminderDays: 5,
        overdueFollowUpDays: 3,
        defaultAdjustmentPercent: 0,
    };
    var months = [
        "Jan",
        "Fev",
        "Mar",
        "Abr",
        "Mai",
        "Jun",
        "Jul",
        "Ago",
        "Set",
        "Out",
        "Nov",
        "Dez",
    ];
    var fullMonths = [
        "Janeiro",
        "Fevereiro",
        "Março",
        "Abril",
        "Maio",
        "Junho",
        "Julho",
        "Agosto",
        "Setembro",
        "Outubro",
        "Novembro",
        "Dezembro",
    ];
    var DEFAULT_EXPENSE_CATEGORIES = [
        "Manutenção",
        "Mão de obra",
        "IPTU",
        "Água",
        "Luz",
        "Outros",
    ];
    var statusOrder = ["pendente", "pago", "atrasado"];
    var state = loadState();
    var expenseCategories = state.expenseCategories;
    var selectedEmpreendimentoId = loadSelectedEmpreendimento();
    var selectedYear = new Date().getFullYear();
    var mobileMonthIndex = new Date().getMonth();
    var mobileYearView = false;
    var editingId = null;
    var pendingRentChanges = [];
	var pendingContractHistory = [];
    var editingExpenseId = null;
    var expensesExpanded = true;
    var summaryCardsExpanded = true;
    var taxDashboardExpanded = true;
    var financialReportExpanded = true;
    var actionCenterExpanded = false;
    // A tela inicial prioriza a operação diária. Financeiro e relatórios
    // concentram informações de análise, sem poluir a rotina de cobrança.
    var activeAppView = "home";
    // No celular, o primeiro acesso exibe apenas os atalhos; cada tela abre sob demanda.
    var mobileLauncherActive = true;
    // Identifica qual atalho abriu a tela atual para permitir fechá-la ao tocar novamente.
    var activeMobileShortcut = "";
    // Evita duas solicitações de digital sobrepostas durante a inicialização.
    var biometricUnlockInProgress = false;
    // Cada abertura do bloqueio tenta a digital apenas uma vez.
    var biometricAutoPromptAttempted = false;
    var didInitialScroll = false;
    var showSettledMonths = false;
    var lastGridScrollLeft = 0;
    var receiptContext = null;
    var lockConfig = loadLockConfig();
    var appUnlocked = false;
    var authMode = "login";
    var autoLockTimer = null;
    var AUTO_LOCK_MS = 5 * 60 * 1000;
    var appLastActivityAt = Date.now();
    // Evita que eventos de retorno do Android/PWA religuem o bloqueio
    // imediatamente após um PIN aceito.
    var authUnlockGraceUntil = 0;
    var sensitiveAction = null;

    var grid = document.getElementById("grid");
    var tableWrap = grid.parentElement;
    var empty = document.getElementById("empty");
    var filterEmpty = document.getElementById("filterEmpty");
    var unitSearch = document.getElementById("unitSearch");
    var statusFilter = document.getElementById("statusFilter");
    var settledMonthsToolbar = document.getElementById("settledMonthsToolbar");
    var settledMonthsSummary = document.getElementById("settledMonthsSummary");
    var toggleSettledMonths = document.getElementById("toggleSettledMonths");
    var mobileMonthToolbar = document.getElementById("mobileMonthToolbar");
    var mobileMonthLabel = document.getElementById("mobileMonthLabel");
    var mobileMonthList = document.getElementById("mobileMonthList");
    var mobileToggleYear = document.getElementById("mobileToggleYear");
    var saveFeedback = document.getElementById("saveFeedback");
    var saveFeedbackTimer = null;
    var summary = document.getElementById("summary");
    var expensesList = document.getElementById("expensesList");
    var toggleExpensesButton = document.getElementById("toggleExpenses");
    var expensesTotal = document.getElementById("expensesTotal");
    var expensesCount = document.getElementById("expensesCount");
    var expensesTopCategory = document.getElementById("expensesTopCategory");
    var expensesPreview = document.getElementById("expensesPreview");
    var expensesYear = document.getElementById("expensesYear");
    var lockError = document.getElementById("lockError");
    var modal = document.getElementById("modal");
    var settingsModal = document.getElementById("settingsModal");
    var onboardingModal = document.getElementById("onboardingModal");
    var onboardingContent = document.getElementById("onboardingContent");
    var receiptModal = document.getElementById("receiptModal");
    var receiptPreview = document.getElementById("receiptPreview");
    var printReceipt = document.getElementById("printReceipt");
    var printReport = document.getElementById("printReport");
    var authModal = document.getElementById("authModal");
    var authTitle = document.getElementById("authTitle");
    var authMessage = document.getElementById("authMessage");
    var authForm = document.getElementById("authForm");
    var authNewLabel = document.getElementById("authNewLabel");
    var authNewPin = document.getElementById("authNewPin");
    var authConfirmLabel = document.getElementById("authConfirmLabel");
    var authConfirmPin = document.getElementById("authConfirmPin");
    var authPinLabel = document.getElementById("authPinLabel");
    var authPin = document.getElementById("authPin");
    var authError = document.getElementById("authError");
    var authSkip = document.getElementById("authSkip");
    var authSubmit = document.getElementById("authSubmit");
    var authBiometric = document.getElementById("authBiometric");
    var unitName = document.getElementById("unitName");
    var unitRent = document.getElementById("unitRent");
    var unitDeposit = document.getElementById("unitDeposit");
    var unitDueDay = document.getElementById("unitDueDay");
    var unitStartYm = document.getElementById("unitStartYm");
    var unitEndYm = document.getElementById("unitEndYm");
    var unitEmpreendimento = document.getElementById("unitEmpreendimento");
    var tenantName = document.getElementById("tenantName");
    var tenantPhone = document.getElementById("tenantPhone");
    var tenantEmail = document.getElementById("tenantEmail");
    var tenantNotes = document.getElementById("tenantNotes");
    var tenantPortalPixKey = document.getElementById("tenantPortalPixKey");
    var tenantPortalPixStatus = document.getElementById("tenantPortalPixStatus");
    var tenantPortalPixSaveTimer = null;
    var tenantPortalPixSyncPending = false;
    var tenantPortalPixProjectionPending = false;
    var contractAttachment = document.getElementById("contractAttachment");
    var attachmentStatus = document.getElementById("attachmentStatus");
    var attachmentList = document.getElementById("attachmentList");
    var rentChangesList = document.getElementById("rentChangesList");
    var rentChangeYm = document.getElementById("rentChangeYm");
    var rentChangePercent = document.getElementById("rentChangePercent");
    var rentChangeAbsolute = document.getElementById("rentChangeAbsolute");
    var addRentChangeButton = document.getElementById("addRentChange");
	var contractHistoryList = document.getElementById("contractHistoryList");
var archiveContract = document.getElementById("archiveContract");
    var openRescissionCalculator = document.getElementById("openRescissionCalculator");
    var rescissionModal = document.getElementById("rescissionModal");
    var rescissionUnitLabel = document.getElementById("rescissionUnitLabel");
    var rescissionStartDate = document.getElementById("rescissionStartDate");
    var rescissionEndDate = document.getElementById("rescissionEndDate");
    var rescissionExitDate = document.getElementById("rescissionExitDate");
    var rescissionFineMonths = document.getElementById("rescissionFineMonths");
    var rescissionAdditionalRent = document.getElementById("rescissionAdditionalRent");
    var rescissionStatus = document.getElementById("rescissionStatus");
    var rescissionDepositApplied = document.getElementById("rescissionDepositApplied");
    var rescissionEntryAmount = document.getElementById("rescissionEntryAmount");
    var rescissionInstallmentCount = document.getElementById("rescissionInstallmentCount");
    var rescissionInstallmentFirstDue = document.getElementById("rescissionInstallmentFirstDue");
    var rescissionAgreementPreview = document.getElementById("rescissionAgreementPreview");
    var rescissionCalculation = document.getElementById("rescissionCalculation");
    var rescissionExtras = document.getElementById("rescissionExtras");
    var addRescissionExtra = document.getElementById("addRescissionExtra");
    var rescissionTotal = document.getElementById("rescissionTotal");
    var rescissionSaved = document.getElementById("rescissionSaved");
    var viewSavedRescission = document.getElementById("viewSavedRescission");
    var rescissionStatementModal = document.getElementById("rescissionStatementModal");
    var rescissionStatementContent = document.getElementById("rescissionStatementContent");
    var activeRescissionStatement = null;
    var keyHandoverModal = document.getElementById("keyHandoverModal");
    var keyHandoverContext = null;
var historyTenant = document.getElementById("historyTenant");
var historyStart = document.getElementById("historyStart");
var historyEnd = document.getElementById("historyEnd");
var historyRent = document.getElementById("historyRent");
    var historyStatus = document.getElementById("historyStatus");
    var historyReason = document.getElementById("historyReason");
    var addContractHistory = document.getElementById("addContractHistory");
    var historyManual = document.getElementById("historyManual");
	
    var finePercent = document.getElementById("finePercent");

    //--------------------------------------------------------------------------------------------

    var dailyInterestPercent = document.getElementById("dailyInterestPercent");
    var receiverName = document.getElementById("receiverName");
    var reminderDays = document.getElementById("reminderDays");
    var overdueFollowUpDays = document.getElementById("overdueFollowUpDays");
    var defaultAdjustmentPercent = document.getElementById("defaultAdjustmentPercent");
    var cashForecast = document.getElementById("cashForecast");
    var unitOverview = document.getElementById("unitOverview");
    var suggestedRentAdjustment = document.getElementById("suggestedRentAdjustment");
    var applySuggestedRentAdjustment = document.getElementById("applySuggestedRentAdjustment");
    var securityStatus = document.getElementById("securityStatus");
    var currentPinLabel = document.getElementById("currentPinLabel");
    var pinCurrentSection = document.getElementById("pinCurrentSection");
    var pinChangePanel = document.getElementById("pinChangePanel");
    var currentPin = document.getElementById("currentPin");
    var newPin = document.getElementById("newPin");
    var confirmPin = document.getElementById("confirmPin");
    var savePinButton = document.getElementById("savePin");
    var removePinButton = document.getElementById("removePin");
    var biometricStatus = document.getElementById("biometricStatus");
    var enableBiometricButton = document.getElementById("enableBiometric");
    var removeBiometricButton = document.getElementById("removeBiometric");
    var backupFile = document.getElementById("backupFile");
    var chargeModal = document.getElementById("chargeModal");
    var chargeModalContext = document.getElementById("chargeModalContext");
    var chargeType = document.getElementById("chargeType");
    var chargeDate = document.getElementById("chargeDate");
    var chargePromisedDate = document.getElementById("chargePromisedDate");
    var chargeNextActionDate = document.getElementById("chargeNextActionDate");
    var chargeNote = document.getElementById("chargeNote");
    var chargeModalUnitId = null;
    var chargeModalHandledLateKeys = [];
    var expenseModal = document.getElementById("expenseModal");
    var expenseModalTitle = document.getElementById("expenseModalTitle");
    var expenseYm = document.getElementById("expenseYm");
    var expenseEmpreendimento = document.getElementById(
        "expenseEmpreendimento"
    );
    var expenseCategory = document.getElementById("expenseCategory");
    var expenseAmount = document.getElementById("expenseAmount");
    var expenseDescription = document.getElementById("expenseDescription");
    var expenseTaxTreatment = document.getElementById("expenseTaxTreatment");
    var expenseTaxProvider = document.getElementById("expenseTaxProvider");
    var expenseTaxDocument = document.getElementById("expenseTaxDocument");
    var recurrenceArea = document.getElementById("recurrenceArea");
    var expenseRepeat = document.getElementById("expenseRepeat");
    var expenseRepeatCount = document.getElementById("expenseRepeatCount");
    var deleteExpenseButton = document.getElementById("deleteExpense");
    var categoryList = document.getElementById("categoryList");
    var newCategory = document.getElementById("newCategory");
    var addCategoryButton = document.getElementById("addCategory");
    var categoryStatus = document.getElementById("categoryStatus");
    var appTitle = document.getElementById("appTitle");
    var empreendimentoFilter = document.getElementById("empreendimentoFilter");
    var enterpriseList = document.getElementById("enterpriseList");
    var newEnterprise = document.getElementById("newEnterprise");
    var addEnterpriseButton = document.getElementById("addEnterprise");
    var enterpriseStatus = document.getElementById("enterpriseStatus");

    var cloudStatus = document.getElementById("cloudStatus");
    var cloudSignedOut = document.getElementById("cloudSignedOut");
    var cloudSignedIn = document.getElementById("cloudSignedIn");
    var cloudUserEmail = document.getElementById("cloudUserEmail");
    var cloudEmail = document.getElementById("cloudEmail");
    var cloudPassword = document.getElementById("cloudPassword");
    var cloudGoogleSignIn = document.getElementById("cloudGoogleSignIn");
    var cloudResetPassword = document.getElementById("cloudResetPassword");
    var cloudVerification = document.getElementById("cloudVerification");
    var cloudResendVerification = document.getElementById("cloudResendVerification");
    var cloudError = document.getElementById("cloudError");
    var pwaStatus = document.getElementById("pwaStatus");
    var pwaStatusText = document.getElementById("pwaStatusText");
    var pwaStatusAction = document.getElementById("pwaStatusAction");
    var pwaStatusDismiss = document.getElementById("pwaStatusDismiss");
    var accountGate = document.getElementById("accountGate");
    var accountGateTitle = document.getElementById("accountGateTitle");
    var accountGateMessage = document.getElementById("accountGateMessage");
    var accountGateAuth = document.getElementById("accountGateAuth");
    var accountGatePending = document.getElementById("accountGatePending");
    var accountGateProgress = document.getElementById("accountGateProgress");
    var accountGateEmail = document.getElementById("accountGateEmail");
    var accountGatePassword = document.getElementById("accountGatePassword");
    var accountGateError = document.getElementById("accountGateError");
    var syncStatus = document.getElementById("syncStatus");
    var cloudReconcile = document.getElementById("cloudReconcile");
    var cloudReconcileText = document.getElementById("cloudReconcileText");
    var useCloudData = document.getElementById("useCloudData");
    var useLocalData = document.getElementById("useLocalData");
    var cloudBanner = document.getElementById("cloudBanner");
    var accountAccessNotice = document.getElementById("accountAccessNotice");
    var platformApprovalsSection = document.getElementById("platformApprovalsSection");
    var platformApprovalsList = document.getElementById("platformApprovalsList");
    var platformAdminModal = document.getElementById("platformAdminModal");
    var platformAdminButton = document.getElementById("platformAdminButton");
    var platformAdminBadge = document.getElementById("platformAdminBadge");
    var subscriptionNotice = document.getElementById("subscriptionNotice");
    var cloudBannerText = document.getElementById("cloudBannerText");
    var bannerUseCloud = document.getElementById("bannerUseCloud");
    var bannerUseLocal = document.getElementById("bannerUseLocal");
    var firebaseAuth = null;
    var firebaseDb = null;
    var tenantPortalEmulatorApp = null;
    var tenantPortalEmulatorAuth = null;
    var tenantPortalEmulatorDb = null;
    var tenantPortalLastInvitationLink = "";
    var tenantPortalShareLink = "";
    var tenantPortalLinkKind = "invite";
    var tenantPortalStatusRequest = 0;
    var tenantPortalProjectionTimer = null;
    var firebaseStorage = null;
    var firebaseUser = null;
    var firebaseUnsubscribe = null;
    var cloudWriteTimer = null;
    var cloudWriteInFlight = false;
    var cloudWriteQueued = false;
    var cloudHasPendingWrite = false;
    // Baixas são operações pontuais e podem ser mescladas por competência
    // quando outro aparelho tiver atualizado algum dado não relacionado.
    var cloudCriticalPaymentPending = false;
    var cloudCriticalContractPending = false;
    var cloudWriteRevision = 0;
    var cloudUpdatedAt = 0;
    var cloudApplyingRemote = false;
    var cloudPendingRemote = null;
    var cloudInitialized = false;
    var cloudWorkspaceId = null;
    var cloudWorkspaceReady = false;
    var cloudWorkspaces = [];
    var cloudWorkspaceRole = null;
    var workspaceUiBound = false;
    var cloudAccountApproved = false;
    var cloudAccessChecking = false;
    var cloudAccountSettings = null;
    var cloudLastSyncAt = 0;
    var cloudSessionStartedAt = 0;
    var platformPendingUnsubscribe = null;
    var onboardingResumeRequested = false;
    var platformPlanCatalog = [];
    var cloudAuthInFlight = false;
    var cloudAuthCooldownUntil = 0;
    var cloudAuthCooldownTimer = null;
    var pendingPwaInstall = null;
    var pendingPwaUpdate = null;
    var pwaUpdateAccepted = false;
    var pendingPwaShortcut = new URLSearchParams(window.location.search).get("action");

    function newEnterpriseId() {
        return (
            "emp-" +
            Date.now().toString(36) +
            Math.random().toString(36).slice(2)
        );
    }

    function uniqueRecordId(value, usedIds, prefix) {
        var candidate = typeof value === "string" ? value.trim() : "";
        // IDs viram identificadores de documentos no Firestore. Barras criariam
        // caminhos inválidos e chaves especiais não devem chegar aos mapas internos.
        candidate = candidate.replace(/[\\/]/g, "-");
        if (!candidate || candidate === "__proto__" || candidate === "constructor" || usedIds[candidate]) {
            do {
                candidate = String(prefix || "item") + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2);
            } while (usedIds[candidate]);
        }
        usedIds[candidate] = true;
        return candidate;
    }

    function normalizeEmpreendimentos(empreendimentos) {
        var result = [];
        var ids = [];
        if (Array.isArray(empreendimentos))
            empreendimentos.forEach(function (item) {
                if (!item || typeof item !== "object" || Array.isArray(item))
                    return;
                var name =
                    typeof item.name === "string" ? item.name.trim() : "";
                if (
                    !name ||
                    result.some(function (existing) {
                        return (
                            normalizeText(existing.name) === normalizeText(name)
                        );
                    })
                )
                    return;
                var id =
                    typeof item.id === "string" &&
                    item.id.trim() &&
                    ids.indexOf(item.id) < 0
                        ? item.id
                        : newEnterpriseId();
                ids.push(id);
                result.push({ id: id, name: name });
            });
        if (!result.length)
            result.push({
                id: newEnterpriseId(),
                name: DEFAULT_ENTERPRISE_NAME,
            });
        return result;
    }

    function normalizeState(saved) {
        saved =
            saved && typeof saved === "object" && !Array.isArray(saved)
                ? saved
                : {};
        saved.empreendimentos = normalizeEmpreendimentos(saved.empreendimentos);
        var validIds = saved.empreendimentos.map(function (item) {
            return item.id;
        });
        saved.units = Array.isArray(saved.units)
            ? saved.units.filter(function (unit) {
                  return (
                      unit && typeof unit === "object" && !Array.isArray(unit)
                  );
              })
            : [];
        var unitIds = Object.create(null);
        saved.units.forEach(function (unit) {
            normalizeUnit(unit);
            unit.id = uniqueRecordId(unit.id, unitIds, "unit");
            unit.name = typeof unit.name === "string" && unit.name.trim()
                ? unit.name.trim().slice(0, 120)
                : "Unidade sem nome";
            if (validIds.indexOf(unit.empreendimentoId) < 0)
                unit.empreendimentoId = validIds[0];
        });
        saved.settings = normalizeSettings(saved.settings);
        saved.expenseCategories = normalizeCategories(saved.expenseCategories);
        saved.expenses = normalizeExpenses(saved.expenses);
        var expenseIds = Object.create(null);
        saved.expenses.forEach(function (expense) {
            expense.id = uniqueRecordId(expense.id, expenseIds, "expense");
            if (validIds.indexOf(expense.empreendimentoId) < 0)
                expense.empreendimentoId = validIds[0];
        });
        saved.energyAllocations = Array.isArray(saved.energyAllocations) ? saved.energyAllocations
            .filter(function (item) { return item && typeof item === "object" && /^\d{4}-\d{2}$/.test(String(item.reference || "")); })
            .map(function (item) { return {
                id: String(item.id || "energy-" + Date.now().toString(36)),
                reference: String(item.reference).slice(0, 7),
                enterpriseId: validIds.indexOf(item.enterpriseId) >= 0 ? item.enterpriseId : validIds[0],
                dueDate: isValidDateValue(item.dueDate) ? item.dueDate : "",
                invoiceAmount: Math.max(0, Number(item.invoiceAmount) || 0),
                billedKwh: Math.max(0, Number(item.billedKwh) || 0),
                readings: Array.isArray(item.readings) ? item.readings.map(function (row) {
                    var hasMeterReading = row.meterReading !== undefined && row.meterReading !== null && Number.isFinite(Number(row.meterReading));
                    return {
                        unitId: String(row.unitId || ""), unitName: String(row.unitName || "Unidade"),
                        tenantName: String(row.tenantName || ""),
                        previousReading: hasMeterReading ? Math.max(0, Number(row.previousReading) || 0) : undefined,
                        meterReading: hasMeterReading ? Math.max(0, Number(row.meterReading) || 0) : undefined,
                        kwh: Math.max(0, Number(row.kwh) || 0),
                        amount: Math.max(0, Number(row.amount) || 0),
                        paid: row.paid === true,
                        paidAt: row.paid === true && typeof row.paidAt === "string" ? row.paidAt : ""
                    };
                }) : [],
                createdAt: typeof item.createdAt === "string" ? item.createdAt : new Date().toISOString(),
                updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : (typeof item.createdAt === "string" ? item.createdAt : new Date().toISOString())
            }; }) : [];
        var energyIds = Object.create(null);
        saved.energyAllocations.forEach(function (allocation) {
            allocation.id = uniqueRecordId(allocation.id, energyIds, "energy");
        });
        // Água tem o mesmo modelo auditável da energia, mas permanece em uma
        // coleção própria para que uma fatura nunca se misture à outra.
        saved.waterAllocations = Array.isArray(saved.waterAllocations) ? saved.waterAllocations
            .filter(function (item) { return item && typeof item === "object" && /^\d{4}-\d{2}$/.test(String(item.reference || "")); })
            .map(function (item) { return {
                id: String(item.id || "water-" + Date.now().toString(36)),
                reference: String(item.reference).slice(0, 7),
                enterpriseId: validIds.indexOf(item.enterpriseId) >= 0 ? item.enterpriseId : validIds[0],
                dueDate: isValidDateValue(item.dueDate) ? item.dueDate : "",
                invoiceAmount: Math.max(0, Number(item.invoiceAmount) || 0),
                readings: Array.isArray(item.readings) ? item.readings.map(function (row) {
                    var hasMeterReading = row.meterReading !== undefined && row.meterReading !== null && Number.isFinite(Number(row.meterReading));
                    return {
                        unitId: String(row.unitId || ""), unitName: String(row.unitName || "Unidade"),
                        tenantName: String(row.tenantName || ""),
                        previousReading: hasMeterReading ? Math.max(0, Number(row.previousReading) || 0) : undefined,
                        meterReading: hasMeterReading ? Math.max(0, Number(row.meterReading) || 0) : undefined,
                        m3: Math.max(0, Number(row.m3 !== undefined ? row.m3 : row.kwh) || 0),
                        amount: Math.max(0, Number(row.amount) || 0),
                        paid: row.paid === true,
                        paidAt: row.paid === true && typeof row.paidAt === "string" ? row.paidAt : ""
                    };
                }) : [],
                createdAt: typeof item.createdAt === "string" ? item.createdAt : new Date().toISOString(),
                updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : (typeof item.createdAt === "string" ? item.createdAt : new Date().toISOString())
            }; }) : [];
        var waterIds = Object.create(null);
        saved.waterAllocations.forEach(function (allocation) {
            allocation.id = uniqueRecordId(allocation.id, waterIds, "water");
        });
        saved.tasks = Array.isArray(saved.tasks) ? saved.tasks.filter(function (task) {
            return task && typeof task === "object" && typeof task.title === "string";
        }).map(function (task) {
            return { id: typeof task.id === "string" ? task.id : "task-" + Date.now().toString(36),
                title: task.title.trim().slice(0, 140), unitId: typeof task.unitId === "string" ? task.unitId : "",
                dueDate: isValidDateValue(task.dueDate) ? task.dueDate : "", done: task.done === true,
                createdAt: typeof task.createdAt === "string" ? task.createdAt : new Date().toISOString() };
        }) : [];
        var taskIds = Object.create(null);
        saved.tasks.forEach(function (task) {
            task.id = uniqueRecordId(task.id, taskIds, "task");
        });
        saved.renewalDecisions = saved.renewalDecisions && typeof saved.renewalDecisions === "object" ? saved.renewalDecisions : {};
        return saved;
    }

    function loadSelectedEmpreendimento() {
        var value = localStorage.getItem(ENTERPRISE_SELECTION_KEY);

        if (
            state.empreendimentos.some(function (item) {
                return item.id === value;
            })
        ) {
            return value;
        }

        return state.empreendimentos.length
            ? state.empreendimentos[0].id
            : null;
    }

    function saveSelectedEmpreendimento() {
        localStorage.setItem(
            ENTERPRISE_SELECTION_KEY,
            selectedEmpreendimentoId
        );
    }

    function scopedUnits() {
        return selectedEmpreendimentoId === "todos"
            ? state.units
            : state.units.filter(function (unit) {
                  return unit.empreendimentoId === selectedEmpreendimentoId;
              });
    }

    function scopedExpenses() {
        return selectedEmpreendimentoId === "todos"
            ? state.expenses
            : state.expenses.filter(function (expense) {
                  return expense.empreendimentoId === selectedEmpreendimentoId;
              });
    }

    function empreendimentoName(id) {
        var item = state.empreendimentos.find(function (enterprise) {
            return enterprise.id === id;
        });
        return item ? item.name : DEFAULT_ENTERPRISE_NAME;
    }

    function populateEmpreendimentoSelect(select, selected, allowTodos) {
        var options = allowTodos
            ? [{ id: "todos", name: "Todos" }]
            : selected
            ? []
            : [{ id: "", name: "Selecione um empreendimento" }];
        options = options.concat(state.empreendimentos);
        select.innerHTML = options
            .map(function (item) {
                return (
                    '<option value="' +
                    escapeHtml(item.id) +
                    '">' +
                    escapeHtml(item.name) +
                    "</option>"
                );
            })
            .join("");
        if (
            selected &&
            options.some(function (item) {
                return item.id === selected;
            })
        )
            select.value = selected;
        else if (allowTodos) select.value = "todos";
        else select.value = "";
    }

    function renderEmpreendimentoFilter() {
        populateEmpreendimentoSelect(
            empreendimentoFilter,
            selectedEmpreendimentoId,
            true
        );
    }

    function updateAppTitle() {
        var title =
            selectedEmpreendimentoId === "todos"
                ? "Todos"
                : empreendimentoName(selectedEmpreendimentoId);
        appTitle.textContent = title;
        document.title = title;
		updateHeaderMeta();
    }
	
	function updateHeaderMeta() {
		var now = new Date();
		var refMonth = selectedYear === now.getFullYear() ? now.getMonth() : 11;
		var units = scopedUnits();
		var total = monthlyFinancialMetrics(units, selectedYear, refMonth).expected;
		var enterpriseCount = state.empreendimentos.length;
		var unitLabel = units.length === 1 ? "unidade" : "unidades";
		var enterpriseLabel = enterpriseCount === 1 ? "empreendimento" : "empreendimentos";
		var parts = [];
		if (selectedEmpreendimentoId === "todos") {
		  parts.push('<span class="header-metric header-metric-enterprise">' + enterpriseCount + " " + enterpriseLabel + "</span>");
		}
		parts.push('<span class="header-metric header-metric-units">' + units.length + " " + unitLabel + "</span>");
		parts.push('<span class="header-metric header-metric-income">' + money(total) + "/mês</span>");
		headerMeta.innerHTML = parts.join("");
	}

    function normalizeSettings(settings) {
        return {
            finePercent:
                settings &&
                Number.isFinite(Number(settings.finePercent)) &&
                Number(settings.finePercent) >= 0 &&
                Number(settings.finePercent) <= 100
                    ? Number(settings.finePercent)
                    : DEFAULT_SETTINGS.finePercent,
            dailyInterestPercent:
                settings &&
                Number.isFinite(Number(settings.dailyInterestPercent)) &&
                Number(settings.dailyInterestPercent) >= 0 &&
                Number(settings.dailyInterestPercent) <= 100
                    ? (Number(settings.dailyInterestPercent) === 0.3
                        ? DEFAULT_SETTINGS.dailyInterestPercent
                        : Number(settings.dailyInterestPercent))
                    : DEFAULT_SETTINGS.dailyInterestPercent,
            receiverName:
                settings && typeof settings.receiverName === "string"
                    ? settings.receiverName.trim()
                    : DEFAULT_SETTINGS.receiverName,
            reminderDays:
                settings && Number.isInteger(Number(settings.reminderDays)) && Number(settings.reminderDays) >= 0 && Number(settings.reminderDays) <= 30
                    ? Number(settings.reminderDays)
                    : DEFAULT_SETTINGS.reminderDays,
            overdueFollowUpDays: settings && Number.isInteger(Number(settings.overdueFollowUpDays)) && Number(settings.overdueFollowUpDays) >= 1 && Number(settings.overdueFollowUpDays) <= 30 ? Number(settings.overdueFollowUpDays) : DEFAULT_SETTINGS.overdueFollowUpDays,
            defaultAdjustmentPercent: settings && Number.isFinite(Number(settings.defaultAdjustmentPercent)) && Number(settings.defaultAdjustmentPercent) >= -100 && Number(settings.defaultAdjustmentPercent) <= 1000 ? Number(settings.defaultAdjustmentPercent) : DEFAULT_SETTINGS.defaultAdjustmentPercent,
        };
    }

    function newExpenseId() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2);
    }

    function normalizeCategories(categories) {
        if (!Array.isArray(categories))
            return DEFAULT_EXPENSE_CATEGORIES.slice();
        var result = [];
        categories.forEach(function (category) {
            if (typeof category !== "string") return;
            var value = category.trim();
            if (
                value &&
                !result.some(function (item) {
                    return normalizeText(item) === normalizeText(value);
                })
            )
                result.push(value);
        });
        if (!result.length) return DEFAULT_EXPENSE_CATEGORIES.slice();
        if (
            !result.some(function (item) {
                return normalizeText(item) === "outros";
            })
        )
            result.push("Outros");
        return result;
    }

    function isValidDateValue(value) {
        if (
            typeof value !== "string" ||
            !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)
        )
            return false;
        var parts = value.split("-").map(Number);
        var date = new Date(parts[0], parts[1] - 1, parts[2]);
        return (
            date.getFullYear() === parts[0] &&
            date.getMonth() === parts[1] - 1 &&
            date.getDate() === parts[2]
        );
    }

    function localDateValue(date) {
        return (
            date.getFullYear() +
            "-" +
            String(date.getMonth() + 1).padStart(2, "0") +
            "-" +
            String(date.getDate()).padStart(2, "0")
        );
    }

    function expenseDateForMonth(ym, day) {
        var parts = ym.split("-").map(Number);
        var lastDay = new Date(parts[0], parts[1], 0).getDate();

        return ym + "-" + String(Math.min(day, lastDay)).padStart(2, "0");
    }

    function normalizeExpense(expense) {
        if (!expense || typeof expense !== "object" || Array.isArray(expense))
            return null;
        var date = isValidDateValue(expense.date)
            ? expense.date
            : isValidStartYm(expense.ym)
            ? expense.ym + "-01"
            : localDateValue(new Date());
        var amount = Number(expense.amount);
        return {
            id:
                typeof expense.id === "string" && expense.id.trim()
                    ? expense.id
                    : newExpenseId(),
            date: date,
            ym: date.slice(0, 7),
            empreendimentoId:
                typeof expense.empreendimentoId === "string"
                    ? expense.empreendimentoId
                    : null,
            category:
                typeof expense.category === "string" && expense.category.trim()
                    ? expense.category.trim()
                    : "Outros",
            description:
                typeof expense.description === "string"
                    ? expense.description.trim()
                    : "",
            amount: Number.isFinite(amount) && amount >= 0 ? amount : 0,
            taxTreatment: ["dedutivel", "nao_dedutivel", "revisar"].indexOf(expense.taxTreatment) >= 0 ? expense.taxTreatment : "revisar",
            taxProvider: typeof expense.taxProvider === "string" ? expense.taxProvider.trim().slice(0, 120) : "",
            taxDocument: typeof expense.taxDocument === "string" ? expense.taxDocument.trim().slice(0, 80) : "",
            // Usado para mostrar os últimos lançamentos pela ordem de inclusão,
            // independentemente da data contábil escolhida.
            createdAt: typeof expense.createdAt === "string" && !Number.isNaN(Date.parse(expense.createdAt))
                ? expense.createdAt
                : date + "T00:00:00.000Z",
            recurrenceId:
                typeof expense.recurrenceId === "string" &&
                expense.recurrenceId.trim()
                    ? expense.recurrenceId
                    : null,
        };
    }

    function normalizeExpenses(expenses) {
        if (!Array.isArray(expenses)) return [];
        return expenses.map(normalizeExpense).filter(function (expense) {
            return expense !== null;
        });
    }

    function normalizeRentChanges(changes) {
        if (!Array.isArray(changes)) return [];
        return changes
            .map(function (change) {
                if (
                    !change ||
                    typeof change !== "object" ||
                    Array.isArray(change) ||
                    !isValidStartYm(change.fromYm)
                )
                    return null;
                var rent = Number(change.rent);
                return Number.isFinite(rent) && rent >= 0
                    ? {
                          fromYm: change.fromYm,
                          rent: Math.round(rent * 100) / 100,
                      }
                    : null;
            })
            .filter(function (change) {
                return change !== null;
            })
            .sort(function (a, b) {
                return a.fromYm.localeCompare(b.fromYm);
            })
            .filter(function (change, index, list) {
                return index === 0 || change.fromYm !== list[index - 1].fromYm;
            });
    }


    function contractDateValue(value, fallbackYm, isEnd) {
        if (isValidDateValue(value)) return value;
        if (!isValidStartYm(fallbackYm)) return null;
        if (!isEnd) return fallbackYm + "-01";
        var parts = fallbackYm.split("-").map(Number);
        return fallbackYm + "-" + String(new Date(parts[0], parts[1], 0).getDate()).padStart(2, "0");
    }

    function contractMonthValue(dateValue) {
        return isValidDateValue(dateValue) ? dateValue.slice(0, 7) : null;
    }

    function normalizeUnit(unit) {
        unit.status =
            unit.status &&
            typeof unit.status === "object" &&
            !Array.isArray(unit.status)
                ? unit.status
                : {};
        unit.paidLate =
            unit.paidLate &&
            typeof unit.paidLate === "object" &&
            !Array.isArray(unit.paidLate)
                ? unit.paidLate
                : {};
        unit.startDate = contractDateValue(unit.startDate, unit.startYm, false);
        unit.endDate = contractDateValue(unit.endDate, unit.endYm, true);
        unit.startYm = contractMonthValue(unit.startDate);
        unit.endYm = contractMonthValue(unit.endDate);
        unit.rent =
            Number.isFinite(Number(unit.rent)) && Number(unit.rent) >= 0
                ? Number(unit.rent)
                : 0;
        unit.depositAmount = Math.max(0, Number(unit.depositAmount) || 0);
        unit.keyHandovers = Array.isArray(unit.keyHandovers) ? unit.keyHandovers.filter(function (entry) {
            return entry && typeof entry === "object" && isValidDateValue(entry.date);
        }).slice(0, 20) : [];
        unit.rentChanges = normalizeRentChanges(unit.rentChanges);
        unit.contractHistory = normalizeContractHistory(unit.contractHistory);
        unit.currentContractId = typeof unit.currentContractId === "string" && unit.currentContractId
            ? unit.currentContractId
            : (String(unit.tenantName || "").trim() && (unit.startDate || unit.startYm) ? legacyActiveContractId(unit) : null);
        unit.tenantPortalEnabled = unit.tenantPortalEnabled === true;
        unit.tenantPortalContractId = typeof unit.tenantPortalContractId === "string" ? unit.tenantPortalContractId : "";
        unit.tenantPortalNotices = Array.isArray(unit.tenantPortalNotices) ? unit.tenantPortalNotices.filter(function (notice) {
            return notice && typeof notice === "object" && typeof notice.title === "string" && typeof notice.message === "string";
        }).slice(0, 20).map(function (notice) {
            return {
                id: typeof notice.id === "string" ? notice.id : newContractHistoryId(),
                title: notice.title.trim().slice(0, 80), message: notice.message.trim().slice(0, 800),
                createdAt: typeof notice.createdAt === "string" ? notice.createdAt : new Date().toISOString(),
                active: notice.active !== false
            };
        }) : [];
        unit.rescissionCalculations = Array.isArray(unit.rescissionCalculations)
            ? unit.rescissionCalculations.filter(function (entry) {
                return entry && typeof entry === "object" && (isValidDateValue(entry.exitDate) || entry.isDraft === true);
            }).map(function (entry) {
                return {
                    id: typeof entry.id === "string" ? entry.id : "rescission-" + Date.now().toString(36),
                    createdAt: typeof entry.createdAt === "string" ? entry.createdAt : new Date().toISOString(),
                    unitName: typeof entry.unitName === "string" ? entry.unitName.slice(0, 80) : unit.name || "",
                    tenantName: typeof entry.tenantName === "string" ? entry.tenantName.slice(0, 120) : "",
                    startDate: isValidDateValue(entry.startDate) ? entry.startDate : "",
                    endDate: isValidDateValue(entry.endDate) ? entry.endDate : "",
                    exitDate: isValidDateValue(entry.exitDate) ? entry.exitDate : "",
                    rent: Math.max(0, Number(entry.rent) || 0),
                    fineMonths: Math.max(0, Number(entry.fineMonths) || 0),
                    proportionalFine: Math.max(0, Number(entry.proportionalFine) || 0),
                    additionalRent: Math.max(0, Number(entry.additionalRent) || 0),
                    depositAvailable: Math.max(0, Number(entry.depositAvailable) || 0),
                    depositApplied: Math.max(0, Number(entry.depositApplied) || 0),
                    balanceDue: Math.max(0, Number(entry.balanceDue) || 0),
                    depositReturnedAt: typeof entry.depositReturnedAt === "string" ? entry.depositReturnedAt : "",
                    status: ["rascunho", "enviado", "negociando", "acordado", "quitado", "encerrado"].indexOf(entry.status) >= 0 ? entry.status : "rascunho",
                    sentAt: typeof entry.sentAt === "string" ? entry.sentAt : "",
                    entryAmount: Math.max(0, Number(entry.entryAmount) || 0),
                    installments: Array.isArray(entry.installments) ? entry.installments.slice(0, 48).map(function (installment, position) {
                        return { number: Number(installment.number) || position + 1, dueDate: isValidDateValue(installment.dueDate) ? installment.dueDate : "", amount: Math.max(0, Number(installment.amount) || 0), paidAt: typeof installment.paidAt === "string" ? installment.paidAt : "" };
                    }) : [],
                    keyHandover: entry.keyHandover && typeof entry.keyHandover === "object" ? entry.keyHandover : null,
                    extras: Array.isArray(entry.extras) ? entry.extras.map(function (extra) {
                        return { description: typeof extra.description === "string" ? extra.description.slice(0, 80) : "", amount: Math.max(0, Number(extra.amount) || 0) };
                    }).filter(function (extra) { return extra.description || extra.amount; }).slice(0, 12) : [],
                    total: Math.max(0, Number(entry.total) || 0),
                    isDraft: entry.isDraft === true
                };
            }).slice(0, 20)
            : [];
        unit.attachments = Array.isArray(unit.attachments) ? unit.attachments.filter(function (item) {
            return item && typeof item === "object" && typeof item.name === "string" && typeof item.url === "string";
        }).slice(0, 30) : [];
        unit.chargeLog = Array.isArray(unit.chargeLog) ? unit.chargeLog.filter(function (entry) {
            return entry && typeof entry === "object";
        }).map(function (entry, index) {
            return {
                id: typeof entry.id === "string" && entry.id ? entry.id : "charge-" + index + "-" + Date.now().toString(36),
                createdAt: typeof entry.createdAt === "string" ? entry.createdAt : new Date().toISOString(),
                date: isValidDateValue(entry.date) ? entry.date : "",
                kind: ["whatsapp", "ligacao", "contato", "promessa", "nota"].indexOf(entry.kind) >= 0 ? entry.kind : "contato",
                note: typeof entry.note === "string" ? entry.note.trim().slice(0, 220) : "",
                promisedDate: isValidDateValue(entry.promisedDate) ? entry.promisedDate : "",
                nextActionDate: isValidDateValue(entry.nextActionDate) ? entry.nextActionDate : "",
                handledLateKeys: Array.isArray(entry.handledLateKeys)
                    ? entry.handledLateKeys.filter(function (key) { return typeof key === "string" && /^\d{4}-\d{2}$/.test(key); }).slice(0, 24)
                    : []
            };
        }).slice(0, 40) : [];
        unit.lateLedger =
            unit.lateLedger &&
            typeof unit.lateLedger === "object" &&
            !Array.isArray(unit.lateLedger)
                ? unit.lateLedger
                : {};
        unit.lateContractIds =
            unit.lateContractIds &&
            typeof unit.lateContractIds === "object" &&
            !Array.isArray(unit.lateContractIds)
                ? Object.keys(unit.lateContractIds).reduce(function (result, key) {
                    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(key) && typeof unit.lateContractIds[key] === "string") result[key] = unit.lateContractIds[key];
                    return result;
                }, {})
                : {};
        // Migra atrasos do contrato anterior quando uma nova locação começa depois dele.
        if (isValidDateValue(unit.startDate)) {
            unit.contractHistory.forEach(function (contract) {
                if (!isValidDateValue(contract.endDate) || contract.endDate >= unit.startDate) return;
                Object.keys(unit.status).forEach(function (key) {
                    if (key <= contract.endYm && unit.status[key] === "atrasado") {
                        unit.lateLedger[key] = "open";
                        unit.lateContractIds[key] = unit.lateContractIds[key] || contract.id;
                        delete unit.status[key];
                    }
                });
                Object.keys(unit.paidLate).forEach(function (key) {
                    if (key <= contract.endYm && unit.paidLate[key] === true) {
                        unit.lateLedger[key] = "paid";
                        unit.lateContractIds[key] = unit.lateContractIds[key] || contract.id;
                        delete unit.paidLate[key];
                    }
                });
            });
        }
		if (unit.startYm && unit.endYm && unit.endYm < unit.startYm)
            unit.endYm = null;
        unit.tenantName =
            typeof unit.tenantName === "string" ? unit.tenantName.trim() : "";
        unit.tenantPhone =
            typeof unit.tenantPhone === "string" ? unit.tenantPhone.trim() : "";
        unit.tenantEmail =
            typeof unit.tenantEmail === "string" ? unit.tenantEmail.trim() : "";
        unit.tenantNotes =
            typeof unit.tenantNotes === "string" ? unit.tenantNotes.trim() : "";
        unit.tenantPortalPixKey = typeof unit.tenantPortalPixKey === "string" ? unit.tenantPortalPixKey.trim() : "";
        unit.empreendimentoId =
            typeof unit.empreendimentoId === "string"
                ? unit.empreendimentoId
                : null;
    }

    function loadState() {
        var rawState = null;
        try {
            rawState = localStorage.getItem(STORAGE_KEY);
            var saved = JSON.parse(rawState || "null");

            if (saved && typeof saved === "object" && !Array.isArray(saved)) {
                return normalizeState(saved);
            }
        } catch (error) {
            // Preserva uma cópia recuperável antes de abrir um estado limpo.
            if (rawState) {
                try {
                    localStorage.setItem(STORAGE_KEY + "-corrompido-" + Date.now(), rawState);
                } catch (backupError) {
                    // O armazenamento pode estar cheio; a inicialização ainda deve continuar.
                }
            }
        }

        return normalizeState({
            units: [],
            empreendimentos: [],
            settings: DEFAULT_SETTINGS,
            expenseCategories: DEFAULT_EXPENSE_CATEGORIES.slice(),
            expenses: [],
        });
    }

    function userStateStorageKey(uid) {
        return STORAGE_KEY + "-user-" + String(uid || "").replace(/[^a-zA-Z0-9_-]/g, "_");
    }

    function activateLocalStateForUser(user) {
        if (!user || !user.uid) return;
        var uid = String(user.uid);
        var previousOwner = localStorage.getItem(LOCAL_STATE_OWNER_KEY) || "";
        try {
            if (!previousOwner) {
                // Primeira execução após a migração: associa o cache existente
                // à conta autenticada sem apagar dados que já estavam no aparelho.
                localStorage.setItem(LOCAL_STATE_OWNER_KEY, uid);
                localStorage.setItem(userStateStorageKey(uid), JSON.stringify(state));
                return;
            }
            if (previousOwner === uid) return;

            // Preserva o cache da conta anterior e abre somente o cache da conta atual.
            localStorage.setItem(userStateStorageKey(previousOwner), JSON.stringify(state));
            var ownRaw = localStorage.getItem(userStateStorageKey(uid));
            state = ownRaw
                ? normalizeState(JSON.parse(ownRaw))
                : normalizeState({
                    units: [], empreendimentos: [], settings: DEFAULT_SETTINGS,
                    expenseCategories: DEFAULT_EXPENSE_CATEGORIES.slice(), expenses: []
                });
            expenseCategories = state.expenseCategories;
            localStorage.setItem(LOCAL_STATE_OWNER_KEY, uid);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
            selectedEmpreendimentoId = loadSelectedEmpreendimento();
        } catch (error) {
            showSaveFeedback("Não foi possível separar os dados locais desta conta. A sincronização foi interrompida por segurança.", "error");
            throw error;
        }
    }

    function writeLocalStateSnapshot(value) {
        var serialized = JSON.stringify(value);
        localStorage.setItem(STORAGE_KEY, serialized);
        if (firebaseUser && firebaseUser.uid) {
            localStorage.setItem(LOCAL_STATE_OWNER_KEY, firebaseUser.uid);
            localStorage.setItem(userStateStorageKey(firebaseUser.uid), serialized);
        }
    }

    function rememberOfflineAccess(user) {
        if (!user || !navigator.onLine) return;
        localStorage.setItem(OFFLINE_ACCESS_KEY, JSON.stringify({
            uid: user.uid || "",
            email: user.email || "",
            verifiedAt: Date.now()
        }));
    }

    function canUseOfflineMode() {
        if (navigator.onLine || !lockConfig) return false;
        try {
            var access = JSON.parse(localStorage.getItem(OFFLINE_ACCESS_KEY) || "null");
            return !!(access && access.uid && Number(access.verifiedAt) &&
                Date.now() - Number(access.verifiedAt) <= OFFLINE_ACCESS_MAX_AGE);
        } catch (error) {
            return false;
        }
    }

    function saveState() {
        if (firebaseUser && cloudWorkspaceReady && !canWriteWorkspace()) {
            setCloudError("Esta área está em modo consulta. Nenhuma alteração foi salva.");
            setSyncStatus("Modo consulta");
            showSaveFeedback("Alteração não salva: área em modo consulta.", "error");
            activateWorkspace(cloudWorkspaceId).catch(function () {});
            return;
        }
        state.lastUpdatedAt = Date.now();
        var savedLocally = false;
        try {
            writeLocalStateSnapshot(state);
            savedLocally = true;
        } catch (error) {
            showSaveFeedback("Não foi possível salvar neste aparelho. Exporte um backup e libere espaço.", "error");
            setSyncStatus(firebaseUser ? "Falha local — tentando salvar na nuvem" : "Alterações ainda não salvas");
        }
        if (savedLocally) {
            showSaveFeedback(firebaseUser ? "Salvo neste aparelho · sincronizando…" : "Salvo neste aparelho", "saving");
            scheduleTenantPortalProjectionSync();
        }
        if (!cloudApplyingRemote) scheduleCloudWrite();
        return savedLocally;
    }

    // Baixas alteram o saldo financeiro e precisam sair do aparelho sem aguardar
    // o intervalo normal de sincronização. O controle de concorrência continua
    // ativo em writeCloudState para não sobrescrever outra alteração.
    function syncCriticalPaymentNow() {
        if (!firebaseUser || !firebaseDb || !cloudWorkspaceReady || !cloudWorkspaceId) return;
        if (!navigator.onLine) {
            setSyncStatus("Offline — pagamento salvo neste aparelho");
            return;
        }
        clearTimeout(cloudWriteTimer);
        cloudHasPendingWrite = true;
        cloudCriticalPaymentPending = true;
        updateConnectionStatus();
        setSyncStatus("Enviando pagamento para a nuvem…");
        if (cloudWriteInFlight) {
            cloudWriteQueued = true;
            return;
        }
        writeCloudState();
    }

    function syncCriticalContractNow() {
        if (!firebaseUser || !firebaseDb || !cloudWorkspaceReady || !cloudWorkspaceId) return;
        if (!navigator.onLine) {
            setSyncStatus("Offline — contrato encerrado salvo neste aparelho");
            return;
        }
        clearTimeout(cloudWriteTimer);
        cloudHasPendingWrite = true;
        cloudCriticalContractPending = true;
        updateConnectionStatus();
        setSyncStatus("Enviando encerramento para a nuvem…");
        if (cloudWriteInFlight) {
            cloudWriteQueued = true;
            return;
        }
        writeCloudState();
    }

    function setCloudError(message) {
        cloudError.textContent = message || "";
        if (accountGateError) accountGateError.textContent = message || "";
    }

    function setAccountGate(visible, options) {
        if (!accountGate) return;
        options = options || {};
        accountGate.hidden = !visible;
        accountGate.classList.toggle("is-visible", !!visible && !options.verifying);
        accountGate.classList.toggle("is-verifying", !!visible && !!options.verifying);
        document.body.classList.toggle("app-access-gated", !!visible);
        if (!visible) return;

        closeAuth();
        appUnlocked = false;
        accountGateTitle.textContent = options.title || "Acesse sua conta";
        accountGateMessage.textContent = options.message || "Entre ou crie sua conta para solicitar acesso à plataforma.";
        accountGateAuth.hidden = !!options.pending || !!options.verifying;
        accountGatePending.hidden = !!options.verifying || !options.pending;
        if (accountGateProgress) accountGateProgress.hidden = !options.verifying;
    }

    function notifyUser(message, tone) {
        showSaveFeedback(message, tone || (/erro|não|falha|inválid/i.test(String(message || "")) ? "error" : "success"));
    }

    function showSaveFeedback(message, tone) {
        if (!saveFeedback) return;
        window.clearTimeout(saveFeedbackTimer);
        saveFeedback.textContent = message || "";
        saveFeedback.hidden = !message;
        saveFeedback.dataset.tone = tone || "success";
        if (message) saveFeedbackTimer = window.setTimeout(function () { saveFeedback.hidden = true; }, tone === "error" ? 6000 : 3000);
    }

    function setSyncStatus(message) {
        syncStatus.textContent = message;
        if (/^Sincronizado/.test(String(message || ""))) {
            cloudLastSyncAt = Date.now();
            showSaveFeedback("Salvo na nuvem", "success");
            if (tenantPortalPixSyncPending && tenantPortalPixStatus) {
                tenantPortalPixStatus.textContent = tenantPortalPixProjectionPending
                    ? "Chave PIX salva na nuvem. Atualizando o Portal do Inquilino…"
                    : "Chave PIX salva e confirmada na nuvem.";
                tenantPortalPixSyncPending = false;
            }
        } else if (tenantPortalPixSyncPending && tenantPortalPixStatus && /^(Não sincronizado|Conflito de sincronização|Aguardando escolha|Modo consulta)/.test(String(message || ""))) {
            tenantPortalPixStatus.textContent = "A chave PIX está salva neste aparelho, mas ainda não foi confirmada na nuvem. Verifique a mensagem de sincronização no topo da tela.";
        }
        renderAccountHealth();
    }

    function cloudErrorMessage(error) {
        var code = error && error.code ? error.code : "";

        if (code === "auth/invalid-email") return "Informe um e-mail válido.";

        if (code === "auth/weak-password")
            return "A senha deve ter pelo menos 6 caracteres.";

        if (code === "auth/email-already-in-use")
            return "Este e-mail já está em uso.";

        if (code === "auth/operation-not-allowed")
            return "O login por e-mail e senha ainda não está habilitado no Firebase.";

        if (code === "auth/unauthorized-domain")
            return "Este endereço ainda não está autorizado para login. Use o endereço oficial do aplicativo.";

        if (code === "auth/too-many-requests")
            return "Muitas tentativas foram feitas neste aparelho. Aguarde alguns minutos antes de tentar novamente.";

        if (
            code === "auth/invalid-credential" ||
            code === "auth/wrong-password" ||
            code === "auth/user-not-found"
        )
            return "E-mail ou senha inválidos.";

        if (code === "auth/network-request-failed" || !navigator.onLine)
            return "Sem conexão. Tente novamente quando estiver online.";

        if (
            code === "permission-denied" ||
            code === "firestore/permission-denied" ||
            /permission|permiss[aã]o|insufficient/i.test(String(error && error.message || ""))
        )
            return error && error.workspaceStep
                ? "A nuvem bloqueou ao tentar " + error.workspaceStep + ". Verifique se as regras do Firestore atualizadas foram publicadas."
                : "A conta entrou, mas as regras da nuvem ainda não permitem acessar os dados. Publique as regras atualizadas do Firestore.";

        if (code === "unavailable" || code === "firestore/unavailable")
            return "A nuvem está indisponível no momento. Verifique a conexão e tente novamente.";

        if (code === "failed-precondition" || code === "firestore/failed-precondition")
            return "O armazenamento local da nuvem está em atualização. Feche outras abas do app e tente novamente.";

        var detail = error && error.workspaceStep ? " (" + error.workspaceStep + ")" : "";
        return "Não foi possível conectar à nuvem agora" + detail + ". Os dados locais continuam disponíveis.";
    }

    function cloudCounts(value) {
        return (
            (value.units || []).length +
            " unidade" +
            ((value.units || []).length === 1 ? "" : "s") +
            " / " +
            (value.expenses || []).length +
            " gasto" +
            ((value.expenses || []).length === 1 ? "" : "s")
        );
    }

    function updateConnectionStatus() {
        if (!firebaseUser) return;

        if (!navigator.onLine) {
            setCloudStatus("Conta conectada. Trabalhando offline.");

            setSyncStatus("Offline — alterações salvas localmente");

            return;
        }

        setCloudStatus("Conta conectada. Sincronização automática ativa.");
    }

    function setCloudReconcilePrompt(remoteState) {
        var remoteUpdated = Number(remoteState && (remoteState.updatedAt || remoteState.lastUpdatedAt)) || Number(cloudUpdatedAt) || 0;
        var localUpdated = Number(state && (state.updatedAt || state.lastUpdatedAt)) || 0;
        function versionDate(value) { return value ? new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "horário indisponível"; }
        var remoteNewer = !localUpdated || (remoteUpdated && remoteUpdated >= localUpdated);
        var recommendation = remoteNewer ? "Recomendado: usar a versão da nuvem." : "Este aparelho possui alterações mais recentes.";
        var message = "Versões diferentes. Nuvem: " + versionDate(remoteUpdated) + " · aparelho: " + versionDate(localUpdated) + ". " + recommendation + " Continuar com a nuvem substitui as alterações locais pendentes; use Mesclar para preservar registros dos dois lados.";
        cloudReconcileText.textContent = message;
        cloudReconcile.hidden = false;
        cloudBannerText.textContent = message;
        cloudBanner.hidden = false;
        var comparison = document.getElementById("cloudComparison");
        if (comparison) {
            comparison.hidden = true;
            comparison.innerHTML = "<strong>Comparação detalhada</strong><span>Nuvem: " + escapeHtml(cloudCounts(remoteState)) + " · " + escapeHtml(versionDate(remoteUpdated)) + "</span><span>Este aparelho: " + escapeHtml(cloudCounts(state)) + " · " + escapeHtml(versionDate(localUpdated)) + "</span><small>Mesclar mantém registros exclusivos das duas versões e escolhe o registro atualizado mais recentemente quando o mesmo item existir nos dois lugares.</small>";
        }
    }

    function sortObject(value) {
        if (Array.isArray(value)) {
            return value.map(sortObject);
        }

        if (value && typeof value === "object") {
            var obj = {};

            Object.keys(value)
                .sort()
                .forEach(function (key) {
                    obj[key] = sortObject(value[key]);
                });

            return obj;
        }

        return value;
    }

    function cloudStatesEqual(left, right) {
        return (
            JSON.stringify(
                sortObject(normalizeState(JSON.parse(JSON.stringify(left))))
            ) ===
            JSON.stringify(
                sortObject(normalizeState(JSON.parse(JSON.stringify(right))))
            )
        );
    }

    function personalWorkspaceId(user) {
        return "personal-" + user.uid;
    }

    function workspaceRef(workspaceId) {
        return firebaseDb ? firebaseDb.collection("workspaces").doc(workspaceId) : null;
    }

    function workspaceMemberRef(workspaceId, userId) {
        var ref = workspaceRef(workspaceId);
        return ref ? ref.collection("members").doc(userId) : null;
    }

    function cloudDocRef() {
        var ref = firebaseUser && cloudWorkspaceId
            ? workspaceRef(cloudWorkspaceId)
            : null;
        return ref ? ref.collection("state").doc("current") : null;
    }

    /*
     * A primeira entrada de cada conta cria uma área pessoal.
     * Contas antigas têm o documento users/{uid} copiado para essa área;
     * o documento legado é preservado como uma cópia de segurança.
     */
    function isPlatformAdmin(user) {
        return !!(user && user.email && PLATFORM_ADMIN_EMAILS.indexOf(String(user.email).toLowerCase()) >= 0);
    }

    function accessRequestRef(userId) {
        return firebaseDb && userId ? firebaseDb.collection("accessRequests").doc(userId) : null;
    }

    function setAccountAccessNotice(message, pending) {
        if (!accountAccessNotice) return;
        accountAccessNotice.hidden = !message;
        accountAccessNotice.textContent = message || "";
        accountAccessNotice.classList.toggle("is-pending", !!pending);
    }

    function requestOrCheckAccountApproval(user) {
        if (!firebaseDb || !user) return Promise.resolve(false);
        if (isPlatformAdmin(user)) return Promise.resolve(true);
        var profile = firebaseDb.collection("profiles").doc(user.uid);
        // Usuários já existentes continuam ativos ao habilitar o modo de aprovação.
        return profile.get().then(function (profileSnapshot) {
            var request = accessRequestRef(user.uid);
            return request.get().then(function (snapshot) {
                var data = snapshot.exists ? snapshot.data() || {} : {};
                cloudAccountSettings = snapshot.exists ? data : null;
                if (profileSnapshot.exists && data.status !== "suspended") return true;
                if (data.status === "approved") return true;
                if (data.status === "rejected") {
                    setAccountAccessNotice("Seu cadastro não foi aprovado. Fale com a administração para solicitar uma revisão.", true);
                    return false;
                }
                if (snapshot.exists) {
                    setAccountAccessNotice("Cadastro recebido. Sua conta está aguardando aprovação para criar a área de trabalho.", true);
                    return false;
                }
                return request.set({
                    uid: user.uid,
                    email: user.email || "",
                    displayName: user.displayName || "",
                    status: "pending",
                    plan: "trial",
                    limits: defaultPlatformLimits("trial"),
                    createdAt: Date.now(),
                    updatedAt: Date.now()
                }).then(function () {
                    setAccountAccessNotice("Cadastro recebido. Sua conta está aguardando aprovação para criar a área de trabalho.", true);
                    return false;
                });
            });
        });
    }

    function builtinPlatformPlans() {
        return [
            { id: "trial", name: "Teste", price: 0, limits: { units: 10, enterprises: 1, workspaces: 1, users: 2 }, system: true },
            { id: "starter", name: "Inicial", price: 0, limits: { units: 30, enterprises: 3, workspaces: 3, users: 5 }, system: true },
            { id: "professional", name: "Profissional", price: 0, limits: { units: 9999, enterprises: 999, workspaces: 999, users: 999 }, system: true }
        ];
    }

    function platformPlans() {
        return platformPlanCatalog.length ? platformPlanCatalog : builtinPlatformPlans();
    }

    function platformPlanFor(id) {
        return platformPlans().find(function (item) { return item.id === id; }) || builtinPlatformPlans()[0];
    }

    function platformAccountStatusLabel(status) {
        return { pending: "Aguardando aprovação", approved: "Ativa", rejected: "Recusada", suspended: "Suspensa" }[status] || "Ativa";
    }

    function subscriptionStatusLabel(status) {
        return { trial: "Em teste", active: "Assinatura ativa", overdue: "Pagamento vencido", canceled: "Assinatura cancelada" }[status] || "Em teste";
    }

    function addSubscriptionDays(days) {
        var date = new Date();
        date.setHours(12, 0, 0, 0);
        date.setDate(date.getDate() + Number(days || 0));
        return date.toISOString().slice(0, 10);
    }

    function subscriptionDueInfo(value) {
        var match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!match) return { kind: "none", days: null };
        var target = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
        var today = new Date();
        target.setHours(0, 0, 0, 0);
        today.setHours(0, 0, 0, 0);
        var days = Math.round((target.getTime() - today.getTime()) / 86400000);
        return { kind: days < 0 ? "expired" : days <= 7 ? "soon" : "ok", days: days };
    }

    function isSubscriptionLocked() {
        if (!firebaseUser || isPlatformAdmin(firebaseUser)) return false;
        var account = cloudAccountSettings || {};
        var status = String(account.subscriptionStatus || "");
        var due = subscriptionDueInfo(account.subscriptionDueDate);
        return ["overdue", "canceled"].indexOf(status) >= 0 || due.kind === "expired";
    }

    function subscriptionLockMessage() {
        var account = cloudAccountSettings || {};
        var status = String(account.subscriptionStatus || "");
        if (status === "canceled") return "Sua assinatura está cancelada. Os dados permanecem disponíveis para consulta; renove para voltar a editar.";
        if (status === "overdue") return "Há uma pendência na assinatura. Os dados estão em modo consulta até a renovação.";
        return "O período da assinatura venceu. Os dados estão em modo consulta até a renovação.";
    }

    function renderAccountHealth() {
        var health = document.getElementById("accountHealth");
        if (!health) return;
        if (!firebaseUser || !cloudAccountApproved) {
            health.hidden = true;
            return;
        }
        var mode = isSubscriptionLocked() ? "Modo consulta" : "Edição liberada";
        var lastSync = cloudLastSyncAt ? new Date(cloudLastSyncAt).toLocaleString("pt-BR") : "Ainda não concluída";
        var lastAccess = cloudSessionStartedAt ? new Date(cloudSessionStartedAt).toLocaleString("pt-BR") : "Sessão atual";
        health.hidden = false;
        health.classList.toggle("is-readonly", isSubscriptionLocked());
        health.innerHTML = '<strong>Saúde da conta</strong><span><b>' + escapeHtml(mode) + '</b> · sincronização: ' + escapeHtml(syncStatus.textContent || "Aguardando") + '</span><span>Última sincronização: ' + escapeHtml(lastSync) + ' · acesso atual: ' + escapeHtml(lastAccess) + '</span>';
    }

    function updateSubscriptionNotice() {
        if (!subscriptionNotice) return;
        var account = cloudAccountSettings || {};
        var info = subscriptionDueInfo(account.subscriptionDueDate);
        var status = account.subscriptionStatus;
        subscriptionNotice.hidden = !firebaseUser || isPlatformAdmin(firebaseUser) || (info.kind !== "expired" && info.kind !== "soon" && ["overdue", "canceled"].indexOf(status) < 0);
        if (subscriptionNotice.hidden) {
            renderAccountHealth();
            return;
        }
        var message = isSubscriptionLocked()
            ? subscriptionLockMessage()
            : info.kind === "soon"
                ? "Seu plano vence em " + info.days + " dia(s). Programe a renovação."
                : "Há uma pendência na sua assinatura. Fale com a administração.";
        subscriptionNotice.textContent = message;
        subscriptionNotice.classList.toggle("is-expired", isSubscriptionLocked());
        renderAccountHealth();
    }

    function platformPlanLabel(plan) {
        if (cloudAccountSettings && cloudAccountSettings.plan === plan && cloudAccountSettings.planName)
            return String(cloudAccountSettings.planName);
        return platformPlanFor(plan).name || "Teste";
    }

    function defaultPlatformLimits(plan) {
        var limits = platformPlanFor(plan).limits || {};
        return {
            units: Number(limits.units) || 0,
            enterprises: Number(limits.enterprises) || 0,
            workspaces: Number(limits.workspaces) || 0,
            users: Number(limits.users) || 0
        };
    }

    function loadPlatformPlans() {
        if (!firebaseDb || !isPlatformAdmin(firebaseUser)) return Promise.resolve(platformPlans());
        return firebaseDb.collection("platformPlans").get().then(function (snapshot) {
            var custom = [];
            snapshot.forEach(function (item) {
                var data = item.data() || {};
                if (!data.name || !data.limits || typeof data.limits !== "object") return;
                custom.push({
                    id: item.id, name: String(data.name).slice(0, 60),
                    price: Number(data.price) || 0,
                    limits: {
                        units: Number(data.limits.units) || 0,
                        enterprises: Number(data.limits.enterprises) || 0,
                        workspaces: Number(data.limits.workspaces) || 0,
                        users: Number(data.limits.users) || 0
                    },
                    system: data.system === true
                });
            });
            var builtins = builtinPlatformPlans();
            builtins.forEach(function (base) {
                if (!custom.some(function (plan) { return plan.id === base.id; })) custom.push(base);
            });
            platformPlanCatalog = custom.sort(function (left, right) {
                return left.name.localeCompare(right.name, "pt-BR");
            });
            return platformPlanCatalog;
        }).catch(function () {
            platformPlanCatalog = builtinPlatformPlans();
            return platformPlanCatalog;
        });
    }

    function activePlatformPlan() {
        if (isPlatformAdmin(firebaseUser)) return "professional";
        return cloudAccountSettings && typeof cloudAccountSettings.plan === "string" ? cloudAccountSettings.plan : "trial";
    }

    function activePlatformLimits() {
        var base = defaultPlatformLimits(activePlatformPlan());
        var custom = cloudAccountSettings && cloudAccountSettings.limits && typeof cloudAccountSettings.limits === "object" ? cloudAccountSettings.limits : {};
        ["units", "enterprises", "workspaces", "users"].forEach(function (key) {
            if (Number.isFinite(Number(custom[key])) && Number(custom[key]) >= 0) base[key] = Number(custom[key]);
        });
        return base;
    }

    function limitMessage(resource, used, limit) {
        var labels = { units: "unidades", enterprises: "empreendimentos", workspaces: "áreas de trabalho", users: "usuários" };
        return "Limite do plano " + platformPlanLabel(activePlatformPlan()) + " atingido: " + used + "/" + limit + " " + (labels[resource] || resource) + ". Fale com a administração para ampliar o plano.";
    }

    function canCreateWithinPlan(resource, used) {
        if (isPlatformAdmin(firebaseUser) || !firebaseUser) return true;
        var limit = activePlatformLimits()[resource];
        if (!Number.isFinite(limit) || limit >= 9999 || used < limit) return true;
        var message = limitMessage(resource, used, limit);
        setCloudError(message);
        setEnterpriseStatus(message, true);
        return false;
    }

    function renderPlanUsage() {
        var usage = document.getElementById("planUsage");
        if (!usage) return;
        if (!firebaseUser || !cloudAccountApproved) { usage.hidden = true; return; }
        var limits = activePlatformLimits(), plan = activePlatformPlan(), unitCount = state.units.length, enterpriseCount = state.empreendimentos.length;
        usage.hidden = false;
        usage.innerHTML = '<strong>Plano ' + escapeHtml(platformPlanLabel(plan)) + '</strong><span>' + unitCount + '/' + limits.units + ' unidades · ' + enterpriseCount + '/' + limits.enterprises + ' empreendimentos · carregando colaboradores...</span>';
        if (!firebaseDb || !cloudWorkspaceId) return;
        workspaceRef(cloudWorkspaceId).collection("members").get().then(function (snapshot) {
            if (!firebaseUser || usage.hidden) return;
            usage.innerHTML = '<strong>Plano ' + escapeHtml(platformPlanLabel(plan)) + '</strong><span>' + unitCount + '/' + limits.units + ' unidades · ' + enterpriseCount + '/' + limits.enterprises + ' empreendimentos · ' + snapshot.size + '/' + limits.users + ' usuários</span>';
        }).catch(function () {});
    }

    function platformAccountRef(userId) { return accessRequestRef(userId); }

    function writePlatformAudit(action, accountId, details) {
        if (!firebaseDb || !isPlatformAdmin(firebaseUser)) return Promise.resolve();
        return firebaseDb.collection("platformAudit").add({
            action: action, accountId: accountId || "", details: details || {},
            actorEmail: firebaseUser.email || "", actorId: firebaseUser.uid,
            createdAt: Date.now()
        }).catch(function () {});
    }

    function updatePlatformAccount(userId, patch, action) {
        if (!isPlatformAdmin(firebaseUser) || !platformAccountRef(userId)) return;
        return platformAccountRef(userId).set(Object.assign({ uid: userId, updatedAt: Date.now(), updatedBy: firebaseUser.uid }, patch), { merge: true })
            .then(function () {
                if (firebaseUser && userId === firebaseUser.uid) cloudAccountSettings = Object.assign({}, cloudAccountSettings || {}, patch);
                return writePlatformAudit(action || "Conta atualizada", userId, patch);
            }).then(function () {
                renderPlatformApprovals(); renderPlatformPlans(); renderPlatformAudit(); renderPlanUsage(); renderAccountHealth();
            }).catch(function (error) { setCloudError(cloudErrorMessage(error)); });
    }

    function renderPlatformPlans() {
        var list = document.getElementById("platformPlansList");
        if (!list || !isPlatformAdmin(firebaseUser)) return;
        loadPlatformPlans().then(function () {
            list.innerHTML = platformPlans().map(function (plan) {
                var limits = plan.limits || {};
                return '<article class="platform-plan-row"><div><strong>' + escapeHtml(plan.name) + '</strong><span>' + (plan.price ? money(plan.price) + '/mês · ' : '') + Number(limits.units) + ' unidades · ' + Number(limits.enterprises) + ' empreendimentos · ' + Number(limits.users) + ' usuários</span></div>' + (plan.system ? '<small>Plano base</small>' : '<button class="btn btn-danger" type="button" data-delete-plan="' + escapeHtml(plan.id) + '">Remover</button>') + '</article>';
            }).join("");
            list.querySelectorAll("[data-delete-plan]").forEach(function (button) {
                button.addEventListener("click", function () {
                    if (!window.confirm("Remover este plano? Clientes já associados manterão os limites atuais.")) return;
                    firebaseDb.collection("platformPlans").doc(button.dataset.deletePlan).delete()
                        .then(function () { return writePlatformAudit("Plano removido", "", { plan: button.dataset.deletePlan }); })
                        .then(function () { platformPlanCatalog = []; renderPlatformPlans(); renderPlatformApprovals(); });
                });
            });
        });
    }

    function savePlatformPlan() {
        var nameInput = document.getElementById("platformPlanName"), priceInput = document.getElementById("platformPlanPrice");
        var unitInput = document.getElementById("platformPlanUnits"), enterpriseInput = document.getElementById("platformPlanEnterprises"), userInput = document.getElementById("platformPlanUsers");
        if (!isPlatformAdmin(firebaseUser) || !nameInput) return;
        var name = nameInput.value.trim(), price = moneyInputValue(priceInput);
        var limits = { units: Number(unitInput.value), enterprises: Number(enterpriseInput.value), users: Number(userInput.value), workspaces: Number(enterpriseInput.value) };
        if (!name || !Number.isFinite(price) || price < 0 || Object.keys(limits).some(function (key) { return !Number.isInteger(limits[key]) || limits[key] < 1; })) {
            nameInput.setCustomValidity("Informe nome, preço e limites válidos."); nameInput.reportValidity(); return;
        }
        nameInput.setCustomValidity("");
        var id = "custom-" + name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString(36);
        firebaseDb.collection("platformPlans").doc(id).set({ name: name, price: price, limits: limits, createdAt: Date.now(), createdBy: firebaseUser.uid })
            .then(function () { return writePlatformAudit("Plano criado", "", { plan: name, price: price, limits: limits }); })
            .then(function () { [nameInput, priceInput, unitInput, enterpriseInput, userInput].forEach(function (input) { input.value = ""; }); platformPlanCatalog = []; renderPlatformPlans(); renderPlatformApprovals(); })
            .catch(function (error) { setCloudError(cloudErrorMessage(error)); });
    }

    function renderPlatformAudit() {
        var list = document.getElementById("platformAuditList");
        if (!list || !firebaseDb || !isPlatformAdmin(firebaseUser)) return;
        list.innerHTML = '<p class="settings-note">Carregando histórico...</p>';
        firebaseDb.collection("platformAudit").orderBy("createdAt", "desc").limit(30).get().then(function (snapshot) {
            var entries = [];
            snapshot.forEach(function (item) { entries.push(item.data() || {}); });
            list.innerHTML = entries.length ? entries.map(function (entry) {
                var when = entry.createdAt ? new Date(Number(entry.createdAt)).toLocaleString("pt-BR") : "data não informada";
                return '<div class="platform-audit-row"><strong>' + escapeHtml(entry.action || "Alteração") + '</strong><span>' + escapeHtml(entry.actorEmail || "Administração") + ' · ' + escapeHtml(when) + '</span></div>';
            }).join("") : '<p class="settings-note">Nenhuma operação administrativa registrada ainda.</p>';
        }).catch(function () { list.innerHTML = '<p class="settings-note">O histórico estará disponível após publicar as regras atualizadas.</p>'; });
    }

    function updatePlatformAdminTrigger() {
        var canManage = isPlatformAdmin(firebaseUser) && !!firebaseDb;
        if (platformAdminButton) platformAdminButton.hidden = !canManage;
        if (!canManage) {
            if (platformAdminBadge) platformAdminBadge.hidden = true;
            return;
        }
        if (!platformPendingUnsubscribe) subscribePlatformRequests();
    }

    function setPlatformPendingCount(pending, subscriptionAlerts) {
        if (!platformAdminBadge) return;
        pending = Number(pending) || 0;
        subscriptionAlerts = Number(subscriptionAlerts) || 0;
        var count = pending + subscriptionAlerts;
        platformAdminBadge.hidden = count < 1;
        platformAdminBadge.textContent = count > 99 ? "99+" : String(count);
        var pieces = [];
        if (pending) pieces.push(pending + " solicitação(ões)");
        if (subscriptionAlerts) pieces.push(subscriptionAlerts + " assinatura(s) para revisar");
        platformAdminButton.setAttribute("aria-label", count ? "Administração da plataforma: " + pieces.join(" e ") : "Administração da plataforma");
        platformAdminButton.title = count ? pieces.join(" · ") : "Administração da plataforma";
    }

    function subscribePlatformRequests() {
        if (!isPlatformAdmin(firebaseUser) || !firebaseDb || platformPendingUnsubscribe) return;
        platformPendingUnsubscribe = firebaseDb.collection("accessRequests").onSnapshot(function (snapshot) {
            var pending = 0, alerts = 0;
            snapshot.forEach(function (item) {
                var account = item.data() || {};
                if (account.status === "pending") pending += 1;
                var due = subscriptionDueInfo(account.subscriptionDueDate);
                if (account.status === "approved" && (due.kind === "expired" || due.kind === "soon" || account.subscriptionStatus === "overdue")) alerts += 1;
            });
            setPlatformPendingCount(pending, alerts);
            if (platformApprovalsSection && platformAdminModal && !platformAdminModal.hidden) renderPlatformApprovals();
        }, function () { setPlatformPendingCount(0, 0); });
    }

    function openPlatformAdmin() {
        if (!isPlatformAdmin(firebaseUser) || !platformAdminModal) return;
        ModalManager.open(platformAdminModal);
        renderPlatformApprovals();
        renderPlatformPlans();
        renderPlatformAudit();
    }

    function closePlatformAdmin() {
        if (platformAdminModal) ModalManager.close(platformAdminModal);
    }

    function renderPlatformApprovals() {
        if (!platformApprovalsSection || !platformApprovalsList) return;
        var canManagePlatform = isPlatformAdmin(firebaseUser);
        platformApprovalsSection.hidden = !canManagePlatform;
        if (!canManagePlatform || !firebaseDb) return;

        platformApprovalsList.innerHTML = '<p class="settings-note">Carregando contas da plataforma...</p>';

        loadPlatformPlans().then(function () { return Promise.all([
            firebaseDb.collection("profiles").get(),
            firebaseDb.collection("accessRequests").get()
        ]); }).then(function (results) {
            var profiles = {};
            var accounts = {};

            results[0].forEach(function (item) {
                profiles[item.id] = item.data() || {};
            });
            results[1].forEach(function (item) {
                accounts[item.id] = Object.assign({ id: item.id }, item.data() || {});
            });

            Object.keys(profiles).forEach(function (id) {
                if (!accounts[id]) accounts[id] = { id: id, status: "approved" };
                accounts[id].profile = profiles[id];
            });

            var list = Object.keys(accounts).map(function (id) {
                var account = accounts[id];
                var profile = account.profile || {};
                var hasRequestStatus = typeof account.status === "string";
                var status = hasRequestStatus ? account.status : "approved";
                var plan = typeof account.plan === "string" ? account.plan : "trial";
                var limits = account.limits && typeof account.limits === "object"
                    ? account.limits : defaultPlatformLimits(plan);
                return {
                    id: id,
                    email: account.email || profile.email || id,
                    displayName: account.displayName || profile.displayName || "",
                    status: status,
                    plan: plan,
                    limits: limits,
                    subscriptionStatus: typeof account.subscriptionStatus === "string" ? account.subscriptionStatus : (plan === "trial" ? "trial" : "active"),
                    subscriptionDueDate: typeof account.subscriptionDueDate === "string" ? account.subscriptionDueDate : "",
                    createdAt: Number(account.createdAt || profile.updatedAt) || 0,
                    workspaces: Array.isArray(profile.workspaceIds) ? profile.workspaceIds.length : 0
                };
            }).sort(function (left, right) {
                var priority = { pending: 0, suspended: 1, approved: 2, rejected: 3 };
                return (priority[left.status] || 9) - (priority[right.status] || 9) ||
                    right.createdAt - left.createdAt;
            });

            var filter = document.getElementById("platformSubscriptionFilter");
            var filterValue = filter ? filter.value : "all";
            if (filterValue !== "all") list = list.filter(function (item) {
                return filterValue === "pending" ? item.status === "pending" :
                    filterValue === "suspended" ? item.status === "suspended" :
                    item.subscriptionStatus === filterValue;
            });

            var active = list.filter(function (item) { return item.status === "approved"; }).length;
            var pending = list.filter(function (item) { return item.status === "pending"; }).length;
            var suspended = list.filter(function (item) { return item.status === "suspended"; }).length;
            var summary = '<div class="platform-account-metrics">' +
                '<span><strong>' + list.length + '</strong> contas</span>' +
                '<span><strong>' + active + '</strong> ativas</span>' +
                '<span><strong>' + pending + '</strong> aguardando</span>' +
                '<span><strong>' + suspended + '</strong> suspensas</span></div>';

            platformApprovalsList.innerHTML = summary + (list.length ? list.map(function (account) {
                var date = account.createdAt
                    ? new Date(account.createdAt).toLocaleDateString("pt-BR")
                    : "data não informada";
                var isPending = account.status === "pending";
                var isSuspended = account.status === "suspended";
                var primaryAction = isPending
                    ? '<button class="btn btn-primary" type="button" data-platform-activate="' + escapeHtml(account.id) + '">Aprovar</button>'
                    : isSuspended
                        ? '<button class="btn btn-primary" type="button" data-platform-activate="' + escapeHtml(account.id) + '">Reativar</button>'
                        : '<button class="btn btn-danger" type="button" data-platform-suspend="' + escapeHtml(account.id) + '">Suspender</button>';
                var dueInfo = subscriptionDueInfo(account.subscriptionDueDate);
                var dueText = dueInfo.kind === "expired" ? "Vencida" : subscriptionStatusLabel(account.subscriptionStatus);
                var dueDateText = account.subscriptionDueDate
                    ? (dueInfo.kind === "expired" ? " · em " : " · vence ") + formatDate(account.subscriptionDueDate)
                    : "";
                return '<article class="platform-account-row">' +
                    '<div class="platform-account-main"><strong>' + escapeHtml(account.displayName || account.email) + '</strong>' +
                    '<span>' + escapeHtml(account.email) + ' · desde ' + escapeHtml(date) + '</span>' +
                    '<div class="platform-account-meta"><b class="platform-status platform-status-' + escapeHtml(account.status) + '">' + escapeHtml(platformAccountStatusLabel(account.status)) + '</b>' +
                    '<b class="subscription-status subscription-' + escapeHtml(dueInfo.kind) + '">' + escapeHtml(dueText) + escapeHtml(dueDateText) + '</b>' +
                    '<span>' + account.workspaces + ' área(s)</span>' +
                    '<span>limite: ' + Number(account.limits.units || 0) + ' unidades · ' + Number(account.limits.enterprises == null ? 1 : account.limits.enterprises) + ' empreendimentos · ' + Number(account.limits.users || 0) + ' usuários</span></div></div>' +
                    '<div class="platform-account-quick-actions"><button class="btn btn-ghost" type="button" data-renew-subscription="' + escapeHtml(account.id) + '">Renovar 30 dias</button>' + primaryAction + '</div>' +
                    '<details class="platform-account-manage"><summary>Gerenciar acesso e limites</summary><div class="platform-account-actions"><label>Plano<select data-account-plan="' + escapeHtml(account.id) + '">' +
                    platformPlans().map(function (plan) {
                        return '<option value="' + escapeHtml(plan.id) + '"' + (plan.id === account.plan ? " selected" : "") + '>' + escapeHtml(plan.name) + '</option>';
                    }).join("") + '</select></label><label>Assinatura<select data-subscription-status="' + escapeHtml(account.id) + '">' +
                    ["trial", "active", "overdue", "canceled"].map(function (status) { return '<option value="' + status + '"' + (status === account.subscriptionStatus ? " selected" : "") + '>' + subscriptionStatusLabel(status) + '</option>'; }).join("") + '</select></label><label>Vence em<input type="date" data-subscription-due="' + escapeHtml(account.id) + '" value="' + escapeHtml(account.subscriptionDueDate || "") + '"></label><div class="platform-limit-editor"><strong>Limites personalizados</strong><div><label>Unidades<input type="number" min="0" data-account-limit="' + escapeHtml(account.id) + '" data-limit-key="units" value="' + Number(account.limits.units || 0) + '"></label><label>Empreendimentos<input type="number" min="0" data-account-limit="' + escapeHtml(account.id) + '" data-limit-key="enterprises" value="' + Number(account.limits.enterprises == null ? 1 : account.limits.enterprises) + '"></label><label>Usuários<input type="number" min="0" data-account-limit="' + escapeHtml(account.id) + '" data-limit-key="users" value="' + Number(account.limits.users || 0) + '"></label></div></div></div></details></article>';
            }).join("") : '<p class="settings-note">Nenhuma conta cadastrada ainda.</p>');

            platformApprovalsList.querySelectorAll("[data-platform-activate]").forEach(function (button) {
                button.addEventListener("click", function () {
                    var planSelect = Array.prototype.slice.call(platformApprovalsList.querySelectorAll("[data-account-plan]")).find(function (select) { return select.dataset.accountPlan === button.dataset.platformActivate; });
                    var plan = planSelect ? planSelect.value : "trial";
                    updatePlatformAccount(button.dataset.platformActivate, {
                        status: "approved", plan: plan, planName: platformPlanLabel(plan), limits: defaultPlatformLimits(plan),
                        subscriptionStatus: plan === "trial" ? "trial" : "active",
                        subscriptionDueDate: addSubscriptionDays(30),
                        approvedAt: Date.now(), approvedBy: firebaseUser.uid
                    }, "Conta aprovada");
                });
            });
            platformApprovalsList.querySelectorAll("[data-platform-suspend]").forEach(function (button) {
                button.addEventListener("click", function () {
                    if (!window.confirm("Suspender o acesso desta conta? Os dados serão preservados, mas a sincronização ficará bloqueada.")) return;
                    updatePlatformAccount(button.dataset.platformSuspend, { status: "suspended", suspendedAt: Date.now(), suspendedBy: firebaseUser.uid }, "Acesso suspenso");
                });
            });
            platformApprovalsList.querySelectorAll("[data-account-plan]").forEach(function (select) {
                select.addEventListener("change", function () {
                    var plan = select.value;
                    updatePlatformAccount(select.dataset.accountPlan, { plan: plan, planName: platformPlanLabel(plan), limits: defaultPlatformLimits(plan) }, "Plano alterado");
                });
            });
            platformApprovalsList.querySelectorAll("[data-renew-subscription]").forEach(function (button) {
                button.addEventListener("click", function () {
                    var accountId = button.dataset.renewSubscription;
                    var due = addSubscriptionDays(30);
                    updatePlatformAccount(accountId, { subscriptionStatus: "active", subscriptionDueDate: due }, "Assinatura renovada por 30 dias");
                });
            });
            platformApprovalsList.querySelectorAll("[data-subscription-status], [data-subscription-due]").forEach(function (input) {
                input.addEventListener("change", function () {
                    var accountId = input.dataset.subscriptionStatus || input.dataset.subscriptionDue;
                    var statusField = platformApprovalsList.querySelector('[data-subscription-status="' + accountId + '"]');
                    var dueField = platformApprovalsList.querySelector('[data-subscription-due="' + accountId + '"]');
                    updatePlatformAccount(accountId, {
                        subscriptionStatus: statusField ? statusField.value : "trial",
                        subscriptionDueDate: dueField ? dueField.value : ""
                    }, "Assinatura atualizada");
                });
            });
            platformApprovalsList.querySelectorAll("[data-account-limit]").forEach(function (input) {
                input.addEventListener("change", function () {
                    var accountId = input.dataset.accountLimit;
                    var limits = {};
                    Array.prototype.slice.call(platformApprovalsList.querySelectorAll("[data-account-limit]"))
                        .filter(function (field) { return field.dataset.accountLimit === accountId; })
                        .forEach(function (field) {
                            var value = Number(field.value);
                            if (Number.isInteger(value) && value >= 0) limits[field.dataset.limitKey] = value;
                        });
                    if (Object.keys(limits).length !== 3) return;
                    updatePlatformAccount(accountId, { limits: limits }, "Limites personalizados");
                });
            });
        }).catch(function (error) {
            platformApprovalsList.innerHTML = '<p class="cloud-error">Não foi possível carregar as contas da plataforma.</p>';
            setCloudError(cloudErrorMessage(error));
        });
    }

    function ensurePersonalWorkspace(user) {
        if (!firebaseDb || !user) return Promise.reject(new Error("Nuvem indisponível"));

        var workspaceId = personalWorkspaceId(user);
        var workspace = workspaceRef(workspaceId);
        var profile = firebaseDb.collection("profiles").doc(user.uid);
        var member = workspaceMemberRef(workspaceId, user.uid);
        var legacy = firebaseDb.collection("users").doc(user.uid);
        var now = Date.now();

        cloudWorkspaceReady = false;
        cloudWorkspaceId = null;

        /*
         * Criação em etapas: cada operação tem uma permissão simples e
         * recupera uma inicialização anterior que tenha ficado incompleta.
         */
        return workspace.set({
            name: "Meus imóveis",
            ownerId: user.uid,
            type: "personal",
            createdAt: now,
            updatedAt: now
        }, { merge: true })
        .catch(function (error) {
            error.workspaceStep = "criar a área pessoal";
            throw error;
        })
        .then(function () {
            return member.set({
                role: "owner",
                email: user.email || "",
                displayName: user.displayName || "",
                joinedAt: now
            }, { merge: true });
        })
        .catch(function (error) {
            error.workspaceStep = error.workspaceStep || "criar o proprietário da área";
            throw error;
        })
        .then(function () {
            return profile.set({
                email: user.email || "",
                displayName: user.displayName || "",
                personalWorkspaceId: workspaceId,
                workspaceIds: firebase.firestore.FieldValue.arrayUnion(workspaceId),
                updatedAt: now
            }, { merge: true });
        })
        .catch(function (error) {
            error.workspaceStep = error.workspaceStep || "atualizar o perfil da conta";
            throw error;
        })
        .then(function () {
            return legacy.get();
        })
        .then(function (legacySnapshot) {
            var data = legacySnapshot.exists ? legacySnapshot.data() || {} : {};
            if (!data.payload) return null;
            return cloudDocRefFor(workspace).set({
                payload: data.payload,
                updatedAt: Number(data.updatedAt) || now,
                migratedFrom: "users/" + user.uid,
                migratedAt: now
            }, { merge: true });
        })
        .catch(function (error) {
            error.workspaceStep = error.workspaceStep || "migrar os dados existentes";
            throw error;
        })
        .then(function () {
            if (firebaseUser && firebaseUser.uid === user.uid) {
                cloudWorkspaceId = workspaceId;
                cloudWorkspaceReady = true;
            }
            return workspaceId;
        });
    }

    function cloudDocRefFor(workspace) {
        return workspace.collection("state").doc("current");
    }

    function workspaceRoleLabel(role) {
        return {
            owner: "Proprietário",
            admin: "Administrador",
            operator: "Operador",
            billing: "Cobrança",
            finance: "Financeiro",
            viewer: "Consulta"
        }[role] || "Sem permissão";
    }

    function workspaceRoleCapabilities(role) {
        return {
            owner: ["Acesso total", "Gerencia área, equipe e permissões", "Pode remover colaboradores"],
            admin: ["Opera todos os dados", "Gerencia equipe e permissões", "Não altera o proprietário"],
            operator: ["Unidades, contratos, cobranças e pagamentos", "Gastos e relatórios", "Não gerencia equipe"],
            billing: ["Registra cobranças e baixas de pagamento", "Não edita gastos, contratos ou equipe", "Consulta dados financeiros"],
            finance: ["Registra pagamentos e gastos", "Consulta unidades e contratos", "Não encerra nem altera contratos"],
            viewer: ["Consulta unidades e relatórios", "Não altera dados", "Não gerencia equipe"]
        }[role] || [];
    }

    function workspaceRoleDescription(role) {
        return workspaceRoleCapabilities(role).join(" · ");
    }

    function canManageWorkspace() {
        return cloudWorkspaceRole === "owner" || cloudWorkspaceRole === "admin";
    }

    function hasWorkspacePermission(capability) {
        if (isSubscriptionLocked()) return false;
        // Enquanto estiver no modo local, o proprietário do dispositivo mantém
        // controle total. Na nuvem, o perfil é a fonte de verdade.
        if (!firebaseUser || !cloudWorkspaceRole || isPlatformAdmin(firebaseUser)) return true;
        var permissions = {
            manageContracts: ["owner", "admin", "operator"],
            manageExpenses: ["owner", "admin", "operator", "finance"],
            managePayments: ["owner", "admin", "operator", "billing", "finance"],
            manageCollections: ["owner", "admin", "operator", "billing"],
            manageSettings: ["owner", "admin", "operator"]
        };
        return (permissions[capability] || []).indexOf(cloudWorkspaceRole) >= 0;
    }

    function workspacePermissionMessage(capability) {
        return {
            manageContracts: "Seu perfil permite consultar contratos, mas não criar, alterar ou encerrar contratos.",
            manageExpenses: "Seu perfil não tem permissão para alterar gastos.",
            managePayments: "Seu perfil não tem permissão para registrar ou ajustar pagamentos.",
            manageCollections: "Seu perfil não tem permissão para registrar cobranças.",
            manageSettings: "Seu perfil não tem permissão para alterar as configurações da área."
        }[capability] || "Seu perfil não tem permissão para realizar esta ação.";
    }

    function requireWorkspacePermission(capability) {
        if (hasWorkspacePermission(capability)) return true;
        setCloudError(workspacePermissionMessage(capability));
        return false;
    }

    function canWriteWorkspace() {
        return hasWorkspacePermission("manageContracts") ||
            hasWorkspacePermission("manageExpenses") ||
            hasWorkspacePermission("managePayments") ||
            hasWorkspacePermission("manageCollections");
    }

    function renderRolePermissions() {
        var controls = [
            ["addUnit", "manageContracts"],
            ["mobileAddUnit", "manageContracts"],
            ["addExpense", "manageExpenses"],
            ["saveUnit", "manageContracts"],
            ["deleteUnit", "manageContracts"],
            ["archiveContract", "manageContracts"],
            ["startNewContract", "manageContracts"],
            ["saveExpense", "manageExpenses"],
            ["deleteExpense", "manageExpenses"],
            ["savePaymentAdjust", "managePayments"],
            ["saveCharge", "manageCollections"],
            ["saveChargeAndOpenWhatsapp", "manageCollections"]
        ];
        controls.forEach(function (item) {
            var button = document.getElementById(item[0]);
            if (button) button.disabled = !hasWorkspacePermission(item[1]);
        });
        document.querySelectorAll("[data-charge-unit]").forEach(function (button) {
            button.disabled = !hasWorkspacePermission("manageCollections");
        });
        document.querySelectorAll(".expense-edit").forEach(function (button) {
            button.disabled = !hasWorkspacePermission("manageExpenses");
        });
    }

    function workspaceSelectElement() {
        return document.getElementById("workspaceSelect");
    }

    function workspaceSectionElement() {
        return document.getElementById("workspaceSection");
    }

    function renderWorkspaceControls() {
        var section = workspaceSectionElement();
        var selector = workspaceSelectElement();
        var role = document.getElementById("workspaceRole");
        var membersSection = document.getElementById("workspaceMembersSection");
        if (!section || !selector || !role || !membersSection) return;

        section.hidden = !firebaseUser || !cloudAccountApproved;
        membersSection.hidden = !firebaseUser || !cloudAccountApproved || !canManageWorkspace();
        if (!firebaseUser || !cloudAccountApproved) return;

        selector.innerHTML = cloudWorkspaces.map(function (workspace) {
            return '<option value="' + escapeHtml(workspace.id) + '">' +
                escapeHtml(workspace.name || "Área de trabalho") + '</option>';
        }).join("");
        selector.value = cloudWorkspaceId || "";
        role.textContent = "Sua permissão: " + workspaceRoleLabel(cloudWorkspaceRole) +
            (isSubscriptionLocked() ? " · assinatura em modo consulta" : "");

        if (canManageWorkspace()) renderWorkspaceMembers();
        renderPlanUsage();
        renderPlatformApprovals();
    }

    function loadWorkspaceList() {
        if (!firebaseDb || !firebaseUser) return Promise.resolve([]);

        var profile = firebaseDb.collection("profiles").doc(firebaseUser.uid);
        var personalId = personalWorkspaceId(firebaseUser);
        return profile.get().then(function (snapshot) {
            var profileData = snapshot.exists ? snapshot.data() || {} : {};
            var ids = Array.isArray(profileData.workspaceIds)
                ? profileData.workspaceIds.filter(function (id) { return typeof id === "string" && id; })
                : [];
            if (ids.indexOf(personalId) < 0) ids.unshift(personalId);

            return Promise.all(ids.map(function (id) {
                return workspaceRef(id).get().then(function (workspaceSnapshot) {
                    if (!workspaceSnapshot.exists) return null;
                    var data = workspaceSnapshot.data() || {};
                    return { id: id, name: typeof data.name === "string" ? data.name : "Área de trabalho" };
                }).catch(function () { return null; });
            }));
        }).then(function (workspaces) {
            cloudWorkspaces = workspaces.filter(Boolean);
            var rememberedWorkspace = localStorage.getItem(
                WORKSPACE_SELECTION_KEY + "-" + firebaseUser.uid
            );
            if (
                rememberedWorkspace &&
                cloudWorkspaces.some(function (item) { return item.id === rememberedWorkspace; }) &&
                (!cloudWorkspaceId || cloudWorkspaceId === personalId)
            ) {
                cloudWorkspaceId = rememberedWorkspace;
            } else if (!cloudWorkspaces.some(function (item) { return item.id === cloudWorkspaceId; })) {
                cloudWorkspaceId = cloudWorkspaces.length ? cloudWorkspaces[0].id : null;
            }
            if (!cloudWorkspaceId) {
                cloudWorkspaceRole = null;
                renderWorkspaceControls();
                return cloudWorkspaces;
            }
            return workspaceMemberRef(cloudWorkspaceId, firebaseUser.uid).get().then(function (memberSnapshot) {
                var member = memberSnapshot.exists ? memberSnapshot.data() || {} : {};
                cloudWorkspaceRole = member.role || null;
                renderWorkspaceControls();
                return cloudWorkspaces;
            });
        });
    }

    function saveWorkspaceSelection() {
        if (!firebaseUser || !cloudWorkspaceId) return;
        localStorage.setItem(WORKSPACE_SELECTION_KEY + "-" + firebaseUser.uid, cloudWorkspaceId);
    }

    function updateWorkspaceRole() {
        if (!firebaseUser || !cloudWorkspaceId) return Promise.resolve(null);
        return workspaceMemberRef(cloudWorkspaceId, firebaseUser.uid).get().then(function (snapshot) {
            var member = snapshot.exists ? snapshot.data() || {} : {};
            cloudWorkspaceRole = member.role || null;
            renderWorkspaceControls();
            return cloudWorkspaceRole;
        });
    }



    function newInviteToken() {
        if (window.crypto && window.crypto.getRandomValues) {
            var bytes = new Uint8Array(24);
            window.crypto.getRandomValues(bytes);
            return Array.prototype.map.call(bytes, function (byte) {
                return byte.toString(16).padStart(2, "0");
            }).join("");
        }
        return Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    }

    function inviteUrl(workspaceId, token) {
        var url = new URL(window.location.href);
        url.searchParams.set("workspace", workspaceId);
        url.searchParams.set("invite", token);
        return url.toString();
    }

    function inviteEmailValue() {
        var input = document.getElementById("workspaceInviteEmail");
        return input ? String(input.value || "").trim().toLowerCase() : "";
    }

    function inviteExpiresLabel(value) {
        var date = value && typeof value.toDate === "function" ? value.toDate() : null;
        return date ? date.toLocaleDateString("pt-BR") : "data não informada";
    }

    function inviteEmailLink(invite) {
        var subject = "Convite para acessar o Controle de Aluguéis";
        var body = "Olá!\n\nVocê foi convidado(a) para acessar uma área no Controle de Aluguéis como " +
            workspaceRoleLabel(invite.role) + ".\n\nUse este link para entrar ou criar sua conta com este mesmo e-mail:\n" +
            invite.link + "\n\nO convite é válido até " + inviteExpiresLabel(invite.expiresAt) +
            ".\n\nPor segurança, o link só funciona para " + invite.email + ".";
        return "mailto:" + encodeURIComponent(invite.email) + "?subject=" +
            encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
    }

    function copyInviteLink(link, result) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(link).then(function () {
                if (result) result.textContent = "Link copiado.";
            }).catch(function () { window.prompt("Copie este link:", link); });
        } else {
            window.prompt("Copie este link:", link);
        }
    }

    function createWorkspaceInvite() {
        if (!firebaseDb || !firebaseUser || !cloudWorkspaceId || !canManageWorkspace()) return;
        var roleInput = document.getElementById("workspaceInviteRole");
        var result = document.getElementById("workspaceInviteResult");
        var role = roleInput ? roleInput.value : "operator";
        var email = inviteEmailValue();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            if (result) {
                result.hidden = false;
                result.textContent = "Informe o e-mail da pessoa que receberá o convite.";
            }
            document.getElementById("workspaceInviteEmail").focus();
            return;
        }
        if (["admin", "operator", "billing", "finance", "viewer"].indexOf(role) < 0) return;

        Promise.all([
            workspaceRef(cloudWorkspaceId).collection("members").get(),
            workspaceRef(cloudWorkspaceId).collection("invites").where("status", "==", "pending").get()
        ]).then(function (snapshots) {
            var committedMembers = snapshots[0].size;
            var pendingInvites = snapshots[1].size;
            if (!canCreateWithinPlan("users", committedMembers + pendingInvites)) return null;
            var token = newInviteToken();
            var expiresAt = firebase.firestore.Timestamp.fromDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
            var link = inviteUrl(cloudWorkspaceId, token);
            var invite = {
                role: role,
                email: email,
                status: "pending",
                createdAt: Date.now(),
                expiresAt: expiresAt,
                createdBy: firebaseUser.uid,
                lastSentAt: Date.now()
            };
            return workspaceRef(cloudWorkspaceId).collection("invites").doc(token).set(invite).then(function () {
                if (!result) return;
                result.hidden = false;
                result.innerHTML = 'Convite preparado para <strong>' + escapeHtml(email) +
                    '</strong>, válido por 7 dias. <button class="btn btn-ghost" type="button" data-email-invite>Abrir e-mail</button> <button class="btn btn-ghost" type="button" data-copy-invite>Copiar link</button>';
                var emailButton = result.querySelector("[data-email-invite]");
                var copyButton = result.querySelector("[data-copy-invite]");
                if (emailButton) emailButton.addEventListener("click", function () {
                    window.location.href = inviteEmailLink(Object.assign({ link: link }, invite));
                });
                if (copyButton) copyButton.addEventListener("click", function () { copyInviteLink(link, result); });
                renderWorkspaceMembers();
                renderPlanUsage();
            });
        }).catch(function (error) {
            setCloudError(cloudErrorMessage(error));
        });
    }

    function renderWorkspaceMembers() {
        var list = document.getElementById("workspaceMembersList");
        var overview = document.getElementById("workspacePermissions");
        if (!list || !canManageWorkspace() || !cloudWorkspaceId) return;
        list.innerHTML = '<p class="settings-note">Carregando colaboradores...</p>';
        Promise.all([
            workspaceRef(cloudWorkspaceId).collection("members").get(),
            workspaceRef(cloudWorkspaceId).collection("invites").get()
        ]).then(function (snapshots) {
            var snapshot = snapshots[0];
            var inviteSnapshot = snapshots[1];
            var members = [];
            snapshot.forEach(function (item) {
                var member = item.data() || {};
                members.push({ id: item.id, email: member.email || item.id, role: member.role || "viewer", displayName: member.displayName || "" });
            });
            var order = ["owner", "admin", "operator", "billing", "finance", "viewer"];
            members.sort(function (left, right) {
                return order.indexOf(left.role) - order.indexOf(right.role) || left.email.localeCompare(right.email);
            });
            if (overview) {
                overview.innerHTML = '<div class="workspace-access-heading"><h4>Perfis e funcionalidades</h4><p>Veja quem tem cada perfil e qual é o escopo de acesso correspondente.</p></div>' +
                    '<div class="workspace-role-matrix">' + order.map(function (role) {
                        var assigned = members.filter(function (member) { return member.role === role; });
                        var capabilities = workspaceRoleCapabilities(role);
                        return '<article class="workspace-role-card"><div><strong>' + escapeHtml(workspaceRoleLabel(role)) + '</strong><span>' + assigned.length + ' ' + (assigned.length === 1 ? 'usuário' : 'usuários') + '</span></div><ul>' + capabilities.map(function (item) { return '<li>' + escapeHtml(item) + '</li>'; }).join("") + '</ul></article>';
                    }).join("") + '</div>';
            }
            list.innerHTML = '<h4 class="workspace-members-heading">Usuários desta área (' + members.length + ')</h4>' + (members.length ? members.map(function (member) {
                var removable = member.role !== "owner";
                return '<div class="workspace-member-row"><div><strong>' + escapeHtml(member.displayName || member.email) + '</strong><span>' + escapeHtml(member.email) + ' · ' + escapeHtml(workspaceRoleLabel(member.role)) + '</span><small>' + escapeHtml(workspaceRoleDescription(member.role)) + '</small></div>' + (removable ? '<div class="workspace-member-actions"><select data-member-role="' + escapeHtml(member.id) + '">' + ["admin","operator","billing","finance","viewer"].map(function(role){return '<option value="'+role+'"'+(member.role===role?' selected':'')+'>'+workspaceRoleLabel(role)+'</option>';}).join("") + '</select><button class="btn btn-danger" type="button" data-remove-member="' + escapeHtml(member.id) + '">Remover</button></div>' : '<span class="workspace-owner">Proprietário</span>') + '</div>';
            }).join("") : '<p class="settings-note">Nenhum colaborador cadastrado.</p>');
            list.querySelectorAll("[data-member-role]").forEach(function (select) {
                select.addEventListener("change", function () {
                    workspaceMemberRef(cloudWorkspaceId, select.dataset.memberRole).set({ role: select.value }, { merge: true })
                        .then(renderWorkspaceMembers)
                        .catch(function(error){ setCloudError(cloudErrorMessage(error)); });
                });
            });
            list.querySelectorAll("[data-remove-member]").forEach(function (button) {
                button.addEventListener("click", function () {
                    if (!window.confirm("Remover o acesso deste colaborador?")) return;
                    workspaceMemberRef(cloudWorkspaceId, button.dataset.removeMember).delete()
                        .then(renderWorkspaceMembers)
                        .catch(function (error) { setCloudError(cloudErrorMessage(error)); });
                });
            });

            var invites = [];
            inviteSnapshot.forEach(function (item) {
                var invite = item.data() || {};
                invite.id = item.id;
                invites.push(invite);
            });
            invites.sort(function (left, right) { return Number(right.createdAt) - Number(left.createdAt); });
            var inviteMarkup = invites.length ? '<h4 class="workspace-members-heading">Convites</h4>' +
                invites.map(function (invite) {
                    var expired = !invite.expiresAt || invite.expiresAt.toDate() <= new Date();
                    var status = invite.status === "pending" && expired ? "expirado" : (invite.status || "pendente");
                    var isPending = status === "pending";
                    var inviteLink = inviteUrl(cloudWorkspaceId, invite.id);
                    return '<div class="workspace-invite-row"><div><strong>' + escapeHtml(invite.email || "E-mail não informado") + '</strong><span>' +
                        escapeHtml(workspaceRoleLabel(invite.role || "viewer")) + ' · ' + escapeHtml(status.charAt(0).toUpperCase() + status.slice(1)) +
                        '</span><small>' + (isPending ? 'Válido até ' + inviteExpiresLabel(invite.expiresAt) : 'Criado em ' + new Date(Number(invite.createdAt) || Date.now()).toLocaleDateString("pt-BR")) +
                        '</small></div>' + (isPending ? '<div class="workspace-member-actions"><button class="btn btn-ghost" type="button" data-email-invite="' + escapeHtml(invite.id) + '">Reenviar</button><button class="btn btn-danger" type="button" data-revoke-invite="' + escapeHtml(invite.id) + '">Revogar</button></div>' : '') + '</div>';
                }).join("") : "";
            list.insertAdjacentHTML("beforeend", inviteMarkup);
            list.querySelectorAll("[data-email-invite]").forEach(function (button) {
                button.addEventListener("click", function () {
                    var invite = invites.find(function (item) { return item.id === button.dataset.emailInvite; });
                    if (!invite) return;
                    var expiresAt = firebase.firestore.Timestamp.fromDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
                    workspaceRef(cloudWorkspaceId).collection("invites").doc(invite.id).update({
                        expiresAt: expiresAt,
                        lastSentAt: Date.now()
                    }).then(function () {
                        invite.expiresAt = expiresAt;
                        invite.link = inviteUrl(cloudWorkspaceId, invite.id);
                        window.location.href = inviteEmailLink(invite);
                        renderWorkspaceMembers();
                    }).catch(function (error) { setCloudError(cloudErrorMessage(error)); });
                });
            });
            list.querySelectorAll("[data-revoke-invite]").forEach(function (button) {
                button.addEventListener("click", function () {
                    if (!window.confirm("Revogar este convite? O link deixará de funcionar imediatamente.")) return;
                    workspaceRef(cloudWorkspaceId).collection("invites").doc(button.dataset.revokeInvite).update({
                        status: "revoked",
                        revokedAt: Date.now(),
                        revokedBy: firebaseUser.uid
                    }).then(renderWorkspaceMembers)
                        .catch(function (error) { setCloudError(cloudErrorMessage(error)); });
                });
            });
        }).catch(function (error) {
            list.innerHTML = '<p class="cloud-error">Não foi possível carregar os colaboradores.</p>';
            if (overview) overview.innerHTML = "";
            setCloudError(cloudErrorMessage(error));
        });
    }

    function pendingInviteFromUrl(user) {
        if (!firebaseDb || !user) return Promise.resolve(null);
        var params = new URLSearchParams(window.location.search);
        var workspaceId = params.get("workspace");
        var token = params.get("invite");
        if (!workspaceId || !token || !/^[a-zA-Z0-9_-]{20,}$/.test(token)) return Promise.resolve(null);
        return workspaceRef(workspaceId).collection("invites").doc(token).get().then(function (snapshot) {
            if (!snapshot.exists) throw new Error("Convite não encontrado.");
            var data = snapshot.data() || {};
            if (String(data.email || "").toLowerCase() !== String(user.email || "").toLowerCase()) {
                throw new Error("Este convite foi enviado para outro e-mail.");
            }
            return { workspaceId: workspaceId, token: token };
        });
    }

    function acceptInviteFromUrl() {
        if (!firebaseDb || !firebaseUser) return Promise.resolve(null);
        var params = new URLSearchParams(window.location.search);
        var workspaceId = params.get("workspace");
        var token = params.get("invite");
        if (!workspaceId || !token || !/^[a-zA-Z0-9_-]{20,}$/.test(token)) return Promise.resolve(null);

        var invite = workspaceRef(workspaceId).collection("invites").doc(token);
        var profile = firebaseDb.collection("profiles").doc(firebaseUser.uid);
        return Promise.all([invite.get(), profile.get()]).then(function (snapshots) {
            var snapshot = snapshots[0];
            var profileSnapshot = snapshots[1];
            if (!snapshot.exists) throw new Error("Convite não encontrado.");
            var data = snapshot.data() || {};
            var role = data.role;
            var invitedEmail = String(data.email || "").toLowerCase();
            var currentEmail = String(firebaseUser.email || "").toLowerCase();
            var expired = !data.expiresAt || data.expiresAt.toDate() <= new Date();
            if (invitedEmail !== currentEmail) throw new Error("Entre com o mesmo e-mail que recebeu o convite.");
            if (data.status !== "pending" || expired || ["admin", "operator", "billing", "finance", "viewer"].indexOf(role) < 0) {
                throw new Error("Este convite expirou, foi revogado ou já foi utilizado.");
            }

            var batch = firebaseDb.batch();
            var profilePayload = profileSnapshot.exists ? {
                email: firebaseUser.email || "",
                displayName: firebaseUser.displayName || "",
                workspaceIds: firebase.firestore.FieldValue.arrayUnion(workspaceId),
                updatedAt: Date.now()
            } : {
                email: firebaseUser.email || "",
                displayName: firebaseUser.displayName || "",
                workspaceIds: [workspaceId],
                invitedOnly: true,
                acceptedWorkspaceId: workspaceId,
                acceptedInviteId: token,
                updatedAt: Date.now()
            };
            batch.set(profile, profilePayload, { merge: true });
            batch.set(workspaceMemberRef(workspaceId, firebaseUser.uid), {
                role: role,
                email: firebaseUser.email || "",
                displayName: firebaseUser.displayName || "",
                inviteId: token,
                joinedAt: Date.now()
            });
            batch.update(invite, {
                status: "accepted",
                acceptedBy: firebaseUser.uid,
                acceptedAt: Date.now()
            });
            return batch.commit().then(function () { return workspaceId; });
        }).then(function (acceptedWorkspaceId) {
            params.delete("workspace");
            params.delete("invite");
            var url = window.location.pathname + (params.toString() ? "?" + params.toString() : "") + window.location.hash;
            window.history.replaceState({}, "", url);
            return acceptedWorkspaceId;
        });
    }

    function bindWorkspaceControls() {
        if (workspaceUiBound) return;
        workspaceUiBound = true;
        var selector = workspaceSelectElement();
        var inviteButton = document.getElementById("createWorkspaceInvite");
        if (selector) selector.addEventListener("change", function () {
            activateWorkspace(selector.value).catch(function (error) {
                setCloudError(cloudErrorMessage(error));
                renderWorkspaceControls();
            });
        });
        if (inviteButton) inviteButton.addEventListener("click", createWorkspaceInvite);
    }

    function scheduleCloudWrite() {
        if (!firebaseUser || !firebaseDb || cloudApplyingRemote) return;

        cloudHasPendingWrite = true;
        cloudWriteRevision += 1;
        updateConnectionStatus();

        if (!navigator.onLine) {
            setSyncStatus("Offline — alterações salvas localmente");
            return;
        }

        if (cloudWriteInFlight) {
            cloudWriteQueued = true;
            return;
        }

        clearTimeout(cloudWriteTimer);
        cloudWriteTimer = setTimeout(writeCloudState, 800);
    }




    function finishCloudReconciliation() {
        cloudReconcile.hidden = true;
        cloudBanner.hidden = true;
        cloudPendingRemote = null;
        subscribeCloud();
    }


    function mergeStateVersions(remoteValue, localValue) {
        var remote = normalizeState(JSON.parse(JSON.stringify(remoteValue || {})));
        var local = normalizeState(JSON.parse(JSON.stringify(localValue || {})));
        var merged = Object.assign({}, remote);
        Object.keys(local).forEach(function (key) {
            if (!Array.isArray(local[key])) { if (key !== "lastUpdatedAt" && local[key] !== undefined) merged[key] = local[key]; return; }
            var byId = {};
            (remote[key] || []).forEach(function (item) { byId[String(item.id || JSON.stringify(item))] = item; });
            local[key].forEach(function (item) {
                var id = String(item.id || JSON.stringify(item));
                var current = byId[id];
                if (!current || Number(item.updatedAt || item.lastUpdatedAt || 0) > Number(current.updatedAt || current.lastUpdatedAt || 0)) byId[id] = item;
            });
            merged[key] = Object.keys(byId).map(function (id) { return byId[id]; });
        });
        merged.lastUpdatedAt = Date.now();
        return normalizeState(merged);
    }

    function mergeCloudData() {
        if (!cloudPendingRemote) return;
        var remoteForMerge = cloudPendingRemote;
        state = mergeStateVersions(remoteForMerge, state);
        expenseCategories = state.expenseCategories;

        // A gravação da mesclagem deve partir exatamente da versão remota
        // apresentada ao usuário. Caso contrário, o controle de concorrência
        // interpreta a própria mesclagem como um novo conflito.
        cloudGranularBaseline = granularSnapshot(remoteForMerge);
        cloudPendingRemote = null;
        cloudReconcile.hidden = true;
        cloudBanner.hidden = true;
        saveState();
        render();
        notifyUser("Dados mesclados. Salvando na nuvem…", "saving");
    }

    function chooseCloudData() {
        if (!cloudPendingRemote) return;

        // A escolha pela nuvem descarta somente a alteração local pendente.
        clearTimeout(cloudWriteTimer);
        cloudWriteQueued = false;
        cloudHasPendingWrite = false;

        applyRemoteState(cloudPendingRemote);

        finishCloudReconciliation();

        setSyncStatus("Sincronizado");
    }

    function chooseLocalData() {
        // Esta é uma decisão explícita: a versão deste aparelho deve subir agora,
        // sem depender do agendamento automático que originou o conflito.
        if (!firebaseUser || !firebaseDb || !cloudWorkspaceId || !navigator.onLine) {
            setCloudError("Não foi possível subir os dados agora. Verifique a conexão e tente novamente.");
            setSyncStatus("Não sincronizado — salvo localmente");
            return Promise.resolve(false);
        }
        var localState = state;
        return readGranularState().then(function (remote) {
            cloudGranularBaseline = remote
                ? granularSnapshot(remote)
                : { meta: null, units: {}, expenses: {}, contracts: {} };
            state = localState;
            expenseCategories = state.expenseCategories;
            cloudUpdatedAt = Date.now();
            clearTimeout(cloudWriteTimer);
            cloudWriteQueued = false;
            cloudHasPendingWrite = true;
            setSyncStatus("Enviando dados deste aparelho…");
            showSaveFeedback("Enviando para a nuvem…", "saving");
            return writeGranularState(true).then(function () {
                cloudHasPendingWrite = false;
                cloudPendingRemote = null;
                cloudReconcile.hidden = true;
                cloudBanner.hidden = true;
                subscribeCloud();
                setCloudStatus("Conta conectada. Sincronização automática ativa.");
                setSyncStatus("Sincronizado");
                showSaveFeedback("Dados deste aparelho enviados para a nuvem.", "success");
                notifyUser("Dados enviados para a nuvem.", "success");
                return true;
            });
        }).catch(function (error) {
            setCloudError(cloudErrorMessage(error));
            cloudHasPendingWrite = true;
            setSyncStatus("Não sincronizado — salvo localmente");
            if (cloudPendingRemote) setCloudReconcilePrompt(cloudPendingRemote);
            showSaveFeedback("Não foi possível enviar. Tente novamente.", "error");
            return false;
        });
    }

    function updateCloudUi() {
        var signedIn = !!firebaseUser;

        cloudSignedOut.hidden = signedIn;

        cloudSignedIn.hidden = !signedIn;

        cloudUserEmail.textContent = signedIn ? firebaseUser.email || "" : "";
        if (cloudVerification) {
            var needsVerification = signedIn && firebaseUser.providerData.some(function (provider) {
                return provider.providerId === "password";
            }) && !firebaseUser.emailVerified;
            cloudVerification.hidden = !needsVerification;
            cloudVerification.textContent = needsVerification
                ? "Confirme seu e-mail para reforçar a segurança da conta."
                : "";
            cloudResendVerification.hidden = !needsVerification;
        }

        if (!signedIn) {
            setSyncStatus("Sincronização desativada");
            cloudReconcile.hidden = true;
        }
        updatePlatformAdminTrigger();
    }

    function prepareWorkspaceAccess(user) {
        return pendingInviteFromUrl(user).then(function (inviteContext) {
            if (inviteContext) {
                // Colaboradores convidados não precisam de uma assinatura própria:
                // o acesso é limitado à área para a qual foram convidados.
                cloudAccountApproved = true;
                updateCloudUi();
                renderWorkspaceControls();
                setAccountAccessNotice("Convite identificado. Vinculando você à área de trabalho...");
                return acceptInviteFromUrl().then(function (workspaceId) {
                    return loadWorkspaceList().then(function () { return workspaceId; });
                });
            }

            return requestOrCheckAccountApproval(user)
                .catch(function (error) {
                    error.workspaceStep = error.workspaceStep || "verificar a aprovação da conta";
                    throw error;
                })
                .then(function (approved) {
                    cloudAccountApproved = approved;
                    updateCloudUi();
                    renderWorkspaceControls();
                    if (!approved) {
                        cloudAccessChecking = false;
                        cloudWorkspaceReady = false;
                        cloudWorkspaceId = null;
                        cloudWorkspaces = [];
                        cloudWorkspaceRole = null;
                        setCloudStatus("Conta conectada. Aguardando aprovação da administração.");
                        setSyncStatus("Acesso pendente");
                        setAccountGate(true, {
                            title: "Cadastro em análise",
                            message: "Seu cadastro foi recebido. Aguarde a aprovação da administração para liberar a área de trabalho.",
                            pending: true
                        });
                        renderPlatformApprovals();
                        return null;
                    }
                    setAccountAccessNotice("");
                    cloudSessionStartedAt = Date.now();
                    firebaseDb.collection("profiles").doc(user.uid).set({
                        lastAccessAt: cloudSessionStartedAt
                    }, { merge: true }).catch(function () {});
                    return ensurePersonalWorkspace(user).then(function () {
                        return loadWorkspaceList();
                    }).then(function () {
                        return acceptInviteFromUrl();
                    });
                });
        }).then(function (acceptedWorkspaceId) {
            if (acceptedWorkspaceId === null && !cloudAccountApproved) return null;
            return loadWorkspaceList().then(function () { return acceptedWorkspaceId || null; });
        });
    }

    var PWA_UPDATE_SESSION_KEY = "controle-alugueis-pwa-update-session";

    function rememberPwaUpdateSession() {
        try {
            sessionStorage.setItem(PWA_UPDATE_SESSION_KEY, JSON.stringify({
                createdAt: Date.now(),
                unlocked: appUnlocked === true,
                uid: firebaseUser ? firebaseUser.uid : ""
            }));
        } catch (error) {}
    }

    function canResumePwaUpdate(user) {
        try {
            var saved = JSON.parse(sessionStorage.getItem(PWA_UPDATE_SESSION_KEY) || "null");
            return !!saved && saved.unlocked === true && !!user && saved.uid === user.uid &&
                Date.now() - Number(saved.createdAt || 0) < 2 * 60 * 1000;
        } catch (error) {
            return false;
        }
    }

    function finishCloudAccessAfterUpdate(resumeAfterUpdate) {
        setAccountGate(false);
        if (resumeAfterUpdate) {
            sessionStorage.removeItem(PWA_UPDATE_SESSION_KEY);
            closeAuth();
            appUnlocked = true;
            revealApp();
            return;
        }
        if (appUnlocked) revealApp();
        else if (authModal.hidden) initAuth();
    }

    function handleCloudAuthState(user) {
        firebaseUser = user;
        if (user) {
            try {
                activateLocalStateForUser(user);
            } catch (storageError) {
                firebaseUser = null;
                setAccountGate(true, {
                    title: "Dados locais indisponíveis",
                    message: "Libere espaço neste aparelho e tente entrar novamente.",
                    pending: false
                });
                return;
            }
        }
        var resumeAfterUpdate = canResumePwaUpdate(user);

        setCloudError("");

        updateCloudUi();

        if (firebaseUnsubscribe) {
            firebaseUnsubscribe();

            firebaseUnsubscribe = null;
        }
        if (platformPendingUnsubscribe) {
            platformPendingUnsubscribe();
            platformPendingUnsubscribe = null;
        }

        if (user) {
            cloudAccessChecking = true;
            // A conta já autenticada vê primeiro o PIN do dispositivo.
            // A aprovação continua sendo verificada em segundo plano.
            if (lockConfig && !resumeAfterUpdate) openAuthLogin();
            setAccountGate(true, {
                title: "Verificando acesso",
                message: "Estamos preparando sua área de trabalho.",
                pending: true,
                verifying: true
            });
            setCloudStatus("Conta conectada. Verificando a liberação da conta...");
            cloudAccountApproved = false;
            setAccountAccessNotice("");
            prepareWorkspaceAccess(user)
                .then(function (acceptedWorkspaceId) {
                    if (acceptedWorkspaceId === null && !cloudAccountApproved) return;
                    if (!firebaseUser || firebaseUser.uid !== user.uid) return;
                    rememberOfflineAccess(user);
                    bindWorkspaceControls();
                    setCloudStatus("Conta conectada. Sincronização automática ativa.");
                    if (acceptedWorkspaceId) return activateWorkspace(acceptedWorkspaceId).then(function () {
                        cloudAccessChecking = false;
                        finishCloudAccessAfterUpdate(resumeAfterUpdate);
                    });
                    reconcileCloud();
                    cloudAccessChecking = false;
                    finishCloudAccessAfterUpdate(resumeAfterUpdate);
                })
                .catch(function (error) {
                    cloudAccessChecking = false;
                    cloudWorkspaceReady = false;
                    cloudWorkspaceId = null;
                    setCloudError(cloudErrorMessage(error));
                    setSyncStatus("Não sincronizado — salvo localmente");
                    setAccountGate(true, {
                        title: "Não foi possível liberar o acesso",
                        message: "Verifique sua conexão ou tente novamente em alguns instantes.",
                        pending: false
                    });
                });
        } else {
            localStorage.removeItem(OFFLINE_ACCESS_KEY);
            cloudAccessChecking = false;
            cloudAccountApproved = false;
            setAccountAccessNotice("");
            if (platformApprovalsSection) platformApprovalsSection.hidden = true;
            cloudWorkspaceId = null;
            cloudWorkspaceReady = false;
            cloudWorkspaces = [];
            cloudWorkspaceRole = null;
            renderWorkspaceControls();
            setCloudStatus(
                "Sincronização opcional com Firebase. Seus dados locais permanecem disponíveis."
            );
            setAccountGate(true, {
                title: "Acesse sua conta",
                message: "Entre ou crie sua conta para solicitar acesso à plataforma.",
                pending: false
            });
        }
    }

    function setCloudStatus(message) {
        cloudStatus.textContent = message;
    }

    function initFirebase() {
        if (isLocalPortalPreview()) {
            // The ordinary Firebase config points at production. Never initialize
            // that default app from the local portal review server.
            firebaseAuth = null;
            firebaseDb = null;
            firebaseStorage = null;
            firebaseUser = null;
            cloudAccountApproved = true;
            cloudAccessChecking = false;
            cloudWorkspaceReady = false;
            setCloudStatus("Prévia local do Portal: Firebase de produção desconectado.");
            setSyncStatus("Prévia local — dados ficam neste aparelho e no Emulator");
            return;
        }
        if (!window.firebase || !firebase.initializeApp) {
            if (canUseOfflineMode()) {
                cloudAccessChecking = false;
                cloudAccountApproved = true;
                setCloudStatus("Modo offline. Dados deste aparelho disponíveis.");
                setSyncStatus("Offline — alterações salvas neste aparelho");
                return;
            }
            setCloudStatus(
                "Nuvem indisponível neste carregamento. Conecte-se à internet para validar o acesso."
            );
            return;
        }

        try {
            if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);

            firebaseAuth = firebase.auth();

            firebaseDb = firebase.firestore();

            // O aplicativo preserva o seu estado localmente. Não habilitamos a
            // persistência legada do Firestore, que foi descontinuada pelo SDK.

            var observeCloudAuth = function () {
                firebaseAuth.onAuthStateChanged(handleCloudAuthState);
            };
            firebaseAuth.setPersistence(firebase.auth.Auth.Persistence.LOCAL)
                .then(observeCloudAuth)
                .catch(observeCloudAuth);

            cloudInitialized = true;

            setCloudStatus(
                "Sincronização opcional com Firebase. Seus dados locais permanecem disponíveis."
            );
        } catch (error) {
            setCloudStatus(
                "Não foi possível iniciar a nuvem. O modo local continua funcionando."
            );
        }
    }

    function isLocalPortalPreview() {
        return !!(window.TenantInvitations && window.location &&
            (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"));
    }

    function cloudAuthButtons() {
        return ["cloudSignIn", "cloudSignUp", "cloudGoogleSignIn", "cloudResetPassword", "accountGateSignIn", "accountGateSignUp", "accountGateGoogle", "accountGateReset"]
            .map(function (id) { return document.getElementById(id); })
            .filter(Boolean);
    }

    function refreshCloudAuthControls() {
        var coolingDown = Date.now() < cloudAuthCooldownUntil;
        cloudAuthButtons().forEach(function (button) {
            button.disabled = cloudAuthInFlight || coolingDown;
        });
        if (cloudAuthCooldownTimer) clearTimeout(cloudAuthCooldownTimer);
        if (coolingDown) {
            cloudAuthCooldownTimer = setTimeout(function () {
                cloudAuthCooldownTimer = null;
                refreshCloudAuthControls();
            }, Math.max(0, cloudAuthCooldownUntil - Date.now()) + 50);
        }
    }

    function startCloudAuthAttempt() {
        if (cloudAuthInFlight) {
            setCloudError("Uma tentativa de acesso já está em andamento.");
            return false;
        }
        if (Date.now() < cloudAuthCooldownUntil) {
            var minutes = Math.max(1, Math.ceil((cloudAuthCooldownUntil - Date.now()) / 60000));
            setCloudError("Aguarde cerca de " + minutes + " minuto(s) antes de tentar novamente.");
            return false;
        }
        cloudAuthInFlight = true;
        refreshCloudAuthControls();
        return true;
    }

    function finishCloudAuthAttempt(error) {
        cloudAuthInFlight = false;
        if (error && error.code === "auth/too-many-requests") {
            // O tempo exato é definido pelo Firebase; 15 minutos evita insistência.
            cloudAuthCooldownUntil = Date.now() + 15 * 60 * 1000;
        }
        refreshCloudAuthControls();
    }

    function runCloudAuth(action) {
        setCloudError("");
        if (!startCloudAuthAttempt()) return;

        var email = cloudEmail.value.trim();

        var password = cloudPassword.value;

        if (!email || email.indexOf("@") < 1) {
            setCloudError("Informe um e-mail válido.");
            cloudEmail.focus();
            finishCloudAuthAttempt();
            return;
        }

        if (password.length < 6) {
            setCloudError("A senha deve ter pelo menos 6 caracteres.");
            cloudPassword.focus();
            finishCloudAuthAttempt();
            return;
        }

        if (!firebaseAuth) {
            setCloudError("A nuvem ainda não está disponível. Tente novamente em instantes.");
            finishCloudAuthAttempt();
            return;
        }

        var request =
            action === "signup"
                ? firebaseAuth.createUserWithEmailAndPassword(email, password)
                : firebaseAuth.signInWithEmailAndPassword(email, password);

        request
            .then(function (credential) {
                if (action === "signup" && credential.user && !credential.user.emailVerified) {
                    return credential.user.sendEmailVerification().then(function () {
                        setCloudError("Enviamos um link de confirmação para seu e-mail.");
                    });
                }
                return null;
            })
            .then(function () { finishCloudAuthAttempt(); })
            .catch(function (error) {
                setCloudError(cloudErrorMessage(error));
                finishCloudAuthAttempt(error);
            });
    }

    function resetCloudPassword() {
        if (!startCloudAuthAttempt()) return;
        var email = cloudEmail.value.trim();
        if (!email || email.indexOf("@") < 1) {
            setCloudError("Informe seu e-mail para receber o link de recuperação.");
            cloudEmail.focus();
            finishCloudAuthAttempt();
            return;
        }
        firebaseAuth.sendPasswordResetEmail(email).then(function () {
            setCloudError("Enviamos o link para redefinir sua senha.");
            finishCloudAuthAttempt();
        }).catch(function (error) {
            setCloudError(cloudErrorMessage(error));
            finishCloudAuthAttempt(error);
        });
    }

    function signInWithGoogle() {
        if (!firebaseAuth || !window.firebase || !startCloudAuthAttempt()) return;
        var provider = new firebase.auth.GoogleAuthProvider();
        firebaseAuth.signInWithPopup(provider).then(function () {
            finishCloudAuthAttempt();
        }).catch(function (error) {
            setCloudError(cloudErrorMessage(error));
            finishCloudAuthAttempt(error);
        });
    }

    function resendCloudVerification() {
        if (!firebaseUser) return;
        firebaseUser.sendEmailVerification().then(function () {
            setCloudError("Novo link de confirmação enviado.");
        }).catch(function (error) { setCloudError(cloudErrorMessage(error)); });
    }

    function hasSubtleCrypto() {
        return (
            window.crypto &&
            window.crypto.subtle &&
            window.crypto.getRandomValues &&
            window.TextEncoder
        );
    }

    function loadLockConfig() {
        try {
            var saved = JSON.parse(
                localStorage.getItem(LOCK_STORAGE_KEY) || "null"
            );
            if (
                saved &&
                typeof saved === "object" &&
                typeof saved.salt === "string" &&
                typeof saved.hash === "string"
            ) {
                return {
                    salt: saved.salt,
                    hash: saved.hash,
                    credentialId:
                        typeof saved.credentialId === "string"
                            ? saved.credentialId
                            : null,
                };
            }
        } catch (error) {}
        return null;
    }

    function bytesToBase64Url(bytes) {
        var binary = "";
        bytes.forEach(function (byte) {
            binary += String.fromCharCode(byte);
        });
        return btoa(binary)
            .replace(/\+/g, "-")
            .replace(/\//g, "_")
            .replace(/=+$/, "");
    }

    function base64UrlToBytes(value) {
        var binary = atob(
            value.replace(/-/g, "+").replace(/_/g, "/") +
                "===".slice((value.length + 3) % 4)
        );
        return Uint8Array.from(binary, function (character) {
            return character.charCodeAt(0);
        });
    }

    async function hashPin(pin, salt) {
        var pinBytes = new TextEncoder().encode(pin);
        var saltBytes = base64UrlToBytes(salt);
        var combined = new Uint8Array(saltBytes.length + pinBytes.length);
        combined.set(saltBytes);
        combined.set(pinBytes, saltBytes.length);
        return bytesToBase64Url(
            new Uint8Array(await crypto.subtle.digest("SHA-256", combined))
        );
    }

    function isValidPin(pin) {
        return /^\d{4,}$/.test(pin);
    }

    async function verifyPin(pin, config) {
        if (!hasSubtleCrypto() || !config) return false;
        try {
            return (await hashPin(pin, config.salt)) === config.hash;
        } catch (error) {
            return false;
        }
    }

    function saveLockConfig(config) {
        lockConfig = config;
        if (config)
            localStorage.setItem(LOCK_STORAGE_KEY, JSON.stringify(config));
        else localStorage.removeItem(LOCK_STORAGE_KEY);
    }

    function randomBytes(length) {
        var bytes = new Uint8Array(length);
        crypto.getRandomValues(bytes);
        return bytes;
    }

    async function biometricAvailable() {
        if (
            !window.PublicKeyCredential ||
            !navigator.credentials ||
            typeof navigator.credentials.create !== "function"
        ) {
            return false;
        }

        try {
            if (
                typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable ===
                "function"
            ) {
                return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
            }
            return true;
        } catch (error) {
            return false;
        }
    }

    function biometricConfigured() {
        return !!(lockConfig && lockConfig.credentialId);
    }

    async function updateBiometricUi() {
        if (!biometricStatus || !enableBiometricButton || !removeBiometricButton)
            return;

        var supported = await biometricAvailable();
        var configured = biometricConfigured();

        enableBiometricButton.hidden = !supported || !lockConfig || configured;
        removeBiometricButton.hidden = !configured;

        if (!supported) {
            biometricStatus.textContent =
                "Desbloqueio por digital não está disponível neste aparelho ou navegador.";
            return;
        }

        biometricStatus.textContent = configured
            ? "Desbloqueio por digital ativo neste aparelho."
            : lockConfig
            ? "Use a digital ou o bloqueio de tela do aparelho para entrar mais rápido."
            : "Defina um PIN antes de ativar o desbloqueio por digital.";
    }

    async function enableBiometric() {
        if (!lockConfig) return;

        if (!(await verifyPin(currentPin.value, lockConfig))) {
            securityStatus.textContent =
                "Informe o PIN atual para ativar a digital.";
            securityStatus.style.color = "#a52d3b";
            currentPin.focus();
            return;
        }

        if (!(await biometricAvailable())) {
            biometricStatus.textContent =
                "A digital não está disponível neste aparelho ou navegador.";
            return;
        }

        try {
            var credential = await navigator.credentials.create({
                publicKey: {
                    challenge: randomBytes(32),
                    rp: {
                        name: "Controle de Aluguéis",
                        id: window.location.hostname,
                    },
                    user: {
                        id: randomBytes(32),
                        name: "acesso-local",
                        displayName: "Acesso local",
                    },
                    pubKeyCredParams: [{ type: "public-key", alg: -7 }],
                    authenticatorSelection: {
                        authenticatorAttachment: "platform",
                        userVerification: "required",
                        residentKey: "discouraged",
                    },
                    timeout: 60000,
                    attestation: "none",
                },
            });

            if (!credential || !credential.rawId) {
                throw new Error("Credencial não criada.");
            }

            saveLockConfig(
                Object.assign({}, lockConfig, {
                    credentialId: bytesToBase64Url(
                        new Uint8Array(credential.rawId)
                    ),
                })
            );
            currentPin.value = "";
            securityStatus.textContent =
                "Digital ativada neste aparelho.";
            securityStatus.style.color = "#0f766e";
            await updateBiometricUi();
        } catch (error) {
            biometricStatus.textContent =
                error && error.name === "NotAllowedError"
                    ? "A confirmação foi cancelada ou o aparelho não tem bloqueio de tela configurado."
                    : "Não foi possível ativar a digital neste navegador. Confirme o bloqueio de tela e tente novamente.";
        }
    }

    async function removeBiometric() {
        if (!biometricConfigured()) return;

        if (!(await verifyPin(currentPin.value, lockConfig))) {
            securityStatus.textContent =
                "Informe o PIN atual para remover a digital.";
            securityStatus.style.color = "#a52d3b";
            currentPin.focus();
            return;
        }

        saveLockConfig(
            Object.assign({}, lockConfig, { credentialId: null })
        );
        currentPin.value = "";
        securityStatus.textContent =
            "Desbloqueio por digital removido deste aparelho.";
        securityStatus.style.color = "#0f766e";
        await updateBiometricUi();
    }

    async function unlockWithBiometric() {
        if (
            authMode !== "login" ||
            !biometricConfigured() ||
            biometricUnlockInProgress
        ) return;

        biometricUnlockInProgress = true;
        try {
            var assertion = await navigator.credentials.get({
                publicKey: {
                    challenge: randomBytes(32),
                    allowCredentials: [
                        {
                            type: "public-key",
                            id: base64UrlToBytes(lockConfig.credentialId),
                            transports: ["internal"],
                        },
                    ],
                    userVerification: "required",
                    timeout: 60000,
                },
            });

            if (!assertion) throw new Error("Autenticação não concluída.");

            appUnlocked = true;
            closeAuth();
            revealApp();
            render();
        } catch (error) {
            // Cancelamento, indisponibilidade ou falha da digital não é um erro
            // visível: volta diretamente para o PIN, sem deixar aviso atrás do
            // diálogo do sistema.
            showPinLogin();
        } finally {
            biometricUnlockInProgress = false;
        }
    }

    function showPinLogin() {
        if (authMode !== "login") return;

        authMessage.textContent = "Digite seu PIN para acessar.";
        authPinLabel.hidden = false;
        authSubmit.hidden = false;
        authBiometric.hidden = true;
        authPin.value = "";
        showAuthError("");
        setTimeout(function () {
            focusAuthInput(authPin);
        }, 0);
    }

    function showLockError(message) {
        lockError.textContent = message;
    }

    function showAuthError(message) {
        authError.textContent = message;
    }

    function focusAuthInput(input) {
        try {
            input.focus({ preventScroll: true });
        } catch (error) {
            input.focus();
        }
    }

    function openAuthCreate() {
        document.body.classList.add("app-loading");
        authMode = "create";

        authTitle.textContent = "Criar PIN de acesso";

        authMessage.textContent =
            "Defina um PIN (mín. 4 dígitos) para proteger o app neste aparelho.";

        authNewLabel.hidden = false;
        authConfirmLabel.hidden = false;
        authPinLabel.hidden = true;
        authSkip.hidden = false;
        authBiometric.hidden = true;
        authSubmit.hidden = false;

        authSubmit.textContent = "Criar PIN";

        authNewPin.value = "";
        authConfirmPin.value = "";
        authPin.value = "";
        showAuthError("");

        authModal.hidden = false;
        setTimeout(function () {
            focusAuthInput(authNewPin);
        }, 0);
    }

    function openAuthLogin() {
        // Eventos de autenticação/nuvem podem disparar durante a mesma abertura.
        // Não reinicia a tela nem chama a digital uma segunda vez.
        if (!authModal.hidden && authMode === "login" && biometricAutoPromptAttempted) {
            return;
        }

        var freshLogin = authModal.hidden;
        if (freshLogin) biometricAutoPromptAttempted = false;

        document.body.classList.add("app-loading");
        authMode = "login";

        authTitle.textContent = "Entrar";

        var useBiometric = biometricConfigured();

        authMessage.textContent = useBiometric
            ? "Confirme sua digital para acessar."
            : "Digite seu PIN para acessar.";

        authNewLabel.hidden = true;
        authConfirmLabel.hidden = true;
        authPinLabel.hidden = useBiometric;
        authSkip.hidden = true;
        authBiometric.hidden = !useBiometric;
        authBiometric.textContent = "Entrar com PIN";
        authSubmit.hidden = useBiometric;

        authSubmit.textContent = "Entrar";

        authPin.value = "";
        showAuthError("");

        authModal.hidden = false;
        setTimeout(function () {
            if (useBiometric && !biometricAutoPromptAttempted) {
                biometricAutoPromptAttempted = true;
                unlockWithBiometric();
            } else if (!useBiometric) {
                focusAuthInput(authPin);
            }
        }, 0);
    }

    function closeAuth() {
        authModal.hidden = true;
    }

    function scrollPageToTop() {
        window.scrollTo(0, 0);
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
    }

    function revealApp() {
        // Não revela os dados locais enquanto a conta ainda está sendo validada.
        if (cloudAccessChecking) return;
        scrollPageToTop();
        document.body.classList.remove("app-loading");
        appLastActivityAt = Date.now();
        authUnlockGraceUntil = Date.now() + 2000;
        armAutoLock();
        window.setTimeout(runPwaShortcut, 0);

        // O teclado virtual pode reajustar a viewport após o login no Android.
        window.setTimeout(scrollPageToTop, 100);
        window.setTimeout(scrollPageToTop, 350);
    }

    async function submitAuth(event) {
        event.preventDefault();

        if (!hasSubtleCrypto()) {
            showAuthError(
                "Este navegador não oferece criptografia segura para usar PIN."
            );
            return;
        }

        if (authMode === "sensitive") {
            try {
                if (firebaseUser && firebaseAuth) {
                    var usesGoogle = firebaseUser.providerData.some(function (provider) {
                        return provider.providerId === "google.com";
                    });
                    if (usesGoogle) {
                        await firebaseUser.reauthenticateWithPopup(new firebase.auth.GoogleAuthProvider());
                    } else {
                        var credential = firebase.auth.EmailAuthProvider.credential(
                            firebaseUser.email,
                            authPin.value
                        );
                        await firebaseUser.reauthenticateWithCredential(credential);
                    }
                } else if (!(await verifyPin(authPin.value, lockConfig))) {
                    throw new Error("PIN incorreto.");
                }
            } catch (error) {
                showAuthError(error.message === "PIN incorreto." ? error.message : "Não foi possível confirmar sua identidade.");
                authPin.select();
                return;
            }
            var action = sensitiveAction;
            sensitiveAction = null;
            closeAuth();
            if (action) action();
            return;
        }

        if (authMode === "create") {
            if (!isValidPin(authNewPin.value)) {
                showAuthError("O PIN deve ter pelo menos 4 dígitos numéricos.");
                return;
            }

            if (authNewPin.value !== authConfirmPin.value) {
                showAuthError("A confirmação não confere.");
                return;
            }

            var salt = bytesToBase64Url(randomBytes(16));

            saveLockConfig({
                salt: salt,
                hash: await hashPin(authNewPin.value, salt),
            });

            localStorage.setItem(SETUP_FLAG_KEY, "1");
            appUnlocked = true;
            closeAuth();
            revealApp();
            render();
            return;
        }

        if (await verifyPin(authPin.value, lockConfig)) {
            appUnlocked = true;
            closeAuth();
            revealApp();
            render();
            return;
        }

        showAuthError("PIN incorreto.");
        authPin.select();
    }

    function initAuth() {
        // O PIN protege este dispositivo, mas não substitui a autenticação
        // da plataforma. Sem conta liberada, o aplicativo permanece fechado.
        var offlineMode = canUseOfflineMode();
        var localPortalPreview = isLocalPortalPreview();
        if ((!firebaseUser || !cloudAccountApproved) && !offlineMode && !localPortalPreview) {
            var restoringSession = !!cloudInitialized && !firebaseUser;
            setAccountGate(true, {
                title: restoringSession ? "Verificando acesso" : "Acesse sua conta",
                message: restoringSession
                    ? "Estamos preparando sua área de trabalho."
                    : "Entre ou crie sua conta para solicitar acesso à plataforma.",
                pending: false,
                verifying: restoringSession
            });
            return;
        }

        if (localPortalPreview) {
            setAccountGate(false);
            setCloudStatus("Prévia local do Portal: Firebase de produção desconectado.");
            setSyncStatus("Prévia local — alterações não sincronizam com a nuvem de produção");
        }

        if (offlineMode) {
            setAccountGate(false);
            setCloudStatus("Modo offline. Entre com seu PIN para acessar os dados deste aparelho.");
            setSyncStatus("Offline — alterações salvas neste aparelho");
        }

        if (lockConfig) {
            openAuthLogin();
            return;
        }
        if (localStorage.getItem(SETUP_FLAG_KEY) !== "1") {
            openAuthCreate();
            return;
        }
        appUnlocked = true;
        revealApp();
    }

    function armAutoLock() {
        clearTimeout(autoLockTimer);
        if (!lockConfig || !appUnlocked) return;
        var remaining = Math.max(0, AUTO_LOCK_MS - (Date.now() - appLastActivityAt));
        autoLockTimer = setTimeout(function () {
            if (Date.now() - appLastActivityAt >= AUTO_LOCK_MS) lockApp();
            else armAutoLock();
        }, remaining);
    }

    function lockApp() {
        clearTimeout(autoLockTimer);
        // Alguns navegadores móveis emitem visibility/pageshow ao fechar o teclado.
        // Durante a confirmação do login, esses eventos não devem abrir o PIN novamente.
        if (Date.now() < authUnlockGraceUntil) {
            armAutoLock();
            return;
        }
        if (!lockConfig || !appUnlocked) return;
        appUnlocked = false;
        openAuthLogin();
    }

    function registerAppActivity() {
        if (!appUnlocked) return;
        appLastActivityAt = Date.now();
        armAutoLock();
    }

    function checkSessionOnReturn() {
        if (!appUnlocked) return;
        if (Date.now() < authUnlockGraceUntil) {
            armAutoLock();
            return;
        }
        if (Date.now() - appLastActivityAt >= AUTO_LOCK_MS) lockApp();
        else armAutoLock();
    }

    function requireSensitiveAccess(action, callback) {
        if (!lockConfig) {
            window.notifyUser("Defina um PIN em Configurações > Segurança para confirmar " + action + ".");
            return;
        }
        sensitiveAction = callback;
        authMode = "sensitive";
        var usesGoogle = !!(firebaseUser && firebaseUser.providerData.some(function (provider) {
            return provider.providerId === "google.com";
        }));
        var requiresAccountPassword = !!(firebaseUser && firebaseAuth && !usesGoogle);
        authTitle.textContent = "Confirmar ação";
        authMessage.textContent = usesGoogle
            ? "Confirme sua conta Google para " + action + "."
            : (requiresAccountPassword
                ? "Digite a senha da sua conta para " + action + "."
                : "Digite seu PIN para " + action + ".");
        authNewLabel.hidden = true;
        authConfirmLabel.hidden = true;
        authPinLabel.hidden = false;
        authPinLabel.firstChild.textContent = requiresAccountPassword ? "Senha da conta" : "PIN";
        authPin.inputMode = requiresAccountPassword ? "text" : "numeric";
        authPin.removeAttribute("pattern");
        authSkip.hidden = true;
        authBiometric.hidden = true;
        authSubmit.hidden = false;
        authSubmit.textContent = "Confirmar";
        authPin.value = "";
        showAuthError("");
        authModal.hidden = false;
        setTimeout(function () { focusAuthInput(authPin); }, 0);
    }

    function exportBackupNow() {
        var date = new Date().toISOString().slice(0, 10);
        var blob = new Blob([JSON.stringify(state, null, 2)], {
            type: "application/json",
        });
        var url = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = url;
        link.download = "controle-alugueis-backup-" + date + ".json";
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

    function importBackupNow(event) {
        //--------------------------------------------------------------------------------------------
        var file = event.target.files[0];
        event.target.value = "";
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
            var imported;
            try {
                imported = JSON.parse(reader.result);
            } catch (error) {
                window.notifyUser(
                    "Não foi possível importar: o arquivo não contém um JSON válido."
                );
                return;
            }
            if (
                !imported ||
                typeof imported !== "object" ||
                Array.isArray(imported) ||
                !Array.isArray(imported.units) ||
                !imported.units.every(function (unit) {
                    return (
                        unit && typeof unit === "object" && !Array.isArray(unit)
                    );
                }) ||
                (imported.expenses !== undefined &&
                    (!Array.isArray(imported.expenses) ||
                        imported.expenses.some(function (expense) {
                            return (
                                !expense ||
                                typeof expense !== "object" ||
                                Array.isArray(expense) ||
                                !isValidStartYm(expense.ym)
                            );
                        }))) ||
                (imported.expenseCategories !== undefined &&
                    !Array.isArray(imported.expenseCategories))
            ) {
                window.notifyUser(
                    "Não foi possível importar: o backup não tem um formato reconhecido."
                );
                return;
            }
            if (
                !window.confirm(
                    "Importar este backup substituirá todos os dados atuais. Deseja continuar?"
                )
            )
                return;
            imported.units.forEach(normalizeUnit);
            imported.settings = normalizeSettings(imported.settings);
            imported.expenseCategories = normalizeCategories(
                imported.expenseCategories
            );
            imported.expenses = normalizeExpenses(imported.expenses);
            state = normalizeState(imported);
            selectedEmpreendimentoId = loadSelectedEmpreendimento();
            saveState();
            renderEmpreendimentoFilter();
            render();
        };
        reader.onerror = function () {
            window.notifyUser("Não foi possível ler o arquivo de backup.");
        };
        reader.readAsText(file);
    }

    function money(value) {
        return Number(value || 0).toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
        });
    }

    function parseMoneyValue(value) {
        if (typeof value === "number") return Number.isFinite(value) ? value : NaN;
        var text = String(value == null ? "" : value).trim().replace(/\s/g, "").replace(/R\$/gi, "");
        if (!text) return NaN;
        text = text.replace(/[^0-9,.-]/g, "");
        if (text.indexOf(",") >= 0) {
            text = text.replace(/\./g, "").replace(",", ".");
        } else {
            var dotParts = text.replace(/^-/, "").split(".");
            if (dotParts.length > 2 || (dotParts.length === 2 && dotParts[1].length === 3)) {
                text = text.replace(/\./g, "");
            }
        }
        var parsed = Number(text);
        return Number.isFinite(parsed) ? parsed : NaN;
    }

    function moneyInputValue(input) {
        return parseMoneyValue(input && input.value);
    }

    function setMoneyInput(input, value) {
        if (!input) return;
        if (value === "" || value === null || value === undefined || !Number.isFinite(Number(value))) {
            input.value = "";
            return;
        }
        input.value = Number(value).toLocaleString("pt-BR", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function maskMoneyInput(input) {
        var digits = String(input.value || "").replace(/\D/g, "");
        if (!digits) {
            input.value = "";
            return;
        }
        setMoneyInput(input, Number(digits) / 100);
    }

    function initializeMoneyInputs() {
        document.querySelectorAll("[data-money]").forEach(function (input) {
            if (input.dataset.moneyReady === "true") return;
            input.dataset.moneyReady = "true";
            input.addEventListener("input", function () {
                maskMoneyInput(input);
                if (input.id === "paymentAdjustRent" || input.id === "paymentAdjustFine" ||
                    input.id === "paymentAdjustInterest") updatePaymentAdjustTotal();
            });
            if (input.value) setMoneyInput(input, parseMoneyValue(input.value));
        });
    }

    initializeMoneyInputs();

    function monthKey(month) {
        return selectedYear + "-" + String(month + 1).padStart(2, "0");
    }

    function rentForMonth(unit, year, month) {
        var key = String(year) + "-" + String(month + 1).padStart(2, "0");
        var rent = Number(unit.rent) || 0;
        (unit.rentChanges || []).forEach(function (change) {
            if (change.fromYm <= key) rent = Number(change.rent) || 0;
        });
        return rent;
    }

    function rentForYm(unit, ym) {
        var parts = ym.split("-").map(Number);
        return rentForMonth(unit, parts[0], parts[1] - 1);
        //--------------------------------------------------------------------------------------------
    }

    function previousYm(ym) {
        var parts = ym.split("-").map(Number);
        var date = new Date(parts[0], parts[1] - 2, 1);
        return (
            date.getFullYear() +
            "-" +
            String(date.getMonth() + 1).padStart(2, "0")
        );
    }

    function isValidStartYm(value) {
        return (
            typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
        );
    }

    function ymLabel(ym) {
        if (!isValidStartYm(ym)) return "data inválida";

        var parts = ym.split("-").map(Number);
        var monthIndex = parts[1] - 1;

        return fullMonths[monthIndex] + " de " + parts[0];
    }

	function isActive(unit, month) {
		// Sem inquilino = não existe contrato ativo
		if (!unit || !String(unit.tenantName || "").trim()) {
			return false;
		}

		var key = monthKey(month);

		return (
			(!isValidStartYm(unit.startYm) || key >= unit.startYm) &&
			(!isValidStartYm(unit.endYm) || key <= unit.endYm)
		);
	}


    // ==========================================================
    // HISTÓRICO FINANCEIRO
    //
    // Os pagamentos pertencem ao mês em que foram recebidos,
    // e não ao contrato atualmente ativo da unidade.
    //
    // Quando um contrato é arquivado, os pagamentos já registrados
    // precisam continuar disponíveis para as somatórias anuais.
    // ==========================================================




    function hasHistoricalPayment(unit, month) {
        var payment = getPaymentRecord(unit, selectedYear, month);

        if (payment) return true;

        return (
            isActive(unit, month) &&
            statusFor(unit, month) === "pago"
        );
    }

    function statusFor(unit, month) {
        return statusOrder.indexOf(unit.status[monthKey(month)]) >= 0
            ? unit.status[monthKey(month)]
            : "pendente";
    }

    function firstContractDueDate(unit) {
        if (!unit || !isValidDateValue(unit.startDate)) return null;
        var parts = unit.startDate.split("-").map(Number);
        var start = new Date(parts[0], parts[1] - 1, parts[2]);
        var dueDay = Number(unit.dueDay);
        if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) return start;

        function candidateFor(year, month) {
            return new Date(year, month, Math.min(dueDay, new Date(year, month + 1, 0).getDate()));
        }

        var candidate = candidateFor(start.getFullYear(), start.getMonth());
        // A primeira parcela nunca vence antes do início e também não é
        // empurrada para o mês seguinte, o que duplicaria o vencimento.
        return candidate < start ? start : candidate;
    }

    function dueDateFor(unit, month) {
        var firstDueDate = firstContractDueDate(unit);
        if (firstDueDate && monthKey(month) === unit.startYm) return firstDueDate;
        // Registros antigos podem ter o dia salvo como texto (ex.: "27").
        // Converte antes de calcular para que o aviso de vencimento não suma.
        var dueDay = Number(unit.dueDay);
        if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31)
            return null;
        var lastDay = new Date(selectedYear, month + 1, 0).getDate();
        return new Date(selectedYear, month, Math.min(dueDay, lastDay));
    }


    function dueDateForCollection(unit, month) {
        var payment = getPaymentRecord(unit, selectedYear, month);
        var balanceDueDate = payment && isValidDateValue(payment.balanceDueDate)
            ? payment.balanceDueDate
            : "";
        // Avoid calling partialPaymentInfo here: it also asks for the late
        // charge breakdown, which comes back through dueDateForCollection.
        // Checking the remaining principal directly preserves the agreement
        // date without recursing when a partial payment has a balance due date.
        var remainingPrincipal = payment && Array.isArray(payment.partialPayments)
            ? Math.max(0, Number(rentForMonth(unit, selectedYear, month)) - paymentPrincipalReceived(payment) - paymentPrincipalDiscounted(payment))
            : 0;
        if (balanceDueDate && remainingPrincipal > 0.009) {
            return new Date(balanceDueDate + "T00:00:00");
        }
        return dueDateFor(unit, month);
    }

    var DUE_SOON_DAYS = 5;

    function dueReminder(unit, limitDays) {
        var today = new Date();
        today.setHours(0, 0, 0, 0);
        if (Number(selectedYear) !== today.getFullYear()) return null;

        var month = today.getMonth();
        if (!isActive(unit, month) || statusFor(unit, month) !== "pendente") return null;
        if (daysOverdue(unit, month) !== null) return null;

        var due = dueDateForCollection(unit, month);
        if (!due) return null;
        var days = Math.round((due - today) / 86400000);
        var windowDays = Number.isInteger(Number(limitDays))
            ? Number(limitDays)
            : Number(state.settings.reminderDays || DUE_SOON_DAYS);
        return days >= 0 && days <= windowDays ? days : null;
    }

    function daysOverdue(unit, month) {
        if (!isActive(unit, month)) return null;
        var dueDate = dueDateForCollection(unit, month);
        if (!dueDate) return null;
        var today = new Date();
        today.setHours(0, 0, 0, 0);
        // O primeiro aluguel cobre o primeiro ciclo completo de moradia.
        // Nenhuma parcela pode virar atraso antes desse primeiro ciclo vencer.
        var firstDueDate = firstContractDueDate(unit);
        if (firstDueDate && today < firstDueDate) return null;
        var days = Math.floor((today - dueDate) / 86400000);
        return days > 0 ? days : null;
    }

    function lateChargeBreakdown(unit, month, calculationDate, ignoredEntryIndex) {
        var due = dueDateForCollection(unit, month);
        if (!due) return null;
        due.setHours(0, 0, 0, 0);

        var target = calculationDate instanceof Date ? new Date(calculationDate) : new Date();
        if (isNaN(target.getTime())) return null;
        target.setHours(0, 0, 0, 0);

        var originalRent = Math.max(0, Number(rentForMonth(unit, selectedYear, month)) || 0);
        var payment = getPaymentRecord(unit, selectedYear, month);
        var allEntries = payment && Array.isArray(payment.partialPayments) ? payment.partialPayments : [];
        if (!window.TenantLateCharges || typeof window.TenantLateCharges.calculate !== "function") return null;
        return window.TenantLateCharges.calculate({
            dueDate: due,
            calculationDate: target,
            principalAmount: originalRent,
            payments: allEntries.map(function (entry) {
                return {
                    paidAt: entry && entry.paidAt,
                    principal: entry && entry.rentAmount,
                    fine: entry && entry.fineAmount,
                    interest: entry && entry.interestAmount,
                    discount: entry && entry.discountAmount,
                    fineWaived: entry && entry.fineWaived === true,
                    interestWaived: entry && entry.interestWaived === true
                };
            }),
            finePercent: state.settings.finePercent,
            dailyInterestPercent: state.settings.dailyInterestPercent,
            ignoredEntryIndex: ignoredEntryIndex
        });
    }
    function updatedAmount(unit, month) {
        var breakdown = lateChargeBreakdown(unit, month);
        return breakdown ? breakdown.totalAmount : null;
    }

    function effectiveStatus(unit, month) {
        if (!isActive(unit, month)) return null;
        var storedStatus = statusFor(unit, month);
        if (storedStatus !== "pendente") return storedStatus;
        return daysOverdue(unit, month) !== null ? "atrasado" : "pendente";
    }

    function isPaidLate(unit, month) {
        if (!isActive(unit, month) || statusFor(unit, month) !== "pago" ||
            !unit.paidLate || unit.paidLate[monthKey(month)] !== true) return false;
        var payment = getPaymentRecord(unit, selectedYear, month);
        if (!payment) return true;
        var entries = Array.isArray(payment.partialPayments) && payment.partialPayments.length
            ? payment.partialPayments : [payment];
        return entries.some(function (entry) {
            return Number(entry && entry.fineAmount) > 0 ||
                Number(entry && entry.interestAmount) > 0 ||
                paymentOccursAfterDueDay(unit, month, entry && entry.paidAt);
        });
    }
    //--------------------------------------------------------------------------------------------
    function logicalStatus(unit, month) {
        var storedStatus = statusFor(unit, month);
        return storedStatus === "pago" && isPaidLate(unit, month)
            ? "pago-atrasado"
            : storedStatus;
    }

    function displayStatus(unit, month) {
        if (!isActive(unit, month)) return "inativo";
        return isPaidLate(unit, month)
            ? "pago-atrasado"
            : effectiveStatus(unit, month);
    }

    function normalizeText(value) {
        return String(value || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase();
    }

    function matchesStatusFilter(unit) {
        var filter = statusFilter.value;
        if (filter === "todos") return true;
        return months.some(function (_, i) {
            if (!isActive(unit, i)) return false;
            var status = displayStatus(unit, i);
            if (filter === "atrasados") return status === "atrasado";
            if (filter === "pendentes") return status === "pendente";
            if (filter === "pagos")
                return status === "pago" || status === "pago-atrasado";
            return false;
        });
    }

    function filteredUnits() {
        var query = normalizeText(unitSearch.value);

        return scopedUnits().filter(function (unit) {
            return (
                normalizeText(unit.name).includes(query) &&
                matchesStatusFilter(unit)
            );
        });
    }

    function whatsappUrl(phone) {
        var digits = String(phone || "").replace(/\D/g, "");
        if (digits.length === 10 || digits.length === 11)
            digits = "55" + digits;
        return digits ? "https://wa.me/" + digits : "";
    }

    function historicPaymentOccurredLate(unit, contract, key, paidAt, fine, interest) {
        if (Number(fine) > 0 || Number(interest) > 0) return true;
        if (!isValidStartYm(key) || !paidAt) return false;
        var parts = key.split("-").map(Number);
        var dueDay = Number(contract && contract.dueDay);
        if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) dueDay = Number(unit && unit.dueDay);
        if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) return false;
        var due = new Date(parts[0], parts[1] - 1, Math.min(dueDay, new Date(parts[0], parts[1], 0).getDate()));
        var paid = new Date(paidAt);
        if (isNaN(paid.getTime())) return false;
        return new Date(paid.getFullYear(), paid.getMonth(), paid.getDate()).getTime() >
            new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
    }

    function paidLateOccurrenceIsValid(unit, year, month) {
        var key = String(year) + "-" + String(month + 1).padStart(2, "0");
        if (!unit.paidLate || unit.paidLate[key] !== true) return false;

        var payment = getPaymentRecord(unit, year, month);
        if (!payment) return true;

        var due = null;
        var firstDueDate = firstContractDueDate(unit);
        if (firstDueDate && key === unit.startYm) {
            due = firstDueDate;
        } else {
            var dueDay = Number(unit.dueDay);
            if (Number.isInteger(dueDay) && dueDay >= 1 && dueDay <= 31) {
                due = new Date(year, month, Math.min(dueDay, new Date(year, month + 1, 0).getDate()));
            }
        }

        var entries = Array.isArray(payment.partialPayments) && payment.partialPayments.length
            ? payment.partialPayments
            : [payment];

        return entries.some(function (entry) {
            if (Number(entry && entry.fineAmount) > 0 || Number(entry && entry.interestAmount) > 0) return true;
            var paid = entry && entry.paidAt ? new Date(entry.paidAt) : null;
            if (!due || !paid || isNaN(paid.getTime())) return false;
            return new Date(paid.getFullYear(), paid.getMonth(), paid.getDate()).getTime() >
                new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
        });
    }

    function lateOccurrencesLast12Months(unit, referenceYear, referenceMonth) {
        if (!unit) return 0;

        var count = 0;
        var history = unit.paidLate && typeof unit.paidLate === "object" ? unit.paidLate : {};
        var statuses = unit.status && typeof unit.status === "object" ? unit.status : {};

        for (var offset = 0; offset < 12; offset++) {
            var absolute = referenceYear * 12 + referenceMonth - offset;
            var y = Math.floor(absolute / 12);
            var m = absolute % 12;
            if (m < 0) { m += 12; y -= 1; }
            var key = String(y) + "-" + String(m + 1).padStart(2, "0");

            if (history[key] === true && paidLateOccurrenceIsValid(unit, y, m)) {
                count += 1;
                continue;
            }

            // Atraso atualmente em aberto também conta como uma ocorrência.
            // Para meses fora do ano selecionado, não tentamos recalcular a data;
            // usamos apenas o status persistido.
            if (
                statuses[key] === "atrasado" ||
                (y === selectedYear && effectiveStatus(unit, m) === "atrasado")
            ) {
                count += 1;
            }
        }

        return count;
    }

    function lateRecurrenceStatus(unit, referenceYear, referenceMonth) {
        var count = lateOccurrencesLast12Months(unit, referenceYear, referenceMonth);
        return {
            count: count,
            reached: count >= 3,
            label: count >= 3
                ? "Limite de 3 atrasos em 12 meses atingido"
                : count + " atraso(s) registrado(s) nos últimos 12 meses"
        };
    }

    function chargeMessage(unit) {
        var overdueMonths = [];
        months.forEach(function (_, i) {
            if (!isActive(unit, i) || effectiveStatus(unit, i) !== "atrasado")
                return;
            var due = dueDateFor(unit, i);
            var updated = updatedAmount(unit, i);
            overdueMonths.push({
                i: i,
                due: due,
                amount:
                    updated === null
                        ? rentForMonth(unit, selectedYear, i)
                        : updated,
            });
        });
        var greeting =
            "Olá" + (unit.tenantName ? ", " + unit.tenantName : "") + "! ";
        if (overdueMonths.length) {
            var total = overdueMonths.reduce(function (sum, item) {
                return sum + item.amount;
            }, 0);
            var message = greeting + "Sobre o aluguel da " + unit.name + ":\n";
            message += overdueMonths
                .map(function (item) {
                    var dueLabel = item.due
                        ? " (venceu em " +
                          String(item.due.getDate()).padStart(2, "0") +
                          "/" +
                          String(item.due.getMonth() + 1).padStart(2, "0") +
                          ")"
                        : "";
                    return (
                        " • " +
                        fullMonths[item.i] +
                        dueLabel +
                        " - valor atualizado " +
                        money(item.amount) +
                        "\n"
                    );
                })
                .join("");
            if (overdueMonths.length > 1)
                message += "Total em aberto: " + money(total) + ".\n";
            return message + "Pode me confirmar o pagamento? Obrigado.";
        }
        if (dueReminder(unit) !== null) {
            var m = new Date().getMonth();
            var due = dueDateFor(unit, m);
            var dueLabel = due
                ? ", que vence em " +
                  String(due.getDate()).padStart(2, "0") +
                  "/" +
                  String(due.getMonth() + 1).padStart(2, "0")
                : "";
            return (
                greeting +
                "Passando para lembrar do aluguel da " +
                unit.name +
                dueLabel +
                ", no valor de " +
                money(rentForMonth(unit, selectedYear, m)) +
                ". Obrigado."
            );
        }
        return null;
    }

    function chargeUrl(unit) {
        var msg = chargeMessage(unit);
        if (!msg) return "";
        var base = whatsappUrl(unit.tenantPhone);
        return (
            (base ? base : "https://wa.me/") +
            "?text=" +
            encodeURIComponent(msg)
        );
    }

    function tenantActions(unit) {
        var actions = "";
        var charge = chargeUrl(unit);
        if (charge) {
            actions +=
                '<button class="tenant-action charge-btn" type="button" aria-label="Cobrar ' +
                escapeHtml(unit.tenantName || "inquilino") +
                ' pelo WhatsApp" data-tenant-action data-charge-unit="' + escapeHtml(unit.id) + '">Cobrar</button>';
        }
        var whatsapp = whatsappUrl(unit.tenantPhone);
        if (whatsapp && !charge) {
            actions +=
                '<a class="tenant-action" href="' +
                escapeHtml(whatsapp) +
                '" target="_blank" rel="noopener noreferrer" aria-label="Falar com ' +
                escapeHtml(unit.tenantName || "inquilino") +
                ' pelo WhatsApp" data-tenant-action><svg class="tenant-whatsapp-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a9.82 9.82 0 0 0-8.46 14.81L2.5 21.5l4.84-.99A9.82 9.82 0 1 0 12 2Z"></path><path fill="#ffffff" d="M16.97 14.54c-.2.56-1.13 1.03-1.57 1.1-.42.07-.96.1-1.55-.09-.35-.11-.8-.26-1.38-.51-2.43-1.05-4.02-3.51-4.14-3.67-.12-.16-.99-1.32-.99-2.52 0-1.2.63-1.79.85-2.03.22-.24.48-.3.64-.3.16 0 .32 0 .46.01.15.01.35-.06.55.42.2.48.67 1.65.73 1.77.06.12.1.27.02.43-.08.16-.12.27-.24.41-.12.14-.25.31-.36.42-.12.12-.24.25-.1.49.14.24.63 1.04 1.35 1.68.93.83 1.72 1.09 1.96 1.21.24.12.38.1.52-.06.14-.16.6-.7.76-.94.16-.24.32-.2.54-.12.22.08 1.39.66 1.63.78.24.12.4.18.46.28.06.1.06.58-.14 1.14Z"></path></svg></a>';
        }
        if (unit.tenantEmail) {
            actions +=
                '<a class="tenant-action" href="mailto:' +
                encodeURIComponent(unit.tenantEmail) +
                '" target="_blank" rel="noopener noreferrer" aria-label="Enviar e-mail para ' +
                escapeHtml(unit.tenantName || "inquilino") +
                '" data-tenant-action>✉️</a>';
        }
        return actions;
    }

    function onboardingStorageKey() {
        return "controle-alugueis-onboarding-" + (firebaseUser ? firebaseUser.uid : "local");
    }

    function onboardingProgress() {
        try { return JSON.parse(localStorage.getItem(onboardingStorageKey()) || "{}") || {}; }
        catch (error) { return {}; }
    }

    function saveOnboardingProgress(progress) {
        localStorage.setItem(onboardingStorageKey(), JSON.stringify(progress || {}));
    }

    function onboardingSteps() {
        var enterprise = state.empreendimentos[0] || {};
        var enterpriseReady = state.empreendimentos.some(function (item) {
            return item.name && item.name !== DEFAULT_ENTERPRISE_NAME;
        });
        var unitReady = state.units.length > 0;
        var contractReady = state.units.some(function (unit) {
            return String(unit.tenantName || "").trim() && Number.isInteger(Number(unit.dueDay));
        });
        var progress = onboardingProgress();
        return {
            enterprise: enterprise,
            enterpriseReady: enterpriseReady,
            unitReady: unitReady,
            contractReady: contractReady,
            chargesReady: progress.chargesReviewed === true,
            progress: progress
        };
    }

    function renderOnboarding() {
        if (!onboardingContent) return;
        var steps = onboardingSteps();
        var completed = [steps.enterpriseReady, steps.unitReady, steps.contractReady, steps.chargesReady]
            .filter(Boolean).length;
        var enterpriseAction = steps.enterpriseReady
            ? '<span class="onboarding-done">Concluído</span>'
            : '<div class="onboarding-enterprise"><input id="onboardingEnterpriseName" maxlength="80" placeholder="Ex.: Residencial Boa Vista" value="' + escapeHtml(steps.enterprise.name === DEFAULT_ENTERPRISE_NAME ? "" : steps.enterprise.name || "") + '"><button id="onboardingSaveEnterprise" class="btn btn-primary" type="button">Salvar</button></div>';
        var unitAction = steps.unitReady
            ? '<span class="onboarding-done">Concluído</span>'
            : '<button id="onboardingAddUnit" class="btn btn-primary" type="button">Cadastrar unidade</button>';
        var contractAction = steps.contractReady
            ? '<span class="onboarding-done">Concluído</span>'
            : steps.unitReady
                ? '<button id="onboardingEditContract" class="btn btn-ghost" type="button">Completar contrato</button>'
                : '<span class="onboarding-wait">Disponível após a unidade</span>';
        var chargesAction = steps.chargesReady
            ? '<span class="onboarding-done">Concluído</span>'
            : '<button id="onboardingReviewCharges" class="btn btn-ghost" type="button">Revisar cobrança</button>';
        onboardingContent.innerHTML = '<div class="onboarding-progress"><strong>' + completed + '/4 concluídos</strong><span>Você pode concluir agora ou continuar depois.</span></div>' +
            '<ol class="onboarding-steps">' +
            '<li class="' + (steps.enterpriseReady ? "is-done" : "") + '"><span>1</span><div><strong>Nomeie seu empreendimento</strong><small>Organize seus imóveis desde o início.</small>' + enterpriseAction + '</div></li>' +
            '<li class="' + (steps.unitReady ? "is-done" : "") + '"><span>2</span><div><strong>Cadastre a primeira unidade</strong><small>Inclua a identificação do imóvel.</small>' + unitAction + '</div></li>' +
            '<li class="' + (steps.contractReady ? "is-done" : "") + '"><span>3</span><div><strong>Informe o primeiro contrato</strong><small>Inquilino, valor e dia de vencimento.</small>' + contractAction + '</div></li>' +
            '<li class="' + (steps.chargesReady ? "is-done" : "") + '"><span>4</span><div><strong>Revise multa e juros</strong><small>Defina suas regras antes da primeira cobrança.</small>' + chargesAction + '</div></li></ol>';

        var saveEnterprise = document.getElementById("onboardingSaveEnterprise");
        if (saveEnterprise) saveEnterprise.addEventListener("click", function () {
            var input = document.getElementById("onboardingEnterpriseName");
            var name = input.value.trim();
            if (!name) { input.focus(); return; }
            var target = state.empreendimentos[0];
            if (target) target.name = name;
            else state.empreendimentos.push({ id: newEnterpriseId(), name: name });
            selectedEmpreendimentoId = state.empreendimentos[0].id;
            saveSelectedEmpreendimento();
            saveState();
            renderOnboarding();
        });
        var addUnit = document.getElementById("onboardingAddUnit");
        if (addUnit) addUnit.addEventListener("click", function () {
            onboardingResumeRequested = true;
            ModalManager.close(onboardingModal);
            openModal();
        });
        var editContract = document.getElementById("onboardingEditContract");
        if (editContract) editContract.addEventListener("click", function () {
            onboardingResumeRequested = true;
            ModalManager.close(onboardingModal);
            openModal(state.units[0].id);
        });
        var reviewCharges = document.getElementById("onboardingReviewCharges");
        if (reviewCharges) reviewCharges.addEventListener("click", function () {
            var progress = onboardingProgress();
            progress.chargesReviewed = true;
            saveOnboardingProgress(progress);
            renderOnboarding();
            openSettings();
        });
    }

    function maybeOpenOnboarding() {
        if (!onboardingModal || !onboardingContent || !firebaseUser || !cloudAccountApproved ||
            isPlatformAdmin(firebaseUser) || !appUnlocked) return;
        var progress = onboardingProgress();
        var steps = onboardingSteps();
        if (progress.dismissed || progress.completed || (!onboardingResumeRequested && steps.unitReady)) return;
        if (ModalManager.getOpenModal()) return;
        onboardingResumeRequested = false;
        renderOnboarding();
        ModalManager.open(onboardingModal);
    }

    function closeOnboarding(complete) {
        var progress = onboardingProgress();
        progress.dismissed = !complete;
        progress.completed = !!complete;
        progress.completedAt = complete ? Date.now() : progress.completedAt;
        saveOnboardingProgress(progress);
        onboardingResumeRequested = false;
        if (onboardingModal) ModalManager.close(onboardingModal);
    }

    function isMobileNavigation() {
        return window.matchMedia && window.matchMedia("(max-width: 680px)").matches;
    }

    function updateMobileMonthToolbar() {
        if (!mobileMonthToolbar) return;
        var show = isMobileNavigation() && !mobileLauncherActive && activeAppView === "units";
        mobileMonthToolbar.hidden = !show;
        if (mobileMonthLabel) mobileMonthLabel.textContent = fullMonths[mobileMonthIndex] + " de " + selectedYear;
    }

    function renderAppNavigation() {
        var validViews = ["home", "overview", "units", "financial", "reports", "tax"];
        if (validViews.indexOf(activeAppView) < 0) activeAppView = "home";
        var mobileNavigation = isMobileNavigation();
        var launcherOnly = mobileNavigation && mobileLauncherActive;
        if (!mobileNavigation && activeAppView === "units") {
            activeAppView = "home";
        }
        var navigation = document.getElementById("appNavigation");
        if (navigation) navigation.classList.toggle("is-launcher", launcherOnly);
        updateMobileMonthToolbar();

        document.querySelectorAll("[data-app-view-panel]").forEach(function (panel) {
            var view = panel.dataset.appViewPanel;
            var back = panel.querySelector(":scope > .mobile-view-back");
            // A Central de Relatórios é uma tela completa no celular e precisa
            // do mesmo retorno explícito para Início que as demais seções.
            // Imposto de Renda mantém seu próprio botão Fechar.
            var reportView = view === "tax";
            if (mobileNavigation && !launcherOnly && view === activeAppView && !reportView) {
                if (!back) {
                    back = document.createElement("button");
                    back.type = "button";
                    back.className = "mobile-view-back";
                    back.innerHTML = '<span aria-hidden="true">←</span> Início';
                    back.addEventListener("click", closeMobileShortcut);
                    panel.insertBefore(back, panel.firstChild);
                }
                back.hidden = false;
            } else if (back) back.hidden = true;
            if (mobileNavigation) {
                // No celular os atalhos são telas exclusivas: nunca deixa conteúdo
                // de outro atalho visível. Na abertura, ficam somente os botões.
                panel.hidden = launcherOnly || view !== activeAppView;
                return;
            }
            // No desktop, Início mantém o resumo mensal e as unidades juntos.
            panel.hidden = view === "units"
                ? activeAppView !== "home"
                : view !== activeAppView;
        });

        var financialView = document.getElementById("financialView");
        if (financialView) {
            financialView.classList.toggle(
                "is-mobile-expenses-focus",
                mobileNavigation &&
                    !launcherOnly &&
                    activeAppView === "financial" &&
                    activeMobileShortcut === "expenses"
            );
        }

        document.querySelectorAll("[data-app-view]").forEach(function (button) {
            var selected = mobileNavigation
                ? !launcherOnly && (button.dataset.appNavKey === activeMobileShortcut ||
                    (button.dataset.appNavKey === "reports" && activeMobileShortcut === "tax"))
                : !launcherOnly && (button.dataset.appView === activeAppView ||
                    (button.dataset.appView === "reports" && activeAppView === "tax"));
            button.classList.toggle("is-active", selected);
            button.setAttribute("aria-current", selected ? "page" : "false");
        });

        if (mobileNavigation) {
            document.querySelectorAll("[data-app-nav-key]").forEach(function (button) {
                var selected = !launcherOnly &&
                    button.dataset.appNavKey === activeMobileShortcut;
                button.classList.toggle("is-active", selected);
                button.setAttribute("aria-current", selected ? "page" : "false");
            });
        }
        ["addUnit", "mobileAddUnit"].forEach(function (id) {
            var button = document.getElementById(id);
            if (button) button.hidden = launcherOnly || (mobileNavigation ? activeAppView !== "units" : activeAppView !== "home");
        });
    }

    function centerGridMonthCell(target, behavior) {
        if (!target || !tableWrap) return;
        var frozenColumn = grid.querySelector("thead th:first-child");
        var wrapRect = tableWrap.getBoundingClientRect();
        var targetRect = target.getBoundingClientRect();
        var frozenWidth = frozenColumn ? frozenColumn.getBoundingClientRect().width : 0;
        var usableWidth = Math.max(0, wrapRect.width - frozenWidth);
        if (!usableWidth) return;

        // Trabalha com a posição efetivamente renderizada: é mais confiável
        // com coluna sticky, zoom e larguras diferentes de tela.
        var desiredCenter = wrapRect.left + frozenWidth + usableWidth / 2;
        var currentCenter = targetRect.left + targetRect.width / 2;
        var maxScrollLeft = Math.max(0, tableWrap.scrollWidth - tableWrap.clientWidth);
        lastGridScrollLeft = Math.max(0, Math.min(
            maxScrollLeft,
            tableWrap.scrollLeft + currentCenter - desiredCenter
        ));
        tableWrap.scrollTo({ left: lastGridScrollLeft, behavior: behavior || "auto" });
    }

    function focusCurrentMonthInGrid() {
        if (!tableWrap || tableWrap.hidden) return;
        var monthHeaders = grid.querySelectorAll("thead th");
        if (monthHeaders.length < 2) return;
        var currentMonthIndex = new Date().getMonth();
        var target = grid.querySelector("thead th.month-current") ||
            monthHeaders[currentMonthIndex + 1];
        if (!target) return;

        // Aguarda a abertura da tela e a coluna fixa receber sua largura final.
        window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () {
                centerGridMonthCell(target, "smooth");
            });
        });
    }

    function closeMobileShortcut() {
        if (!isMobileNavigation()) return;
        if (history.state && history.state.controleAlugueisNavigation) {
            history.back();
            return;
        }
        mobileLauncherActive = true;
        activeMobileShortcut = "";
        activeAppView = "home";
        actionCenterExpanded = false;
        renderAppNavigation();
        renderActionCenter();
        scrollPageToTop();
    }

    function openMobileToday() {
        activeMobileShortcut = "home";
        actionCenterExpanded = true;
        showAppView("home", { fromHistory: true });
        renderActionCenter();
        var next = Object.assign({}, history.state || {}, mobileNavigationState());
        // Se já estamos em uma tela do app, Hoje a substitui. Assim o Voltar
        // retorna ao menu, e não reabre uma tela antiga de forma inesperada.
        if (history.state && history.state.controleAlugueisNavigation) {
            history.replaceState(next, "");
        } else {
            history.pushState(next, "");
        }
    }

    function mobileNavigationState() {
        return {
            controleAlugueisNavigation: true,
            appView: activeAppView,
            mobileShortcut: activeMobileShortcut,
            mobileLauncher: mobileLauncherActive,
            actionCenterExpanded: actionCenterExpanded === true
        };
    }

    function pushMobileNavigationState() {
        if (!isMobileNavigation()) return;
        var next = mobileNavigationState();
        var current = history.state || {};
        if (current.controleAlugueisNavigation &&
            current.appView === next.appView &&
            current.mobileShortcut === next.mobileShortcut &&
            current.mobileLauncher === next.mobileLauncher &&
            current.actionCenterExpanded === next.actionCenterExpanded) return;
        history.pushState(next, "");
    }

    function restoreMobileNavigationState(saved) {
        if (!isMobileNavigation() || ModalManager.getOpenModal()) return;
        saved = saved || {};
        if (saved.controleAlugueisNavigation) {
            activeAppView = ["home", "overview", "units", "financial", "reports", "tax"]
                .indexOf(saved.appView) >= 0 ? saved.appView : "home";
            activeMobileShortcut = typeof saved.mobileShortcut === "string"
                ? saved.mobileShortcut : "";
            mobileLauncherActive = saved.mobileLauncher === true;
            actionCenterExpanded = saved.actionCenterExpanded === true;
        } else {
            activeAppView = "home";
            activeMobileShortcut = "";
            mobileLauncherActive = true;
            actionCenterExpanded = false;
        }
        renderAppNavigation();
        renderActionCenter();
        scrollPageToTop();
        if (!mobileLauncherActive && activeAppView === "units") {
            window.setTimeout(focusCurrentMonthInGrid, 0);
        }
    }

    function showAppView(view, options) {
        options = options || {};
        collapseRetractablePanels();
        activeAppView = view;
        if (isMobileNavigation()) {
            mobileLauncherActive = false;
            renderAppNavigation();
            if (!options.fromHistory) pushMobileNavigationState();
            window.setTimeout(function () {
                var panel = document.querySelector('[data-app-view-panel="' + view + '"]');
                if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
                if (view === "units") focusCurrentMonthInGrid();
            }, 0);
            return;
        }
        renderAppNavigation();
        scrollPageToTop();
    }

    window.addEventListener("popstate", function (event) {
        // Os manipuladores de modal fecham primeiro o conteúdo sobreposto.
        // Depois disso, o estado subjacente pode ser reaplicado com segurança.
        window.setTimeout(function () {
            if (!ModalManager.getOpenModal()) restoreMobileNavigationState(event.state);
        }, 0);
    });

    function render() {
        if (tableWrap.scrollLeft > 0) lastGridScrollLeft = tableWrap.scrollLeft;
        renderAppNavigation();
        //--------------------------------------------------------------------------------------------
        document.getElementById("yearLabel").textContent = selectedYear;
        renderEmpreendimentoFilter();
        updateAppTitle();
        var hasUnits = scopedUnits().length > 0;
        var visibleUnits = filteredUnits();
        grid.hidden = !hasUnits || visibleUnits.length === 0;
        empty.hidden = hasUnits;
        filterEmpty.hidden = !hasUnits || visibleUnits.length > 0;
        renderActionCenter();
        renderOverview();
        renderContractsDashboard();
        renderGrid(visibleUnits);
        renderRolePermissions();
        if (didInitialScroll && visibleUnits.length > 0)
            tableWrap.scrollLeft = lastGridScrollLeft;
        renderSummary();
        renderExpenses();
        renderTaxDashboard();
        renderPlanUsage();
        setTimeout(maybeOpenOnboarding, 0);
    }



    function chargeKindLabel(kind) {
        return { whatsapp: "Mensagem por WhatsApp", ligacao: "Ligação", contato: "Contato realizado", promessa: "Promessa de pagamento", nota: "Observação" }[kind] || "Contato realizado";
    }

    function chargeLogDate(value) {
        return isValidDateValue(value) ? new Date(value + "T12:00:00") : null;
    }

    function lateInstallmentKeysForUnit(unit) {
        var ledger = unit && unit.lateLedger && typeof unit.lateLedger === "object" ? unit.lateLedger : {};
        return months.reduce(function (keys, _, month) {
            var key = monthKey(month);
            if (effectiveStatus(unit, month) === "atrasado" || statusFor(unit, month) === "atrasado" || ledger[key] === true || ledger[key] === "open") keys.push(key);
            return keys;
        }, []);
    }

    function renderChargeHistory(unit) {
        var list = document.getElementById("chargeHistoryList");
        if (!list) return;
        if (!unit) {
            list.innerHTML = '<p class="rent-changes-empty">Salve a unidade antes de registrar cobranças.</p>';
            return;
        }
        var entries = (unit.chargeLog || []).slice().sort(function (a, b) {
            return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
        });
        if (!entries.length) {
            list.innerHTML = '<p class="rent-changes-empty">Nenhuma cobrança registrada.</p>';
            return;
        }
        list.innerHTML = entries.slice(0, 8).map(function (entry) {
            var meta = [entry.date ? formatTimelineDate(entry.date) : "", entry.promisedDate ? "prometeu pagar em " + formatTimelineDate(entry.promisedDate) : "", entry.nextActionDate ? "próxima ação: " + formatTimelineDate(entry.nextActionDate) : ""].filter(Boolean).join(" · ");
            return '<div class="charge-history-row"><div><strong>' + escapeHtml(chargeKindLabel(entry.kind)) + '</strong><span>' + escapeHtml(meta || "Sem data informada") + (entry.note ? " · " + escapeHtml(entry.note) : "") + '</span></div></div>';
        }).join("");
    }

    function openChargeModal(unitId, installmentKey) {
        var unit = state.units.find(function (item) { return item.id === unitId; });
        if (!unit) return;
        chargeModalUnitId = unit.id;
        chargeModalHandledLateKeys = typeof installmentKey === "string" && /^\d{4}-\d{2}$/.test(installmentKey) ? [installmentKey] : [];
        var hasLateInstallment = chargeModalHandledLateKeys.length > 0;
        chargeModalContext.textContent = unit.name + (unit.tenantName ? " · " + unit.tenantName : "") +
            (hasLateInstallment ? ". Esta cobrança será vinculada somente à parcela selecionada. Agende um retorno apenas se quiser ser lembrado depois." : ". Registre o contato e, se necessário, defina um próximo passo.");
        chargeType.value = "whatsapp";
        chargeDate.value = new Date().toISOString().slice(0, 10);
        chargePromisedDate.value = "";
        chargeNextActionDate.value = "";
        chargeNote.value = "";
        ModalManager.open(chargeModal);
    }

    function saveChargeRecord(openWhatsapp) {
        if (!requireWorkspacePermission("manageCollections")) return;
        var unit = state.units.find(function (item) { return item.id === chargeModalUnitId; });
        if (!unit) return;
        if (!isValidDateValue(chargeDate.value)) {
            chargeDate.focus();
            return;
        }
        // A cobrança registrada trata as parcelas em atraso existentes neste momento.
        // Novos atrasos futuros continuam aparecendo normalmente como ação pendente.
        var handledLateKeys = chargeModalHandledLateKeys.slice();
        var entry = {
            id: "charge-" + Date.now().toString(36),
            createdAt: new Date().toISOString(),
            date: chargeDate.value,
            kind: chargeType.value,
            note: String(chargeNote.value || "").trim().slice(0, 220),
            promisedDate: isValidDateValue(chargePromisedDate.value) ? chargePromisedDate.value : "",
            nextActionDate: isValidDateValue(chargeNextActionDate.value) ? chargeNextActionDate.value : "",
            handledLateKeys: handledLateKeys
        };
        unit.chargeLog = [entry].concat(unit.chargeLog || []).slice(0, 40);
        createVersionedBackup("Registro de cobrança", unit.name + " · " + (unit.tenantName || ""));
        recordOperation("Cobrança registrada", unit.name + " · " + chargeKindLabel(entry.kind));
        saveState();
        render();
        renderChargeHistory(unit);
        ModalManager.close(chargeModal);
        chargeModalUnitId = null;
        chargeModalHandledLateKeys = [];
        if (openWhatsapp) {
            var url = chargeUrl(unit);
            if (url) window.open(url, "_blank", "noopener");
        }
    }

    // Indicador independente da grade: parcelas pendentes que vencem nos
    // próximos dias do calendário, inclusive o primeiro vencimento do contrato.
    function upcomingInstallmentDays(unit, limitDays) {
        if (!unit || !String(unit.tenantName || "").trim()) return null;
        var today = new Date();
        today.setHours(0, 0, 0, 0);
        var year = today.getFullYear();
        var month = today.getMonth();
        var ym = String(year) + "-" + String(month + 1).padStart(2, "0");
        var startYm = unit.startYm || contractMonthValue(unit.startDate);
        var endYm = unit.endYm || contractMonthValue(unit.endDate);
        if (isValidStartYm(startYm) && ym < startYm) return null;
        if (isValidStartYm(endYm) && ym > endYm) return null;

        var statuses = unit.status && typeof unit.status === "object" ? unit.status : {};
        if (statuses[ym] && statuses[ym] !== "pendente") return null;

        var due = null;
        if (isValidDateValue(unit.startDate) && unit.startDate.slice(0, 7) === ym) {
            due = new Date(unit.startDate + "T00:00:00");
        } else if (Number.isInteger(unit.dueDay) && unit.dueDay >= 1 && unit.dueDay <= 31) {
            due = new Date(year, month, Math.min(unit.dueDay, new Date(year, month + 1, 0).getDate()));
        }
        if (!due || isNaN(due.getTime())) return null;
        var days = Math.round((due - today) / 86400000);
        return days >= 0 && days <= limitDays ? days : null;
    }

    function renderOverview() {
        var container = document.getElementById("overviewDashboard");
        if (!container) return;
        var today = new Date();
        var currentMonth = today.getMonth();
        var units = scopedUnits();
        var occupied = units.filter(function (unit) {
            return isActive(unit, currentMonth) && String(unit.tenantName || "").trim();
        }).length;
        var occupancy = units.length ? Math.round((occupied / units.length) * 100) : 0;
        var dueSoon = units.filter(function (unit) {
            var reminder = upcomingInstallmentDays(unit, 7);
            return reminder !== null;
        }).length;
        var contractsEnding = units.filter(function (unit) {
            var end = chargeLogDate(unit.endDate);
            if (!end) return false;
            var days = Math.ceil((end - today) / 86400000);
            return days >= 0 && days <= 60;
        }).length;
        var vacant = Math.max(0, units.length - occupied);
        container.innerHTML =
            '<div class="overview-heading"><p>OPERAÇÃO</p><h2>Visão geral</h2><span>Contratos, ocupação e próximos passos do empreendimento.</span></div>' +
            '<div class="overview-grid">' +
                '<article><span>Ocupação</span><strong>' + occupancy + '%</strong><small>' + occupied + ' de ' + units.length + ' unidades</small></article>' +
                '<article><span>Vencem em 7 dias</span><strong>' + dueSoon + '</strong><small>parcelas para acompanhar</small></article>' +
                '<article><span>Contratos a vencer</span><strong>' + contractsEnding + '</strong><small>nos próximos 60 dias</small></article>' +
                '<article><span>Unidades vagas</span><strong>' + vacant + '</strong><small>disponíveis para locação</small></article>' +
            '</div>';
    }

    function renderContractsDashboard() {
        var container = document.getElementById("contractsDashboard");
        if (!container) return;
        var today = new Date(); today.setHours(0, 0, 0, 0);
        var currentMonth = today.getMonth();
        var active = [], renewals = [], pending = [], closed = [];
        scopedUnits().forEach(function (unit) {
            if (isActive(unit, currentMonth)) {
                active.push(unit);
                var end = chargeLogDate(unit.endDate);
                var endDays = end ? Math.ceil((end - today) / 86400000) : null;
                if (endDays !== null && endDays >= 0 && endDays <= 60) renewals.push({ unit: unit, days: endDays });
                var status = displayStatus(unit, currentMonth);
                var partial = partialPaymentInfo(unit, currentMonth);
                if (status === "atrasado" || partial) pending.push({ unit: unit, status: status, partial: partial });
            }
            (unit.contractHistory || []).forEach(function (contract) {
                closed.push({ unit: unit, contract: contract });
            });
        });
        renewals.sort(function (a, b) { return a.days - b.days; });
        closed.sort(function (a, b) { return String(b.contract.endDate || b.contract.endYm || "").localeCompare(String(a.contract.endDate || a.contract.endYm || "")); });
        function row(label, name, detail, button, attributes, tone) {
            return '<article class="contract-panel-row ' + (tone || "") + '"><div><strong>' + escapeHtml(label) + '</strong><span>' + escapeHtml(name) + '</span></div><em>' + escapeHtml(detail) + '</em><button class="btn ' + (tone === "is-pending" ? "btn-primary" : "btn-ghost") + '" type="button" ' + attributes + '>' + button + '</button></article>';
        }
        function section(title, items, empty) {
            return '<section class="contract-panel-section"><h3>' + title + '</h3>' + (items.length ? items.join("") : '<p>' + empty + '</p>') + '</section>';
        }
        var renewalRows = renewals.slice(0, 3).map(function (item) {
            return row(item.unit.name, item.unit.tenantName || "Sem inquilino", "Vence em " + item.days + " dia" + (item.days === 1 ? "" : "s"), "Revisar", 'data-contract-review="' + escapeHtml(item.unit.id) + '"', "is-renewal");
        });
        var pendingRows = pending.slice(0, 4).map(function (item) {
            var detail = item.partial ? "Saldo " + money(item.partial.balanceWithCharges) : "Parcela em atraso";
            return row(item.unit.name, item.unit.tenantName || "Sem inquilino", detail, item.partial ? "Ver" : "Cobrar", 'data-contract-collect="' + escapeHtml(item.unit.id) + '" data-contract-month="' + currentMonth + '"', "is-pending");
        });
        var closedRows = closed.slice(0, 3).map(function (item) {
            var endDate = item.contract.endDate || (item.contract.endYm ? item.contract.endYm + "-01" : "");
            return row(item.unit.name, item.contract.tenantName || "Inquilino anterior", endDate ? "Encerrado em " + formatTimelineDate(endDate) : "Contrato encerrado", "Documentos", 'data-contract-documents="' + escapeHtml(item.unit.id) + '"', "is-closed");
        });
        container.innerHTML = '<header class="contracts-dashboard-heading"><div><p>ACOMPANHAMENTO</p><h2>Contratos</h2><span>Renovações, pendências e encerramentos em um só lugar.</span></div></header>' +
            '<div class="contracts-summary"><span><small>Ativos</small><b>' + active.length + '</b></span><span class="is-renewal"><small>Renovação</small><b>' + renewals.length + '</b></span><span class="is-pending"><small>Pendências</small><b>' + pending.length + '</b></span><span class="is-closed"><small>Encerrados</small><b>' + closed.length + '</b></span></div>' +
            section("Renovação nos próximos 60 dias", renewalRows, "Nenhum contrato próximo do vencimento.") +
            section("Com pendências", pendingRows, "Nenhuma pendência contratual no momento.") +
            section("Encerrados recentemente", closedRows, "Nenhum contrato encerrado registrado.");
        container.querySelectorAll("[data-contract-review]").forEach(function (button) { button.addEventListener("click", function () { openModal(button.dataset.contractReview); }); });
        container.querySelectorAll("[data-contract-collect]").forEach(function (button) { button.addEventListener("click", function () { openPaymentAdjust(button.dataset.contractCollect, Number(button.dataset.contractMonth), true); }); });
        container.querySelectorAll("[data-contract-documents]").forEach(function (button) { button.addEventListener("click", function () { openReportDetail("documents"); }); });
    }

    function renderActionCenter() {
        var container = document.getElementById("actionCenter");
        if (!container) return;
        var today = new Date(); today.setHours(0, 0, 0, 0);
        var weekEnd = new Date(today); weekEnd.setDate(weekEnd.getDate() + 7);
        var urgent = [], week = [], decisions = [], completedCharges = [];
        var currentMonth = today.getMonth();
        var weekStart = new Date(today);
        weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));

        function add(list, title, description, unitId, action, recordId, recordType) {
            list.push({
                title: title,
                description: description,
                unitId: unitId || "",
                action: action || "",
                recordId: recordId || "",
                recordType: recordType || ""
            });
        }

        function renewalAlert(endDays) {
            if (endDays < 0 || endDays > 60) return null;
            if (endDays <= 30) {
                return {
                    list: urgent,
                    title: "Renovação · formalizar ou alinhar desocupação",
                    detail: "Marco de 30 dias: formalize a renovação ou alinhe a desocupação conforme o contrato."
                };
            }
            if (endDays <= 45) {
                return {
                    list: week,
                    title: "Renovação · apresentar condições",
                    detail: "Marco de 45 dias: apresente as condições de renovação e eventual reajuste."
                };
            }
            return {
                list: decisions,
                title: "Renovação · iniciar conversa",
                detail: "Marco de 60 dias: pergunte sobre o interesse na renovação."
            };
        }

        scopedUnits().forEach(function (unit) {
            months.forEach(function (_, month) {
                var key = monthKey(month);
                var ledger = unit.lateLedger && typeof unit.lateLedger === "object" ? unit.lateLedger : {};
                var wasCharged = (unit.chargeLog || []).some(function (entry) {
                    // Apenas uma cobrança vinculada a uma única parcela a considera tratada.
                    // Registros antigos e os registros amplos anteriores voltam a aparecer
                    // para não esconder parcelas que não foram efetivamente cobradas.
                    return Array.isArray(entry.handledLateKeys) &&
                        entry.handledLateKeys.length === 1 &&
                        entry.handledLateKeys[0] === key;
                });
                if (!wasCharged && (effectiveStatus(unit, month) === "atrasado" || statusFor(unit, month) === "atrasado" || ledger[key] === true || ledger[key] === "open")) {
                    var amount = (ledger[key] === true || ledger[key] === "open") ? historicLateRent(unit, key) : (updatedAmount(unit, month) === null ? rentForMonth(unit, selectedYear, month) : updatedAmount(unit, month));
                    add(urgent, unit.name + " · parcela em atraso", fullMonths[month] + " · " + money(amount), unit.id, "charge", key, "late");
                }
            });
            (unit.chargeLog || []).forEach(function (entry) {
                var registeredAt = chargeLogDate(entry.date) || new Date(entry.createdAt || 0);
                if (Array.isArray(entry.handledLateKeys) && entry.handledLateKeys.length === 1 &&
                    !isNaN(registeredAt.getTime()) && registeredAt >= weekStart && registeredAt <= new Date(today.getTime() + 86399999)) {
                    var installmentKey = entry.handledLateKeys[0];
                    var installmentMonth = Number(installmentKey.slice(5, 7)) - 1;
                    add(completedCharges, unit.name + " · cobrança registrada",
                        (fullMonths[installmentMonth] || "Parcela") + " · " + chargeKindLabel(entry.kind),
                        unit.id, "", entry.id, "completed-charge");
                }
                var date = chargeLogDate(entry.nextActionDate);
                if (!date) return;
                var label = unit.name + " · retorno de cobrança";
                var detail = (unit.tenantName || "Inquilino") + " · " + chargeKindLabel(entry.kind);
                if (date <= today) add(urgent, label, detail + " · ação prevista para " + formatTimelineDate(entry.nextActionDate), unit.id, "charge", entry.id, "charge");
                else if (date <= weekEnd) add(week, label, detail + " · em " + formatTimelineDate(entry.nextActionDate), unit.id, "charge", entry.id, "charge");
            });
            if (selectedYear === today.getFullYear() && isActive(unit, currentMonth)) {
                var reminder = dueReminder(unit);
                if (reminder !== null && reminder >= 0 && reminder <= 7) {
                    add(week, unit.name + " · vencimento próximo", (unit.tenantName || "Inquilino") + " · vence em " + reminder + " dia(s)", unit.id, "open");
                }
            }
            (unit.rescissionCalculations || []).forEach(function (rescission) {
                if (!rescission || rescission.status === "quitado" || rescission.status === "encerrado") return;
                (rescission.installments || []).forEach(function (installment, installmentIndex) {
                    if (!installment || installment.paidAt || !isValidDateValue(installment.dueDate)) return;
                    var dueDate = new Date(installment.dueDate + "T12:00:00");
                    var target = dueDate <= today ? urgent : dueDate <= weekEnd ? week : null;
                    if (!target) return;
                    add(target, unit.name + " · parcela do acordo" + (dueDate < today ? " em atraso" : " próxima"),
                        "Rescisão · " + money(installment.amount) + " · vence " + formatTimelineDate(installment.dueDate),
                        unit.id, "rescission:" + rescission.id + ":" + installmentIndex, rescission.id, "rescission-installment");
                });
            });
            if (!String(unit.tenantName || "").trim()) {
                add(decisions, unit.name + " · unidade vaga", "Defina se deseja iniciar uma nova locação.", unit.id, "open");
            } else if (isValidDateValue(unit.endDate)) {
                var endDate = chargeLogDate(unit.endDate);
                var endDays = Math.ceil((endDate - today) / 86400000);
                var alert = renewalAlert(endDays);
                if (alert) {
                    var decision = state.renewalDecisions[unit.id] || "A decidir";
                    add(alert.list, unit.name + " · " + alert.title + " em " + endDays + " dia(s)",
                        unit.tenantName + " · " + alert.detail + " Situação: " + decision + ".",
                        unit.id, "decision");
                }
            }
        });

        state.tasks.filter(function (task) { return !task.done; }).forEach(function (task) {
            var date = chargeLogDate(task.dueDate);
            var target = !date || date <= today ? urgent : date <= weekEnd ? week : null;
            if (target) add(target, "Tarefa · " + task.title, date ? "Prazo: " + formatTimelineDate(task.dueDate) : "Sem prazo definido", task.unitId, "task:" + task.id, task.id, "task");
        });

        var taxReviewCount = scopedExpenses().filter(function (expense) {
            return expense.ym.slice(0, 4) === String(selectedYear) && expense.taxTreatment !== "dedutivel" && expense.taxTreatment !== "nao_dedutivel";
        }).length;
        if (taxReviewCount) add(week, "Classificação fiscal pendente", taxReviewCount + " gasto(s) aguardando revisão para o IR.", "", "tax");

        function rows(items, empty, tone) {
            if (!items.length) return '<p class="operations-empty">' + empty + '</p>';
            return items.slice(0, 8).map(function (item) {
                var button = item.recordType === "completed-charge"
                    ? '<span class="action-completed-label">Registrada</span>'
                    : item.recordType === "charge"
                        ? '<button class="btn btn-ghost" type="button" data-complete-charge-followup="' + escapeHtml(item.unitId) + '" data-charge-record-id="' + escapeHtml(item.recordId) + '">Concluir</button>'
                    : item.action === "charge" ? '<button class="btn btn-ghost" type="button" data-register-charge="' + escapeHtml(item.unitId) + '" data-charge-month="' + escapeHtml(item.recordId) + '">Cobrar</button>' :
                    item.action === "decision" ? '<button class="btn btn-ghost" type="button" data-open-unit="' + escapeHtml(item.unitId) + '">Decidir</button>' :
                    item.action === "tax" ? '<button class="btn btn-ghost" type="button" data-open-tax-dashboard>Revisar</button>' :
                    item.action && item.action.indexOf("task:") === 0 ? '<button class="btn btn-ghost" type="button" data-task-done="' + escapeHtml(item.action.slice(5)) + '">Concluir</button>' :
                    item.action && item.action.indexOf("rescission:") === 0 ? '<button class="btn btn-ghost" type="button" data-rescission-installment="' + escapeHtml(item.action.slice(11)) + '" data-rescission-unit="' + escapeHtml(item.unitId) + '">Dar baixa</button>' :
                    item.unitId ? '<button class="btn btn-ghost" type="button" data-open-unit="' + escapeHtml(item.unitId) + '">Ver</button>' : "";
                var removeButton = item.recordType === "charge"
                    ? '<button class="btn btn-danger" type="button" data-delete-charge-record="' + escapeHtml(item.unitId) + '" data-charge-record-id="' + escapeHtml(item.recordId) + '">Excluir</button>'
                    : item.recordType === "task"
                        ? '<button class="btn btn-danger" type="button" data-delete-task="' + escapeHtml(item.recordId) + '">Excluir</button>'
                        : "";
                return '<div class="operations-row action-priority-row ' + tone + '"><div><strong>' + escapeHtml(item.title) + '</strong><span>' + escapeHtml(item.description) + '</span></div><div class="action-row-actions">' + button + removeButton + '</div></div>';
            }).join("");
        }

        var attentionCount = urgent.length + week.length + decisions.length;
        var chargeCount = urgent.filter(function (item) { return item.action === "charge" && item.recordType !== "charge"; }).length;
        var followUpCount = urgent.concat(week).filter(function (item) { return item.recordType === "charge"; }).length;
        var taskCount = urgent.filter(function (item) { return item.action && item.action.indexOf("task:") === 0; }).length;
        var fiscalCount = week.filter(function (item) { return item.action === "tax"; }).length;
        var dueCount = week.filter(function (item) { return item.action === "open"; }).length;
        var summaryParts = [];
        if (chargeCount) summaryParts.push(chargeCount + " " + (chargeCount === 1 ? "cobrança" : "cobranças"));
        if (followUpCount) summaryParts.push(followUpCount + " " + (followUpCount === 1 ? "retorno" : "retornos"));
        if (dueCount) summaryParts.push(dueCount + " " + (dueCount === 1 ? "vencimento" : "vencimentos"));
        if (fiscalCount) summaryParts.push(fiscalCount + " revisão fiscal");
        if (taskCount) summaryParts.push(taskCount + " " + (taskCount === 1 ? "tarefa" : "tarefas"));
        if (decisions.length) summaryParts.push(decisions.length + " decisão" + (decisions.length === 1 ? "" : "ões"));
        var badge = attentionCount
            ? '<div class="action-count-explainer"><span class="action-alert-badge" aria-hidden="true">' + attentionCount + '</span><span><strong>' + attentionCount + ' ' + (attentionCount === 1 ? 'ação pendente' : 'ações pendentes') + '</strong><small>' + escapeHtml(summaryParts.join(" · ")) + '</small></span></div>'
            : '<span class="action-ok-badge" aria-label="Sem ações pendentes">✓</span>';
        var taskForm = '<form id="operationalTaskForm" class="operational-task-form"><input id="operationalTaskTitle" type="text" maxlength="140" placeholder="Ex.: Cobrar comprovante" required><input id="operationalTaskDue" type="date"><button class="btn btn-primary" type="submit">Adicionar</button></form>';
        var completedMarkup = completedCharges.length
            ? '<div class="completed-charge-list"><h4>Cobranças registradas</h4>' + rows(completedCharges, "", "is-completed") + '</div>'
            : "";
        var detail = '<div class="action-priority-grid">' +
            '<section class="action-priority-section is-urgent"><h3>Urgente hoje</h3>' + rows(urgent, "Nada urgente no momento.", "is-urgent") + '</section>' +
            '<section class="action-priority-section"><h3>Esta semana</h3>' + rows(week, "Nenhuma ação prevista para os próximos 7 dias.", "is-week") + completedMarkup + '</section>' +
            '<section class="action-priority-section"><h3>Decisões de contrato</h3>' + rows(decisions, "Nenhuma decisão de contrato pendente.", "is-decision") + '</section>' +
            '</div><section class="action-tasks-panel"><h3>Tarefas manuais</h3>' + taskForm + '</section>';
        var isMobileToday = isMobileNavigation() && activeAppView === "home";
        function mobileSection(title, items, empty, tone) {
            var visible = items.slice(0, 3);
            var more = items.length > visible.length
                ? '<details class="action-today-more"><summary>Ver mais ' + (items.length - visible.length) + '</summary>' + rows(items.slice(visible.length), "", tone) + '</details>'
                : "";
            return '<section class="action-today-section ' + tone + '"><header><h3>' + title + '</h3><b>' + items.length + '</b></header>' + rows(visible, empty, tone) + more + '</section>';
        }
        var mobileDetail = '<div class="action-today-groups">' +
            mobileSection("Urgente", urgent, "Nada urgente hoje.", "is-urgent") +
            mobileSection("Próximos 7 dias", week, "Nenhuma ação para esta semana.", "is-week") +
            mobileSection("Contratos", decisions, "Nenhuma decisão pendente.", "is-decision") +
            '</div>' +
            (completedCharges.length ? '<details class="action-today-more action-today-completed"><summary>Cobranças registradas (' + completedCharges.length + ')</summary>' + rows(completedCharges, "", "is-completed") + '</details>' : '') +
            '<details class="action-today-tasks"><summary>Tarefas manuais</summary>' + taskForm + '</details>';

        var compactSummary = attentionCount
            ? attentionCount + " " + (attentionCount === 1 ? "ação pendente" : "ações pendentes")
            : "Nenhuma pendência agora";
        var shieldIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 6v5.2c0 4.8-3.3 8.3-8 9.8-4.7-1.5-8-5-8-9.8V6l8-3Z"></path>' +
            (attentionCount ? '' : '<path d="m8.6 12.1 2.1 2.1 4.7-4.7"></path>') + '</svg>';
        var navAlert = document.getElementById("actionAlertNav");
        var navAlertBadge = document.getElementById("actionAlertNavBadge");
        var homeNav = document.querySelector('[data-app-nav-key="home"]');
        var homeBadge = document.getElementById("homeAlertBadge");
        if (navAlert) {
            navAlert.classList.toggle("has-alert", attentionCount > 0);
            navAlert.classList.toggle("is-clear", attentionCount === 0);
            navAlert.setAttribute("aria-label", attentionCount ? compactSummary + ". Abrir ações." : "Sem pendências. Abrir ações.");
            navAlert.title = attentionCount ? compactSummary : "Sem pendências";
        }
        if (navAlertBadge) {
            navAlertBadge.hidden = attentionCount === 0;
            navAlertBadge.textContent = attentionCount || "";
        }
        if (homeNav) {
            homeNav.classList.toggle("has-alert", attentionCount > 0);
            homeNav.setAttribute("aria-label", attentionCount ? compactSummary + ". Abrir Hoje." : "Hoje. Sem pendências.");
        }
        if (homeBadge) {
            homeBadge.hidden = attentionCount === 0;
            homeBadge.textContent = attentionCount || "";
        }

        container.classList.remove("is-compact");
        container.classList.toggle("is-today-mobile", isMobileToday);
        container.hidden = !actionCenterExpanded;
        container.innerHTML = actionCenterExpanded
            ? '<div class="action-center-heading"><div class="action-title"><h2>' + (isMobileToday ? "Hoje" : "O que precisa de ação") + '</h2><p>' + (isMobileToday ? "Prioridades para agir agora." : "Prioridades, cobranças e decisões do portfólio.") + '</p></div><div class="action-heading-controls">' + badge + '</div></div><div class="action-center-detail">' + (isMobileToday ? mobileDetail : detail) + '</div>'
            : "";

        var toggleActionCenter = document.getElementById("toggleActionCenter");
        if (toggleActionCenter) toggleActionCenter.addEventListener("click", function () {
            actionCenterExpanded = false;
            // No celular, ocultar encerra a tela exclusiva de Cobranças/Ações.
            // Manter o painel home ativo sem conteúdo deixava uma faixa vazia.
            if (isMobileNavigation() && (activeMobileShortcut === "charges" || activeMobileShortcut === "alerts")) {
                closeMobileShortcut();
                return;
            }
            renderActionCenter();
        });
        var taskFormElement = document.getElementById("operationalTaskForm");
        if (taskFormElement) taskFormElement.addEventListener("submit", function (event) {
            event.preventDefault();
            var title = String(document.getElementById("operationalTaskTitle").value || "").trim();
            var dueDate = document.getElementById("operationalTaskDue").value;
            if (!title) return;
            state.tasks.push({ id: "task-" + Date.now().toString(36), title: title, dueDate: isValidDateValue(dueDate) ? dueDate : "", unitId: "", done: false, createdAt: new Date().toISOString() });
            saveState(); render();
        });
        container.querySelectorAll("[data-open-unit]").forEach(function (button) { button.addEventListener("click", function () { openModal(button.dataset.openUnit); }); });
        container.querySelectorAll("[data-register-charge]").forEach(function (button) { button.addEventListener("click", function () { openChargeModal(button.dataset.registerCharge, button.dataset.chargeMonth || ""); }); });
        container.querySelectorAll("[data-complete-charge-followup]").forEach(function (button) { button.addEventListener("click", function () {
            var unit = state.units.find(function (item) { return item.id === button.dataset.completeChargeFollowup; });
            var entry = unit && (unit.chargeLog || []).find(function (item) { return item.id === button.dataset.chargeRecordId; });
            if (!entry) return;
            entry.nextActionDate = "";
            createVersionedBackup("Retorno de cobrança concluído", unit.name);
            recordOperation("Retorno de cobrança concluído", unit.name);
            saveState();
            render();
        }); });
        container.querySelectorAll("[data-task-done]").forEach(function (button) { button.addEventListener("click", function () {
            var task = state.tasks.find(function (item) { return item.id === button.dataset.taskDone; });
            if (task) { task.done = true; saveState(); render(); }
        }); });
        container.querySelectorAll("[data-rescission-installment]").forEach(function (button) { button.addEventListener("click", function () {
            var parts = String(button.dataset.rescissionInstallment || "").split(":");
            var unit = state.units.find(function (item) { return item.id === button.dataset.rescissionUnit; });
            var record = unit && (unit.rescissionCalculations || []).find(function (item) { return item.id === parts[0]; });
            var installment = record && record.installments && record.installments[Number(parts[1])];
            if (!installment || !window.confirm("Confirmar recebimento de " + money(installment.amount) + "?")) return;
            installment.paidAt = new Date().toISOString();
            if (record.installments.every(function (item) { return !!item.paidAt; })) record.status = "quitado";
            createVersionedBackup("Parcela de rescisão recebida", unit.name);
            recordOperation("Parcela de rescisão recebida", unit.name + " · " + money(installment.amount));
            saveState(); render();
        }); });
        container.querySelectorAll("[data-delete-charge-record]").forEach(function (button) { button.addEventListener("click", function () {
            var unit = state.units.find(function (item) { return item.id === button.dataset.deleteChargeRecord; });
            if (!unit || !window.confirm("Excluir este registro de cobrança?")) return;
            unit.chargeLog = (unit.chargeLog || []).filter(function (entry) {
                return entry.id !== button.dataset.chargeRecordId;
            });
            createVersionedBackup("Remoção de registro de cobrança", unit.name);
            recordOperation("Registro de cobrança removido", unit.name);
            saveState();
            render();
        }); });
        container.querySelectorAll("[data-delete-task]").forEach(function (button) { button.addEventListener("click", function () {
            var task = state.tasks.find(function (item) { return item.id === button.dataset.deleteTask; });
            if (!task || !window.confirm("Excluir esta tarefa?")) return;
            createVersionedBackup("Remoção de tarefa", task.title);
            recordOperation("Tarefa removida", task.title);
            state.tasks = state.tasks.filter(function (item) { return item.id !== task.id; });
            saveState();
            render();
        }); });
        container.querySelectorAll("[data-open-tax-dashboard]").forEach(function (button) { button.addEventListener("click", function () {
            taxDashboardExpanded = true;
            activeMobileShortcut = "tax";
            showAppView("tax");
            render();
        }); });
    }

    function exportOperationalCsv() {
        var rows = [["Unidade","Empreendimento","Inquilino","Aluguel atual","Status atual","Atrasos 12 meses","Decisão de renovação"]];
        scopedUnits().forEach(function (unit) {
            var current = new Date().getFullYear() === selectedYear ? new Date().getMonth() : 0;
            rows.push([unit.name, empreendimentoName(unit.empreendimentoId), unit.tenantName || "", String(rentForMonth(unit, selectedYear, current) || 0).replace(".",","), displayStatus(unit,current), lateRecurrenceStatus(unit,selectedYear,current).count, state.renewalDecisions[unit.id] || ""]);
        });
        var csv = "\ufeff" + rows.map(function(row){return row.map(function(cell){return '"' + String(cell).replace(/"/g,'""') + '"';}).join(";");}).join("\n");
        var url = URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8;"})), link=document.createElement("a");
        link.href=url; link.download="controle-alugueis-"+selectedYear+".csv"; link.click(); URL.revokeObjectURL(url);
    }

    // Retorna o contrato encerrado que abrangia determinado mês.
    // É usado somente para a visualização histórica da grade; não
    // transforma o contrato arquivado em contrato ativo.
    function archivedContractForMonth(unit, month) {
        if (!unit || !Array.isArray(unit.contractHistory)) return null;

        var key = monthKey(month);

        /*
         * IMPORTANTE:
         * "Contrato arquivado" representa somente um contrato que já
         * terminou. Portanto ele NUNCA pode ocupar meses posteriores
         * ao mês em que o arquivamento foi feito.
         *
         * Contratos antigos podem ter sido salvos com endYm vazio ou até
         * com uma data futura. Como a unidade já está sem contrato ativo,
         * usamos o mês atual como limite máximo de segurança.
         */
        var now = new Date();
        var archiveCutoff =
            now.getFullYear() +
            "-" +
            String(now.getMonth() + 1).padStart(2, "0");

        for (var i = unit.contractHistory.length - 1; i >= 0; i--) {
            var contract = unit.contractHistory[i];
            if (!contract) continue;

            var startOk =
                !isValidStartYm(contract.startYm) ||
                key >= contract.startYm;

            /*
             * Se houver endYm, ele define o fim do contrato.
             * Porém, como este contrato está arquivado, nunca permitimos
             * que o histórico avance para um mês futuro em relação ao
             * arquivamento atual.
             */
            var contractEnd = isValidStartYm(contract.endYm)
                ? contract.endYm
                : archiveCutoff;

            if (contractEnd > archiveCutoff) {
                contractEnd = archiveCutoff;
            }

            var endOk = key <= contractEnd;

            if (startOk && endOk) return contract;
        }

        return null;
    }

    // Último contrato conhecido, apenas para contextualizar uma unidade vaga
    // no cabeçalho. A competência da grade continua sendo decidida somente por
    // archivedContractForMonth, para nunca estender um contrato além do fim.
    function latestArchivedContract(unit) {
        if (!unit || !Array.isArray(unit.contractHistory)) return null;
        return unit.contractHistory.slice().sort(function (left, right) {
            var leftEnd = String(left && (left.endYm || contractMonthValue(left.endDate)) || "");
            var rightEnd = String(right && (right.endYm || contractMonthValue(right.endDate)) || "");
            return rightEnd.localeCompare(leftEnd);
        })[0] || null;
    }


    function energyPaidIndicator(unitId, month) {
        var reference = selectedYear + "-" + String(month + 1).padStart(2, "0");
        var allocation = (state.energyAllocations || []).find(function (item) {
            return item.reference === reference &&
                (item.readings || []).some(function (reading) {
                    return reading.unitId === unitId;
                });
        });
        if (!allocation) return "";

        var reading = (allocation.readings || []).find(function (item) {
            return item.unitId === unitId;
        });
        var paid = reading && reading.paid === true;
        return '<button class="energy-paid-indicator' + (paid ? '' : ' is-pending') + '" type="button" data-energy-toggle="' + escapeHtml(allocation.id) + '" data-energy-unit="' + escapeHtml(unitId) + '" title="' + (paid ? 'Energia paga — toque para desfazer' : 'Marcar energia como paga') + '" aria-label="' + (paid ? 'Energia paga — toque para desfazer' : 'Marcar energia como paga') + '">⚡</button>' + (paid ? '<button class="utility-proof energy-proof" type="button" data-energy-image="' + escapeHtml(allocation.id) + '" data-energy-unit="' + escapeHtml(unitId) + '" title="Gerar comprovante de energia" aria-label="Gerar comprovante de energia">🧾</button>' : '');
    }

    function waterRateIndicator(unitId, month) {
        var reference = selectedYear + "-" + String(month + 1).padStart(2, "0");
        var allocation = (state.waterAllocations || []).find(function (item) {
            return item.reference === reference && (item.readings || []).some(function (reading) { return reading.unitId === unitId; });
        });
        if (!allocation) return "";
        var reading = (allocation.readings || []).find(function (item) { return item.unitId === unitId; });
        var paid = reading && reading.paid === true;
        return '<button class="energy-paid-indicator water-rate-indicator' + (paid ? '' : ' is-pending') + '" type="button" data-water-toggle="' + escapeHtml(allocation.id) + '" data-water-unit="' + escapeHtml(unitId) + '" title="' + (paid ? 'Água paga — toque para desfazer' : 'Marcar água como paga') + '" aria-label="' + (paid ? 'Água paga — toque para desfazer' : 'Marcar água como paga') + '">💧</button>' + (paid ? '<button class="utility-proof water-proof" type="button" data-water-image="' + escapeHtml(allocation.id) + '" data-water-unit="' + escapeHtml(unitId) + '" title="Gerar comprovante de água" aria-label="Gerar comprovante de água">🧾</button>' : '');
    }

    function archivedMonthCell(unit, month, currentMonth) {
        var contract = archivedContractForMonth(unit, month);
        if (!contract) return null;
        var key = monthKey(month);
        var payment = getPaymentRecord(unit, selectedYear, month);
        var ledger = unit.lateLedger && typeof unit.lateLedger === "object" ? unit.lateLedger : {};
        var historicStatus = ledger[key] === "open" ? "Em atraso" :
            (ledger[key] === "paid" || (payment && payment.historicContractId === contract.id) ? "Pago" : "Encerrado");
        var tenantName = String(contract.tenantName || "").trim() || "Contrato anterior";

        return (
            '<td class="' +
            (month === currentMonth ? "month-current" : "") +
            '">' +
            '<div class="status-cell is-historical"><div class="status-inactive" aria-label="Contrato anterior de ' + escapeHtml(tenantName) + '">' +
            '<span>' + escapeHtml(tenantName) + '</span><small>' + historicStatus + ' · ' + money(contract.rent) + '</small>' +
            "</div>" +
            energyPaidIndicator(unit.id, month) + waterRateIndicator(unit.id, month) +
            "</div></td>"
        );
    }

    function settledMonthIndexes(units) {
        return months.map(function (_, monthIndex) {
            var applicable = units.filter(function (unit) {
                return String(unit.tenantName || "").trim() && isActive(unit, monthIndex);
            });
            if (!applicable.length) return -1;
            return applicable.every(function (unit) {
                var status = displayStatus(unit, monthIndex);
                return status === "pago" || status === "pago-atrasado";
            }) ? monthIndex : -1;
        }).filter(function (monthIndex) { return monthIndex >= 0; });
    }

    

    function renderGrid(visibleUnits) {
    var currentMonth =
        new Date().getFullYear() === selectedYear
            ? new Date().getMonth()
            : -1;
    var completedMonths = settledMonthIndexes(scopedUnits());
    // O mês em andamento continua como contexto principal da grade, mesmo que
    // todas as parcelas já estejam pagas. Só pode ser ocultado após a virada.
    var hideableCompletedMonths = completedMonths.filter(function (index) {
        return index !== currentMonth;
    });
    var renderedMonthIndexes = months.map(function (_, index) { return index; }).filter(function (index) {
        // No ano em andamento, a grade termina no mês atual. Assim não há
        // colunas de meses futuros ainda sem movimentação; meses anteriores
        // com pendências continuam disponíveis normalmente.
        var isFutureMonth = currentMonth >= 0 && index > currentMonth;
        return !isFutureMonth && (showSettledMonths || hideableCompletedMonths.indexOf(index) < 0);
    });
    // No celular a grade apresenta uma competência por vez. Os controles acima
    // permitem visitar qualquer mês, inclusive os que já foram concluídos.
    if (isMobileNavigation()) renderedMonthIndexes = [mobileMonthIndex];
    updateMobileMonthToolbar();
    if (settledMonthsToolbar) {
        settledMonthsToolbar.hidden = isMobileNavigation() || hideableCompletedMonths.length === 0;
        settledMonthsSummary.textContent = hideableCompletedMonths.length
            ? hideableCompletedMonths.length +
                (hideableCompletedMonths.length === 1 ? " mês concluído " : " meses concluídos ") +
                (showSettledMonths
                    ? (hideableCompletedMonths.length === 1 ? "visível" : "visíveis")
                    : (hideableCompletedMonths.length === 1 ? "oculto" : "ocultos"))
            : "";
        toggleSettledMonths.textContent = showSettledMonths ? "Ocultar meses concluídos" : "Reexibir meses concluídos";
    }

    var head =
        '<tr><th scope="col">Unidade</th>' +
        renderedMonthIndexes
            .map(function (i) {
                var month = months[i];
                return (
                    '<th scope="col" class="' +
                    (i === currentMonth ? "month-current" : "") +
                    '">' +
                    month +
                    "</th>"
                );
            })
            .join("") +
        "</tr>";

    grid.querySelector("thead").innerHTML = head;

    grid.querySelector("tbody").innerHTML = visibleUnits
        .map(function (unit) {
            var cells = renderedMonthIndexes
                .map(function (i) {
                    if (!String(unit.tenantName || "").trim()) {
                        var archivedCell = archivedMonthCell(
                            unit,
                            i,
                            currentMonth
                        );

                        if (archivedCell) return archivedCell;
                    }

					if (!String(unit.tenantName || "").trim()) {
						return (
							'<td class="' +
							(i === currentMonth ? "month-current" : "") +
                            '"><div class="status-cell is-vacant"><div class="status-inactive" aria-label="Unidade vaga"><span>Unidade vaga</span></div>' + energyPaidIndicator(unit.id, i) + waterRateIndicator(unit.id, i) + '</div></td>'
						);
					}

					if (!isActive(unit, i)) {
						var historicalCell = archivedMonthCell(unit, i, currentMonth);
						if (historicalCell) return historicalCell;
						return (
							'<td class="' +
							(i === currentMonth ? "month-current" : "") +
                            '"><div class="status-cell is-vacant"><div class="status-inactive" aria-label="Unidade vaga"><span>Unidade vaga</span></div>' + energyPaidIndicator(unit.id, i) + waterRateIndicator(unit.id, i) + '</div></td>'
						);
					}

                    var status = displayStatus(unit, i);
                    var partial = partialPaymentInfo(unit, i);
                    var hasBalanceAgreement = !!(partial && isValidDateValue(partial.balanceDueDate));

                    var icon = partial
                            ? "◐"
                            :
                        status === "pago" || status === "pago-atrasado"
                            ? "✓"
                            : status === "atrasado"
                            ? "!"
                            : "-";

                    var label =
                        partial
                            ? (hasBalanceAgreement ? "Acordo" : "Parcial")
                            : status === "pago-atrasado"
                            ? "Pago com atraso"
                            : status === "pago"
                            ? "Pago"
                            : status === "atrasado"
                            ? "Atrasado"
                            : "Pendente";

                    var lateDays =
                        status === "atrasado"
                            ? daysOverdue(unit, i)
                            : null;

                    var dayLabel =
                        lateDays === null
                            ? ""
                            : lateDays +
                              (lateDays === 1 ? " dia" : " dias");

                    var statusDays = dayLabel
                        ? '<span class="status-days">' +
                          dayLabel +
                          "</span>"
                        : "";

                    var amount =
                        status === "atrasado"
                            ? updatedAmount(unit, i)
                            : null;

                    var statusAmount = partial
                        ? '<span class="status-amount">Recebido ' + money(partial.totalReceived) +
                          '</span><span class="status-balance">Falta ' + money(partial.balanceWithCharges) + '</span>' +
                          (partial.discounted > 0 ? '<span class="status-days">Desconto ' + money(partial.discounted) + '</span>' : '') +
                          (hasBalanceAgreement
                              ? '<span class="status-days">Saldo vence ' + escapeHtml(formatTimelineDate(partial.balanceDueDate)) + '</span>'
                              : '')
                        : amount === null
                            ? ""
                            : '<span class="status-amount">' + money(amount) + "</span>";

                    var ariaLabel = dayLabel
                        ? label + ", " + dayLabel
                        : label;

                    // ==================================================
                    // RECIBO
                    // ==================================================

                    var receipt =
                        status === "pago" ||
                        status === "pago-atrasado"
                            ? '<button class="receipt-btn" type="button" data-receipt-unit="' +
                              escapeHtml(unit.id) +
                              '" data-receipt-month="' +
                              i +
                              '" aria-label="Gerar recibo" title="Gerar recibo do aluguel">🧾</button>'
                            : "";

                    // ==================================================
                    // AJUSTE MANUAL DO PAGAMENTO
                    //
                    // O botão aparece para QUALQUER pagamento.
                    // Não depende mais de paymentHistory existir.
                    // ==================================================

                    var adjustPayment =
                        status === "pago" ||
                        status === "pago-atrasado"
                            ? '<button class="payment-adjust-btn" type="button" data-adjust-unit="' +
                              escapeHtml(unit.id) +
                              '" data-adjust-month="' +
                              i +
                              '" aria-label="Ajustar pagamento" title="Ajustar pagamento">✏️</button>'
                            : "";

                    var energyIndicator = energyPaidIndicator(unit.id, i);
                    var waterIndicator = waterRateIndicator(unit.id, i);
                    var hasSecondaryActions = !!(receipt || adjustPayment);
                    var futurePending = status === "pendente" && (
                        selectedYear > new Date().getFullYear() ||
                        (selectedYear === new Date().getFullYear() && currentMonth >= 0 && i > currentMonth)
                    );
                    var secondaryActions = hasSecondaryActions
                        ? '<div class="cell-payment-actions">' + adjustPayment + receipt + '</div>'
                        : "";
                    var overlappingContract = archivedContractForMonth(unit, i);
                    var overlapNotice = overlappingContract
                        ? '<span class="contract-overlap-notice">Também: ' + escapeHtml(overlappingContract.tenantName || "contrato anterior") + ' · encerrado. Confira as parcelas no histórico.</span>'
                        : "";

                    return (
                        '<td class="payment-month-cell ' +
                        (i === currentMonth ? "month-current " : "") +
                        '">' +
                        '<div class="status-cell' +
                        (futurePending ? " is-future-pending" : "") +
                        '">' +

                        '<button class="status-btn chip-' +
                        status + (partial ? " is-partial" : "") +
                        '" data-unit="' +
                        escapeHtml(unit.id) +
                        '" data-month="' +
                        i +
                        '" aria-label="' +
                        ariaLabel +
                        '">' +

                        icon +

                        '<span class="status-label">' +
                        label +
                        "</span>" +

                        statusDays +
                        statusAmount +

                        "</button>" +

                        secondaryActions +
                        energyIndicator +
                        waterIndicator +
                        overlapNotice +

                        "</div>" +
                        "</td>"
                    );
                })
                .join("");

            var historicalMobileContract = isMobileNavigation() && !isActive(unit, mobileMonthIndex)
                ? archivedContractForMonth(unit, mobileMonthIndex)
                : null;
            var lastArchivedContract = null;
            var displayTenantName = historicalMobileContract
                ? String(historicalMobileContract.tenantName || "").trim()
                : String(unit.tenantName || "").trim() || String(lastArchivedContract && lastArchivedContract.tenantName || "").trim();
            var displayRent = historicalMobileContract
                ? Math.max(0, Number(historicalMobileContract.rent) || 0)
                : Math.max(0, Number(lastArchivedContract && lastArchivedContract.rent) || 0);
            var displayDueDay = historicalMobileContract
                ? Number(historicalMobileContract.dueDay)
                : Number(unit.dueDay || (lastArchivedContract && lastArchivedContract.dueDay));
            var hasCurrentContract = !!displayTenantName;

            var dueDay =
                hasCurrentContract &&
                Number.isInteger(displayDueDay) &&
                displayDueDay >= 1 &&
                displayDueDay <= 31
                    ? '<span class="due-day">Vence dia ' +
                      displayDueDay +
                      "</span>"
                    : "";

			var recurrence = lateRecurrenceStatus(unit, selectedYear, currentMonth >= 0 ? currentMonth : 0);
            var recurrenceBadge = recurrence.count
                ? '<span class="tenant-recurrence ' + (recurrence.reached ? "is-alert" : "") + '" title="' + escapeHtml(recurrence.label) + '">⚠ ' + recurrence.count + (recurrence.count === 1 ? ' atraso' : ' atrasos') + '</span>'
                : "";
			var tenant = displayTenantName
				? '<span class="tenant-name">' + escapeHtml(displayTenantName) + "</span>" +
                  ((historicalMobileContract || lastArchivedContract) ? '<span class="historical-contract-note">Encerrado</span>' : recurrenceBadge)
				: '<span class="tenant-name tenant-no-contract">Sem contrato ativo</span>';

            var now = new Date();

			var currentRent = historicalMobileContract || lastArchivedContract
				? displayRent
				: String(unit.tenantName || "").trim()
				? rentForMonth(
					  unit,
					  now.getFullYear(),
					  now.getMonth()
				  )
				: 0;

            var enterprise =
                '<span class="enterprise-name">' +
                escapeHtml(
                    empreendimentoName(unit.empreendimentoId)
                ) +
                "</span>";

            var reminderDays = historicalMobileContract ? null : dueReminder(unit);

            var dueSoon =
                reminderDays === null
                    ? ""
                    : '<span class="due-soon' + (reminderDays === 0 ? ' is-today' : '') + '">' +
                      (reminderDays === 0
                          ? "Vence hoje"
                          : reminderDays === 1
                          ? "Vence amanhã"
                          : "Vence em " +
                            reminderDays +
                            " dias") +
                      "</span>";

            var compactActions = !historicalMobileContract && tenantActions(unit)
                ? '<details class="unit-context-menu" data-tenant-action><summary aria-label="Mais ações para ' +
                  escapeHtml(unit.name) +
                  '">⋯</summary><div class="unit-context-actions">' +
                  tenantActions(unit) +
                  '</div></details>'
                : "";

            return (
                '<tr><th scope="row">' +
                '<div class="unit-cell" data-edit="' +
                escapeHtml(unit.id) +
                '" role="button" tabindex="0">' +

                '<span class="unit-name">' +
                escapeHtml(unit.name) +
                "</span>" +

                tenant +

                '<span class="unit-financial-line"><span class="rent">' +
                money(currentRent) +
                "</span>" +
                dueDay +
                "</span>" +
                dueSoon +

                '<span class="tenant-actions">' +
                (!historicalMobileContract ? tenantActions(unit) : "") +
                "</span>" +
                compactActions +

                "</div>" +
                "</th>" +

                cells +

                "</tr>"
            );
        })
        .join("");

    // ==========================================================
    // TOTAIS
    // ==========================================================

    grid.querySelector("tfoot").innerHTML =
        '<tr><th scope="row">Total recebido</th>' +
        renderedMonthIndexes
            .map(function (i) {
                // A tabela e o dashboard precisam usar exatamente a mesma regra:
                // apenas parcelas com status Pago entram em "Recebido".
                var total = monthlyFinancialMetrics(
                    scopedUnits(),
                    selectedYear,
                    i
                ).received;

                return '<td><button class="received-total-button" type="button" data-received-breakdown="' + i +
                    '" aria-label="Ver composição do total recebido de ' + escapeHtml(months[i]) + '"><strong>' + money(total) +
                    '</strong><small>Ver composição</small></button></td>';
            })
            .join("") +
        "</tr>" +

        '<tr><th scope="row">Juros e Multa</th>' +
        renderedMonthIndexes
            .map(function (i) {
                var totals = scopedUnits().reduce(
                    function (sum, unit) {
                        var charges = receivedChargesForMonth([unit], selectedYear, i);
                        sum.interest += charges.interest;
                        sum.fine += charges.fine;
                        return sum;
                    },
                    { interest: 0, fine: 0 }
                );

                return '<td><span class="received-charges-total">' +
                    '<span>Juros <strong>' + money(totals.interest) + '</strong></span>' +
                    '<span>Multa <strong>' + money(totals.fine) + '</strong></span>' +
                    '</span></td>';
            })
            .join("") +
        "</tr>";

    grid.querySelectorAll("[data-received-breakdown]").forEach(function (button) {
        button.addEventListener("click", function () {
            openReceivedBreakdown(Number(button.dataset.receivedBreakdown));
        });
    });

    // ==========================================================
    // EVENTOS DAS UNIDADES
    // ==========================================================

    grid.querySelectorAll(".unit-cell").forEach(function (button) {
        button.addEventListener("click", function () {
            openModal(button.dataset.edit);
        });

        button.addEventListener("keydown", function (event) {
            if (
                event.key === "Enter" ||
                event.key === " "
            ) {
                event.preventDefault();
                openModal(button.dataset.edit);
            }
        });
    });

    // ==========================================================
    // AÇÕES DO INQUILINO
    // ==========================================================

    grid.querySelectorAll("[data-tenant-action]").forEach(function (link) {
        link.addEventListener("click", function (event) {
            event.stopPropagation();
            if (link.dataset.chargeUnit) {
                event.preventDefault();
                openChargeModal(link.dataset.chargeUnit);
            }
        });

        link.addEventListener("keydown", function (event) {
            event.stopPropagation();
        });
    });

    // ==========================================================
    // BOTÕES DE STATUS
    // ==========================================================

    grid.querySelectorAll(".status-btn").forEach(function (button) {
        button.addEventListener("click", function () {
            toggleStatus(
                button.dataset.unit,
                Number(button.dataset.month)
            );
        });
    });

    // ==========================================================
    // BOTÕES DE RECIBO
    // ==========================================================

    grid.querySelectorAll(".receipt-btn").forEach(function (button) {
        button.addEventListener("click", function (event) {
            event.stopPropagation();

            openReceipt(
                button.dataset.receiptUnit,
                Number(button.dataset.receiptMonth)
            );
        });
    });

    // ==========================================================
    // BOTÕES DE AJUSTE MANUAL
    // ==========================================================

    grid.querySelectorAll(".payment-adjust-btn").forEach(function (button) {
        button.addEventListener("click", function (event) {
            event.stopPropagation();

            openPaymentAdjust(
                button.dataset.adjustUnit,
                Number(button.dataset.adjustMonth)
            );
        });
    });

    // ==========================================================
    // SCROLL INICIAL
    // ==========================================================

    if (!didInitialScroll) {
        didInitialScroll = true;

        window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () {
                scrollToCurrentMonth(currentMonth);
            });
        });
    }
}

    function scrollToCurrentMonth(currentMonth) {
        if (currentMonth < 0) {
            tableWrap.scrollLeft = 0;
            return;
        }
        centerGridMonthCell(grid.querySelector("thead th.month-current"), "auto");
    }

    function lateReportBreakdown(unit) {
        var history = Array.isArray(unit.contractHistory)
            ? unit.contractHistory.slice()
            : [];
        var lateLedger = unit.lateLedger && typeof unit.lateLedger === "object"
            ? unit.lateLedger
            : {};
        var current = { tenantName: unit.tenantName || "", openLate: 0, paidLate: 0 };
        var historical = {};

        function historicalEntry(contract) {
            var name = String(contract.tenantName || "Contrato anterior");
            if (!historical[name]) historical[name] = { tenantName: name, openLate: 0, paidLate: 0 };
            return historical[name];
        }

        months.forEach(function (_, month) {
            var key = monthKey(month);
            var recordedLate = lateLedger[key];
            if (isActive(unit, month)) {
                if (effectiveStatus(unit, month) === "atrasado" || statusFor(unit, month) === "atrasado" || recordedLate === true || recordedLate === "open") current.openLate += 1;
                if (isPaidLate(unit, month) || recordedLate === "paid") current.paidLate += 1;
                return;
            }

            // Depois que um contrato muda, os marcadores do contrato anterior
            // continuam no ledger. Eles só podem aparecer sob o antigo inquilino.
            var contract = history.slice().reverse().find(function (item) {
                var start = item && (item.startYm || contractMonthValue(item.startDate));
                var end = item && (item.endYm || contractMonthValue(item.endDate));
                return isValidStartYm(start) && isValidStartYm(end) && key >= start && key <= end;
            });
            if (!contract) return;
            var entry = historicalEntry(contract);
            if (recordedLate === true || recordedLate === "open" || statusFor(unit, month) === "atrasado") entry.openLate += 1;
            if (recordedLate === "paid" || unit.paidLate && unit.paidLate[key] === true) entry.paidLate += 1;
        });

        var records = [];
        if (current.openLate || current.paidLate) records.push(current);
        Object.keys(historical).forEach(function (name) {
            if (historical[name].openLate || historical[name].paidLate) records.push(historical[name]);
        });
        var openLate = records.reduce(function (sum, item) { return sum + item.openLate; }, 0);
        var paidLate = records.reduce(function (sum, item) { return sum + item.paidLate; }, 0);
        return {
            tenantName: current.openLate || current.paidLate ? current.tenantName : (records[0] && records[0].tenantName) || "",
            openLate: openLate,
            paidLate: paidLate,
            records: records
        };
    }

function renderCashForecast() {
    if (!cashForecast) return;
    var today=new Date(); today.setHours(0,0,0,0); var totals=[0,0,0], horizons=[30,60,90], next=[];
    scopedUnits().forEach(function(unit){ if(!unit.tenantName || !Number.isInteger(unit.dueDay)) return;
        for(var o=0;o<4;o++){ var base=new Date(today.getFullYear(),today.getMonth()+o,1), last=new Date(base.getFullYear(),base.getMonth()+1,0).getDate(), due=new Date(base.getFullYear(),base.getMonth(),Math.min(unit.dueDay,last));
            var ym=due.getFullYear()+"-"+String(due.getMonth()+1).padStart(2,"0"), start=unit.startDate||"", end=unit.endDate||"", value=due.getFullYear()+"-"+String(due.getMonth()+1).padStart(2,"0")+"-"+String(due.getDate()).padStart(2,"0");
            if(due<today || (start&&value<start) || (end&&value>end)) continue;
            var days=Math.ceil((due-today)/86400000), amount=Number(rentForYm(unit,ym))||0; horizons.forEach(function(h,i){if(days<=h)totals[i]+=amount}); next.push({due:due,amount:amount,unit:unit});
        }
    });
    next.sort(function(a,b){return a.due-b.due});
    cashForecast.innerHTML='<div class="cash-forecast-metrics">'+horizons.map(function(h,i){return '<div><span>Próximos '+h+' dias</span><strong>'+money(totals[i])+'</strong></div>'}).join("")+'</div><p class="cash-forecast-note">Considera contratos ativos e vencimentos previstos.</p><div class="cash-forecast-next">'+(next.slice(0,3).map(function(x){return '<span><strong>'+escapeHtml(x.unit.name)+'</strong> · '+String(x.due.getDate()).padStart(2,"0")+"/"+String(x.due.getMonth()+1).padStart(2,"0")+' · '+money(x.amount)+'</span>'}).join("")||'<span>Nenhuma receita contratada nos próximos 90 dias.</span>')+'</div>';
}
function renderUnitOverview(unit) {
    if(!unitOverview)return;
    if(!unit){unitOverview.innerHTML='<p class="field-help">Salve a unidade para ver o resumo.</p>';return;}
    var late=months.filter(function(_,m){return effectiveStatus(unit,m)==="atrasado"}).length, follow=(unit.chargeLog||[]).map(function(x){return x.nextActionDate}).filter(isValidDateValue).sort()[0];
    unitOverview.innerHTML='<div class="unit-overview-grid"><div><span>Contrato atual</span><strong>'+escapeHtml(unit.tenantName||"Unidade vaga")+'</strong></div><div><span>Aluguel</span><strong>'+(unit.tenantName?money(unit.rent):"—")+'</strong></div><div><span>Situação</span><strong>'+(late?late+" atraso(s)":"Em dia")+'</strong></div><div><span>Próxima ação</span><strong>'+(follow?formatTimelineDate(follow):"Não definida")+'</strong></div></div>';
}
function suggestAdjustment() {
    var percent=Number(state.settings.defaultAdjustmentPercent), rent=moneyInputValue(unitRent);
    if(!Number.isFinite(percent)||percent===0||!Number.isFinite(rent)){suggestedRentAdjustment.textContent="Defina o percentual padrão nas Configurações e o valor do aluguel.";return;}
    var base=unitStartYm.value?unitStartYm.value.slice(0,7):monthKey(new Date().getMonth()), p=base.split("-").map(Number), date=new Date(p[0]+1,p[1]-1,1), ym=date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0"), value=Math.round(rent*(1+percent/100)*100)/100;
    rentChangeYm.value=ym;rentChangePercent.value=String(percent);rentChangeAbsolute.value="";suggestedRentAdjustment.textContent="Sugestão: "+percent+"% em "+ymLabel(ym)+" · "+money(value)+". Revise e clique em “Adicionar reajuste”.";
}
function renderSummary() {
    var units = scopedUnits();
    var now = new Date();
    var current = now.getFullYear() === selectedYear ? now.getMonth() : -1;
    var monthLabel = current < 0 ? "Visualizando outro ano" : months[current] + " de " + selectedYear;

    // A página inicial, a grade e os relatórios usam a mesma regra: apenas o
    // contrato ativo no período compõe os totais operacionais.
    var monthlyMetrics = months.map(function (_, month) {
        return monthlyFinancialMetrics(units, selectedYear, month);
    });
    var currentMetrics = current < 0
        ? { expected: 0, received: 0, pending: 0, overdueBase: 0, overdueWithCharges: 0, overdueCount: 0 }
        : monthlyMetrics[current];
    var annual = monthlyMetrics.reduce(function (sum, metric) {
        return sum + metric.received;
    }, 0);
    var received = currentMetrics.received;
    var expected = currentMetrics.expected;
    var pending = currentMetrics.pending;
    var annualRevenueForecast = monthlyMetrics.reduce(function (sum, metric) {
        return sum + metric.expected;
    }, 0);

    var annualExpenses = scopedExpenses().reduce(function (sum, expense) {
        return sum + (expense.ym.slice(0, 4) === String(selectedYear) ? expense.amount : 0);
    }, 0);

    var currentExpenses = current < 0 ? 0 : scopedExpenses().reduce(function (sum, expense) {
        return sum + (expense.ym === monthKey(current) ? expense.amount : 0);
    }, 0);

    var annualNet = annual - annualExpenses;
    var currentNet = received - currentExpenses;
    // Ocupação fica na Visão geral e no resumo rápido da página inicial;
    // o dashboard Financeiro mostra apenas indicadores monetários.
    var occupied = current < 0 ? 0 : units.filter(function (unit) {
        return isActive(unit, current) && String(unit.tenantName || "").trim();
    }).length;
    var occupancyRate = units.length ? Math.round((occupied / units.length) * 100) : 0;
    // A inadimplência anual usa os encargos estimados; o bloco "Este mês"
    // exibe somente o principal daquele mês para manter a conciliação visível.
    var overdueCount = monthlyMetrics.reduce(function (sum, metric) {
        return sum + metric.overdueCount;
    }, 0);
    var overdueTotal = monthlyMetrics.reduce(function (sum, metric) {
        return sum + metric.overdueWithCharges;
    }, 0);
    // O card inicial é uma foto da carteira inteira, não apenas do ano da grade.
    var openLateSnapshot = openLateSnapshotMetrics(units);

    var reportRows = units.map(function (unit) {
        var lateBreakdown = lateReportBreakdown(unit);
        return {
            name: unit.name,
            tenantName: lateBreakdown.tenantName,
            enterprise: empreendimentoName(unit.empreendimentoId),
            openLate: lateBreakdown.openLate,
            paidLate: lateBreakdown.paidLate,
            records: lateBreakdown.records,
            total: lateBreakdown.openLate + lateBreakdown.paidLate
        };
    }).filter(function (row) {
        return row.total > 0;
    }).sort(function (a, b) {
        return b.total - a.total || a.name.localeCompare(b.name, "pt-BR");
    });

    var report = '<section class="summary-report late-dashboard">' +
        '<header class="late-dashboard-header"><div>' +
        '<p class="late-eyebrow">Controle financeiro</p>' +
        '<h3>Atrasos no ano</h3>' +
        '<p class="summary-report-intro">Unidades ordenadas por mais ocorrências. Cada linha identifica o contrato responsável.</p>' +
        '</div></header>' +
        (reportRows.length
            ? '<div class="late-list">' + reportRows.map(function (row) {
                var rowEnterprise = selectedEmpreendimentoId === "todos" ? " <small>(" + escapeHtml(row.enterprise) + ")</small>" : "";
                return '<div class="late-row"><div><strong>' + escapeHtml(row.name) + rowEnterprise + '</strong>' +
                    '<div class="late-contracts">' + row.records.map(function (contract) {
                        var detail = [];
                        if (contract.openLate) detail.push(contract.openLate + " em atraso");
                        if (contract.paidLate) detail.push(contract.paidLate + " pago" + (contract.paidLate === 1 ? "" : "s") + " com atraso");
                        return '<span class="late-contract-line' + (contract.openLate ? ' is-open' : '') + '"><b>' + escapeHtml(contract.tenantName || "Sem inquilino") + '</b> · ' + escapeHtml(detail.join(" · ")) + '</span>';
                    }).join("") + '</div></div><b class="late-count">' + row.total + '</b></div>';
            }).join("") + '</div>'
            : '<p class="summary-report-empty">Nenhum atraso no ano - todas as unidades em dia.</p>') +
        '</section>';

    var summaryContainer = document.getElementById("summary");
    if (summaryContainer) {
        summaryContainer.innerHTML =
            '<div id="summaryCards" class="summary-cards enterprise-dashboard-cards">' +
                '<section class="dashboard-card-group"><div class="dashboard-group-heading"><strong>Este mês</strong><span>' + monthLabel + '</span></div><div class="dashboard-group-cards">' +
                    '<article class="summary-card dashboard-card dashboard-card-primary"><div class="summary-label">Previsto</div><div class="summary-value">' + money(expected) + '</div><div class="summary-detail">Receita esperada</div></article>' +
                    '<article class="summary-card dashboard-card"><div class="summary-label">Recebido</div><div class="summary-value">' + money(received) + '</div><div class="summary-detail">Pagamentos baixados</div></article>' +
                    '<article class="summary-card summary-year dashboard-card"><div class="summary-label">A receber</div><div class="summary-value">' + money(pending) + '</div><div class="summary-detail">Parcelas ainda no prazo</div></article>' +
                    '<article class="summary-card dashboard-card"><div class="summary-label">Gastos</div><div class="summary-value">' + money(currentExpenses) + '</div><div class="summary-detail">Despesas de ' + monthLabel + '</div></article>' +
                    '<article class="summary-card dashboard-card ' + (currentNet < 0 ? 'summary-negative' : '') + '"><div class="summary-label">Lucro líquido</div><div class="summary-value">' + money(currentNet) + '</div><div class="summary-detail">Recebido menos gastos</div></article>' +
                '</div></section>' +
                '<section class="dashboard-card-group"><div class="dashboard-group-heading"><strong>No ano</strong><span>' + selectedYear + '</span></div><div class="dashboard-group-cards">' +
                    '<article class="summary-card dashboard-card dashboard-card-forecast"><div class="summary-label">Receita estimada</div><div class="summary-value">' + money(annualRevenueForecast) + '</div><div class="summary-detail">Contratos cadastrados</div></article>' +
                    '<article class="summary-card dashboard-card ' + (overdueCount ? 'summary-alert' : '') + '"><div class="summary-label">Inadimplência</div><div class="summary-value">' + money(overdueTotal) + '</div><div class="summary-detail">' + overdueCount + ' parcela' + (overdueCount === 1 ? '' : 's') + ' em aberto</div></article>' +
                '<article class="summary-card summary-year dashboard-card"><div class="summary-label">Total recebido</div><div class="summary-value">' + money(annual) + '</div><div class="summary-detail">Contratos ativos</div></article>' +
                    '<article class="summary-card summary-year dashboard-card"><div class="summary-label">Total de gastos</div><div class="summary-value">' + money(annualExpenses) + '</div><div class="summary-detail">Despesas do período</div></article>' +
                    '<article class="summary-card summary-year dashboard-card ' + (annualNet < 0 ? 'summary-negative' : '') + '"><div class="summary-label">Lucro líquido</div><div class="summary-value">' + money(annualNet) + '</div><div class="summary-detail">Recebido menos gastos</div></article>' +
                '</div></section>' +
            '</div>';
    }

    var lateReport = document.getElementById("lateReport");
    var toggleFinancialReport = document.getElementById("toggleFinancialReport");
    if (lateReport) {
        lateReport.innerHTML = report;
        lateReport.hidden = false;
    }
    if (toggleFinancialReport) {
        toggleFinancialReport.hidden = true;
    }

    var homeSnapshot = document.getElementById("homeSnapshot");
    if (homeSnapshot) {
        homeSnapshot.innerHTML =
            '<div class="home-snapshot-heading"><strong>Este mês</strong><span>' + escapeHtml(monthLabel) + '</span></div>' +
            '<div class="home-snapshot-grid">' +
                '<article class="home-snapshot-card"><span>Recebido</span><strong>' + money(received) + '</strong><small>Pagamentos baixados</small></article>' +
                '<article class="home-snapshot-card"><span>A receber</span><strong>' + money(pending) + '</strong><small>Parcelas ainda no prazo</small></article>' +
                '<article class="home-snapshot-card ' + (openLateSnapshot.count ? 'is-alert' : '') + '"><span>Em atraso</span><strong>' + money(openLateSnapshot.total) + '</strong><small>' + openLateSnapshot.count + ' parcela' + (openLateSnapshot.count === 1 ? '' : 's') + ' em aberto</small></article>' +
                '<article class="home-snapshot-card"><span>Valores gastos</span><strong>' + money(currentExpenses) + '</strong><small>Despesas deste mês</small></article>' +
                '<article class="home-snapshot-card ' + (currentNet < 0 ? 'is-negative' : '') + '"><span>Lucro líquido</span><strong>' + money(currentNet) + '</strong><small>Recebido menos gastos</small></article>' +
                '<article class="home-snapshot-card home-snapshot-card-occupancy"><span>Ocupação</span><strong>' + occupancyRate + '%</strong><small>' + occupied + ' de ' + units.length + ' unidades ocupadas</small></article>' +
            '</div>';
    }

    var mobileMonthSummary = document.getElementById("mobileMonthSummary");
    if (mobileMonthSummary) {
        mobileMonthSummary.innerHTML =
            '<div class="mobile-month-heading"><strong>Este mês</strong><span>' + escapeHtml(monthLabel) + '</span></div>' +
            '<div class="mobile-month-metrics">' +
                '<span><small>Recebido</small><b>' + money(received) + '</b></span>' +
                '<span><small>A receber</small><b>' + money(pending) + '</b></span>' +
                '<span class="' + (openLateSnapshot.count ? 'is-alert' : '') + '"><small>Em atraso</small><b>' + money(openLateSnapshot.total) + '</b></span>' +
                '<span><small>Gastos</small><b>' + money(currentExpenses) + '</b></span>' +
                '<span class="' + (currentNet < 0 ? 'is-alert' : '') + '"><small>Líquido</small><b>' + money(currentNet) + '</b></span>' +
                '<span><small>Ocupação</small><b>' + occupancyRate + '% (' + occupied + ' de ' + units.length + ')</b></span>' +
            '</div>';
    }

    applySummaryCardsVisibility();
}
    function applySummaryCardsVisibility() {
        var cards = document.getElementById("summaryCards");
        var container = document.getElementById("summary");
        // Quando fechado, o próprio contêiner sai do fluxo. Assim não sobra
        // uma faixa vazia entre o cabeçalho financeiro e os gastos.
        if (cards) cards.hidden = false;
        if (container) container.hidden = false;
        var btn = document.getElementById("toggleSummaryCards");
        if (btn) btn.hidden = true;
    }


    function renderTaxDashboard() {
        var detail = document.getElementById("taxDashboardDetail");
        var toggle = document.getElementById("toggleTaxDashboard");
        if (!detail || !toggle) return;

        var yearExpenses = scopedExpenses().filter(function (expense) {
            return expense.ym.slice(0, 4) === String(selectedYear);
        });
        var rentalReceived = months.reduce(function (sum, _, month) {
            return sum + monthlyFinancialMetrics(scopedUnits(), selectedYear, month).received;
        }, 0);
        var possibleDeductions = yearExpenses.filter(function (expense) {
            return expense.taxTreatment === "dedutivel";
        });
        var nonDeductible = yearExpenses.filter(function (expense) {
            return expense.taxTreatment === "nao_dedutivel";
        });
        var review = yearExpenses.filter(function (expense) {
            return expense.taxTreatment !== "dedutivel" && expense.taxTreatment !== "nao_dedutivel";
        });
        var deductibleTotal = possibleDeductions.reduce(function (sum, expense) { return sum + expense.amount; }, 0);
        var nonDeductibleTotal = nonDeductible.reduce(function (sum, expense) { return sum + expense.amount; }, 0);
        var reviewTotal = review.reduce(function (sum, expense) { return sum + expense.amount; }, 0);
        var base = Math.max(0, rentalReceived - deductibleTotal);

        detail.hidden = false;
        toggle.hidden = true;

        var reviewRows = review.slice().sort(function (a, b) {
            return String(b.date).localeCompare(String(a.date));
        }).slice(0, 6).map(function (expense) {
            return '<div class="tax-review-row"><div><strong>' + escapeHtml(expense.category || "Gasto") + '</strong><span>' + escapeHtml(formatExpenseDate(expense.date)) + (expense.description ? " · " + escapeHtml(expense.description) : "") + '</span></div><b>' + money(expense.amount) + '</b><button class="btn btn-ghost" type="button" data-tax-expense="' + escapeHtml(expense.id) + '">Classificar</button></div>';
        }).join("") || '<p class="operations-empty">Nenhum gasto aguardando classificação fiscal.</p>';

        detail.innerHTML =
            '<div class="tax-disclaimer">Esta é uma base de conferência, não um cálculo de imposto ou DARF. Confirme a classificação e os documentos com seu contador.</div>' +
            '<div class="tax-summary-grid">' +
                '<article><span>Aluguéis recebidos</span><strong>' + money(rentalReceived) + '</strong><small>Baixas registradas em ' + selectedYear + '</small></article>' +
                '<article class="is-deduction"><span>Possíveis deduções</span><strong>' + money(deductibleTotal) + '</strong><small>Classificadas pelo usuário</small></article>' +
                '<article class="is-base"><span>Base para conferência</span><strong>' + money(base) + '</strong><small>Recebido menos possíveis deduções</small></article>' +
                '<article><span>Não dedutíveis</span><strong>' + money(nonDeductibleTotal) + '</strong><small>Não reduzem a base</small></article>' +
                '<article class="' + (review.length ? "is-review" : "") + '"><span>A revisar</span><strong>' + money(reviewTotal) + '</strong><small>' + review.length + ' gasto' + (review.length === 1 ? "" : "s") + ' sem classificação</small></article>' +
            '</div>' +
            '<div class="tax-review-list"><div><h3>Gastos que precisam de classificação</h3><p>Marque cada lançamento como possível dedução, não dedutível ou para revisão.</p></div>' + reviewRows + '</div>';

        detail.querySelectorAll("[data-tax-expense]").forEach(function (button) {
            button.addEventListener("click", function () {
                openExpenseModal(button.dataset.taxExpense);
            });
        });
    }

    function renderExpenses() {
        expensesYear.textContent = selectedYear;

        var yearExpenses = scopedExpenses().filter(function (expense) {
            return expense.ym.slice(0, 4) === String(selectedYear);
        });

        var annualTotal = yearExpenses.reduce(function (sum, expense) {
            return sum + expense.amount;
        }, 0);

        expensesTotal.textContent = money(annualTotal);

        var categoryTotals = yearExpenses.reduce(function (totals, expense) {
            var category = String(expense.category || "Sem categoria");
            totals[category] = (totals[category] || 0) + expense.amount;
            return totals;
        }, {});

        var topCategory = Object.keys(categoryTotals).sort(function (a, b) {
            return categoryTotals[b] - categoryTotals[a];
        })[0];

        expensesCount.textContent =
            yearExpenses.length +
            (yearExpenses.length === 1 ? " lançamento" : " lançamentos");

        expensesTopCategory.textContent = topCategory
            ? "Maior categoria: " + topCategory
            : "Sem categoria principal";

        if (!yearExpenses.length) {
            expensesPreview.hidden = false;
            expensesPreview.innerHTML =
                '<div class="empty empty-inline"><p>Nenhum gasto registrado em ' + selectedYear + '.</p><button class="btn btn-primary" type="button" data-empty-expense>+ Registrar primeiro gasto</button></div>';
            expensesList.innerHTML = "";
            expensesList.hidden = true;
            toggleExpensesButton.hidden = true;
            return;
        }

        // O mês corrente já concentra a operação diária; evita repetir os
        // mesmos gastos em uma prévia adicional.
        expensesPreview.innerHTML = "";
        expensesPreview.hidden = true;

        var groups = [];

        yearExpenses.forEach(function (expense) {
            var month = Number(expense.ym.slice(5, 7)) - 1;

            var group = groups.find(function (item) {
                return item.month === month;
            });

            if (!group) {
                group = {
                    month: month,
                    items: [],
                };
                groups.push(group);
            }

            group.items.push(expense);
        });

        var actualExpenseMonth =
            selectedYear === new Date().getFullYear() ? new Date().getMonth() : -1;

        groups.sort(function (a, b) {
            if (a.month === actualExpenseMonth) return -1;
            if (b.month === actualExpenseMonth) return 1;
            return a.month - b.month;
        });

        expensesList.innerHTML = groups
            .map(function (group) {
                var subtotal = group.items.reduce(function (sum, expense) {
                    return sum + expense.amount;
                }, 0);

                var count =
                    group.items.length +
                    (group.items.length === 1 ? " lançamento" : " lançamentos");

                var rows = group.items
                    .map(function (expense) {
                        var description = expense.description
                            ? " <span>— " +
                              escapeHtml(expense.description) +
                              "</span>"
                            : "";

                        var dateLabel =
                            '<small class="expense-date">' +
                            escapeHtml(formatExpenseDate(expense.date)) +
                            "</small>";

                        var enterprise =
                            selectedEmpreendimentoId === "todos"
                                ? '<span class="enterprise-name">' +
                                  escapeHtml(
                                      empreendimentoName(
                                          expense.empreendimentoId
                                      )
                                  ) +
                                  "</span>"
                                : "";

                        return (
                            '<div class="expense-row">' +
                            dateLabel +
                            '<div class="expense-row-main">' +
                            enterprise +
                            "<strong>" +
                            escapeHtml(expense.category) +
                            "</strong>" +
                            description +
                            "</div>" +
                            "<b>" +
                            money(expense.amount) +
                            "</b>" +
                            '<button class="expense-edit" type="button" data-expense-edit="' +
                            escapeHtml(expense.id) +
                            '" aria-label="Editar gasto">✎</button>' +
                            "</div>"
                        );
                    })
                    .join("");
					
                    var isCurrentExpenseMonth = group.month === actualExpenseMonth;
                    var currentMonthClass = isCurrentExpenseMonth
                        ? " month-current"
                        : "";
                    var currentMonthDetailsClass = isCurrentExpenseMonth
                        ? " is-current-expense-month"
                        : "";
                    var openCurrentMonth = isCurrentExpenseMonth && expensesExpanded
                        ? " open"
                        : "";

                return (
                    '<details class="expense-month' + currentMonthDetailsClass + '"' + openCurrentMonth + '>' +
                    '<summary class="expense-month-header' + currentMonthClass + '">' +
                    '<div class="expense-month-title">' +
                    "<h3>" +
                    fullMonths[group.month] +
                    "</h3>" +
                    "<small>" +
                    count +
                    "</small>" +
                    "</div>" +
                    "<strong>" +
                    money(subtotal) +
                    "</strong>" +
                    "</summary>" +
                    rows +
                    "</details>"
                );
            })
            .join("");

        expensesList
            .querySelectorAll(".expense-edit")
            .forEach(function (button) {
                button.addEventListener("click", function () {
                    openExpenseModal(button.dataset.expenseEdit);
                });
            });
        applyExpensesVisibility();
    }

    function expenseMonths() {
        return expensesList.querySelectorAll("details.expense-month");
    }

    function applyExpensesVisibility() {
        var hasGroups = expenseMonths().length > 0;
        toggleExpensesButton.hidden = true;
        expensesList.hidden = false;
    }

    function toggleExpensesVisibility() {
        expensesExpanded = !expensesExpanded;
        if (!expensesExpanded) {
            expenseMonths().forEach(function (item) {
                item.open = false;
            });
        }
        applyExpensesVisibility();
    }
    function updateToggleExpensesButton() {
        var months = expenseMonths();
        toggleExpensesButton.hidden = months.length < 2;
        var allOpen =
            months.length > 0 &&
            Array.prototype.every.call(months, function (item) {
                return item.open;
            });
        toggleExpensesButton.textContent = allOpen
            ? "Recolher tudo"
            : "Expandir tudo";
    }

    function toggleAllExpenseMonths() {
        var months = expenseMonths();
        var allOpen =
            months.length > 0 &&
            Array.prototype.every.call(months, function (item) {
                return item.open;
            });
        months.forEach(function (item) {
            item.open = !allOpen;
        });
        updateToggleExpensesButton();
    }
	
	function ensurePaymentHistory(unit) {
		if (
			!unit.paymentHistory ||
			typeof unit.paymentHistory !== "object"
		) {
			unit.paymentHistory = {};
		}

		return unit.paymentHistory;
	}

    function paymentPrincipalReceived(payment) {
        if (!payment || !Array.isArray(payment.partialPayments)) return 0;
        return payment.partialPayments.reduce(function (sum, entry) {
            return sum + Math.max(0, Number(entry && entry.rentAmount) || 0);
        }, 0);
    }

    function paymentPrincipalDiscounted(payment) {
        if (!payment) return 0;
        if (Array.isArray(payment.partialPayments)) return payment.partialPayments.reduce(function (sum, entry) {
            return sum + Math.max(0, Number(entry && entry.discountAmount) || 0);
        }, 0);
        return Math.max(0, Number(payment.discountAmount) || 0);
    }

    function partialPaymentInfo(unit, month) {
        var payment = getPaymentRecord(unit, selectedYear, month);
        if (!payment || !Array.isArray(payment.partialPayments) || !payment.partialPayments.length) return null;
        var due = Math.max(0, Number(rentForMonth(unit, selectedYear, month)) || 0);
        var received = Math.min(due, paymentPrincipalReceived(payment));
        var discounted = Math.min(Math.max(0, due - received), paymentPrincipalDiscounted(payment));
        var totalReceived = payment.partialPayments.reduce(function (sum, entry) {
            return sum + Math.max(0, Number(entry && entry.totalAmount) || Number(entry && entry.rentAmount) || 0);
        }, 0);
        var balance = Math.max(0, due - received - discounted);
        var chargeBreakdown = balance > 0.009
            ? lateChargeBreakdown(unit, month, new Date())
            : null;
        var balanceCharges = chargeBreakdown
            ? Math.max(0, Number(chargeBreakdown.chargesAmount) || 0)
            : 0;
        return balance > 0.009 ? {
            due: due,
            received: received,
            discounted: discounted,
            totalReceived: totalReceived,
            balance: balance,
            balanceCharges: balanceCharges,
            balanceWithCharges: balance + balanceCharges,
            count: payment.partialPayments.length,
            balanceDueDate: isValidDateValue(payment.balanceDueDate) ? payment.balanceDueDate : ""
        } : null;
    }

    function toggleStatus(id, month) {
        if (!requireWorkspacePermission("managePayments")) return;
        var unit = state.units.find(function (item) { return item.id === id; });
        if (!unit || !isActive(unit, month)) return;
        var current = logicalStatus(unit, month);
        if (current === "pago" || current === "pago-atrasado") {
            openReceipt(id, month);
            return;
        }
        openPaymentAdjust(id, month, true);
    }

    function collapseExpenseMonths() {
        expensesList
            .querySelectorAll("details.expense-month[open]")
            .forEach(function (item) {
                item.open = false;
            });
        applyExpensesVisibility();
    }
	
	var paymentAdjustContext = null;

function paymentOccursAfterDueDay(unit, month, paidAt) {
        var due = dueDateFor(unit, month);
        var paid = paidAt ? new Date(paidAt) : null;
        if (!due || !paid || isNaN(due.getTime()) || isNaN(paid.getTime())) return false;
        var dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
        var paidDay = new Date(paid.getFullYear(), paid.getMonth(), paid.getDate()).getTime();
        return paidDay > dueDay;
    }

    function partialEntriesPaidLate(unit, month, entries) {
        return (entries || []).some(function (entry) {
            return Number(entry && entry.fineAmount) > 0 ||
                Number(entry && entry.interestAmount) > 0 ||
                paymentOccursAfterDueDay(unit, month, entry && entry.paidAt);
        });
    }

    function applyPartialPaymentEntries(unit, month, key, entries, balanceDueDate) {
        ensureFinancialHistory(unit);
        entries = (entries || []).filter(Boolean);
        unit.paidLate = unit.paidLate && typeof unit.paidLate === "object" ? unit.paidLate : {};
        unit.activePaymentDates = unit.activePaymentDates && typeof unit.activePaymentDates === "object"
            ? unit.activePaymentDates : {};

        if (!entries.length) {
            delete unit.paymentHistory[key];
            unit.status[key] = "pendente";
            delete unit.paidLate[key];
            delete unit.activePaymentDates[key];
            return { settled: false, received: 0, balance: Math.max(0, Number(rentForMonth(unit, selectedYear, month)) || 0) };
        }

        var due = Math.max(0, Number(rentForMonth(unit, selectedYear, month)) || 0);
        var principal = paymentPrincipalReceived({ partialPayments: entries });
        var discounted = paymentPrincipalDiscounted({ partialPayments: entries });
        var fine = entries.reduce(function (sum, item) { return sum + Math.max(0, Number(item.fineAmount) || 0); }, 0);
        var interest = entries.reduce(function (sum, item) { return sum + Math.max(0, Number(item.interestAmount) || 0); }, 0);
        var total = entries.reduce(function (sum, item) { return sum + Math.max(0, Number(item.totalAmount) || 0); }, 0);
        var latest = entries.slice().sort(function (left, right) {
            return String(left.paidAt || "").localeCompare(String(right.paidAt || ""));
        })[entries.length - 1];
        var settled = principal + discounted + 0.009 >= due;

        unit.paymentHistory[key] = {
            rentAmount: principal,
            discountAmount: discounted,
            fineAmount: fine,
            interestAmount: interest,
            chargesAmount: fine + interest,
            totalAmount: total,
            fineWaived: entries.some(function (item) { return item && item.fineWaived === true; }),
            interestWaived: entries.some(function (item) { return item && item.interestWaived === true; }),
            paidAt: latest.paidAt,
            notes: String(latest.notes || ""),
            partialPayments: entries,
            balanceDueDate: settled ? "" : (isValidDateValue(balanceDueDate) ? balanceDueDate : "")
        };
        unit.status[key] = settled ? "pago" : "pendente";
        if (settled) {
            unit.activePaymentDates[key] = latest.paidAt;
            if (partialEntriesPaidLate(unit, month, entries)) unit.paidLate[key] = true;
            else delete unit.paidLate[key];
        } else {
            delete unit.activePaymentDates[key];
            delete unit.paidLate[key];
        }
        return { settled: settled, received: principal, discounted: discounted, balance: Math.max(0, due - principal - discounted) };
    }

    function editPartialPayment(id, month, entryIndex) {
        openPaymentAdjust(id, month, true, entryIndex);
    }

    function deletePartialPayment(id, month, entryIndex) {
        if (!requireWorkspacePermission("managePayments")) return;
        var unit = state.units.find(function (item) { return item.id === id; });
        var payment = unit && getPaymentRecord(unit, selectedYear, month);
        var entries = payment && Array.isArray(payment.partialPayments) ? payment.partialPayments.slice() : [];
        if (!unit || !entries[entryIndex]) return;
        if (!window.confirm("Excluir esta baixa? O saldo e o status da parcela serão recalculados.")) return;

        var key = monthKey(month);
        createVersionedBackup("Exclusão de baixa parcial", key);
        recordOperation("Baixa parcial excluída", key);
        entries.splice(entryIndex, 1);
        applyPartialPaymentEntries(unit, month, key, entries, payment.balanceDueDate);
        saveState();
        syncCriticalPaymentNow();
        render();
        openPaymentAdjust(id, month, true);
    }

    function openPaymentAdjust(id, month, registerPayment, editEntryIndex) {
        if (!requireWorkspacePermission("managePayments")) return;
        var unit = state.units.find(function (item) { return item.id === id; });
        if (!unit || !isActive(unit, month)) return;

        var key = monthKey(month);
        unit.paymentHistory = unit.paymentHistory && typeof unit.paymentHistory === "object"
            ? unit.paymentHistory : {};
        var savedPayment = unit.paymentHistory[key] || null;
        var entries = savedPayment && Array.isArray(savedPayment.partialPayments)
            ? savedPayment.partialPayments : [];
        var editedEntry = Number.isInteger(editEntryIndex) ? entries[editEntryIndex] : null;
        var editingEntry = !!editedEntry;
        var due = Math.max(0, Number(rentForMonth(unit, selectedYear, month)) || 0);
        var received = paymentPrincipalReceived(savedPayment);
        var receivedOther = Math.max(0, received - (Number(editedEntry && editedEntry.rentAmount) || 0));
        var discounted = paymentPrincipalDiscounted(savedPayment);
        var discountedOther = Math.max(0, discounted - (Number(editedEntry && editedEntry.discountAmount) || 0));
        var available = Math.max(0, due - receivedOther - discountedOther);
        var remaining = Math.max(0, due - received - discounted);
        var payment = savedPayment || {
            paidAt: new Date().toISOString(), rentAmount: due, fineAmount: 0,
            interestAmount: 0, totalAmount: due
        };

        paymentAdjustContext = {
            unitId: id,
            month: month,
            key: key,
            mode: editingEntry ? "edit-partial" : (registerPayment ? "register" : "adjust"),
            entryIndex: editingEntry ? editEntryIndex : null,
            dueAmount: due,
            receivedOther: editingEntry ? receivedOther : received,
            discountedOther: editingEntry ? discountedOther : discounted
        };

        document.getElementById("paymentAdjustTitle").textContent =
            editingEntry ? "Corrigir baixa" : (registerPayment ? "Registrar pagamento" : "Ajustar pagamento");
        document.getElementById("paymentAdjustInfo").textContent =
            unit.name + " — " + fullMonths[month] + " de " + selectedYear;

        var paidDate = editingEntry
            ? new Date(editedEntry.paidAt)
            : (registerPayment ? new Date() : (payment.paidAt ? new Date(payment.paidAt) : new Date()));
        var dateInput = document.getElementById("paymentAdjustDate");
        dateInput.value = !isNaN(paidDate.getTime())
            ? paidDate.getFullYear() + "-" + String(paidDate.getMonth() + 1).padStart(2, "0") + "-" +
              String(paidDate.getDate()).padStart(2, "0") : "";

        document.getElementById("paymentAdjustRentLabel").textContent =
            registerPayment ? "Valor total recebido nesta baixa" : "Valor principal recebido";
        var suggestedCharges = registerPayment
            ? lateChargeBreakdown(unit, month, paidDate, editingEntry ? editEntryIndex : undefined)
            : null;
        setMoneyInput(document.getElementById("paymentAdjustRent"), editingEntry
            ? Number(editedEntry.rentAmount) + Number(editedEntry.fineAmount || 0) + Number(editedEntry.interestAmount || 0)
            : (registerPayment
                ? remaining + Number(suggestedCharges && suggestedCharges.fineAmount || 0) +
                    Number(suggestedCharges && suggestedCharges.interestAmount || 0)
                : Number(payment.rentAmount) || 0));
        setMoneyInput(document.getElementById("paymentAdjustFine"), registerPayment
            ? Number(suggestedCharges && suggestedCharges.fineAmount) || 0
            : Number(payment.fineAmount) || 0);
        var noFineInput = document.getElementById("paymentAdjustNoFine");
        var fineWaived = editingEntry
            ? editedEntry.fineWaived === true
            : (!registerPayment && payment.fineWaived === true);
        noFineInput.checked = fineWaived;
        noFineInput.disabled = false;
        document.getElementById("paymentAdjustFine").disabled = fineWaived;
        if (fineWaived) setMoneyInput(document.getElementById("paymentAdjustFine"), 0);
        setMoneyInput(document.getElementById("paymentAdjustInterest"), registerPayment
            ? Number(suggestedCharges && suggestedCharges.interestAmount) || 0
            : Number(payment.interestAmount) || 0);
        setMoneyInput(document.getElementById("paymentAdjustDiscount"), editingEntry
            ? Number(editedEntry.discountAmount) || 0
            : (registerPayment ? 0 : Number(payment.discountAmount) || 0));
        var noInterestInput = document.getElementById("paymentAdjustNoInterest");
        var interestWaived = editingEntry
            ? editedEntry.interestWaived === true
            : (!registerPayment && payment.interestWaived === true);
        noInterestInput.checked = interestWaived;
        noInterestInput.disabled = false;
        document.getElementById("paymentAdjustInterest").disabled = interestWaived;
        if (interestWaived) setMoneyInput(document.getElementById("paymentAdjustInterest"), 0);
        document.getElementById("paymentAdjustNotes").value = editingEntry
            ? String(editedEntry.notes || "") : (registerPayment ? "" : String(payment.notes || ""));

        var agreementFields = document.getElementById("paymentAgreementFields");
        var agreementToggle = document.getElementById("paymentAdjustAgreement");
        var agreementDueLabel = document.getElementById("paymentAdjustAgreementDueLabel");
        var agreementDueInput = document.getElementById("paymentAdjustAgreementDueDate");
        agreementFields.hidden = !registerPayment;
        agreementToggle.checked = registerPayment && isValidDateValue(savedPayment && savedPayment.balanceDueDate);
        agreementDueInput.value = agreementToggle.checked ? savedPayment.balanceDueDate : "";
        agreementDueLabel.hidden = !agreementToggle.checked;
        var advancedPanel = document.getElementById("paymentAdjustAdvanced");
        if (advancedPanel) {
            // Mantém o registro simples para novas baixas e evidencia qualquer
            // exceção já aplicada ao corrigir um lançamento.
            advancedPanel.open = !!(agreementToggle.checked || fineWaived || interestWaived ||
                Number(moneyInputValue(document.getElementById("paymentAdjustDiscount")) || 0) > 0 ||
                document.getElementById("paymentAdjustNotes").value.trim());
        }

        var summary = document.getElementById("paymentAdjustSummary");
        summary.hidden = !registerPayment;
        summary.innerHTML = registerPayment
            ? "<span>Valor da parcela<strong>" + money(due) + "</strong></span>" +
              "<span>" + (editingEntry ? "Outras baixas e descontos" : "Já baixado e descontado") + "<strong>" +
              money(editingEntry ? receivedOther + discountedOther : received + discounted) + "</strong></span>" +
              "<span>" + (editingEntry ? "Máximo nesta baixa" : "Saldo principal") + "<strong>" +
              money(editingEntry ? available : remaining) + "</strong></span>" +
              '<span class="is-balance-after">Saldo após esta baixa<strong id="paymentAdjustBalanceAfter">' +
              money(Math.max(0, due - (editingEntry ? receivedOther + discountedOther : received + discounted) -
                  Math.max(0, (moneyInputValue(document.getElementById("paymentAdjustRent")) || 0) -
                      (moneyInputValue(document.getElementById("paymentAdjustFine")) || 0) -
                      (moneyInputValue(document.getElementById("paymentAdjustInterest")) || 0)) -
                  (moneyInputValue(document.getElementById("paymentAdjustDiscount")) || 0))) +
              "</strong></span>" : "";
        renderPaymentChargeCalculation(suggestedCharges, interestWaived, fineWaived);

        var history = document.getElementById("paymentAdjustHistory");
        history.hidden = !entries.length;
        history.innerHTML = entries.length
            ? "<strong>Pagamentos registrados</strong>" + entries.map(function (entry, entryIndex) {
                return '<span class="partial-payment-row' + (editingEntry && entryIndex === editEntryIndex ? ' is-editing' : '') +
                    '"><span>' + escapeHtml(formatTimelineDate(String(entry.paidAt || "").slice(0, 10))) +
                    " · " + money(Number(entry.totalAmount) || Number(entry.rentAmount) || 0) +
                    '</span><span class="partial-payment-actions">' +
                    '<button class="btn btn-ghost partial-receipt-btn" type="button" data-partial-receipt="' + entryIndex +
                    '">Comprovante</button><button class="btn btn-ghost partial-edit-btn" type="button" data-partial-edit="' +
                    entryIndex + '">Editar</button><button class="btn btn-danger partial-delete-btn" type="button" data-partial-delete="' +
                    entryIndex + '">Excluir</button></span></span>';
            }).join("") : "";

        history.querySelectorAll("[data-partial-receipt]").forEach(function (button) {
            button.addEventListener("click", function () {
                openPartialPaymentReceipt(id, month, Number(button.dataset.partialReceipt));
            });
        });
        history.querySelectorAll("[data-partial-edit]").forEach(function (button) {
            button.addEventListener("click", function () {
                editPartialPayment(id, month, Number(button.dataset.partialEdit));
            });
        });
        history.querySelectorAll("[data-partial-delete]").forEach(function (button) {
            button.addEventListener("click", function () {
                deletePartialPayment(id, month, Number(button.dataset.partialDelete));
            });
        });

        var collectionPanel = document.getElementById("paymentCollectionPanel");
        var chargeEntries = (unit.chargeLog || []).filter(function (entry) {
            return Array.isArray(entry.handledLateKeys) && entry.handledLateKeys.indexOf(key) >= 0;
        }).sort(function (a, b) { return String(b.createdAt || "").localeCompare(String(a.createdAt || "")); });
        var canOpenReceipt = (displayStatus(unit, month) === "pago" || displayStatus(unit, month) === "pago-atrasado");
        collectionPanel.innerHTML = '<header><div><strong>Cobrança e acompanhamento</strong><small>Contato, acordo, baixa e recibo desta parcela.</small></div></header>' +
            '<div class="payment-collection-actions"><button id="paymentCollectionContact" class="btn btn-ghost" type="button">Registrar contato</button><button id="paymentCollectionWhatsapp" class="btn btn-primary" type="button">WhatsApp</button>' +
            (canOpenReceipt ? '<button id="paymentCollectionReceipt" class="btn btn-ghost" type="button">Abrir recibo</button>' : '') + '</div>' +
            '<div class="payment-collection-history">' + (chargeEntries.length ? chargeEntries.slice(0, 3).map(function (entry) {
                var details = [entry.date ? formatTimelineDate(entry.date) : "", entry.promisedDate ? "prometeu pagar em " + formatTimelineDate(entry.promisedDate) : "", entry.nextActionDate ? "retorno " + formatTimelineDate(entry.nextActionDate) : ""].filter(Boolean).join(" · ");
                return '<span><b>' + escapeHtml(chargeKindLabel(entry.kind)) + '</b>' + escapeHtml(details ? " · " + details : "") + (entry.note ? " · " + escapeHtml(entry.note) : "") + '</span>';
            }).join("") : '<span>Nenhum contato registrado para esta parcela.</span>') + '</div>';
        function openCollectionContact() {
            ModalManager.close(document.getElementById("paymentAdjustModal"));
            openChargeModal(id, key);
        }
        function openCollectionWhatsapp() {
            if (!requireWorkspacePermission("manageCollections")) return;
            var entry = {
                id: "charge-" + Date.now().toString(36), createdAt: new Date().toISOString(),
                date: localDateValue(new Date()), kind: "whatsapp", note: "Mensagem de cobrança aberta pelo fluxo da parcela.",
                promisedDate: "", nextActionDate: "", handledLateKeys: [key]
            };
            unit.chargeLog = [entry].concat(unit.chargeLog || []).slice(0, 40);
            createVersionedBackup("Cobrança por WhatsApp", unit.name + " · " + key);
            recordOperation("Cobrança por WhatsApp", unit.name + " · " + key);
            saveState();
            render();
            var url = chargeUrl(unit) || whatsappUrl(unit.tenantPhone);
            if (url) window.open(url, "_blank", "noopener");
            openPaymentAdjust(id, month, registerPayment, editEntryIndex);
        }
        document.getElementById("paymentCollectionContact").addEventListener("click", openCollectionContact);
        document.getElementById("paymentCollectionWhatsapp").addEventListener("click", openCollectionWhatsapp);
        var receiptButton = document.getElementById("paymentCollectionReceipt");
        if (receiptButton) receiptButton.addEventListener("click", function () { openReceipt(id, month); });

        document.getElementById("savePaymentAdjust").textContent =
            editingEntry ? "Salvar correção" : (registerPayment ? "Registrar pagamento" : "Salvar ajuste");
        updatePaymentAdjustTotal();
        ModalManager.open(document.getElementById("paymentAdjustModal"));
    }

document
    .getElementById("paymentAdjustAgreement")
    .addEventListener("change", function (event) {
        var label = document.getElementById("paymentAdjustAgreementDueLabel");
        label.hidden = !event.currentTarget.checked;
        if (event.currentTarget.checked) document.getElementById("paymentAdjustAgreementDueDate").focus();
    });

document
    .getElementById("paymentAdjustDate")
    .addEventListener("change", recalculatePaymentCharges);

document
    .getElementById("paymentAdjustRent")
    .addEventListener("input", updatePaymentAdjustTotal);

document
    .getElementById("paymentAdjustInterest")
    .addEventListener("input", updatePaymentAdjustTotal);

document
    .getElementById("paymentAdjustNoFine")
    .addEventListener("change", function (event) {
        var fineInput = document.getElementById("paymentAdjustFine");
        var fineWaived = event.currentTarget.checked;
        var priorFine = moneyInputValue(fineInput) || 0;
        var totalInput = document.getElementById("paymentAdjustRent");
        var receivedValue = moneyInputValue(totalInput) || 0;
        var discountedThisTime = Math.max(0, moneyInputValue(document.getElementById("paymentAdjustDiscount")) || 0);
        if (fineWaived) {
            var expectedWithFine = paymentAdjustContext &&
                (paymentAdjustContext.mode === "register" || paymentAdjustContext.mode === "edit-partial")
                ? Math.max(0, Number(paymentAdjustContext.dueAmount) - Number(paymentAdjustContext.receivedOther) -
                  Number(paymentAdjustContext.discountedOther || 0) - discountedThisTime) +
                  priorFine + (moneyInputValue(document.getElementById("paymentAdjustInterest")) || 0)
                : null;
            if (expectedWithFine !== null && Math.abs(receivedValue - expectedWithFine) < 0.01) {
                setMoneyInput(totalInput, Math.max(0, receivedValue - priorFine));
            }
            setMoneyInput(fineInput, 0);
        }
        fineInput.disabled = fineWaived;
        if (paymentAdjustContext &&
            (paymentAdjustContext.mode === "register" || paymentAdjustContext.mode === "edit-partial")) {
            recalculatePaymentCharges();
        } else {
            renderPaymentChargeCalculation(null,
                !!document.getElementById("paymentAdjustNoInterest").checked, fineWaived);
            updatePaymentAdjustTotal();
        }
    });

document
    .getElementById("paymentAdjustNoInterest")
    .addEventListener("change", function (event) {
        var interestInput = document.getElementById("paymentAdjustInterest");
        var interestWaived = event.currentTarget.checked;
        var priorInterest = moneyInputValue(interestInput) || 0;
        var totalInput = document.getElementById("paymentAdjustRent");
        var receivedValue = moneyInputValue(totalInput) || 0;
        var discountedThisTime = Math.max(0, moneyInputValue(document.getElementById("paymentAdjustDiscount")) || 0);
        if (interestWaived) {
            /*
             * Ao abrir uma baixa, o valor sugerido já inclui juros. Se o
             * operador ainda não o alterou, retiramos esse componente para
             * que o total sugerido passe a ser principal + multa. Um valor
             * digitado manualmente nunca é modificado.
             */
            var expectedWithInterest = paymentAdjustContext &&
                (paymentAdjustContext.mode === "register" || paymentAdjustContext.mode === "edit-partial")
                ? Math.max(0, Number(paymentAdjustContext.dueAmount) - Number(paymentAdjustContext.receivedOther) -
                  Number(paymentAdjustContext.discountedOther || 0) - discountedThisTime) +
                  (moneyInputValue(document.getElementById("paymentAdjustFine")) || 0) + priorInterest
                : null;
            if (expectedWithInterest !== null && Math.abs(receivedValue - expectedWithInterest) < 0.01) {
                setMoneyInput(totalInput, Math.max(0, receivedValue - priorInterest));
            }
            setMoneyInput(interestInput, 0);
        }
        interestInput.disabled = interestWaived;
        if (paymentAdjustContext &&
            (paymentAdjustContext.mode === "register" || paymentAdjustContext.mode === "edit-partial")) {
            recalculatePaymentCharges();
        } else {
            renderPaymentChargeCalculation(null, interestWaived,
                !!document.getElementById("paymentAdjustNoFine").checked);
            updatePaymentAdjustTotal();
        }
    });

document
    .getElementById("savePaymentAdjust")
    .addEventListener("click", savePaymentAdjust);

document
    .getElementById("cancelPaymentAdjust")
    .addEventListener("click", function () {
        paymentAdjustContext = null;

        ModalManager.close(
            document.getElementById("paymentAdjustModal")
        );
    });

    function renderAttachmentList(unit) {
        if (!attachmentList) return;
        var files = unit && Array.isArray(unit.attachments) ? unit.attachments : [];
        attachmentList.innerHTML = files.length ? files.map(function (file) {
            var safeUrl = safeExternalUrl(file.url);
            return safeUrl
                ? '<a class="attachment-row" href="' + escapeHtml(safeUrl) + '" target="_blank" rel="noopener noreferrer">📎 ' + escapeHtml(file.name) + '<span>' + escapeHtml(formatTimelineDate(String(file.createdAt || "").slice(0,10))) + '</span></a>'
                : '<div class="attachment-row" aria-disabled="true">📎 ' + escapeHtml(file.name) + '<span>Link inválido</span></div>';
        }).join("") : '<p class="rent-changes-empty">Nenhum documento anexado.</p>';
    }

    function uploadContractAttachment() {
        attachmentStatus.textContent = "Envio de documentos para a nuvem está desabilitado.";
    }

    function openModal(id) {
        if (!requireWorkspacePermission("manageContracts")) return;
		editingId = id || null;
        var portalContext = document.getElementById("tenantPortalContext");
        var portalUnit = editingId ? state.units.find(function (item) { return item.id === editingId; }) : null;
        if (portalContext) portalContext.textContent = portalUnit && portalUnit.tenantName
            ? "Unidade: " + portalUnit.name + " · Empreendimento: " + empreendimentoName(portalUnit.empreendimentoId) + " · Inquilino: " + portalUnit.tenantName + " · E-mail: " + (portalUnit.tenantEmail || "não cadastrado") + " · Telefone: " + (portalUnit.tenantPhone || "não cadastrado")
            : "Salve uma unidade com contrato ativo para preparar o acesso do inquilino.";
        renderTenantPortalPanel();
        refreshTenantPortalStatus();

		var unit = state.units.find(function (item) {
			return item.id === editingId;
		});

		document.getElementById("modalTitle").textContent = unit
			? "Editar unidade"
			: "Nova unidade";

		unitName.value = unit ? unit.name : "";

		populateEmpreendimentoSelect(
			unitEmpreendimento,
			unit
				? unit.empreendimentoId
				: selectedEmpreendimentoId === "todos"
					? null
					: selectedEmpreendimentoId,
			false
		);

		attachmentStatus.textContent = "";
        renderAttachmentList(unit);
		var hasCurrentContract =
			!!(unit && String(unit.tenantName || "").trim());

		// Se a unidade não possui contrato atual, não reutiliza dados
		// antigos que possam ter ficado gravados após o arquivamento.
		setMoneyInput(unitRent, hasCurrentContract ? unit.rent : "");
		setMoneyInput(unitDeposit, hasCurrentContract ? unit.depositAmount : "");

		pendingRentChanges = hasCurrentContract
			? (unit.rentChanges || []).map(function (change) {
				  return {
					  fromYm: change.fromYm,
					  rent: change.rent
				  };
			  })
			: [];

		pendingContractHistory = unit
			? (unit.contractHistory || []).map(function (contract) {
				  return { id: contract.id, tenantName: contract.tenantName, tenantPhone: contract.tenantPhone, tenantEmail: contract.tenantEmail, tenantNotes: contract.tenantNotes, startDate: contract.startDate, endDate: contract.endDate, startYm: contract.startYm, endYm: contract.endYm, rent: contract.rent, dueDay: contract.dueDay, status: contract.status, reason: contract.reason };
			  })
			: [];

		unitDueDay.value =
			hasCurrentContract && Number.isInteger(unit.dueDay)
				? unit.dueDay
				: "";

		unitStartYm.value = hasCurrentContract && isValidDateValue(unit.startDate) ? unit.startDate : "";
		unitEndYm.value = hasCurrentContract && isValidDateValue(unit.endDate) ? unit.endDate : "";

		tenantName.value = hasCurrentContract ? unit.tenantName : "";
		tenantPhone.value = hasCurrentContract ? unit.tenantPhone : "";
		var savedTenantEmail = hasCurrentContract ? unit.tenantEmail : "";
		tenantEmail.value = savedTenantEmail;
		tenantNotes.value = hasCurrentContract ? unit.tenantNotes : "";
        if (tenantPortalPixKey) tenantPortalPixKey.value = unit && unit.tenantPortalPixKey || "";
        if (tenantPortalPixStatus) {
            tenantPortalPixStatus.textContent = unit
                ? (unit.tenantPortalPixKey ? "Chave cadastrada. Alterações são salvas automaticamente." : "Ao digitar, a chave será salva automaticamente nesta unidade.")
                : "Em uma unidade nova, a chave será salva junto com o cadastro ao clicar em “Salvar alterações”.";
        }

		historyTenant.value = "";
		historyStart.value = "";
		historyEnd.value = "";
		historyRent.value = "";

		unitDueDay.setCustomValidity("");
		unitStartYm.setCustomValidity("");
		unitEndYm.setCustomValidity("");

		rentChangeYm.value = "";
		rentChangePercent.value = "";
		rentChangeAbsolute.value = "";

		rentChangeYm.setCustomValidity("");
		rentChangeAbsolute.setCustomValidity("");

		document.getElementById("rentChanges").open = false;
		renderRentChanges();
		renderContractHistory();
        renderChargeHistory(unit);
        renderUnitOverview(unit);
        suggestedRentAdjustment.textContent = "";

		document.getElementById("deleteUnit").hidden = !unit;
		document.getElementById("startNewContract").hidden = hasCurrentContract;

		// Abre o modal usando o ModalManager
		ModalManager.open(modal);

		
	}

    function exportBackup() {
        requireSensitiveAccess("exportar o backup", exportBackupNow);
    }

    function importBackup(event) {
        requireSensitiveAccess("importar um backup", function () {
            importBackupNow(event);
        });
    }

    function closeModal() {
        ModalManager.close(modal);
        editingId = null;
    }
    //--------------------------------------------------------------------------------------------
    function renderRentChanges() {
        if (!pendingRentChanges.length) {
            rentChangesList.innerHTML =
                '<p class="rent-changes-empty">Nenhum reajuste cadastrado.</p>';
            return;
        }
        rentChangesList.innerHTML = pendingRentChanges
            .map(function (change) {
                return (
                    '<div class="rent-change-row"><div><strong>' +
                    fullMonths[Number(change.fromYm.slice(5, 7)) - 1] +
                    " de " +
                    change.fromYm.slice(0, 4) +
                    "</strong><span>" +
                    money(change.rent) +
                    '</span></div><button class="btn btn-danger rent-change-remove" type="button" data-rent-change="' +
                    escapeHtml(change.fromYm) +
                    '">Remover</button></div>'
                );
            })
            .join("");
        rentChangesList
            .querySelectorAll("[data-rent-change]")
            .forEach(function (button) {
                button.addEventListener("click", function () {
                    pendingRentChanges = pendingRentChanges.filter(function (
                        change
                    ) {
                        return change.fromYm !== button.dataset.rentChange;
                    });
                    renderRentChanges();
                });
            });
    }

    function addRentChange() {
        var fromYm = rentChangeYm.value;
        var percentValue = rentChangePercent.value.trim();
        var absoluteValue = rentChangeAbsolute.value.trim();
        if (!isValidStartYm(fromYm)) {
            rentChangeYm.setCustomValidity(
                "Informe um mês de reajuste válido."
            );
            rentChangeYm.reportValidity();
            rentChangeYm.focus();
            return;
        }
        var hasPercent = percentValue !== "";
        var hasAbsolute = absoluteValue !== "";
        if (hasPercent === hasAbsolute) {
            rentChangeAbsolute.setCustomValidity(
                "Informe um percentual ou um novo valor."
            );
            rentChangeAbsolute.reportValidity();
            rentChangeAbsolute.focus();
            return;
        }
        var baseRent = moneyInputValue(unitRent);
        if (!Number.isFinite(baseRent) || baseRent < 0) {
            unitRent.focus();
            return;
        }
        var previousRent = rentForYm(
            { rent: baseRent, rentChanges: pendingRentChanges },
            previousYm(fromYm)
        );
        var rent = hasPercent
            ? previousRent * (1 + Number(percentValue) / 100)
            : parseMoneyValue(absoluteValue);
        if (
            !Number.isFinite(rent) ||
            rent < 0 ||
            (hasPercent && !Number.isFinite(Number(percentValue)))
        ) {
            rentChangeAbsolute.setCustomValidity(
                "Informe um valor de reajuste válido."
            );
            rentChangeAbsolute.reportValidity();
            rentChangeAbsolute.focus();
            return;
        }
        rent = Math.round(rent * 100) / 100;
        var existing = pendingRentChanges.find(function (change) {
            return change.fromYm === fromYm;
        });
        if (existing) existing.rent = rent;
        else pendingRentChanges.push({ fromYm: fromYm, rent: rent });
        pendingRentChanges.sort(function (a, b) {
            return a.fromYm.localeCompare(b.fromYm);
        });
        rentChangeYm.value = "";
        rentChangePercent.value = "";
        rentChangeAbsolute.value = "";
        rentChangeAbsolute.setCustomValidity("");
        renderRentChanges();
    }



	
	
	

    /* Histórico de contratos: dados estruturados, linha do tempo e ações */
    var editingHistoryIndex = null;
    function newContractHistoryId(){return "contract-"+Date.now().toString(36)+Math.random().toString(36).slice(2)}
    function legacyActiveContractId(unit) {
        return "active-" + String(unit && unit.id || "unit") + "-" + String(unit && (unit.startDate || unit.startYm) || "unknown");
    }
    function activeContractIdForUnit(unit) {
        return unit && typeof unit.currentContractId === "string" && unit.currentContractId
            ? unit.currentContractId
            : (unit && (unit.startDate || unit.startYm) ? legacyActiveContractId(unit) : null);
    }
    function normalizeContractHistoryStatus(value){return ["encerrado","rescisao","pendente"].indexOf(value)>=0?value:"encerrado"}

    function contractHistoryStatusInfo(value){return{encerrado:["Encerrado normalmente","is-closed"],rescisao:["Rescisão antecipada","is-ended"],pendente:["Encerrado com pendências","is-pending"]}[normalizeContractHistoryStatus(value)]}
    function contractHistoryPeriod(contract){return(contract.startYm?ymLabel(contract.startYm):"Início não informado")+" até "+(contract.endYm?ymLabel(contract.endYm):"fim não informado")}
    function resetHistoryForm(){editingHistoryIndex=null;historyTenant.value="";historyStart.value="";historyEnd.value="";historyRent.value="";historyStatus.value="encerrado";historyReason.value="";addContractHistory.textContent="Adicionar ao histórico"}

    function addContractHistoryEntry(){var name=historyTenant.value.trim(),start=historyStart.value||null,end=historyEnd.value||null,amount=moneyInputValue(historyRent);if(!name&&!start&&!end){historyTenant.focus();return}if(start&&end&&end<start){historyEnd.setCustomValidity("O fim deve ser igual ou posterior ao início.");historyEnd.reportValidity();historyEnd.focus();return}historyEnd.setCustomValidity("");var c={id:editingHistoryIndex!==null&&pendingContractHistory[editingHistoryIndex]?pendingContractHistory[editingHistoryIndex].id:newContractHistoryId(),tenantName:name,startYm:start,endYm:end,rent:Number.isFinite(amount)&&amount>=0?amount:null,status:normalizeContractHistoryStatus(historyStatus.value),reason:historyReason.value.trim()};if(editingHistoryIndex!==null)pendingContractHistory[editingHistoryIndex]=c;else pendingContractHistory.push(c);resetHistoryForm();historyManual.open=false;renderContractHistory()}
    //--------------------------------------------------------------------------------------------
    function setCategoryStatus(message, isError) {
        categoryStatus.textContent = message;
        categoryStatus.style.color = isError ? "#a52d3b" : "#0f766e";
    }

    function renderCategoryManager() {
        categoryList.innerHTML = expenseCategories
            .map(function (category) {
                var remove =
                    normalizeText(category) === "outros"
                        ? ""
                        : '<button class="category-remove btn btn-danger" type="button" data-category-remove="' +
                          escapeHtml(category) +
                          '">Remover</button>';
                return (
                    '<div class="category-row"><input type="text" value="' +
                    escapeHtml(category) +
                    '" data-category-input="' +
                    escapeHtml(category) +
                    '" maxlength="60" /><button class="category-save btn btn-ghost" type="button" data-category-save="' +
                    escapeHtml(category) +
                    '">Renomear</button>' +
                    remove +
                    "</div>"
                );
            })
            .join("");
        categoryList
            .querySelectorAll("[data-category-save]")
            .forEach(function (button) {
                button.addEventListener("click", function () {
                    var input = Array.from(
                        categoryList.querySelectorAll("[data-category-input]")
                    ).find(function (item) {
                        return (
                            item.dataset.categoryInput ===
                            button.dataset.categorySave
                        );
                    });
                    renameCategory(
                        button.dataset.categorySave,
                        input ? input.value : ""
                    );
                });
            });
        categoryList
            .querySelectorAll("[data-category-remove]")
            .forEach(function (button) {
                button.addEventListener("click", function () {
                    removeCategory(button.dataset.categoryRemove);
                });
            });
    }

    function saveCategoryList() {
        state.expenseCategories = expenseCategories.slice();
        saveState();
        populateExpenseCategories();
        renderExpenses();
    }

    function addCategory() {
        if (!requireWorkspacePermission("manageSettings")) return;
        var value = newCategory.value.trim();
        if (!value) {
            setCategoryStatus("Digite um nome para a categoria.", true);
            newCategory.focus();
            return;
        }
        if (
            expenseCategories.some(function (category) {
                return normalizeText(category) === normalizeText(value);
            })
        ) {
            setCategoryStatus("Esta categoria já existe.", true);
            newCategory.focus();
            return;
        }
        expenseCategories.splice(
            Math.max(0, expenseCategories.length - 1),
            0,
            value
        );
        newCategory.value = "";
        saveCategoryList();
        renderCategoryManager();
        setCategoryStatus("Categoria adicionada.", false);
    }

    function renameCategory(oldName, newName) {
        newName = String(newName || "").trim();
        if (normalizeText(oldName) === "outros") {
            setCategoryStatus(
                "A categoria Outros não pode ser renomeada.",
                true
            );
            return;
        }
        if (!newName) {
            setCategoryStatus("Digite um nome para a categoria.", true);
            return;
        }
        if (
            expenseCategories.some(function (category) {
                return (
                    normalizeText(category) !== normalizeText(oldName) &&
                    normalizeText(category) === normalizeText(newName)
                );
            })
        ) {
            setCategoryStatus("Esta categoria já existe.", true);
            return;
        }
        var index = expenseCategories.indexOf(oldName);
        if (index < 0) return;
        //--------------------------------------------------------------------------------------------
        expenseCategories[index] = newName;
        state.expenses.forEach(function (expense) {
            if (expense.category === oldName) expense.category = newName;
        });
        saveCategoryList();
        renderCategoryManager();
        setCategoryStatus("Categoria renomeada.", false);
    }

    function removeCategory(category) {
        if (normalizeText(category) === "outros") {
            setCategoryStatus(
                "A categoria Outros não pode ser removida.",
                true
            );
            return;
        }
        if (
            !window.confirm(
                "Remover esta categoria? Os gastos serão movidos para Outros."
            )
        )
            return;

        // Garantir que "Outros" exista na lista
        if (
            !expenseCategories.some(function (item) {
                return normalizeText(item) === "outros";
            })
        ) {
            expenseCategories.push("Outros");
        }

        expenseCategories = expenseCategories.filter(function (item) {
            return item !== category;
        });
        state.expenses.forEach(function (expense) {
            if (expense.category === category) expense.category = "Outros";
        });
        saveCategoryList();
        renderCategoryManager();
        setCategoryStatus(
            "Categoria removida. Os gastos foram movidos para Outros.",
            false
        );
    }

    function populateExpenseCategories(selected) {
        var current = selected || expenseCategory.value;
        var options = expenseCategories.slice();
        if (current && !options.includes(current)) options.push(current);
        expenseCategory.innerHTML = options
            .map(function (category) {
                return (
                    '<option value="' +
                    escapeHtml(category) +
                    '">' +
                    escapeHtml(category) +
                    "</option>"
                );
            })
            .join("");
        if (current && options.includes(current))
            expenseCategory.value = current;
    }

    function setEnterpriseStatus(message, isError) {
        enterpriseStatus.textContent = message;
        enterpriseStatus.style.color = isError ? "#a52d3b" : "#0f766e";
    }

    function renderEnterpriseManager() {
        enterpriseList.innerHTML = state.empreendimentos
            .map(function (enterprise) {
                return (
                    '<div class="category-row"><input type="text" value="' +
                    escapeHtml(enterprise.name) +
                    '" data-enterprise-input="' +
                    escapeHtml(enterprise.id) +
                    '" maxlength="80" /><button class="category-save btn btn-ghost" type="button" data-enterprise-save="' +
                    escapeHtml(enterprise.id) +
                    '">Renomear</button><button class="category-remove btn btn-danger" type="button" data-enterprise-remove="' +
                    escapeHtml(enterprise.id) +
                    '">Remover</button></div>'
                );
            })
            .join("");
        enterpriseList
            .querySelectorAll("[data-enterprise-save]")
            .forEach(function (button) {
                button.addEventListener("click", function () {
                    var input = Array.from(
                        enterpriseList.querySelectorAll(
                            "[data-enterprise-input]"
                        )
                    ).find(function (item) {
                        return (
                            item.dataset.enterpriseInput ===
                            button.dataset.enterpriseSave
                        );
                    });
                    renameEnterprise(
                        button.dataset.enterpriseSave,
                        input ? input.value : ""
                    );
                });
            });
        enterpriseList
            .querySelectorAll("[data-enterprise-remove]")
            .forEach(function (button) {
                button.addEventListener("click", function () {
                    removeEnterprise(button.dataset.enterpriseRemove);
                });
            });
    }

    function addEnterprise() {
        if (!requireWorkspacePermission("manageSettings")) return;
        var value = newEnterprise.value.trim();
        if (!value) {
            setEnterpriseStatus("Digite um nome para o empreendimento.", true);
            newEnterprise.focus();
            return;
        }
        if (
            state.empreendimentos.some(function (item) {
                return normalizeText(item.name) === normalizeText(value);
            })
        ) {
            setEnterpriseStatus("Este empreendimento já existe.", true);
            newEnterprise.focus();
            return;
        }
        if (!canCreateWithinPlan("enterprises", state.empreendimentos.length)) {
            return;
        }
        state.empreendimentos.push({ id: newEnterpriseId(), name: value });
        newEnterprise.value = "";
        saveState();
        renderEnterpriseManager();
        renderEmpreendimentoFilter();
        setEnterpriseStatus("Empreendimento adicionado.", false);
    }
    function renameEnterprise(id, value) {
        value = String(value || "").trim();
        if (!value) {
            setEnterpriseStatus("Digite um nome para o empreendimento.", true);
            return;
        }
        if (
            state.empreendimentos.some(function (item) {
                return (
                    item.id !== id &&
                    normalizeText(item.name) === normalizeText(value)
                );
            })
        ) {
            setEnterpriseStatus("Este empreendimento já existe.", true);
            return;
        }
        var enterprise = state.empreendimentos.find(function (item) {
            return item.id === id;
        });
        if (!enterprise) return;
        enterprise.name = value;
        saveState();
        renderEnterpriseManager();
        renderEmpreendimentoFilter();
        updateAppTitle();
        setEnterpriseStatus("Empreendimento renomeado.", false);
    }

    function removeEnterprise(id) {
        if (!requireWorkspacePermission("manageSettings")) return;
        if (state.empreendimentos.length <= 1) {
            setEnterpriseStatus(
                "Não é possível remover o último empreendimento.",
                true
            );
            return;
        }
        if (
            state.units.some(function (unit) {
                return unit.empreendimentoId === id;
            }) ||
            state.expenses.some(function (expense) {
                return expense.empreendimentoId === id;
            })
        ) {
            setEnterpriseStatus(
                "Mova ou remova as unidades e gastos antes de excluir este empreendimento.",
                true
            );
            return;
        }
        if (!window.confirm("Remover este empreendimento?")) return;
        state.empreendimentos = state.empreendimentos.filter(function (item) {
            return item.id !== id;
        });
        if (selectedEmpreendimentoId === id) {
            selectedEmpreendimentoId = "todos";
            saveSelectedEmpreendimento();
        }
        saveState();
        renderEnterpriseManager();
        render();
        setEnterpriseStatus("Empreendimento removido.", false);
    }

    function openExpenseModal(id) {
        if (!requireWorkspacePermission("manageExpenses")) return;
        editingExpenseId = id || null;
        var expense = state.expenses.find(function (item) {
            return item.id === editingExpenseId;
        });
        expenseModalTitle.textContent = expense ? "Editar gasto" : "Novo gasto";

        // Um novo lançamento deve partir da data real de hoje, inclusive o dia.
        // A data permanece totalmente editável para registrar despesas anteriores.
        expenseYm.value = expense
            ? expense.date || expense.ym + "-01"
            : localDateValue(new Date());
        populateEmpreendimentoSelect(
            expenseEmpreendimento,
            expense
                ? expense.empreendimentoId
                : selectedEmpreendimentoId === "todos"
                ? null
                : selectedEmpreendimentoId,
            false
        );
        populateExpenseCategories(
            expense
                ? expense.category
                : expenseCategories[expenseCategories.length - 1]
        );
        setMoneyInput(expenseAmount, expense ? expense.amount : "");
        expenseDescription.value = expense ? expense.description : "";
        expenseTaxTreatment.value = expense ? expense.taxTreatment || "revisar" : "revisar";
        expenseTaxProvider.value = expense ? expense.taxProvider || "" : "";
        expenseTaxDocument.value = expense ? expense.taxDocument || "" : "";
        expenseRepeat.checked = false;
        expenseRepeatCount.value = 1;
        recurrenceArea.hidden = !!expense;
        document.getElementById("expenseRecurrencePanel").hidden = !!expense;
        deleteExpenseButton.hidden = !expense;
        ModalManager.open(expenseModal);
        setTimeout(function () {
            expenseYm.focus();
        }, 0);
    }

    function closeExpenseModal() {
        ModalManager.close(expenseModal);
        editingExpenseId = null;
    }

    function addMonthsYm(ym, offset) {
        var parts = ym.split("-").map(Number);
        var date = new Date(parts[0], parts[1] - 1 + offset, 1);
        //--------------------------------------------------------------------------------------------
        return (
            date.getFullYear() +
            "-" +
            String(date.getMonth() + 1).padStart(2, "0")
        );
    }

    function formatExpenseDate(date) {
        if (!date) return "";

        var parts = date.split("-");

        if (parts.length !== 3) return date;

        return parts[2] + "/" + parts[1] + "/" + parts[0];
    }

function saveExpense() {
    if (!requireWorkspacePermission("manageExpenses")) return;
    var date = expenseYm.value;
    var ym = date.slice(0, 7);
    var amount = moneyInputValue(expenseAmount);

    if (!isValidDateValue(date)) {
        expenseYm.focus();
        return;
    }

    if (!Number.isFinite(amount) || amount < 0) {
        expenseAmount.focus();
        return;
    }

    if (!expenseEmpreendimento.value) {
        expenseEmpreendimento.setCustomValidity(
            "Selecione um empreendimento."
        );
        expenseEmpreendimento.reportValidity();
        expenseEmpreendimento.focus();
        return;
    }
    expenseEmpreendimento.setCustomValidity("");

    var repeatCount = expenseRepeat.checked
        ? Number(expenseRepeatCount.value)
        : 1;

    if (
        !Number.isInteger(repeatCount) ||
        repeatCount < 1 ||
        repeatCount > 60
    ) {
        expenseRepeatCount.setCustomValidity(
            "Informe uma quantidade inteira entre 1 e 60."
        );
        expenseRepeatCount.reportValidity();
        expenseRepeatCount.focus();
        return;
    }
    expenseRepeatCount.setCustomValidity("");

    var categoryValue = expenseCategory.value ? expenseCategory.value.trim() : "";
    var expenseData = {
        date: date,
        ym: ym,
        empreendimentoId: expenseEmpreendimento.value,
        category: categoryValue !== "" ? categoryValue : "Outros",
        description: expenseDescription.value.trim(),
        amount: amount,
        taxTreatment: expenseTaxTreatment.value,
        taxProvider: expenseTaxProvider.value.trim(),
        taxDocument: expenseTaxDocument.value.trim(),
    };

    // Mantém o dia escolhido ao criar uma repetição mensal.
    var selectedDay = Number(date.slice(8, 10));

    if (editingExpenseId) {
        var existingIndex = state.expenses.findIndex(function (expense) {
            return expense.id === editingExpenseId;
        });

        if (existingIndex !== -1) {
            state.expenses[existingIndex] = Object.assign(
                {},
                state.expenses[existingIndex],
                expenseData
            );
        }
    } else {
        var recurrenceId = repeatCount > 1 ? newExpenseId() : null;

        for (var i = 0; i < repeatCount; i += 1) {
            var currentYm = addMonthsYm(expenseData.ym, i);
            
            // Preserva o dia escolhido sem criar datas inválidas, como 31/04.
            var fullDate = expenseDateForMonth(currentYm, selectedDay);

            state.expenses.push({
                id: newExpenseId(),
                ym: currentYm,
                date: fullDate, // Salva o dia exato do lançamento
                createdAt: new Date().toISOString(), // Registro do timestamp da criacao
                empreendimentoId: expenseData.empreendimentoId,
                category: expenseData.category,
                description: expenseData.description,
                amount: expenseData.amount,
                taxTreatment: expenseData.taxTreatment,
                taxProvider: expenseData.taxProvider,
                taxDocument: expenseData.taxDocument,
                recurrenceId: recurrenceId,
            });
        }
    }

    saveState();
    closeExpenseModal();
    render();
}

    function deleteExpense() {
        if (!requireWorkspacePermission("manageExpenses")) return;
        if (!editingExpenseId) return;
        var expense = state.expenses.find(function (item) {
            return item.id === editingExpenseId;
        });
        if (!expense) return;
        var series =
            expense.recurrenceId &&
            state.expenses.filter(function (item) {
                return item.recurrenceId === expense.recurrenceId;
            }).length > 1;
        var removeSeries = false;
        if (series) {
            removeSeries = window.confirm(
                "Este gasto faz parte de uma série. Excluir toda a série?"
            );
            if (!removeSeries && !window.confirm("Excluir somente este gasto?"))
                return;
        } else if (!window.confirm("Excluir este gasto?")) {
            return;
        }
        state.expenses = state.expenses.filter(function (item) {
            //--------------------------------------------------------------------------------------------
            return removeSeries
                ? item.recurrenceId !== expense.recurrenceId
                : item.id !== editingExpenseId;
        });
        saveState();
        closeExpenseModal();
        render();
    }

    function openSettings() {
        finePercent.value = state.settings.finePercent;
        dailyInterestPercent.value = state.settings.dailyInterestPercent;
        reminderDays.value = state.settings.reminderDays;
        overdueFollowUpDays.value = state.settings.overdueFollowUpDays;
        defaultAdjustmentPercent.value = state.settings.defaultAdjustmentPercent;

        // O campo continua com o id antigo para preservar os dados salvos,
        // mas a interface deve deixar claro que 1 representa 1% AO MÊS.
        var interestLabel = document.querySelector('label[for="dailyInterestPercent"]');

        if (!interestLabel && settingsModal) {
            interestLabel = Array.from(
                settingsModal.querySelectorAll("label")
            ).find(function (label) {
                return /juros/i.test(label.textContent || "");
            });
        }

        // IMPORTANTE: o input pode estar dentro do próprio <label>.
        // Não usar label.textContent aqui, pois isso apaga o <input>.
        function setInterestLabelText(label) {
            if (!label) return;
            var textNode = Array.from(label.childNodes).find(function (node) {
                return node.nodeType === Node.TEXT_NODE;
            });
            if (textNode) {
                textNode.nodeValue = "Juros de mora (% ao mês)";
            } else {
                var span = document.createElement("span");
                span.textContent = "Juros de mora (% ao mês)";
                label.insertBefore(span, label.firstChild);
            }
        }

        if (interestLabel) {
            setInterestLabelText(interestLabel);
        }

        // Proteção extra caso o HTML tenha mais de um rótulo de juros.
        if (settingsModal) {
            settingsModal.querySelectorAll("label").forEach(function (label) {
                if (/juros/i.test(label.textContent || "")) {
                    setInterestLabelText(label);
                }
            });
        }

        // Garante que o campo não volte a exibir a unidade antiga.
        if (dailyInterestPercent) {
            dailyInterestPercent.title =
                "Taxa mensal de juros de mora. Ex.: 1 = 1% ao mês.";
            dailyInterestPercent.setAttribute(
                "aria-label",
                "Juros de mora, porcentagem ao mês"
            );
        }
        receiverName.value = state.settings.receiverName;
        currentPin.value = "";
        newPin.value = "";
        confirmPin.value = "";
        currentPinLabel.hidden = !lockConfig;
        pinCurrentSection.hidden = !lockConfig;
        pinChangePanel.open = false;
        removePinButton.hidden = !lockConfig;
        securityStatus.textContent = lockConfig
            ? "Um PIN protege o acesso neste dispositivo."
            : "Nenhum PIN configurado neste dispositivo.";
        securityStatus.style.color = "";
        updateBiometricUi();
        renderCategoryManager();
        renderEnterpriseManager();
        setCategoryStatus("Edite as opções disponíveis para os gastos.", false);
        finePercent.setCustomValidity("");
        dailyInterestPercent.setCustomValidity("");
        overdueFollowUpDays.setCustomValidity("");
        defaultAdjustmentPercent.setCustomValidity("");
        renderBackupHistory();
        ModalManager.open(settingsModal);
    }

    function closeSettings() {
        ModalManager.close(settingsModal);
        if (isMobileNavigation() && activeMobileShortcut === "settings") {
            activeMobileShortcut = "";
            renderAppNavigation();
        }
    }

    function saveSettings() {
        if (!requireWorkspacePermission("manageSettings")) return;
        var fine = Number(finePercent.value);
        var interest = Number(dailyInterestPercent.value);
        var reminder = Number(reminderDays.value);
        var followUp = Number(overdueFollowUpDays.value);
        var adjustment = Number(defaultAdjustmentPercent.value);
        if (!Number.isFinite(fine) || fine < 0 || fine > 100) {
            finePercent.setCustomValidity(
                "Informe um percentual entre 0 e 100%."
            );
            finePercent.reportValidity();
            finePercent.focus();
            return;
        }
        if (!Number.isFinite(interest) || interest < 0 || interest > 100) {
            dailyInterestPercent.setCustomValidity(
                "Informe um percentual mensal entre 0 e 100%."
            );
            dailyInterestPercent.reportValidity();
            dailyInterestPercent.focus();
            return;
        }
        if (!Number.isInteger(reminder) || reminder < 0 || reminder > 30) {
            reminderDays.setCustomValidity("Informe de 0 a 30 dias."); reminderDays.reportValidity(); reminderDays.focus(); return;
        }
        if (!Number.isInteger(followUp) || followUp < 1 || followUp > 30) {
            overdueFollowUpDays.setCustomValidity("Informe de 1 a 30 dias."); overdueFollowUpDays.reportValidity(); overdueFollowUpDays.focus(); return;
        }
        if (!Number.isFinite(adjustment) || adjustment < -100 || adjustment > 1000) {
            defaultAdjustmentPercent.setCustomValidity("Informe um percentual válido."); defaultAdjustmentPercent.reportValidity(); defaultAdjustmentPercent.focus(); return;
        }
        finePercent.setCustomValidity("");
        dailyInterestPercent.setCustomValidity("");
        reminderDays.setCustomValidity("");
        state.settings = {
            finePercent: fine,
            // Este campo mantém o nome antigo, mas representa % ao mês.
            dailyInterestPercent: interest,
            receiverName: receiverName.value.trim(),
            reminderDays: reminder,
            overdueFollowUpDays: followUp,
            defaultAdjustmentPercent: adjustment,
        };
        saveState();
        closeSettings();
        render();
    }

    async function savePin() {
        if (!hasSubtleCrypto()) {
            securityStatus.textContent =
                "Este navegador não oferece criptografia segura para usar PIN.";

            return;
        }

        if (lockConfig && !(await verifyPin(currentPin.value, lockConfig))) {
            securityStatus.textContent = "PIN atual incorreto.";

            securityStatus.style.color = "#a52d3b";

            currentPin.focus();

            return;
        }

        if (!isValidPin(newPin.value)) {
            securityStatus.textContent =
                "O novo PIN deve ter pelo menos 4 dígitos numéricos.";

            securityStatus.style.color = "#a52d3b";

            newPin.focus();

            return;
        }

        if (newPin.value !== confirmPin.value) {
            securityStatus.textContent =
                "A confirmação do novo PIN não confere.";

            securityStatus.style.color = "#a52d3b";

            confirmPin.focus();

            return;
        }

        var salt = bytesToBase64Url(randomBytes(16));

        saveLockConfig({ salt: salt, hash: await hashPin(newPin.value, salt) });

        localStorage.setItem(SETUP_FLAG_KEY, "1");

        appUnlocked = true;

        currentPin.value = "";

        newPin.value = "";

        confirmPin.value = "";

        currentPinLabel.hidden = false;
        pinCurrentSection.hidden = false;
        pinChangePanel.open = false;

        removePinButton.hidden = false;

        securityStatus.textContent = "PIN salvo neste dispositivo.";

        securityStatus.style.color = "#0f766e";
        await updateBiometricUi();
    }

    async function removePin() {
        if (!lockConfig) return;

        if (!(await verifyPin(currentPin.value, lockConfig))) {
            securityStatus.textContent = "PIN atual incorreto.";

            securityStatus.style.color = "#a52d3b";

            currentPin.focus();

            return;
        }

        saveLockConfig(null);

        localStorage.setItem(SETUP_FLAG_KEY, "1");

        currentPin.value = "";

        newPin.value = "";

        confirmPin.value = "";

        currentPinLabel.hidden = true;
        pinCurrentSection.hidden = true;
        pinChangePanel.open = false;

        removePinButton.hidden = true;

        securityStatus.textContent = "PIN removido. O app abrirá sem senha.";

        securityStatus.style.color = "#0f766e";
        await updateBiometricUi();
    }

    function saveTenantPortalPixKey() {
        if (!tenantPortalPixKey) return false;
        var unit = selectedTenantPortalUnit();
        if (!unit) {
            if (tenantPortalPixStatus) tenantPortalPixStatus.textContent = "Em uma unidade nova, salve o cadastro para gravar a chave PIX.";
            return false;
        }
        var value = String(tenantPortalPixKey.value || "").trim().slice(0, 180);
        var previous = String(unit.tenantPortalPixKey || "").trim();
        if (value === previous) {
            if (tenantPortalPixStatus) tenantPortalPixStatus.textContent = value ? "Esta chave PIX já está salva." : "A chave PIX está removida.";
            return true;
        }
        unit.tenantPortalPixKey = value;
        tenantPortalPixProjectionPending = unit.tenantPortalEnabled === true;
        if (!saveState()) {
            unit.tenantPortalPixKey = previous;
            tenantPortalPixProjectionPending = false;
            if (tenantPortalPixStatus) tenantPortalPixStatus.textContent = "Não foi possível salvar a chave PIX neste aparelho. Confira o espaço disponível e tente novamente.";
            return false;
        }
        if (firebaseUser && navigator.onLine) {
            tenantPortalPixSyncPending = true;
            if (tenantPortalPixStatus) tenantPortalPixStatus.textContent = value
                ? "Chave PIX salva neste aparelho. Confirmando na nuvem…"
                : "Chave PIX removida neste aparelho. Confirmando na nuvem…";
        } else if (tenantPortalPixStatus) {
            tenantPortalPixStatus.textContent = value
                ? "Chave PIX salva neste aparelho. A nuvem será atualizada quando a conta estiver conectada e online."
                : "Chave PIX removida neste aparelho. A nuvem será atualizada quando a conta estiver conectada e online.";
        }
        return true;
    }

    function queueTenantPortalPixAutoSave(immediate) {
        if (!tenantPortalPixKey) return;
        clearTimeout(tenantPortalPixSaveTimer);
        if (!selectedTenantPortalUnit()) {
            if (tenantPortalPixStatus) tenantPortalPixStatus.textContent = "Em uma unidade nova, a chave será salva junto com o cadastro ao clicar em “Salvar alterações”.";
            return;
        }
        if (tenantPortalPixStatus) tenantPortalPixStatus.textContent = "Salvando chave PIX…";
        if (immediate) {
            saveTenantPortalPixKey();
            return;
        }
        tenantPortalPixSaveTimer = setTimeout(saveTenantPortalPixKey, 500);
    }

    function saveUnit() {
        if (!requireWorkspacePermission("manageContracts")) return;
        var name = unitName.value.trim();
        var rent = moneyInputValue(unitRent);
        var depositAmount = Math.max(0, moneyInputValue(unitDeposit) || 0);
        var dueDayValue = unitDueDay.value.trim();
        var dueDay = dueDayValue === "" ? null : Number(dueDayValue);
        var startDate = unitStartYm.value || null;
        var endDate = unitEndYm.value || null;
        var startYm = contractMonthValue(startDate);
        var endYm = contractMonthValue(endDate);
        if (!name) {
            unitName.focus();
            return;
        }
        var hasCurrentContract =
            !!tenantName.value.trim();

        if (
            hasCurrentContract &&
            (!Number.isFinite(rent) || rent < 0)
        ) {
            unitRent.focus();
            return;
        }

        if (hasCurrentContract && !tenantName.value.trim()) {
            tenantName.setCustomValidity("Informe o nome do inquilino.");
            tenantName.reportValidity();
            tenantName.focus();
            return;
        }
        tenantName.setCustomValidity("");

        if (hasCurrentContract && !tenantPhone.value.trim()) {
            tenantPhone.setCustomValidity("Informe o telefone do inquilino.");
            tenantPhone.reportValidity();
            tenantPhone.focus();
            return;
        }
        tenantPhone.setCustomValidity("");

        if (!hasCurrentContract) {
            rent = 0;
            dueDay = null;
            startYm = null;
            endYm = null;
        }

        if (!unitEmpreendimento.value) {
            unitEmpreendimento.setCustomValidity("Selecione um empreendimento");
            unitEmpreendimento.reportValidity();
            unitEmpreendimento.focus();
            return;
        }
        unitEmpreendimento.setCustomValidity("");
        if (
            dueDay !== null &&
            (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31)
        ) {
            unitDueDay.setCustomValidity(
                "Informe um dia inteiro entre 1 e 31."
            );
            unitDueDay.reportValidity();
            unitDueDay.focus();
            return;
        }
        unitDueDay.setCustomValidity("");
        if (startDate !== null && !isValidDateValue(startDate)) {
            unitStartYm.setCustomValidity("Informe uma data de início válida.");
            unitStartYm.reportValidity();
            unitStartYm.focus();
            return;
        }
        unitStartYm.setCustomValidity("");
        if (endDate !== null && !isValidDateValue(endDate)) {
            unitEndYm.setCustomValidity("Informe uma data de fim válida.");
            unitEndYm.reportValidity();
            unitEndYm.focus();
            return;
        }
        if (startDate && endDate && endDate < startDate) {
            unitEndYm.setCustomValidity(
                "O fim da locação deve ser igual ou posterior ao início."
            );
            //--------------------------------------------------------------------------------------------
            unitEndYm.reportValidity();
            unitEndYm.focus();
            return;
        }
        unitEndYm.setCustomValidity("");
        if (editingId) {
            var existing = state.units.find(function (unit) {
                return unit.id === editingId;
            });
            if (existing) {
                var incomingTenantName = tenantName.value.trim();
                var hadCurrentContract = !!String(existing.tenantName || "").trim();
                var previousContractId = activeContractIdForUnit(existing);
                var contractChanged =
                    hasCurrentContract &&
                    (existing.tenantName !== incomingTenantName ||
                        existing.startDate !== startDate);

                if (contractChanged) {
                    var lateLedger =
                        existing.lateLedger &&
                        typeof existing.lateLedger === "object"
                            ? existing.lateLedger
                            : {};
                    Object.keys(existing.status || {}).forEach(function (key) {
                        if (existing.status[key] === "atrasado")
                            lateLedger[key] = "open";
                    });
                    Object.keys(existing.paidLate || {}).forEach(function (key) {
                        if (existing.paidLate[key] === true)
                            lateLedger[key] = "paid";
                    });
                    existing.lateLedger = lateLedger;
                    existing.status = {};
                    existing.paidLate = {};
                }

                existing.name = name;
                existing.empreendimentoId = unitEmpreendimento.value;
                existing.rent = rent;
                existing.depositAmount = depositAmount;
                existing.rentChanges = normalizeRentChanges(pendingRentChanges);
				existing.contractHistory = normalizeContractHistory(pendingContractHistory); 
                existing.dueDay = dueDay;
                existing.startDate = startDate;
                existing.endDate = endDate;
                existing.startYm = startYm;
                existing.endYm = endYm;
                existing.tenantName = tenantName.value.trim();
                existing.tenantPhone = tenantPhone.value.trim();
                existing.tenantEmail = tenantEmail.value.trim();
                existing.tenantNotes = tenantNotes.value.trim();
                existing.tenantPortalPixKey = tenantPortalPixKey ? tenantPortalPixKey.value.trim() : "";
                existing.currentContractId = hasCurrentContract
                    ? ((!hadCurrentContract || contractChanged) ? newContractHistoryId() : previousContractId)
                    : null;
                if (!hasCurrentContract) {
                    existing.tenantPortalEnabled = false;
                    existing.tenantPortalContractId = "";
                    existing.tenantPortalNotices = [];
                } else if (!hadCurrentContract || contractChanged) {
                    existing.tenantPortalEnabled = false;
                    existing.tenantPortalContractId = "";
                    existing.tenantPortalNotices = [];
                }
            }
        } else {
            if (!canCreateWithinPlan("units", state.units.length)) {
                return;
            }
            var createdUnitId =
                    Date.now().toString(36) +
                    Math.random().toString(36).slice(2);
            state.units.push({
                id: createdUnitId,
                empreendimentoId: unitEmpreendimento.value,
                name: name,
                rent: rent,
                depositAmount: depositAmount,
                rentChanges: normalizeRentChanges(pendingRentChanges),
				contractHistory: normalizeContractHistory(pendingContractHistory),
                dueDay: dueDay,
                startDate: startDate,
                endDate: endDate,
                startYm: startYm,
                endYm: endYm,
                tenantName: tenantName.value.trim(),
                currentContractId: tenantName.value.trim() ? newContractHistoryId() : null,
                tenantPortalEnabled: false,
                tenantPortalContractId: "",
                tenantPortalNotices: [],
                tenantPhone: tenantPhone.value.trim(),
                tenantEmail: tenantEmail.value.trim(),
                tenantNotes: tenantNotes.value.trim(),
                tenantPortalPixKey: tenantPortalPixKey ? tenantPortalPixKey.value.trim() : "",
                status: {},
                paidLate: {},
            });
        }
        saveState();
        closeModal();
        render();
    }


    function tenantPortalElements() {
        return {
            status: document.getElementById("tenantPortalStatus"), connect: document.getElementById("tenantPortalConnect"),
            enable: document.getElementById("tenantPortalEnable"), invite: document.getElementById("tenantPortalInvite"),
            copy: document.getElementById("tenantPortalCopy"), whatsapp: document.getElementById("tenantPortalWhatsApp"),
            preview: document.getElementById("tenantPortalPreview"), revoke: document.getElementById("tenantPortalRevoke"),
            noticeTitle: document.getElementById("tenantPortalNoticeTitle"), noticeMessage: document.getElementById("tenantPortalNoticeMessage"),
            noticeAdd: document.getElementById("tenantPortalNoticeAdd"), noticesList: document.getElementById("tenantPortalNoticesList"),
            requestsList: document.getElementById("tenantPortalRequestsList"),
            safetyNote: document.getElementById("tenantPortalSafetyNote")
        };
    }

    function selectedTenantPortalUnit() {
        return editingId ? state.units.find(function (item) { return item.id === editingId; }) : null;
    }

    function tenantPortalWorkspaceId() {
        return isLocalPortalPreview()
            ? (window.TenantInvitations && window.TenantInvitations.demoWorkspaceId)
            : cloudWorkspaceId;
    }

    function tenantPortalInvitationUrl(invitationId) {
        var url = new URL("inquilino/", window.location.href);
        url.searchParams.set("convite", String(invitationId || ""));
        return url.href;
    }

    function tenantPortalBaseUrl() {
        var url = new URL("inquilino/", window.location.href);
        url.search = "";
        url.hash = "";
        return url.href;
    }

    function activateTenantPortalCloudContext() {
        if (isLocalPortalPreview()) return !!(tenantPortalEmulatorAuth && tenantPortalEmulatorAuth.currentUser && tenantPortalEmulatorDb);
        if (!window.TenantInvitations || !window.TenantInvitations.isProductionHost()) return false;
        if (!firebaseUser || !firebaseAuth || !firebaseDb || !cloudWorkspaceReady || !cloudWorkspaceId) return false;
        tenantPortalEmulatorApp = firebaseAuth.app;
        tenantPortalEmulatorAuth = firebaseAuth;
        tenantPortalEmulatorDb = firebaseDb;
        return true;
    }

    function renderTenantPortalPanel(message) {
        var controls = tenantPortalElements();
        if (!controls.status) return;
        controls.copy.textContent = isLocalPortalPreview() ? "Copiar link de teste" : "Copiar link do convite";
        controls.copy.title = isLocalPortalPreview()
            ? "Este convite só funciona no emulador local deste computador."
            : "Copie o link publicado para o inquilino abrir em qualquer dispositivo.";
        var actionGroup = controls.copy.closest(".unit-contract-actions");
        if (actionGroup) actionGroup.setAttribute("aria-label", isLocalPortalPreview()
            ? "Ações do Portal do Inquilino no emulador local"
            : "Ações do Portal do Inquilino no ambiente publicado");
        activateTenantPortalCloudContext();
        var unit = selectedTenantPortalUnit();
        var connected = !!(tenantPortalEmulatorAuth && tenantPortalEmulatorAuth.currentUser);
        var readyUnit = !!(unit && String(unit.tenantName || "").trim() && String(unit.tenantEmail || "").trim() && unit.currentContractId);
        var blockedReason = !unit ? "Abra uma unidade para continuar." :
            !unit.currentContractId ? "Salve um contrato ativo nesta unidade antes de habilitar o portal." :
            !String(unit.tenantName || "").trim() ? "Cadastre o nome do inquilino e salve a unidade." :
            !String(unit.tenantEmail || "").trim() ? "Cadastre o e-mail autorizado do inquilino e salve a unidade." :
            !connected ? (isLocalPortalPreview() ? "Conecte o proprietário de teste para habilitar as ações." : "Entre na conta do proprietário e selecione um empreendimento sincronizado.") : "";
        if (controls.safetyNote) controls.safetyNote.textContent = isLocalPortalPreview()
            ? "Teste local isolado: as ações usam exclusivamente os emuladores Firebase deste computador."
            : "Convites e dados são protegidos pelas regras do Firebase e ficam vinculados à unidade, ao e-mail autorizado e ao contrato ativo.";
        controls.connect.textContent = isLocalPortalPreview()
            ? (connected ? "Desconectar teste local" : "Conectar proprietário de teste")
            : (connected ? "Conta administrativa conectada" : "Entre na conta e selecione um empreendimento");
        controls.connect.disabled = !isLocalPortalPreview();
        controls.connect.hidden = !isLocalPortalPreview();
        controls.enable.disabled = !connected;
        controls.invite.disabled = !connected;
        controls.copy.disabled = false;
        controls.revoke.disabled = !connected;
        controls.whatsapp.disabled = false;
        controls.preview.disabled = false;
        controls.noticeAdd.disabled = !connected || !readyUnit || !unit || unit.tenantPortalEnabled !== true;
        renderTenantPortalNotices(unit);
        if (message) controls.status.textContent = message;
        else if (!isLocalPortalPreview() && connected && !cloudWorkspaceReady) controls.status.textContent = "Aguardando sincronização do empreendimento com a nuvem. Tente novamente quando a sincronização terminar.";
        else if (!isLocalPortalPreview() && connected && !readyUnit) controls.status.textContent = blockedReason;
        else if (!isLocalPortalPreview() && connected) controls.status.textContent = "Conectado à nuvem · portal vinculado à conta e ao contrato selecionado.";
        else if (!isLocalPortalPreview()) controls.status.textContent = "Entre na conta e selecione um empreendimento para habilitar o portal.";
        else if (!connected) controls.status.textContent = "Status: desconectado do emulador · Último acesso: não disponível";
        else if (!readyUnit) controls.status.textContent = blockedReason;
        else controls.status.textContent = "Status: conectado ao emulador · verificando esta unidade… · Último acesso: ainda não registrado";
    }

    function renderTenantPortalNotices(unit) {
        var controls = tenantPortalElements();
        if (!controls.noticesList) return;
        var notices = unit && Array.isArray(unit.tenantPortalNotices) ? unit.tenantPortalNotices : [];
        controls.noticesList.innerHTML = notices.length ? notices.map(function (notice) {
            var created = new Date(notice.createdAt || "");
            var createdLabel = !isNaN(created.getTime()) ? created.toLocaleDateString("pt-BR") : "";
            return '<article class="tenant-portal-notice"><div><strong>' + escapeHtml(notice.title) + '</strong><small>' + escapeHtml(createdLabel) + '</small></div><p>' + escapeHtml(notice.message) + '</p><button class="btn btn-ghost" type="button" data-tenant-notice-remove="' + escapeHtml(notice.id) + '">Remover</button></article>';
        }).join("") : '<p class="field-help">Nenhum comunicado publicado para este contrato.</p>';
    }

    function renderTenantPortalRequests(requests) {
        var list = tenantPortalElements().requestsList;
        if (!list) return;
        requests = Array.isArray(requests) ? requests : [];
        var labels = { open: "Aberta", in_progress: "Em andamento", resolved: "Concluída" };
        list.innerHTML = requests.length ? requests.map(function (request) {
            var created = request.createdAt && request.createdAt.toDate ? request.createdAt.toDate() : new Date(request.createdAt || "");
            var createdLabel = !isNaN(created.getTime()) ? created.toLocaleString("pt-BR") : "";
            return '<article class="tenant-portal-request"><div><strong>' + escapeHtml(request.title) + '</strong><small>' + escapeHtml(createdLabel) + '</small></div><p class="tenant-portal-request-description">' + escapeHtml(request.description) + '</p><small>' + escapeHtml(request.category) + ' · ' + escapeHtml(labels[request.status] || request.status) + '</small>' +
                (request.ownerMessage ? '<p class="tenant-portal-owner-message">Resposta: ' + escapeHtml(request.ownerMessage) + '</p>' : '') +
                '<div class="tenant-portal-request-controls"><select aria-label="Status" data-tenant-request-status="' + escapeHtml(request.id) + '"><option value="open" ' + (request.status === "open" ? "selected" : "") + '>Aberta</option><option value="in_progress" ' + (request.status === "in_progress" ? "selected" : "") + '>Em andamento</option><option value="resolved" ' + (request.status === "resolved" ? "selected" : "") + '>Concluída</option></select><input type="text" maxlength="500" aria-label="Resposta ao inquilino" placeholder="Resposta opcional" data-tenant-request-message="' + escapeHtml(request.id) + '" value="' + escapeHtml(request.ownerMessage || "") + '"><button class="btn btn-ghost" type="button" data-tenant-request-save="' + escapeHtml(request.id) + '">Atualizar</button></div></article>';
        }).join("") : '<p class="field-help">Nenhuma solicitação enviada para esta unidade.</p>';
    }

    function tenantPortalLocalData(unit) {
        return {
            workspaceId: tenantPortalWorkspaceId(),
            unitId: String(unit.id), contractId: String(unit.currentContractId || ""),
            tenantPortalEnabled: unit.tenantPortalEnabled === true,
            tenantPortalContractId: String(unit.tenantPortalContractId || ""),
            name: String(unit.name || ""), tenantName: String(unit.tenantName || ""),
            email: String(unit.tenantEmail || "").trim().toLowerCase(),
            pixKey: String(unit.tenantPortalPixKey || "").trim(),
            projection: buildTenantPortalProjection(unit)
        };
    }

    function scheduleTenantPortalProjectionSync() {
        if (!window.TenantInvitations) return;
        if (isLocalPortalPreview()) {
            if (!tenantPortalEmulatorDb || !tenantPortalEmulatorAuth || !tenantPortalEmulatorAuth.currentUser) return;
        } else if (!activateTenantPortalCloudContext()) return;
        clearTimeout(tenantPortalProjectionTimer);
        tenantPortalProjectionTimer = setTimeout(async function () {
            // Read each local unit id in the demo workspace so a contract that
            // was closed/replaced locally can revoke its previous emulator link.
            var units = state.units.filter(function (unit) { return unit && unit.id; });
            for (var i = 0; i < units.length; i += 1) {
                try {
                    var projectionResult = await window.TenantInvitations.syncTenantPortalFromAdmin(
                        tenantPortalEmulatorDb, tenantPortalLocalData(units[i]), tenantPortalEmulatorAuth
                    );
                    if (tenantPortalPixProjectionPending && units[i].id === editingId && tenantPortalPixStatus) {
                        tenantPortalPixStatus.textContent = projectionResult.synced && !projectionResult.revoked
                            ? "Chave PIX atualizada e publicada no Portal do Inquilino."
                            : "Chave salva na unidade. Habilite o Portal do Inquilino para compartilhá-la com o inquilino.";
                        tenantPortalPixProjectionPending = false;
                    }
                } catch (error) {
                    console.warn("Portal do Inquilino: projeção local não sincronizada", units[i].id, error);
                    if (tenantPortalPixProjectionPending && units[i].id === editingId && tenantPortalPixStatus) {
                        tenantPortalPixStatus.textContent = "A chave foi salva na unidade, mas não foi possível atualizá-la no Portal do Inquilino: " + cloudErrorMessage(error);
                        tenantPortalPixProjectionPending = false;
                    }
                }
            }
        }, 900);
    }

    function buildTenantPortalProjection(unit) {
        var now = new Date();
        var currentYm = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
        var rangeStart = unit.startYm || contractMonthValue(unit.startDate) || currentYm;
        var rangeEnd = unit.endYm || contractMonthValue(unit.endDate) || currentYm;
        if (!unit.endYm && !unit.endDate) {
            var forward = new Date(now.getFullYear(), now.getMonth() + 3, 1);
            rangeEnd = forward.getFullYear() + "-" + String(forward.getMonth() + 1).padStart(2, "0");
        }
        if (!isValidStartYm(rangeStart)) rangeStart = currentYm;
        if (!isValidStartYm(rangeEnd) || rangeEnd < rangeStart) rangeEnd = rangeStart;
        var startParts = rangeStart.split("-").map(Number);
        var endParts = rangeEnd.split("-").map(Number);
        var cursor = new Date(startParts[0], startParts[1] - 1, 1);
        var rangeLimit = new Date(endParts[0], endParts[1] - 1, 1);
        var months = [];
        while (cursor <= rangeLimit && months.length < 120) {
            months.push(cursor.getFullYear() + "-" + String(cursor.getMonth() + 1).padStart(2, "0"));
            cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
        }
        var previousYear = selectedYear;
        var installments = [];
        try {
            months.forEach(function (ym) {
                var parts = ym.split("-").map(Number), year = parts[0], month = parts[1] - 1;
                selectedYear = year;
                if (!isActive(unit, month)) return;
                var key = ym;
                var amount = Math.max(0, Number(rentForMonth(unit, year, month)) || 0);
                var payment = getPaymentRecord(unit, year, month);
                var expectedContractId = activeContractIdForUnit(unit);
                var partials = payment && Array.isArray(payment.partialPayments) ? payment.partialPayments : [];
                var explicitIds = [];
                if (payment && (payment.contractId || payment.historicContractId)) explicitIds.push(payment.contractId || payment.historicContractId);
                partials.forEach(function (entry) { if (entry && entry.contractId) explicitIds.push(entry.contractId); });
                var overlappingHistory = (unit.contractHistory || []).some(function (contract) {
                    var start = contract && (contract.startYm || contractMonthValue(contract.startDate));
                    var end = contract && (contract.endYm || contractMonthValue(contract.endDate));
                    return isValidStartYm(start) && isValidStartYm(end) && key >= start && key <= end;
                });
                var ambiguous = explicitIds.some(function (id) { return id !== expectedContractId; }) ||
                    (overlappingHistory && !explicitIds.length) ||
                    (!!(unit.lateContractIds && unit.lateContractIds[key]) && unit.lateContractIds[key] !== expectedContractId);
                var due = dueDateForCollection(unit, month);
                var dueDate = due && !isNaN(due.getTime()) ? localDateValue(due) : "";
                var status = displayStatus(unit, month);
                var partial = partialPaymentInfo(unit, month);
                var paidAt = payment && payment.paidAt ? String(payment.paidAt) :
                    (unit.activePaymentDates && unit.activePaymentDates[key] ? String(unit.activePaymentDates[key]) : "");
                var payments = partials.map(function (entry) {
                    return {
                        paidAt: String(entry.paidAt || ""), principal: Math.max(0, Number(entry.rentAmount) || 0),
                        discount: Math.max(0, Number(entry.discountAmount) || 0),
                        fine: Math.max(0, Number(entry.fineAmount) || 0), interest: Math.max(0, Number(entry.interestAmount) || 0),
                        total: Math.max(0, Number(entry.totalAmount) || Number(entry.rentAmount) || 0),
                        fineWaived: entry.fineWaived === true, interestWaived: entry.interestWaived === true
                    };
                });
                if (!payments.length && payment && (status === "pago" || status === "pago-atrasado")) payments.push({
                    paidAt: paidAt, principal: Math.max(0, Number.isFinite(Number(payment.rentAmount)) ? Number(payment.rentAmount) : amount),
                    discount: Math.max(0, Number(payment.discountAmount) || 0),
                    fine: Math.max(0, Number(payment.fineAmount) || 0), interest: Math.max(0, Number(payment.interestAmount) || 0),
                    total: Math.max(0, Number(payment.totalAmount) || amount)
                });
                var received = payments.reduce(function (sum, entry) { return sum + entry.total; }, 0);
                var discounted = payments.reduce(function (sum, entry) { return sum + entry.discount; }, 0);
                var fine = payments.reduce(function (sum, entry) { return sum + entry.fine; }, 0);
                var interest = payments.reduce(function (sum, entry) { return sum + entry.interest; }, 0);
                var balance = status === "pago" || status === "pago-atrasado" ? 0 : amount;
                var totalDue = amount;
                var lateDays = Math.max(0, Number(daysOverdue(unit, month)) || 0);
                if (partial) {
                    balance = Math.max(0, Number(partial.balanceWithCharges) || 0);
                    totalDue = balance;
                    var partialCharges = lateChargeBreakdown(unit, month, new Date());
                    fine = Math.max(0, Number(partialCharges && partialCharges.fineAmount) || 0);
                    interest = Math.max(0, Number(partialCharges && partialCharges.interestAmount) || 0);
                    status = lateDays > 0 ? "parcial-atrasado" : "parcial";
                } else if (status === "atrasado") {
                    var late = lateChargeBreakdown(unit, month, new Date());
                    if (late) {
                        balance = Math.max(0, Number(late.rentAmount) || amount);
                        fine = Math.max(0, Number(late.fineAmount) || 0);
                        interest = Math.max(0, Number(late.interestAmount) || 0);
                        totalDue = Math.max(0, Number(late.totalAmount) || balance);
                    }
                }
                if (ambiguous) {
                    status = "conferir"; amount = null; received = null; discounted = null; balance = null;
                    fine = null; interest = null; totalDue = null; payments = []; paidAt = "";
                }
                installments.push({
                    period: ym, dueDate: dueDate, amount: amount, status: status,
                    daysLate: lateDays, received: received, discounted: discounted, balance: balance,
                    fine: fine, interest: interest, totalDue: totalDue, paidAt: paidAt,
                    payments: payments, needsReview: ambiguous
                });
            });
        } finally { selectedYear = previousYear; }
        return {
            propertyName: empreendimentoName(unit.empreendimentoId),
            rent: Math.max(0, Number(unit.rent) || 0), dueDay: Number(unit.dueDay) || null,
            chargesPolicy: {
                finePercent: Math.max(0, Number(state.settings.finePercent) || 0),
                dailyInterestPercent: Math.max(0, Number(state.settings.dailyInterestPercent) || 0)
            },
            startDate: String(unit.startDate || ""), endDate: String(unit.endDate || ""),
            installments: installments,
            utilities: buildTenantUtilityProjection(unit),
            notices: (unit.tenantPortalNotices || []).filter(function (notice) { return notice && notice.active !== false; }).slice(0, 20),
            pix: unit.tenantPortalPixKey ? { key: String(unit.tenantPortalPixKey).trim(), label: "Chave PIX do proprietário" } : null
        };
    }

    function buildTenantUtilityProjection(unit) {
        var start = String(unit.startYm || contractMonthValue(unit.startDate) || "");
        var end = String(unit.endYm || contractMonthValue(unit.endDate) || "");
        var output = [];
        [{ kind: "energia", rows: state.energyAllocations || [], usageField: "kwh", unitLabel: "kWh" },
            { kind: "água", rows: state.waterAllocations || [], usageField: "m3", unitLabel: "m³" }].forEach(function (source) {
            source.rows.forEach(function (allocation) {
                var period = String(allocation.reference || "");
                if (allocation.enterpriseId !== unit.empreendimentoId || !/^\d{4}-\d{2}$/.test(period)) return;
                if (start && period < start || end && period > end) return;
                var reading = (allocation.readings || []).find(function (row) { return String(row.unitId) === String(unit.id); });
                if (!reading) return;
                var startsMidMonth = String(unit.startDate || "").slice(0, 7) === period && Number(String(unit.startDate).slice(8, 10)) > 1;
                var endDay = Number(String(unit.endDate || "").slice(8, 10));
                var endMonth = String(unit.endDate || "").slice(0, 7) === period;
                var daysInMonth = new Date(Number(period.slice(0, 4)), Number(period.slice(5, 7)), 0).getDate();
                var endsMidMonth = endMonth && endDay > 0 && endDay < daysInMonth;
                var tenantMismatch = String(reading.tenantName || "").trim() && String(reading.tenantName).trim() !== String(unit.tenantName || "").trim();
                var hasValidAmount = reading.amount !== undefined && reading.amount !== null && Number.isFinite(Number(reading.amount)) && Number(reading.amount) >= 0;
                var hasValidUsage = reading[source.usageField] !== undefined && reading[source.usageField] !== null && Number.isFinite(Number(reading[source.usageField])) && Number(reading[source.usageField]) >= 0;
                var needsReview = startsMidMonth || endsMidMonth || !!tenantMismatch || !hasValidAmount || !hasValidUsage;
                output.push({
                    kind: source.kind, period: period,
                    usage: needsReview ? null : Math.max(0, Number(reading[source.usageField]) || 0),
                    unitLabel: source.unitLabel,
                    amount: needsReview ? null : Math.max(0, Number(reading.amount) || 0),
                    dueDate: String(allocation.dueDate || ""), paid: needsReview ? false : reading.paid === true,
                    paidAt: needsReview ? "" : String(reading.paidAt || ""), needsReview: needsReview
                });
            });
        });
        return output.sort(function (left, right) { return String(right.period).localeCompare(String(left.period)); }).slice(0, 60);
    }

    async function refreshTenantPortalStatus() {
        var requestId = ++tenantPortalStatusRequest;
        activateTenantPortalCloudContext();
        var unit = selectedTenantPortalUnit();
        if (!tenantPortalEmulatorDb || !tenantPortalEmulatorAuth || !tenantPortalEmulatorAuth.currentUser || !unit) {
            renderTenantPortalPanel();
            return;
        }
        var controls = tenantPortalElements();
        if (!unit.currentContractId) {
            try {
                var historicalRequests = await window.TenantInvitations.listTenantMaintenanceRequestsForOwner(
                    tenantPortalEmulatorDb, tenantPortalWorkspaceId(), String(unit.id), tenantPortalEmulatorAuth
                );
                if (requestId === tenantPortalStatusRequest && selectedTenantPortalUnit() === unit) renderTenantPortalRequests(historicalRequests);
                renderTenantPortalPanel("Sem contrato ativo: solicitações anteriores continuam disponíveis para consulta.");
            } catch (error) {
                controls.status.textContent = "Solicitações anteriores: " + (error.message || "não foi possível consultar.");
            }
            return;
        }
        try {
            var result = await window.TenantInvitations.getTenantPortalStatus(
                tenantPortalEmulatorDb,
                { workspaceId: tenantPortalWorkspaceId(), unitId: String(unit.id) },
                tenantPortalEmulatorAuth
            );
            if (requestId !== tenantPortalStatusRequest || selectedTenantPortalUnit() !== unit) return;
            var tenantRequests = await window.TenantInvitations.listTenantMaintenanceRequestsForOwner(
                tenantPortalEmulatorDb, tenantPortalWorkspaceId(), String(unit.id), tenantPortalEmulatorAuth
            );
            if (requestId !== tenantPortalStatusRequest || selectedTenantPortalUnit() !== unit) return;
            renderTenantPortalRequests(tenantRequests);
            controls.enable.textContent = result.enabled
                ? "Atualizar dados do contrato"
                : (isLocalPortalPreview() ? "Habilitar portal no emulador" : "Habilitar Portal do Inquilino");
            var unitReady = !!(unit.currentContractId && String(unit.tenantName || "").trim() && String(unit.tenantEmail || "").trim());
            controls.enable.disabled = !tenantPortalEmulatorAuth || !tenantPortalEmulatorAuth.currentUser;
            controls.enable.title = unitReady ? "" : (!unit.currentContractId ? "Salve um contrato ativo nesta unidade" : !String(unit.tenantName || "").trim() ? "Cadastre e salve o nome do inquilino" : "Cadastre e salve o e-mail autorizado do inquilino");
            controls.invite.disabled = !tenantPortalEmulatorAuth || !tenantPortalEmulatorAuth.currentUser;
            controls.revoke.disabled = !result.enabled && !result.invitation;
            controls.preview.disabled = false;
            controls.preview.title = result.status === "pending"
                ? "Abrir o portal usando o convite pendente"
                : "Abrir o aplicativo do inquilino";
            controls.noticeAdd.disabled = !result.enabled;
            if (result.invitation) {
                tenantPortalLastInvitationLink = tenantPortalInvitationUrl(result.invitation.id);
                tenantPortalLinkKind = result.status === "accepted" ? "portal" : "invite";
                tenantPortalShareLink = tenantPortalLinkKind === "portal" ? tenantPortalBaseUrl() : tenantPortalLastInvitationLink;
                controls.copy.textContent = tenantPortalLinkKind === "portal"
                    ? (isLocalPortalPreview() ? "Link do portal (teste local)" : "Copiar link para o celular")
                    : (isLocalPortalPreview() ? "Copiar link de teste" : "Copiar link do convite");
                controls.copy.disabled = result.status !== "pending" && !(result.status === "accepted" && !isLocalPortalPreview());
                controls.copy.title = tenantPortalLinkKind === "portal"
                    ? (isLocalPortalPreview() ? "O portal local não pode ser acessado pelo celular." : "Acesso já ativado: abra no celular e entre com a mesma Conta Google, sem reutilizar o convite.")
                    : (isLocalPortalPreview() ? "Este convite só funciona no emulador local deste computador." : "Link individual de uso único, válido por 72 horas.");
                controls.whatsapp.disabled = isLocalPortalPreview() || !["pending", "accepted"].includes(result.status);
                controls.whatsapp.title = tenantPortalLinkKind === "portal"
                    ? "Enviar ao inquilino o endereço permanente do portal para acessar em outro aparelho."
                    : "Enviar o convite de uso único ao inquilino.";
                var labels = { pending: "convite aguardando ativação", accepted: "acesso ativado", revoked: "acesso revogado", expired: "convite expirado" };
                var lastAccess = result.lastAccessAt && result.lastAccessAt.toDate
                    ? result.lastAccessAt.toDate()
                    : (result.lastAccessAt ? new Date(result.lastAccessAt) : null);
                var lastAccessText = lastAccess && !isNaN(lastAccess.getTime())
                    ? lastAccess.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })
                    : "ainda não registrado";
                var sessionCount = Number(result.sessionsLast30Days != null ? result.sessionsLast30Days : result.accessesLast30Days) || 0;
                var hasRegistration = result.everRegistered === true || result.registered === true;
                var frequencyText = hasRegistration
                    ? (result.accessCountCapped ? "100+ sessões nos últimos 30 dias" : sessionCount + " sessões nos últimos 30 dias")
                    : "uso ainda não iniciado";
                if (hasRegistration && !result.accessCountCapped && Number(result.activeDaysLast30Days) > 0) {
                    frequencyText += " · " + Number(result.activeDaysLast30Days) + " dias com acesso";
                }
                var registrationText = result.status === "accepted"
                    ? (result.accessActive ? "ativado e autorizado" : hasRegistration ? "cadastro feito; acesso inativo" : "aceito; vínculo aguardando confirmação")
                    : (labels[result.status] || result.status);
                controls.status.textContent = "Cadastro: " + registrationText +
                    " · último acesso: " + lastAccessText + " · frequência: " + frequencyText;
            } else {
                tenantPortalLastInvitationLink = "";
                tenantPortalShareLink = "";
                tenantPortalLinkKind = "invite";
                controls.copy.textContent = isLocalPortalPreview() ? "Copiar link de teste" : "Copiar link do convite";
                controls.copy.disabled = true;
                controls.whatsapp.disabled = true;
                controls.preview.disabled = false;
                controls.preview.title = "Abrir o aplicativo do inquilino";
                controls.status.textContent = "Status: " + (result.enabled ? "portal habilitado; convite ainda não gerado" : "desabilitado") + " · último acesso: não registrado";
            }
            if (!unitReady) controls.status.textContent = !unit.currentContractId
                ? "Ação indisponível: salve um contrato ativo para esta unidade."
                : !String(unit.tenantName || "").trim()
                    ? "Ação indisponível: cadastre e salve o nome do inquilino."
                    : "Ação indisponível: cadastre e salve o e-mail autorizado do inquilino.";
        } catch (error) {
            controls.status.textContent = (isLocalPortalPreview() ? "Emulador local: " : "Falha ao consultar o Firebase: ") + (error.message || "não foi possível consultar o status.");
        }
    }

    function bindTenantPortalControls() {
        var controls = tenantPortalElements();
        if (!controls.connect || controls.connect.dataset.bound) return;
        Object.keys(controls).forEach(function (key) { if (controls[key]) controls[key].dataset.bound = "true"; });
        controls.connect.addEventListener("click", async function () {
            try {
                if (!isLocalPortalPreview()) {
                    if (!activateTenantPortalCloudContext()) throw new Error("Entre na conta do proprietário e escolha o empreendimento antes de habilitar o Portal do Inquilino.");
                    renderTenantPortalPanel("Conta administrativa conectada à nuvem para este empreendimento.");
                    await refreshTenantPortalStatus();
                    return;
                }
                if (tenantPortalEmulatorAuth && tenantPortalEmulatorAuth.currentUser) {
                    await tenantPortalEmulatorAuth.signOut();
                    tenantPortalEmulatorApp = tenantPortalEmulatorAuth = tenantPortalEmulatorDb = null;
                    tenantPortalLastInvitationLink = "";
                    tenantPortalShareLink = "";
                    tenantPortalLinkKind = "invite";
                    renderTenantPortalPanel("Sessão local encerrada. A conta Firebase principal do app não foi alterada.");
                    return;
                }
                if (!window.TenantInvitations) throw new Error("Serviço local não carregou; atualize a página.");
                tenantPortalEmulatorApp = window.TenantInvitations.emulatorApp();
                tenantPortalEmulatorAuth = tenantPortalEmulatorApp.auth();
                tenantPortalEmulatorDb = tenantPortalEmulatorApp.firestore();
                await window.TenantInvitations.connectDemoOwner(tenantPortalEmulatorApp);
                renderTenantPortalPanel("Conectado ao proprietário fictício no emulador local; não usa conta ou banco de produção.");
                await refreshTenantPortalStatus();
            } catch (error) {
                renderTenantPortalPanel("Não conectou: " + (error.message || error) + " · Execute npm run portal:seed-emulator se o workspace local ainda não existir.");
            }
        });
        controls.enable.addEventListener("click", async function () {
            var portalPanel = document.getElementById("tenantPortalPanel");
            if (portalPanel) portalPanel.open = true;
            var unit = selectedTenantPortalUnit();
            try {
                if (!unit) throw new Error("Abra uma unidade para continuar.");
                if (!activateTenantPortalCloudContext()) throw new Error("A conta ou o empreendimento ainda não está conectado/sincronizado.");
                if (!unit.currentContractId) throw new Error("Salve um contrato ativo nesta unidade antes de habilitar o portal.");
                if (!String(unit.tenantName || "").trim()) throw new Error("Cadastre o nome do inquilino e salve a unidade.");
                if (!String(unit.tenantEmail || "").trim()) throw new Error("Cadastre o e-mail autorizado do inquilino e salve a unidade.");
                await window.TenantInvitations.enableTenantPortal(tenantPortalEmulatorDb, tenantPortalLocalData(unit), tenantPortalEmulatorAuth);
                unit.tenantPortalEnabled = true;
                unit.tenantPortalContractId = String(unit.currentContractId || "");
                saveState();
                portalPanel = document.getElementById("tenantPortalPanel");
                if (portalPanel) portalPanel.open = true;
                await refreshTenantPortalStatus();
            } catch (error) {
                renderTenantPortalPanel((isLocalPortalPreview() ? "Não foi possível habilitar no emulador: " : "Não foi possível habilitar o portal: ") + (error.message || error));
                portalPanel = document.getElementById("tenantPortalPanel");
                if (portalPanel) portalPanel.open = true;
            }
        });
        controls.invite.addEventListener("click", async function () {
            var unit = selectedTenantPortalUnit();
            try {
                if (!unit) throw new Error("Abra uma unidade para continuar.");
                if (!activateTenantPortalCloudContext()) throw new Error("A conta do proprietário ou o empreendimento ainda não está conectado/sincronizado.");
                if (!unit.tenantPortalEnabled) throw new Error("Habilite o Portal do Inquilino primeiro.");
                var result = await window.TenantInvitations.createTenantInvitation(tenantPortalEmulatorDb, tenantPortalLocalData(unit), tenantPortalEmulatorAuth);
                tenantPortalLastInvitationLink = tenantPortalInvitationUrl(result.id);
                tenantPortalShareLink = tenantPortalLastInvitationLink;
                tenantPortalLinkKind = "invite";
                await refreshTenantPortalStatus();
                notifyUser(isLocalPortalPreview() ? "Convite de teste criado no Firebase Emulator; ele só funciona localmente." : "Convite criado. Copie o link ou escolha Compartilhar pelo WhatsApp.");
            } catch (error) { renderTenantPortalPanel((isLocalPortalPreview() ? "Não foi possível gerar convite no emulador: " : "Não foi possível gerar convite: ") + (error.message || error)); }
        });
        controls.copy.addEventListener("click", async function () {
            var link = tenantPortalShareLink || tenantPortalLastInvitationLink;
            if (!link) { renderTenantPortalPanel("Ainda não há link para copiar. Habilite o portal e gere um convite primeiro."); return; }
            try { await navigator.clipboard.writeText(link); }
            catch (error) {
                var field = document.createElement("textarea"); field.value = link; document.body.appendChild(field); field.select(); document.execCommand("copy"); field.remove();
            }
            notifyUser(isLocalPortalPreview()
                ? "Link local copiado. Ele só funciona neste ambiente de teste."
                : tenantPortalLinkKind === "portal"
                    ? "Link do portal copiado. No celular, entre com a mesma Conta Google; não precisa reutilizar o convite."
                    : "Link do convite copiado; ele vale por 72 horas e só pode ser ativado uma vez pelo e-mail autorizado.");
        });
        controls.whatsapp.addEventListener("click", function () {
            if (isLocalPortalPreview()) { renderTenantPortalPanel("O compartilhamento pelo WhatsApp só está disponível no endereço publicado."); return; }
            var link = tenantPortalShareLink || tenantPortalLastInvitationLink;
            if (!link) { renderTenantPortalPanel("Ainda não há link para compartilhar. Gere um convite primeiro."); return; }
            var message = tenantPortalLinkKind === "portal"
                ? "Seu acesso ao Portal do Inquilino já está ativado. Abra este link no celular e entre com a mesma Conta Google: " + link
                : "Olá! Para ativar seu acesso ao Portal do Inquilino, abra este convite de uso único e entre com o e-mail autorizado: " + link;
            window.open("https://wa.me/?text=" + encodeURIComponent(message), "_blank", "noopener,noreferrer");
        });
        controls.preview.addEventListener("click", function () {
            var previewUrl = tenantPortalLastInvitationLink || new URL("inquilino/", window.location.href).href;
            var opened = window.open(previewUrl, "_blank", "noopener,noreferrer");
            if (!opened) renderTenantPortalPanel("O navegador bloqueou a nova janela. Permita pop-ups para abrir o Portal do Inquilino.");
        });
        controls.noticeAdd.addEventListener("click", function () {
            var unit = selectedTenantPortalUnit();
            var title = controls.noticeTitle.value.trim();
            var message = controls.noticeMessage.value.trim();
            if (!unit || unit.tenantPortalEnabled !== true) { notifyUser("Habilite o Portal do Inquilino antes de publicar um comunicado."); return; }
            if (!title || !message) { notifyUser("Informe um título e uma mensagem para o comunicado."); return; }
            unit.tenantPortalNotices = Array.isArray(unit.tenantPortalNotices) ? unit.tenantPortalNotices : [];
            unit.tenantPortalNotices.unshift({
                id: "notice-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
                title: title.slice(0, 80), message: message.slice(0, 800), createdAt: new Date().toISOString(), active: true
            });
            unit.tenantPortalNotices = unit.tenantPortalNotices.slice(0, 20);
            controls.noticeTitle.value = "";
            controls.noticeMessage.value = "";
            saveState();
            renderTenantPortalNotices(unit);
            notifyUser("Comunicado publicado no Portal do Inquilino.");
        });
        controls.noticesList.addEventListener("click", function (event) {
            var button = event.target.closest("[data-tenant-notice-remove]");
            if (!button) return;
            var unit = selectedTenantPortalUnit();
            if (!unit) return;
            unit.tenantPortalNotices = (unit.tenantPortalNotices || []).filter(function (notice) { return notice.id !== button.dataset.tenantNoticeRemove; });
            saveState();
            renderTenantPortalNotices(unit);
            notifyUser("Comunicado removido do Portal do Inquilino.");
        });
        controls.requestsList.addEventListener("click", async function (event) {
            var button = event.target.closest("[data-tenant-request-save]");
            if (!button) return;
            var requestId = button.dataset.tenantRequestSave;
            var status = controls.requestsList.querySelector('[data-tenant-request-status="' + CSS.escape(requestId) + '"]');
            var message = controls.requestsList.querySelector('[data-tenant-request-message="' + CSS.escape(requestId) + '"]');
            try {
                await window.TenantInvitations.updateTenantMaintenanceRequest(tenantPortalEmulatorDb, requestId, {
                    status: status.value, ownerMessage: message.value
                }, tenantPortalEmulatorAuth);
                await refreshTenantPortalStatus();
                notifyUser("Solicitação atualizada.");
            } catch (error) { notifyUser("Não foi possível atualizar a solicitação: " + (error.message || error)); }
        });
        controls.revoke.addEventListener("click", async function () {
            var unit = selectedTenantPortalUnit();
            if (!unit) { renderTenantPortalPanel("Abra uma unidade para revogar o acesso."); return; }
            if (!activateTenantPortalCloudContext()) { renderTenantPortalPanel("A conta do proprietário ou o empreendimento ainda não está conectado/sincronizado."); return; }
            if (!confirm(isLocalPortalPreview() ? "Revogar convites e acesso desta unidade no emulador local?" : "Revogar convites e acesso do contrato atual desta unidade?")) return;
            try {
                await window.TenantInvitations.revokeTenantPortal(tenantPortalEmulatorDb, {
                    workspaceId: tenantPortalWorkspaceId(), unitId: String(unit.id), contractId: String(unit.tenantPortalContractId || unit.currentContractId || "")
                }, tenantPortalEmulatorAuth);
                tenantPortalLastInvitationLink = "";
                tenantPortalShareLink = "";
                tenantPortalLinkKind = "invite";
                await refreshTenantPortalStatus();
                notifyUser(isLocalPortalPreview() ? "Acesso revogado no emulador local." : "Acesso revogado para este contrato.");
            } catch (error) { renderTenantPortalPanel((isLocalPortalPreview() ? "Não foi possível revogar no emulador: " : "Não foi possível revogar o acesso: ") + (error.message || error)); }
        });
    }

    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, function (character) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;",
            }[character];
        });
    }

    function safeExternalUrl(value) {
        try {
            var parsed = new URL(String(value || ""), window.location.href);
            return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
        } catch (error) {
            return "";
        }
    }

    function formatDate(value) {
        // Aceita Date, Timestamp do Firebase, milissegundos e texto ISO/aaaa-mm-dd.
        var date = value;
        if (date && typeof date.toDate === "function") date = date.toDate();
        else if (date && typeof date === "object" && typeof date.seconds === "number") date = new Date(date.seconds * 1000);
        else if (!(date instanceof Date)) {
            if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) date = new Date(date + "T12:00:00");
            else date = new Date(date);
        }
        if (!(date instanceof Date) || isNaN(date.getTime())) return "Data não informada";
        return (
            String(date.getDate()).padStart(2, "0") +
            "/" +
            String(date.getMonth() + 1).padStart(2, "0") +
            "/" +
            date.getFullYear()
        );
    }

	function receiptData(unit, month) {
		var status = displayStatus(unit, month);
		var aluguel = rentForMonth(unit, selectedYear, month);
		var key = monthKey(month);

		// Recupera o histórico do pagamento, se existir.
		// A data da baixa ativa fica separada porque a mesma competência
		// pode também conter um pagamento de um contrato já encerrado.
		var payment =
			unit.paymentHistory &&
			typeof unit.paymentHistory === "object"
				? unit.paymentHistory[key]
				: null;
		var activePaymentDates =
			unit.activePaymentDates &&
			typeof unit.activePaymentDates === "object"
				? unit.activePaymentDates
				: {};
		var activePaidAt = activePaymentDates[key] || "";
		var startDate = isValidDateValue(unit.startDate)
			? new Date(unit.startDate + "T00:00:00")
			: null;
		var historicPaidAt = payment && payment.paidAt
			? new Date(payment.paidAt)
			: null;
		var belongsToPreviousContract =
			!!payment &&
			!!startDate &&
			!!historicPaidAt &&
			!isNaN(historicPaidAt.getTime()) &&
			historicPaidAt < startDate;

		// Corrige apenas a data do recibo atual, sem apagar o lançamento
		// histórico que continua necessário para relatórios anteriores.
		if (
			!activePaidAt &&
			status === "pago" &&
			belongsToPreviousContract
		) {
			activePaidAt = new Date().toISOString();
			unit.activePaymentDates = activePaymentDates;
			unit.activePaymentDates[key] = activePaidAt;
			saveState();
		}

		var multa = 0;
		var juros = 0;
		var encargos = 0;
		var totalAtualizado = aluguel;

		// ==========================================================
		// PAGAMENTO COM ATRASO
		// ==========================================================
		if (status === "pago-atrasado") {
			if (payment) {
				// Usa os valores salvos no momento do pagamento.
				multa = Number(payment.fineAmount) || 0;
				juros = Number(payment.interestAmount) || 0;
				encargos = Number(payment.chargesAmount);

				// Compatibilidade com pagamentos antigos: interestAmount
				// antigo armazenava multa + juros juntos.
				if (!Number.isFinite(encargos)) {
					encargos = Number(payment.interestAmount) || 0;
				}

				totalAtualizado =
					Number(payment.totalAmount) ||
					(aluguel + encargos);
			} else {
				var calculado = lateChargeBreakdown(unit, month);

				if (calculado) {
					multa = calculado.fineAmount;
					juros = calculado.interestAmount;
					encargos = calculado.chargesAmount;
					totalAtualizado = calculado.totalAmount;
				}
			}
		}

		return {
			unit: unit,
			month: month,
			year: selectedYear,
			status: status,
			monthName: fullMonths[month],
			issuedAt: formatDate(new Date()),

			// Valor original do aluguel
			amount: aluguel,
			discountAmount: Math.max(0, Number(payment && payment.discountAmount) || 0),

			// Encargos registrados no momento do pagamento
			fineAmount: multa,
			interestAmount: juros,
			chargesAmount: encargos,

			// Total efetivamente pago
			totalAmount: payment && Number.isFinite(Number(payment.totalAmount))
				? Math.max(0, Number(payment.totalAmount))
				: totalAtualizado,

			// A baixa do contrato ativo prevalece sobre qualquer registro
			// antigo da mesma competência.
			paidAt: activePaidAt || (!belongsToPreviousContract && payment ? payment.paidAt : null),
		};
	}

    function openPartialPaymentReceipt(id, month, entryIndex) {
        var unit = state.units.find(function (item) { return item.id === id; });
        var payment = unit && getPaymentRecord(unit, selectedYear, month);
        var entries = payment && Array.isArray(payment.partialPayments) ? payment.partialPayments : [];
        var entry = entries[entryIndex];
        if (!unit || !entry) return;

        var installmentAmount = Math.max(0, Number(rentForMonth(unit, selectedYear, month)) || 0);
        var receivedThroughEntry = entries.slice(0, entryIndex + 1).reduce(function (sum, item) {
            return sum + Math.max(0, Number(item && item.rentAmount) || 0) +
                Math.max(0, Number(item && item.discountAmount) || 0);
        }, 0);
        var balanceAfter = Math.max(0, installmentAmount - receivedThroughEntry);
        receiptContext = {
            unit: unit,
            tenantName: unit.tenantName || "",
            month: month,
            year: selectedYear,
            monthName: fullMonths[month],
            issuedAt: formatDate(new Date()),
            status: Number(entry.fineAmount) > 0 || Number(entry.interestAmount) > 0 ? "pago-atrasado" : "parcial",
            isPartialReceipt: true,
            installmentAmount: installmentAmount,
            amount: Number(entry.rentAmount) || 0,
            discountAmount: Number(entry.discountAmount) || 0,
            fineAmount: Number(entry.fineAmount) || 0,
            interestAmount: Number(entry.interestAmount) || 0,
            chargesAmount: (Number(entry.fineAmount) || 0) + (Number(entry.interestAmount) || 0),
            totalAmount: Number(entry.totalAmount) || Number(entry.rentAmount) || 0,
            paidAt: entry.paidAt,
            balanceAfter: balanceAfter,
            paymentNumber: entryIndex + 1
        };
        document.getElementById("receiptTitle").textContent = "Comprovante da baixa " + (entryIndex + 1);
        receiptPreview.innerHTML = receiptMarkup(receiptContext);
        ModalManager.open(receiptModal);
    }

    function receiptMarkup(data) {
		var receiver = state.settings.receiverName
			? '<div class="receipt-line"><strong>Recebedor</strong><span>' +
			  escapeHtml(state.settings.receiverName) +
			  "</span></div>"
			: "";

		var tenant =
			data.unit && data.unit.tenantName
				? '<div class="receipt-line"><strong>Inquilino</strong><span>' +
				  escapeHtml(data.unit.tenantName) +
				  "</span></div>"
				: "";

		var lateNote =
			data.status === "pago-atrasado"
				? '<p class="receipt-note">Pagamento efetuado em atraso.</p>'
				: "";

		var aluguel = Number(data.amount) || 0;
        var desconto = Math.max(0, Number(data.discountAmount) || 0);
		var multa = Number(data.fineAmount) || 0;
		var juros = Number(data.interestAmount) || 0;
		var jurosEncargos = Number(data.chargesAmount);
		if (!Number.isFinite(jurosEncargos)) {
			jurosEncargos = multa + juros;
		}

        var totalRecebido = Number(data.totalAmount);
        if (!Number.isFinite(totalRecebido)) totalRecebido = aluguel + jurosEncargos;

		var valoresAtraso =
			data.status === "pago-atrasado"
				? '<div class="receipt-line"><strong>Multa (10%)</strong><span>' +
				  money(multa) +
				  "</span></div>" +
				  '<div class="receipt-line"><strong>Juros de mora (1% a.m.)</strong><span>' +
				  money(juros) +
				  "</span></div>" +
				  '<div class="receipt-line"><strong>Total de encargos</strong><span>' +
				  money(jurosEncargos) +
				  "</span></div>" +
				  '<div class="receipt-line"><strong>Total recebido</strong><span>' +
				  money(totalRecebido) +
				  "</span></div>"
				: "";

		var dataPagamento = data.paidAt
			? '<div class="receipt-line"><strong>Data do pagamento</strong><span>' +
			  formatDate(new Date(data.paidAt)) +
			  "</span></div>"
			: "";

        var discountText = desconto > 0
            ? " Foi concedido desconto de " + money(desconto) + " no principal; esse abatimento não compõe o valor recebido."
            : "";
        var receiptText =
            data.isPartialReceipt
                ? "Recebi a importância de " + money(totalRecebido) +
                  " referente à baixa nº " + String(data.paymentNumber || 1) +
                  " do aluguel da " + escapeHtml(data.unit.name) + " no mês de " +
                  data.monthName + " de " + data.year + ". Saldo principal restante: " +
                  money(data.balanceAfter) + "." + discountText
			    : data.status === "pago-atrasado"
				? "Recebi de forma integral a importância de " +
				  money(totalRecebido) +
				  " referente ao aluguel da " +
				  escapeHtml(data.unit.name) +
				  " no mês de " +
				  data.monthName +
				  " de " +
				  data.year +
				  ", sendo " +
				  money(aluguel) +
				  " referentes ao aluguel e " +
				  money(jurosEncargos) +
				  " referentes aos encargos pelo pagamento em atraso (multa e juros de mora)."
                : "Recebi de forma integral a importância de " +
                  money(totalRecebido) +
				  " referente ao aluguel da " +
				  escapeHtml(data.unit.name) +
				  " no mês de " +
				  data.monthName +
				  " de " +
                  data.year +
                  "." + discountText;

		return (
			'<div class="receipt-paper"><h3>' + (data.isPartialReceipt ? "Recibo de Pagamento" : "Recibo de Aluguel") + '</h3>' +
			receiver +
			tenant +
			'<div class="receipt-line"><strong>Unidade</strong><span>' +
			escapeHtml(data.unit.name) +
			"</span></div>" +
			'<div class="receipt-line"><strong>' + (data.isPartialReceipt ? "Principal recebido" : "Valor do aluguel") + '</strong><span>' +
			money(aluguel) +
			"</span></div>" +
			(desconto > 0 ? '<div class="receipt-line"><strong>Desconto no principal</strong><span>' + money(desconto) + '</span></div>' : "") +
			valoresAtraso +
            (data.isPartialReceipt
                ? '<div class="receipt-line"><strong>Valor da parcela</strong><span>' + money(data.installmentAmount) +
                  '</span></div><div class="receipt-line"><strong>Saldo restante</strong><span>' + money(data.balanceAfter) + '</span></div>'
                : "") +
			'<div class="receipt-line"><strong>Referência</strong><span>' +
			data.monthName +
			" de " +
			data.year +
			"</span></div>" +
			dataPagamento +
			'<div class="receipt-line"><strong>Data de emissão</strong><span>' +
			data.issuedAt +
			"</span></div>" +
			'<p class="receipt-text">' +
			receiptText +
			"</p>" +
			lateNote +
			'<div class="receipt-signature">' +
			'<div class="signature-line">' +
			'<span class="signature-name">' +
			escapeHtml(state.settings.receiverName || "Recebedor") +
			"</span>" +
			"</div>" +
			'<span class="signature-label">Assinatura do recebedor</span>' +
			"</div>" +
			"</div>"
		);
	}

	function openReceipt(id, month) {
		var unit = state.units.find(function (item) {
			return item.id === id;
		});

		if (!unit || !isActive(unit, month)) return;

		var status = displayStatus(unit, month);

		if (status !== "pago" && status !== "pago-atrasado") return;

		receiptContext = receiptData(unit, month);

		// Define dinamicamente o nome do empreendimento
		var empreendimento = state.empreendimentos.find(function (e) {
			return e.id === unit.empreendimentoId;
		});

		document.getElementById("receiptTitle").textContent =
			empreendimento ? empreendimento.name : "Controle de Aluguéis";

		receiptPreview.innerHTML = receiptMarkup(receiptContext);

		ModalManager.open(receiptModal);
	}

    function closeReceipt() {
        ModalManager.close(receiptModal);
        receiptContext = null;
        receiptPreview.innerHTML = "";
    }

    function wrapCanvasText(context, text, x, y, maxWidth, lineHeight) {
        var words = text.split(" ");
        var line = "";
        words.forEach(function (word) {
            var test = line ? line + " " + word : word;
            if (context.measureText(test).width > maxWidth && line) {
                context.fillText(line, x, y);
                y += lineHeight;
                line = word;
            } else {
                line = test;
            }
        });
        //--------------------------------------------------------------------------------------------
        if (line) context.fillText(line, x, y);
        return y + lineHeight;
    }

    // Função auxiliar para formatar em Reais (R$)
    function formatCurrency(value) {
        if (!value) return "0,00";
        // Se for string, troca vírgula por ponto para o parseFloat ler os centavos corretamente
        var normalizedValue =
            typeof value === "string" ? value.replace(",", ".") : value;
        var numberValue = parseFloat(normalizedValue) || 0;

        return numberValue.toLocaleString("pt-BR", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    }

    function drawReceiptCanvas(context) {
		var canvas = document.createElement("canvas");
		var ctx = canvas.getContext("2d");

		// Dimensões do Canvas
		canvas.width = 800;
		canvas.height = 950;

		// Fundo
		ctx.fillStyle = "#ffffff";
		ctx.fillRect(0, 0, canvas.width, canvas.height);

		// Cartão
		var margin = 30;
		var cardWidth = canvas.width - margin * 2;
		var cardHeight = canvas.height - margin * 2;

		ctx.strokeStyle = "#d1e2e0";
		ctx.lineWidth = 1.5;
		ctx.beginPath();
		ctx.roundRect(margin, margin, cardWidth, cardHeight, 16);
		ctx.stroke();

		var contentMargin = margin + 40;
		var contentWidth = cardWidth - 80;

		// ==========================================================
		// VALORES
		// ==========================================================

		var aluguel = Number(context.amount) || 0;

		// Aceita diferentes nomes caso seu sistema já utilize algum deles
		var multa = Number(context.fineAmount) || Number(context.lateFee) || 0;
		var juros =
			Number(context.interestAmount) ||
			Number(context.juros) ||
			Number(context.lateInterest) ||
			0;
		var encargos = Number(context.chargesAmount);
		if (!Number.isFinite(encargos)) encargos = multa + juros;

		var totalRecebido =
			Number(context.totalAmount) ||
			(aluguel + encargos);

		// ==========================================================
		// TÍTULO
		// ==========================================================

		ctx.fillStyle = "#0d5c58";
		ctx.font = "bold 28px sans-serif";
		ctx.textAlign = "left";
		ctx.fillText(context.isPartialReceipt ? "Recibo de Pagamento" : "Recibo de Aluguel", contentMargin, margin + 60);

		// ==========================================================
		// DADOS
		// ==========================================================

		var startY = margin + 120;
		var rowHeight = 48;

		var details = [
			{
				label: "Recebedor",
				value: state.settings.receiverName || "-"
			},
			{
				label: "Inquilino",
				value:
					context.tenantName ||
					(context.unit ? context.unit.tenantName : "-")
			},
			{
				label: "Unidade",
				value:
					context.unitName ||
					(context.unit ? context.unit.name : "-")
			},
			{
				label: context.isPartialReceipt ? "Principal recebido" : "Valor do aluguel",
				value:
					aluguel > 0
						? "R$ " + formatCurrency(aluguel)
						: "-"
			}
		];

        if (context.isPartialReceipt) {
            details.push({ label: "Valor da parcela", value: "R$ " + formatCurrency(context.installmentAmount) });
            details.push({ label: "Saldo restante", value: "R$ " + formatCurrency(context.balanceAfter) });
        }

		// Se estiver atrasado, evidencia multa, juros e total recebido
		if (context.status === "pago-atrasado") {
			details.push({
				label: "Multa (10%)",
				value: "R$ " + formatCurrency(multa)
			});

			details.push({
				label: "Juros de mora (1% a.m.)",
				value: "R$ " + formatCurrency(juros)
			});

			details.push({
				label: "Total de encargos",
				value: "R$ " + formatCurrency(encargos)
			});

			details.push({
				label: "Total recebido",
				value: "R$ " + formatCurrency(totalRecebido)
			});
		}

		details.push(
			{
				label: "Referência",
				value: context.monthName + " de " + context.year
			},
			{
				label: "Data de emissão",
				value: context.issuedAt || "-"
			}
		);

		details.forEach(function (item) {
			ctx.fillStyle = "#556b69";
			ctx.font = "bold 18px sans-serif";
			ctx.textAlign = "left";
			ctx.fillText(item.label, contentMargin, startY);

			// Destaca juros e total recebido
			if (
				item.label === "Multa (10%)" ||
				item.label === "Juros de mora (1% a.m.)" ||
				item.label === "Total de encargos" ||
				item.label === "Total recebido"
			) {
				ctx.fillStyle =
					item.label === "Total recebido"
						? "#0d5c58"
						: "#8a5a00";

				ctx.font = "bold 19px sans-serif";
			} else {
				ctx.fillStyle = "#223331";
				ctx.font = "18px sans-serif";
			}

			ctx.textAlign = "right";
			ctx.fillText(
				item.value,
				contentMargin + contentWidth,
				startY
			);

			ctx.strokeStyle = "#e8f0ef";
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.moveTo(contentMargin, startY + 15);
			ctx.lineTo(contentMargin + contentWidth, startY + 15);
			ctx.stroke();

			startY += rowHeight;
		});

		ctx.textAlign = "left";

		// ==========================================================
		// TEXTO DO RECIBO
		// ==========================================================

		var unitName =
			context.unitName ||
			(context.unit ? context.unit.name : "");

		var descriptionText;

		if (context.descriptionText) {
			descriptionText = context.descriptionText;
		} else if (context.isPartialReceipt) {
            descriptionText =
                "Recebi a importância de R$ " + formatCurrency(totalRecebido) +
                " referente à baixa nº " + String(context.paymentNumber || 1) +
                " do aluguel da " + unitName + " no mês de " + context.monthName +
                " de " + context.year + ". Saldo principal restante: R$ " +
                formatCurrency(context.balanceAfter) + ".";
		} else if (context.status === "pago-atrasado") {
			descriptionText =
				"Recebi de forma integral a importância de R$ " +
				formatCurrency(totalRecebido) +
				" referente ao aluguel da " +
				unitName +
				" no mês de " +
				context.monthName +
				" de " +
				context.year +
				", sendo R$ " +
				formatCurrency(aluguel) +
				" referentes ao aluguel e R$ " +
				formatCurrency(juros) +
				" referentes aos encargos pelo pagamento em atraso (multa e juros de mora).";
		} else {
			descriptionText =
				"Recebi de forma integral a importância de R$ " +
				formatCurrency(aluguel) +
				" referente ao aluguel da " +
				unitName +
				" no mês de " +
				context.monthName +
				" de " +
				context.year +
				".";
		}

		ctx.fillStyle = "#223331";
		ctx.font = "18px sans-serif";

		function wrapText(text, x, y, maxWidth, lineHeight) {
			var words = text.split(" ");
			var line = "";

			for (var n = 0; n < words.length; n++) {
				var testLine = line + words[n] + " ";
				var width = ctx.measureText(testLine).width;

				if (width > maxWidth && n > 0) {
					ctx.fillText(line, x, y);
					line = words[n] + " ";
					y += lineHeight;
				} else {
					line = testLine;
				}
			}

			ctx.fillText(line, x, y);
			return y;
		}

		var textEndY = wrapText(
			descriptionText,
			contentMargin,
			startY + 30,
			contentWidth,
			28
		);

		// ==========================================================
		// AVISO DE PAGAMENTO EM ATRASO
		// ==========================================================

		if (context.status === "pago-atrasado") {
			var boxY = textEndY + 25;
			var boxHeight = 56;
			var borderRadius = 8;

			// Fundo
			ctx.fillStyle = "#FFF3CD";
			ctx.beginPath();
			ctx.roundRect(
				contentMargin,
				boxY,
				contentWidth,
				boxHeight,
				borderRadius
			);
			ctx.fill();

			// Borda
			ctx.strokeStyle = "#FFE69C";
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.roundRect(
				contentMargin,
				boxY,
				contentWidth,
				boxHeight,
				borderRadius
			);
			ctx.stroke();

			// Texto
			ctx.fillStyle = "#664D03";
			ctx.font = "bold 20px Arial";
			ctx.textAlign = "left";

			ctx.fillText(
				"Pagamento efetuado em atraso.",
				contentMargin + 20,
				boxY + 35
			);

			textEndY = boxY + boxHeight;
		}

		// ==========================================================
		// ASSINATURA
		// ==========================================================

		var sigY = textEndY + 60;
		var centerX = canvas.width / 2;

		ctx.fillStyle = "#0d5c58";
		ctx.font =
			'30px "Brush Script MT", "Segoe Script", "Lucida Handwriting", cursive';
		ctx.textAlign = "center";

		ctx.fillText(
			context.receiverName ||
				state.settings.receiverName ||
				"Recebedor",
			centerX,
			sigY
		);

		ctx.strokeStyle = "#a9c7c3";
		ctx.lineWidth = 1.5;

		ctx.beginPath();
		ctx.moveTo(centerX - 120, sigY + 12);
		ctx.lineTo(centerX + 120, sigY + 12);
		ctx.stroke();

		ctx.fillStyle = "#637d7a";
		ctx.font = "15px sans-serif";
		ctx.fillText(
			"Assinatura do recebedor",
			centerX,
			sigY + 35
		);

		return canvas;
	}

    function slugify(value) {
        return (
            String(value)
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, "") || "unidade"
        );
    }

    function downloadReceipt() {
        if (!receiptContext) return;
        var canvas = drawReceiptCanvas(receiptContext);
        var link = document.createElement("a");
        link.href = canvas.toDataURL("image/png");
        link.download =
            "recibo-" +
            slugify(receiptContext.unit.name) +
            "-" +
            receiptContext.year +
            "-" +
            String(receiptContext.month + 1).padStart(2, "0") +
            ".png";
        document.body.appendChild(link);
        link.click();
        link.remove();
    }

    function dataUrlToFile(dataUrl, filename) {
        var parts = dataUrl.split(",");
        var mime = (parts[0].match(/:(.*?);/) || [])[1] || "image/png";
        var binary = atob(parts[1]);
        var bytes = new Uint8Array(binary.length);
        for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        return new File([bytes], filename, { type: mime });
    }

    function shareReceipt() {
		if (!receiptContext) return;

		var text = "Segue comprovante de pagamento";

		var filename =
			"recibo-" +
			slugify(receiptContext.unit.name) +
			"-" +
			receiptContext.year +
			"-" +
			String(receiptContext.month + 1).padStart(2, "0") +
			".png";

		var canvas = drawReceiptCanvas(receiptContext);
		var file = dataUrlToFile(canvas.toDataURL("image/png"), filename);

		// Compartilhamento nativo (Android, iOS e navegadores compatíveis)
		if (
			navigator.share &&
			(!navigator.canShare || navigator.canShare({ files: [file] }))
		) {
			navigator
				.share({
					files: [file],
					text: text,
					title: "Recibo de Pagamento"
				})
				.catch(function () {});
			return;
		}

		// Fallback: baixa o arquivo e abre o WhatsApp
		downloadReceipt();

		var base = whatsappUrl(receiptContext.unit.tenantPhone);

		window.open(
			(base || "https://wa.me/") +
				"?text=" +
				encodeURIComponent(text),
			"_blank"
		);
	}

    function buildAnnualReportHtml() {
        var units = scopedUnits();
        var expenses = scopedExpenses();
        var yearText = String(selectedYear);
        var scope = selectedEmpreendimentoId === "todos"
            ? "Todos os empreendimentos"
            : empreendimentoName(selectedEmpreendimentoId);

        var annualReceived = 0;
        var annualExpected = 0;
        var annualOverdue = 0;
        var annualOverdueCount = 0;
        var currentMonth = new Date().getFullYear() === selectedYear ? new Date().getMonth() : -1;
        var occupiedNow = currentMonth < 0 ? 0 : units.filter(function (unit) {
            return isActive(unit, currentMonth) && String(unit.tenantName || "").trim();
        }).length;

        var monthly = months.map(function (_, i) {
            var metrics = monthlyFinancialMetrics(units, selectedYear, i);
            var received = metrics.received;
            var expected = metrics.expected;
            var overdue = metrics.overdueWithCharges;
            var spent = expenses.reduce(function (sum, expense) {
                return sum + (expense.ym === monthKey(i) ? expense.amount : 0);
            }, 0);
            annualReceived += received;
            annualExpected += expected;
            annualOverdue += overdue;
            annualOverdueCount += metrics.overdueCount;
            return { received: received, expected: expected, overdue: overdue, expenses: spent, net: received - spent };
        });

        var annualExpenses = expenses.reduce(function (sum, expense) {
            return sum + (expense.ym.slice(0, 4) === yearText ? expense.amount : 0);
        }, 0);
        var annualNet = annualReceived - annualExpenses;

        var unitRows = units.slice().sort(function (a, b) {
            return a.name.localeCompare(b.name, "pt-BR");
        }).map(function (unit) {
            var paid = 0, paidLate = 0, overdueMonths = 0;
            var overdue = 0, received = 0, expected = 0;

            months.forEach(function (_, i) {
                var key = monthKey(i);
                var unitMetrics = monthlyFinancialMetrics([unit], selectedYear, i);
                var receivedForMonth = unitMetrics.received;
                var ledger = unit.lateLedger && typeof unit.lateLedger === "object" ? unit.lateLedger : {};
                var recordedLate = ledger[key];
                var recordedOpenLate = recordedLate === true || recordedLate === "open";

                if (receivedForMonth > 0) {
                    received += receivedForMonth;
                    paid += 1;
                }
                if ((getPaymentRecord(unit, selectedYear, i) && Number(getPaymentRecord(unit, selectedYear, i).interestAmount) > 0) || isPaidLate(unit, i) || recordedLate === "paid") paidLate += 1;
                expected += unitMetrics.expected;

                if (effectiveStatus(unit, i) === "atrasado" || statusFor(unit, i) === "atrasado" || recordedOpenLate) {
                    overdueMonths += 1;
                    overdue += recordedOpenLate
                        ? historicLateRent(unit, key)
                        : (updatedAmount(unit, i) === null ? rentForMonth(unit, selectedYear, i) : updatedAmount(unit, i));
                }
            });

            var title = '<strong>' + escapeHtml(unit.name) + '</strong>';
            if (selectedEmpreendimentoId === "todos") title += '<small>' + escapeHtml(empreendimentoName(unit.empreendimentoId)) + '</small>';

            return '<tr><td>' + title + '</td>' +
                '<td class="num">' + money(expected) + '</td>' +
                '<td class="num">' + money(received) + '</td>' +
                '<td class="num">' + paid + '</td>' +
                '<td class="num">' + paidLate + '</td>' +
                '<td class="num ' + (overdue ? 'ar-neg' : '') + '">' +
                    (overdueMonths ? money(overdue) + '<small>' + overdueMonths + ' ' + (overdueMonths === 1 ? 'parcela' : 'parcelas') + '</small>' : '—') +
                '</td></tr>';
        }).join("");

        var totalCard = function (label, value, variant, detail) {
            return '<div class="ar-total ' + (variant || "") + '"><span>' + label + '</span><strong class="' + (variant === "is-negative" ? "ar-neg" : "") + '">' + value + '</strong>' + (detail ? '<small>' + detail + '</small>' : '') + '</div>';
        };

        return '<div class="annual-report">' +
            '<header class="ar-header"><div><p class="ar-eyebrow">Relatório financeiro</p><h1>Resumo do ano ' + selectedYear + '</h1><p class="ar-meta">' + escapeHtml(scope) + ' · Emitido em ' + escapeHtml(formatDate(new Date())) + (state.settings.receiverName ? ' · Recebedor: ' + escapeHtml(state.settings.receiverName) : '') + '</p></div></header>' +
            '<div class="ar-totals">' +
                totalCard("Previsto", money(annualExpected), "is-primary", "Contratos ativos no período") +
                totalCard("Recebido", money(annualReceived), "", "Baixas de contratos ativos") +
                totalCard("Gastos", money(annualExpenses), "", "Despesas do período") +
                totalCard("Resultado líquido", money(annualNet), annualNet < 0 ? "is-negative" : "is-positive", "Recebido menos gastos") +
                totalCard("Inadimplência", money(annualOverdue), annualOverdue > 0 ? "is-negative" : "", annualOverdueCount + " mês(es) com atraso") +
            '</div>' +
            '<section class="ar-section"><div class="ar-section-heading"><div><p class="ar-eyebrow">Fluxo mensal</p><h3>Receitas, despesas e resultado</h3></div><p>Valores realizados; previsto e atraso ajudam a acompanhar a operação.</p></div>' +
            '<table class="ar-table ar-monthly-table"><thead><tr><th>Mês</th><th class="num">Previsto</th><th class="num">Recebido</th><th class="num">Em atraso</th><th class="num">Gastos</th><th class="num">Líquido</th></tr></thead><tbody>' +
            monthly.map(function (row, i) {
                return '<tr><td>' + fullMonths[i] + '</td><td class="num">' + money(row.expected) + '</td><td class="num">' + money(row.received) + '</td><td class="num ' + (row.overdue ? "ar-neg" : "") + '">' + money(row.overdue) + '</td><td class="num">' + money(row.expenses) + '</td><td class="num ' + (row.net < 0 ? "ar-neg" : "") + '">' + money(row.net) + '</td></tr>';
            }).join("") +
            '</tbody><tfoot><tr class="ar-total-row"><td>Total</td><td class="num">' + money(annualExpected) + '</td><td class="num">' + money(annualReceived) + '</td><td class="num ' + (annualOverdue ? "ar-neg" : "") + '">' + money(annualOverdue) + '</td><td class="num">' + money(annualExpenses) + '</td><td class="num ' + (annualNet < 0 ? "ar-neg" : "") + '">' + money(annualNet) + '</td></tr></tfoot></table></section>' +
            '<section class="ar-section"><div class="ar-section-heading"><div><p class="ar-eyebrow">Unidades</p><h3>Resumo consolidado por unidade</h3></div><p>Uma linha reúne todos os contratos da unidade no ano; não atribui o histórico ao inquilino atual.</p></div>' +
            '<table class="ar-table"><thead><tr><th>Unidade</th><th class="num">Previsto</th><th class="num">Recebido</th><th class="num">Baixas</th><th class="num">Pagos c/ atraso</th><th class="num">Em atraso</th></tr></thead><tbody>' +
            (unitRows || '<tr><td colspan="6">Nenhuma unidade cadastrada</td></tr>') +
            '</tbody></table></section>' +
            '<footer class="ar-footer"><span>Ocupação no mês de referência: <strong>' + occupiedNow + ' de ' + units.length + ' unidades</strong></span><span>Dados consolidados por unidade</span></footer>' +
            '</div>';
    }
    function printAfter(target) {
        var cleanup = function () {
            target.innerHTML = "";
            window.removeEventListener("afterprint", cleanup);
        };

        window.addEventListener("afterprint", cleanup);

        requestAnimationFrame(function () {
            requestAnimationFrame(function () {
                window.print();
            });
        });
    }

    function openAnnualReport() {
        var reportModal = document.getElementById("annualReportModal");
        var reportContainer = document.getElementById("annualReportContainer");
        if (!reportModal || !reportContainer) {
            printAnnualReport();
            return;
        }

        reportContainer.innerHTML = buildAnnualReportHtml();
        reportModal.style.display = "flex";
        document.body.classList.add("modal-open");
        history.pushState({ modal: true, id: "annualReportModal" }, "");
    }

    function closeAnnualReport(fromHistory) {
        var reportModal = document.getElementById("annualReportModal");
        if (!reportModal) return;
        reportModal.style.display = "none";
        document.body.classList.remove("modal-open");

        if (!fromHistory && history.state && history.state.modal && history.state.id === "annualReportModal") {
            history.replaceState(Object.assign({}, history.state, { modal: false, id: null }), "");
        }
    }

    window.addEventListener("popstate", function () {
        var reportModal = document.getElementById("annualReportModal");
        if (reportModal && reportModal.style.display !== "none") closeAnnualReport(true);
    });

    function printAnnualReport() {
        var reportHtml = buildAnnualReportHtml();

        // Cria uma janela temporária exclusiva para a impressão/salvar em PDF
        var printWindow = window.open("", "_blank");

        if (printWindow) {
            printWindow.document.write(`
					<!DOCTYPE html>
					<html>
					<head>
						<title>Resumo do Ano - ${selectedYear}</title>
						<meta name="viewport" content="width=device-width, initial-scale=1.0">
						<style>
							/* Layout do relatório anual */
                            * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                            body { margin: 0; padding: 28px; color: #173333; background: #f1f7f6; font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
                            body > .annual-report { display: block; }
                            .annual-report .annual-report { width: 100%; max-width: 980px; margin: 0 auto; padding: 30px; border: 1px solid #dbe9e7; border-radius: 20px; background: #fff; box-shadow: 0 10px 32px rgba(15, 94, 89, .10); }
                            .ar-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; padding-bottom: 20px; border-bottom: 1px solid #dbe9e7; }
                            .ar-eyebrow { margin: 0 0 5px; color: #0f766e; font-size: 10px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
                            h1 { margin: 0; color: #115e59; font-size: 25px; line-height: 1.15; letter-spacing: -.03em; }
                            .ar-meta { margin: 7px 0 0; color: #647979; font-size: 12px; }
                            .ar-mark { display: grid; place-items: center; flex: 0 0 42px; width: 42px; height: 42px; border-radius: 14px; color: #ecfffb; background: #0f766e; font-size: 12px; font-weight: 900; }
                            .ar-totals { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; margin: 20px 0; }
                            .ar-total { min-width: 0; padding: 13px; border: 1px solid #dbe9e7; border-radius: 13px; background: #f9fcfb; }
                            .ar-total.is-primary { border-color: #b7ded5; background: #edf9f6; }
                            .ar-total.is-positive { border-color: #b7ded5; background: #f1faf7; }
                            .ar-total.is-negative { border-color: #f0bec5; background: #fff6f6; }
                            .ar-total span, .ar-total small { display: block; color: #647979; font-size: 10px; line-height: 1.35; }
                            .ar-total strong { display: block; margin: 5px 0 3px; color: #115e59; font-size: 16px; letter-spacing: -.02em; }
                            .ar-neg { color: #a52d3b !important; }
                            .ar-section { margin-top: 24px; }
                            .ar-section-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 10px; }
                            h3 { margin: 0; color: #115e59; font-size: 15px; }
                            .ar-section-heading > p { max-width: 380px; margin: 0; color: #647979; font-size: 10px; line-height: 1.4; text-align: right; }
                            .ar-table { width: 100%; border-collapse: separate; border-spacing: 0; overflow: hidden; border: 1px solid #dbe9e7; border-radius: 13px; }
                            .ar-table th, .ar-table td { padding: 10px 9px; border-bottom: 1px solid #e7f0ee; color: #173333; font-size: 11px; text-align: left; vertical-align: middle; }
                            .ar-table th { color: #526565; background: #f5faf9; font-size: 10px; font-weight: 800; }
                            .ar-table td strong, .ar-table td small { display: block; }
                            .ar-table td small { margin-top:2px; color:#647979; font-size:9px; }
                            .ar-table tbody tr:nth-child(even) td { background: #fbfdfd; }
                            .ar-table tr:last-child td { border-bottom: 0; }
                            .ar-table th.num, .ar-table td.num { text-align: right; white-space: nowrap; }
                            .ar-total-row td { border-top: 1px solid #cce1dd; border-bottom: 0; color: #115e59; background: #eef8f5 !important; font-weight: 800; }
                            .ar-footer { display: flex; justify-content: space-between; gap: 12px; margin-top: 16px; color: #647979; font-size: 10px; }
                            .ar-footer strong { color: #115e59; }

                            @media (max-width: 760px) {
                                body { padding: 12px; }
                                .annual-report .annual-report { padding: 18px; border-radius: 14px; }
                                .ar-totals { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                                .ar-section-heading { align-items: flex-start; flex-direction: column; }
                                .ar-section-heading > p { text-align: left; }
                                .ar-table { display: block; overflow-x: auto; }
                            }
                            @media print {
                                @page { margin: 12mm; }
                                body { padding: 0; background: #fff; }
                                .annual-report .annual-report { max-width: none; padding: 0; border: 0; border-radius: 0; box-shadow: none; }
                                .ar-totals { grid-template-columns: repeat(5, minmax(0, 1fr)); }
                                .ar-section { break-inside: avoid; }
                            }
						</style>
					</head>
					<body>
						<div class="annual-report">
							${reportHtml}
						</div>
						<script>
							window.onload = function() {
								setTimeout(function() {
									window.print();
								}, 300);
							};
						</script>
					</body>
					</html>
				`);
            printWindow.document.close();
        } else {
            notifyUser(
                "Por favor, permita pop-ups no navegador para gerar o relatório."
            );
        }
    }
    window.onafterprint = function () {
        printReport.innerHTML = "";
    };

    function printReceiptDocument() {
        if (!receiptContext) return;

        // 1. Gera o HTML do recibo com os dados do contexto
        var htmlContent = receiptMarkup(receiptContext);

        // 2. Abre uma nova janela limpa
        var printWindow = window.open("", "_blank");

        if (!printWindow) {
            notifyUser("Por favor, permita pop-ups para gerar o PDF do recibo.");
            return;
        }

        // 3. Escreve o documento completo com o CSS corrigido
        printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="pt-BR">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Recibo de Aluguel</title>
            <style>
                * {
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                    color-adjust: exact !important;
                    box-sizing: border-box;
                }

                body {
                    font-family: system-ui, -apple-system, sans-serif;
                    padding: 40px 20px;
                    margin: 0;
                    background-color: #ffffff;
                    color: #223331;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                }

                .receipt-paper {
                    width: 100%;
                    max-width: 600px;
                    background: #ffffff;
                    border: 1px solid #d1e2e0;
                    border-radius: 12px;
                    padding: 32px;
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
                }

                .receipt-paper h3 {
                    margin-top: 0;
                    margin-bottom: 24px;
                    color: #0d5c58;
                    font-size: 24px;
                }

                .receipt-line {
                    display: flex;
                    justify-content: space-between;
                    padding: 10px 0;
                    border-bottom: 1px solid #e8f0ef;
                    font-size: 15px;
                }

                .receipt-line strong {
                    color: #556b69;
                }

                .receipt-text {
                    margin-top: 24px;
                    line-height: 1.6;
                    font-size: 15px;
                }

                .receipt-note {
                    margin-top: 16px;
                    padding: 12px;
                    background-color: #ffedc2;
                    border: 1px solid #f2d48a;
                    border-radius: 6px;
                    color: #a45b48;
                    font-weight: bold;
                    font-size: 14px;
                }

                .receipt-signature {
                    margin-top: 48px;
                    text-align: center;
                }

                .signature-line {
                    border-bottom: 1px solid #a9c7c3;
                    width: 240px;
                    margin: 0 auto 8px auto;
                    padding-bottom: 4px;
                }

                .signature-name {
					width: 100%;
					/* ocupa a mesma largura da linha */
					text-align: center;
					font-family: "Brush Script MT", "Segoe Script", "Lucida Handwriting", cursive;
					font-size: 30px;
					margin-bottom: 8px;
                }

                .signature-label {
                    font-size: 13px;
                    color: #637d7a;
                }

                @media print {
                    body {
                        padding: 0;
                        background: none;
                    }
                    .receipt-paper {
                        border: 1px solid #ccc;
                        box-shadow: none;
                        max-width: 100%;
                    }
                }
            </style>
        </head>
        <body>
            ${htmlContent}
            <script>
                window.onload = function() {
                    setTimeout(function() {
                        window.print();
                    }, 300);
                };
            </script>
        </body>
        </html>
    `);

        printWindow.document.close();
    }

    document.getElementById("prevYear").addEventListener("click", function () {
        selectedYear -= 1;
        render();
    });

    document.querySelectorAll("[data-app-view]").forEach(function (button) {
        button.addEventListener("click", function () {
            var requestedView = button.dataset.appView;
            if (isMobileNavigation() && requestedView === "home") {
                openMobileToday();
                return;
            }
            if (isMobileNavigation() && !mobileLauncherActive && activeMobileShortcut === requestedView) {
                closeMobileShortcut();
                return;
            }
            activeMobileShortcut = requestedView;
            // "Hoje" é o ponto de entrada operacional no celular: apresenta
            // as prioridades sem exigir outro atalho exclusivo para ações.
            actionCenterExpanded = isMobileNavigation() && requestedView === "home";
            showAppView(requestedView);
            renderActionCenter();
        });
    });

    document.getElementById("actionAlertNav").addEventListener("click", function () {
        if (isMobileNavigation() && !mobileLauncherActive && activeMobileShortcut === "alerts") {
            closeMobileShortcut();
            return;
        }
        activeMobileShortcut = "alerts";
        actionCenterExpanded = true;
        showAppView("home");
        renderActionCenter();
        window.setTimeout(function () {
            var panel = document.getElementById("actionCenter");
            if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 0);
    });

    document.getElementById("mobileSettingsNav").addEventListener("click", function () {
        activeMobileShortcut = "settings";
        if (isMobileNavigation()) renderAppNavigation();
        openSettings();
    });

    document.getElementById("mobileExpensesNav").addEventListener("click", function () {
        if (isMobileNavigation() && !mobileLauncherActive && activeMobileShortcut === "expenses") {
            closeMobileShortcut();
            return;
        }
        activeMobileShortcut = "expenses";
        expensesExpanded = true;
        showAppView("financial");
        render();
        window.setTimeout(function () {
            var expenses = document.getElementById("expensesTitle") || document.getElementById("expensesList");
            if (expenses) expenses.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 0);
    });

    document.getElementById("mobileTaxNav").addEventListener("click", function () {
        if (isMobileNavigation() && !mobileLauncherActive && activeMobileShortcut === "tax") {
            closeMobileShortcut();
            return;
        }
        activeMobileShortcut = "tax";
        taxDashboardExpanded = true;
        showAppView("tax");
        render();
        window.setTimeout(function () {
            var dashboard = document.getElementById("taxDashboard");
            if (dashboard) dashboard.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 0);
    });

    document.getElementById("closeTaxReport").addEventListener("click", function () {
        activeMobileShortcut = null;
        showAppView("reports");
        render();
    });

    document.getElementById("mobileChargesNav").addEventListener("click", function () {
        if (isMobileNavigation() && !mobileLauncherActive && activeMobileShortcut === "charges") {
            closeMobileShortcut();
            return;
        }
        activeMobileShortcut = "charges";
        actionCenterExpanded = true;
        showAppView("home");
        renderActionCenter();
        window.setTimeout(function () {
            var panel = document.getElementById("actionCenter");
            if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 0);
    });

    window.addEventListener("resize", function () {
        renderAppNavigation();
    });

    document.getElementById("nextYear").addEventListener("click", function () {
        selectedYear += 1;
        render();
    });

    document.querySelectorAll("[data-mobile-month-step]").forEach(function (button) {
        button.addEventListener("click", function () {
            var step = Number(button.dataset.mobileMonthStep) || 0;
            if (!step) return;
            var target = new Date(selectedYear, mobileMonthIndex + step, 1);
            selectedYear = target.getFullYear();
            mobileMonthIndex = target.getMonth();
            didInitialScroll = false;
            render();
        });
    });

    var unitSearchRenderTimer = null;
    unitSearch.addEventListener("input", function () {
        clearTimeout(unitSearchRenderTimer);
        unitSearchRenderTimer = setTimeout(render, 120);
    });

    statusFilter.addEventListener("change", render);
    toggleSettledMonths.addEventListener("click", function () {
        showSettledMonths = !showSettledMonths;
        didInitialScroll = false;
        render();
    });

    empreendimentoFilter.addEventListener("change", function () {
        selectedEmpreendimentoId = empreendimentoFilter.value;

        saveSelectedEmpreendimento();

        unitSearch.value = "";

        statusFilter.value = "todos";

        render();
    });

    document.getElementById("addUnit").addEventListener("click", function () {
        if (canCreateWithinPlan("units", state.units.length)) openModal();
    });
    document.getElementById("mobileAddUnit").addEventListener("click", function () {
        if (canCreateWithinPlan("units", state.units.length)) openModal();
    });
    contractAttachment.addEventListener("change", uploadContractAttachment);

    document
        .getElementById("addExpense")
        .addEventListener("click", function () {
            openExpenseModal();
        });

    toggleExpensesButton.addEventListener("click", toggleExpensesVisibility);

    document
        .getElementById("cancelModal")
        .addEventListener("click", closeModal);

    document.getElementById("saveUnit").addEventListener("click", saveUnit);
    if (tenantPortalPixKey) {
        tenantPortalPixKey.addEventListener("input", function () { queueTenantPortalPixAutoSave(false); });
        tenantPortalPixKey.addEventListener("change", function () { queueTenantPortalPixAutoSave(true); });
        tenantPortalPixKey.addEventListener("blur", function () { queueTenantPortalPixAutoSave(true); });
    }
    
	archiveContract.addEventListener("click", archiveCurrentContract);
addContractHistory.addEventListener("click", addContractHistoryEntry); 
	 
    addRentChangeButton.addEventListener("click", addRentChange);

    document.getElementById("deleteUnit").addEventListener("click", deleteUnit);

    document
        .getElementById("cancelExpense")
        .addEventListener("click", closeExpenseModal);

    document
        .getElementById("saveExpense")
        .addEventListener("click", saveExpense);

    deleteExpenseButton.addEventListener("click", deleteExpense);

    addCategoryButton.addEventListener("click", addCategory);

    addEnterpriseButton.addEventListener("click", addEnterprise);

    document
        .getElementById("settingsButton")
        .addEventListener("click", openSettings);
    if (platformAdminButton) platformAdminButton.addEventListener("click", openPlatformAdmin);
    var closePlatformAdminButton = document.getElementById("closePlatformAdmin");
    if (closePlatformAdminButton) closePlatformAdminButton.addEventListener("click", closePlatformAdmin);
    if (platformAdminModal) platformAdminModal.addEventListener("click", function (event) {
        if (event.target === event.currentTarget) closePlatformAdmin();
    });
    var skipOnboardingButton = document.getElementById("skipOnboarding");
    var finishOnboardingButton = document.getElementById("finishOnboarding");
    if (skipOnboardingButton) skipOnboardingButton.addEventListener("click", function () { closeOnboarding(false); });
    if (finishOnboardingButton) finishOnboardingButton.addEventListener("click", function () { closeOnboarding(true); });
    var savePlatformPlanButton = document.getElementById("savePlatformPlan");
    if (savePlatformPlanButton) savePlatformPlanButton.addEventListener("click", savePlatformPlan);
    var platformSubscriptionFilter = document.getElementById("platformSubscriptionFilter");
    if (platformSubscriptionFilter) platformSubscriptionFilter.addEventListener("change", renderPlatformApprovals);

    document
        .getElementById("cancelSettings")
        .addEventListener("click", closeSettings);

    document
        .getElementById("saveSettings")
        .addEventListener("click", saveSettings);

    authForm.addEventListener("submit", submitAuth);
    authSkip.addEventListener("click", function () {
        if (authMode !== "create") return;
        localStorage.setItem(SETUP_FLAG_KEY, "1");
        appUnlocked = true;
        closeAuth();
        render();
    });
    authBiometric.addEventListener("click", showPinLogin);
    savePinButton.addEventListener("click", savePin);
    enableBiometricButton.addEventListener("click", enableBiometric);

    removePinButton.addEventListener("click", removePin);
    removeBiometricButton.addEventListener("click", removeBiometric);

    document
        .getElementById("cancelReceipt")
        .addEventListener("click", closeReceipt);
    document
        .getElementById("cancelReceiptTop")
        .addEventListener("click", closeReceipt);

    document
        .getElementById("downloadReceipt")
        .addEventListener("click", downloadReceipt);

    document
        .getElementById("shareReceipt")
        .addEventListener("click", shareReceipt);

    document
        .getElementById("printReceiptButton")
        .addEventListener("click", printReceiptDocument);

    document
        .getElementById("printAnnual")
        .addEventListener("click", openAnnualReport);

    document
        .getElementById("printAnnualReportButton")
        .addEventListener("click", printAnnualReport);

    document
        .getElementById("closeAnnualReport")
        .addEventListener("click", closeAnnualReport);

    document
        .getElementById("annualReportModal")
        .addEventListener("click", function (event) {
            if (event.target === event.currentTarget) closeAnnualReport();
        });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") closeAnnualReport();
    });

    document
        .getElementById("toggleSummaryCards")
        .addEventListener("click", function () {
            summaryCardsExpanded = !summaryCardsExpanded;
            applySummaryCardsVisibility();
        });

    document
        .getElementById("toggleFinancialReport")
        .addEventListener("click", function () {
            financialReportExpanded = !financialReportExpanded;
            renderSummary();
        });

    document
        .getElementById("exportBackup")
        .addEventListener("click", exportBackup);

    document
        .getElementById("importBackup")
        .addEventListener("click", function () {
            backupFile.click();
        });

    backupFile.addEventListener("change", importBackup);

    document
        .getElementById("cloudSignIn")
        .addEventListener("click", function () {
            runCloudAuth("signin");
        });

    document
        .getElementById("cloudSignUp")
        .addEventListener("click", function () {
            runCloudAuth("signup");
        });
    cloudGoogleSignIn.addEventListener("click", signInWithGoogle);
    cloudResetPassword.addEventListener("click", resetCloudPassword);
    cloudResendVerification.addEventListener("click", resendCloudVerification);

    function useAccountGateCredentials(action) {
        cloudEmail.value = String(accountGateEmail.value || "").trim();
        cloudPassword.value = accountGatePassword.value || "";
        runCloudAuth(action);
    }

    document.getElementById("accountGateSignIn").addEventListener("click", function () {
        useAccountGateCredentials("signin");
    });
    document.getElementById("accountGateSignUp").addEventListener("click", function () {
        useAccountGateCredentials("signup");
    });
    document.getElementById("accountGateGoogle").addEventListener("click", signInWithGoogle);
    document.getElementById("accountGateReset").addEventListener("click", function () {
        cloudEmail.value = String(accountGateEmail.value || "").trim();
        resetCloudPassword();
    });
    document.getElementById("accountGateSignOut").addEventListener("click", function () {
        if (!firebaseAuth) return;
        firebaseAuth.signOut().catch(function (error) {
            setCloudError(cloudErrorMessage(error));
        });
    });

    document
        .getElementById("cloudSignOut")
        .addEventListener("click", function () {
            if (!firebaseAuth) return;

            if (firebaseUnsubscribe) {
                firebaseUnsubscribe();

                firebaseUnsubscribe = null;
            }

            firebaseAuth.signOut().catch(function (error) {
                setCloudError(cloudErrorMessage(error));
            });
        });

    useCloudData.addEventListener("click", chooseCloudData);

    useLocalData.addEventListener("click", chooseLocalData);

    bannerUseCloud.addEventListener("click", chooseCloudData);
    bannerUseLocal.addEventListener("click", chooseLocalData);

    function runPwaShortcut() {
        if (!pendingPwaShortcut || !appUnlocked || ModalManager.getOpenModal()) return;
        var action = pendingPwaShortcut;
        pendingPwaShortcut = null;
        var url = new URL(window.location.href);
        url.searchParams.delete("action");
        window.history.replaceState({}, "", url.pathname + (url.search ? url.search : "") + url.hash);
        if (action === "new-unit") openModal();
        if (action === "new-expense") openExpenseModal();
    }

    function showPwaStatus(message, actionLabel, action, variant) {
        if (!pwaStatus) return;
        pwaStatus.hidden = false;
        pwaStatus.classList.remove("is-update");
        if (variant) pwaStatus.classList.add(variant);
        pwaStatusText.textContent = message || "";
        pwaStatusAction.hidden = !actionLabel;
        pwaStatusAction.textContent = actionLabel || "";
        pwaStatusAction.onclick = action || null;
    }

    function hidePwaStatus() {
        if (pwaStatus) pwaStatus.hidden = true;
    }

    function offerPwaUpdate(registration) {
        if (!registration || !registration.waiting) return;
        pendingPwaUpdate = registration;
        showPwaStatus("Uma atualização está disponível.", "Atualizar agora", function () {
            rememberPwaUpdateSession();
            pwaUpdateAccepted = true;
            showPwaStatus("Atualizando o app. Aguarde…", "", null, "is-update");
            registration.waiting.postMessage({ type: "SKIP_WAITING" });
        }, "is-update");
    }

    window.addEventListener("online", function () {
        if (firebaseUser) {
            updateConnectionStatus();
            if (cloudHasPendingWrite) scheduleCloudWrite();
        }
        if (!pendingPwaUpdate) {
            showPwaStatus("Conexão restaurada.", "", null);
            window.setTimeout(hidePwaStatus, 2200);
        }
    });

    window.addEventListener("offline", function () {
        if (firebaseUser) setSyncStatus("Offline — alterações salvas localmente");
        showPwaStatus("Você está offline. Alterações serão sincronizadas quando a conexão voltar.", "", null);
    });

    window.addEventListener("beforeinstallprompt", function (event) {
        event.preventDefault();
        pendingPwaInstall = event;
        if (!pendingPwaUpdate) {
            showPwaStatus("Instale o app para abrir mais rápido pelo celular.", "Instalar", function () {
                if (!pendingPwaInstall) return;
                pendingPwaInstall.prompt();
                pendingPwaInstall.userChoice.then(function () {
                    pendingPwaInstall = null;
                    hidePwaStatus();
                });
            });
        }
    });

    window.addEventListener("appinstalled", function () {
        pendingPwaInstall = null;
        showPwaStatus("App instalado com sucesso.", "", null);
        window.setTimeout(hidePwaStatus, 2200);
    });

    if (pwaStatusDismiss) pwaStatusDismiss.addEventListener("click", hidePwaStatus);

    ["click", "keydown", "touchstart"].forEach(function (eventName) {
        document.addEventListener(eventName, registerAppActivity, { passive: eventName === "touchstart" });
    });
    document.addEventListener("visibilitychange", function () {
        if (document.hidden) {
            // Mantém a sessão por alguns minutos ao alternar de aplicativo.
            clearTimeout(autoLockTimer);
        } else {
            checkSessionOnReturn();
        }
    });

    function closePaymentAdjustModal() {
        paymentAdjustContext = null;
        historicPaymentAdjustContext = null;
        ModalManager.close(document.getElementById("paymentAdjustModal"));
    }

    const dismissibleModals = [
        { element: modal, close: closeModal },
        { element: expenseModal, close: closeExpenseModal },
        { element: settingsModal, close: closeSettings },
        { element: receiptModal, close: closeReceipt },
        {
            element: document.getElementById("receivedBreakdownModal"),
            close: function () { ModalManager.close(document.getElementById("receivedBreakdownModal")); },
        },
        {
            element: document.getElementById("paymentAdjustModal"),
            close: closePaymentAdjustModal,
        },
        {
            element: document.getElementById("contractInstallmentsModal"),
            close: function () {
                ModalManager.close(document.getElementById("contractInstallmentsModal"));
            },
        },
        {
            element: document.getElementById("energyRateModal"),
            close: function () {
                ModalManager.close(document.getElementById("energyRateModal"));
            },
        },
        {
            element: document.getElementById("waterRateModal"),
            close: function () {
                ModalManager.close(document.getElementById("waterRateModal"));
            },
        },
    ];

    dismissibleModals.forEach(function (entry) {
        entry.element.addEventListener("click", function (event) {
            if (event.target === entry.element) entry.close();
        });
    });

    document.getElementById("closeReceivedBreakdown").addEventListener("click", function () {
        ModalManager.close(document.getElementById("receivedBreakdownModal"));
    });

    document.addEventListener("keydown", function (event) {
        if (event.key !== "Escape") return;

        for (var index = dismissibleModals.length - 1; index >= 0; index -= 1) {
            var entry = dismissibleModals[index];
            if (!entry.element.hidden) {
                entry.close();
                break;
            }
        }
    });

    window.addEventListener("pageshow", function () {
        collapseExpenseMonths();
        // No retorno do cache do navegador, respeita os cinco minutos de sessão
        // em vez de solicitar o PIN novamente logo após um desbloqueio.
        checkSessionOnReturn();

        requestAnimationFrame(function () {
            requestAnimationFrame(scrollPageToTop);
        });
    });

    updateCloudUi();

    initFirebase();

    initAuth();

    if ("serviceWorker" in navigator) {
        navigator.serviceWorker.addEventListener("controllerchange", function () {
            if (!pwaUpdateAccepted) return;
            pwaUpdateAccepted = false;
            window.location.reload();
        });

        window.addEventListener("load", function () {
            navigator.serviceWorker
                .register("sw.js", { updateViaCache: "none" })
                .then(function (registration) {
                    offerPwaUpdate(registration);
                    registration.addEventListener("updatefound", function () {
                        var worker = registration.installing;
                        if (!worker) return;
                        worker.addEventListener("statechange", function () {
                            if (worker.state === "installed" && navigator.serviceWorker.controller) {
                                offerPwaUpdate(registration);
                            }
                        });
                    });
                    registration.update();
                    setInterval(function () {
                        registration.update();
                    }, 5 * 60 * 1000);
                    document.addEventListener("visibilitychange", function () {
                        if (document.visibilityState === "visible") {
                            offerPwaUpdate(registration);
                            registration.update();
                        }
                    });
                    window.addEventListener("focus", function () {
                        offerPwaUpdate(registration);
                        registration.update();
                    });
                })
                .catch(function () {});
        });
    }

    /*
     * Contratos e parcelas — implementação única.
     * Mantém compatibilidade com os registros antigos (startYm/endYm)
     * e evita que contratos ativos, encerrados e históricos se misturem.
     */
    function historyDate(value, isEnd) {
        if (isValidDateValue(value)) return value;
        return isValidStartYm(value) ? contractDateValue(null, value, isEnd) : null;
    }

    function resolveHistoryDate(contract, prefix, isEnd) {
        return historyDate(contract[prefix + "Date"], isEnd) ||
            historyDate(contract[prefix + "Ym"], isEnd);
    }

    function normalizeContractHistory(list) {
        if (!Array.isArray(list)) return [];
        return list.map(function (item) {
            if (!item || typeof item !== "object" || Array.isArray(item)) return null;
            var startDate = resolveHistoryDate(item, "start", false);
            var endDate = resolveHistoryDate(item, "end", true);
            var rent = Number(item.rent);
            if (!item.tenantName && !startDate && !endDate && !Number.isFinite(rent)) return null;
            return {
                id: typeof item.id === "string" && item.id ? item.id : newContractHistoryId(),
                tenantName: typeof item.tenantName === "string" ? item.tenantName.trim() : "",
                tenantPhone: typeof item.tenantPhone === "string" ? item.tenantPhone.trim() : "",
                tenantEmail: typeof item.tenantEmail === "string" ? item.tenantEmail.trim() : "",
                tenantNotes: typeof item.tenantNotes === "string" ? item.tenantNotes.trim() : "",
                startDate: startDate,
                endDate: endDate,
                startYm: contractMonthValue(startDate),
                endYm: contractMonthValue(endDate),
                rent: Number.isFinite(rent) && rent >= 0 ? rent : null,
                dueDay: Number.isInteger(item.dueDay) ? item.dueDay : null,
                status: normalizeContractHistoryStatus(item.status),
                reason: typeof item.reason === "string" ? item.reason.trim() : ""
            };
        }).filter(Boolean);
    }

    function serializeContractHistory(list) {
        return normalizeContractHistory(list);
    }

    function formatTimelineDate(value) {
        if (!isValidDateValue(value)) return "período não informado";
        var parts = value.split("-");
        return parts[2] + "/" + parts[1] + "/" + parts[0];
    }

    function getPaymentRecord(unit, year, month) {
        if (!unit || !unit.paymentHistory || typeof unit.paymentHistory !== "object") return null;
        var key = String(year) + "-" + String(month + 1).padStart(2, "0");
        return unit.paymentHistory[key] || null;
    }

    // Identificador estável da origem financeira. Contratos antigos já têm
    // ID próprio; para o contrato em vigor, a combinação unidade + início
    // evita que uma baixa nova seja atribuída ao próximo inquilino.
    function contractIdForInstallment(unit, year, month) {
        var key = String(year) + "-" + String(month + 1).padStart(2, "0");
        if (isActive(unit, month)) {
            return activeContractIdForUnit(unit) || ("active-" + String(unit.id || "unit") + "-" + key);
        }
        var contract = (unit.contractHistory || []).slice().reverse().find(function (item) {
            var start = item && (item.startYm || contractMonthValue(item.startDate));
            var end = item && (item.endYm || contractMonthValue(item.endDate));
            return item && isValidStartYm(start) && isValidStartYm(end) && key >= start && key <= end;
        });
        return contract && contract.id ? contract.id : "legacy-" + String(unit.id || "unit") + "-" + key;
    }

    /*
     * Um pagamento confirmado não pode depender do contrato que está
     * ativo hoje. A parcela pertence ao mês/contrato em que foi baixada.
     * Esta regra é compartilhada pelos totais da grade, painel e relatório.
     */
    function paymentIsConfirmedForTotals(unit, key, payment) {
        if (!payment || !unit) return false;
        var ledger = unit.lateLedger && typeof unit.lateLedger === "object" ? unit.lateLedger : {};
        var statuses = unit.status && typeof unit.status === "object" ? unit.status : {};
        var paidLate = unit.paidLate && typeof unit.paidLate === "object" ? unit.paidLate : {};

        if (
            payment.historicContractId ||
            ledger[key] === "paid" ||
            statuses[key] === "pago" ||
            paidLate[key] === true
        ) {
            return true;
        }

        // Compatibilidade com pagamentos de contratos encerrados nas
        // versões anteriores, que não gravavam o identificador do contrato.
        var history = Array.isArray(unit.contractHistory) ? unit.contractHistory : [];
        return history.some(function (contract) {
            if (!contract) return false;
            var start = contract.startYm || contractMonthValue(contract.startDate);
            var end = contract.endYm || contractMonthValue(contract.endDate);
            return isValidStartYm(start) && isValidStartYm(end) && key >= start && key <= end;
        });
    }

    function historicalReceivedAmount(unit, year, month) {
        var key = String(year) + "-" + String(month + 1).padStart(2, "0");
        var payment = getPaymentRecord(unit, year, month);

        // Parcela atual: só soma quando o status visível é Pago.
        if (isActive(unit, month) && statusFor(unit, month) === "pago") {
            var activeRent = Math.max(0, Number(rentForMonth(unit, year, month)) || 0);
            var paidDate = payment && payment.paidAt ? new Date(payment.paidAt) : null;
            var startDate = isValidDateValue(unit.startDate)
                ? new Date(unit.startDate + "T00:00:00")
                : null;
            var currentPayment = payment && !payment.historicContractId &&
                (!startDate || (paidDate && !isNaN(paidDate.getTime()) && paidDate >= startDate));
            return currentPayment
                ? Math.max(0, Number.isFinite(Number(payment.rentAmount)) ? Number(payment.rentAmount) : activeRent)
                : activeRent;
        }

        // Parcela de contrato encerrado: respeita o status histórico "pago".
        var ledger = unit && unit.lateLedger && typeof unit.lateLedger === "object" ? unit.lateLedger : {};
        var activeStart = isActive(unit, month) && isValidDateValue(unit.startDate)
            ? new Date(unit.startDate + "T00:00:00")
            : null;
        var historicPaymentDate = payment && payment.paidAt ? new Date(payment.paidAt) : null;
        var paidBeforeNewContract = activeStart && historicPaymentDate &&
            !isNaN(historicPaymentDate.getTime()) && historicPaymentDate < activeStart;
        var historicPaid = ledger[key] === "paid" ||
            (payment && payment.historicContractId) ||
            paidBeforeNewContract ||
            (!isActive(unit, month) && paymentIsConfirmedForTotals(unit, key, payment));
        if (!historicPaid) return 0;
        var archived = archivedContractForMonth(unit, month);
        return Math.max(0, Number(payment && payment.rentAmount) || Number(archived && archived.rent) || 0);
    }

    // Valor base de uma parcela histórica ainda em aberto.
    function historicLateRent(unit, key) {
        if (!unit || !isValidStartYm(key)) return 0;
        var history = Array.isArray(unit.contractHistory) ? unit.contractHistory : [];
        var contract = history.slice().reverse().find(function (item) {
            if (!item) return false;
            var start = item.startYm || contractMonthValue(item.startDate);
            var end = item.endYm || contractMonthValue(item.endDate);
            return isValidStartYm(start) && isValidStartYm(end) && key >= start && key <= end;
        });

        if (contract && Number.isFinite(Number(contract.rent))) {
            return Math.max(0, Number(contract.rent));
        }

        var parts = key.split("-").map(Number);
        return Number.isFinite(parts[0]) && Number.isFinite(parts[1])
            ? Math.max(0, Number(rentForMonth(unit, parts[0], parts[1] - 1)) || 0)
            : 0;
    }

    /*
     * Fonte única dos indicadores financeiros mensais.
     * Todos os valores de receita abaixo representam apenas o principal do aluguel:
     * multa e juros são acompanhados separadamente e não distorcem a conciliação.
     */
    function scheduledRentForMonth(unit, year, month) {
        if (!unit) return 0;
        var key = String(year) + "-" + String(month + 1).padStart(2, "0");

        if (isActive(unit, month)) {
            return Math.max(0, Number(rentForMonth(unit, year, month)) || 0);
        }

        var history = Array.isArray(unit.contractHistory) ? unit.contractHistory : [];
        var contract = history.slice().reverse().find(function (item) {
            if (!item) return false;
            var start = item.startYm || contractMonthValue(item.startDate);
            var end = item.endYm || contractMonthValue(item.endDate);
            return isValidStartYm(start) && isValidStartYm(end) && key >= start && key <= end;
        });

        return contract ? Math.max(0, Number(contract.rent) || 0) : 0;
    }

    /*
     * Regras do painel:
     * - Previsto: aluguéis de contratos ativos no mês.
     * - Recebido: parcelas com status Pago.
     * - A receber: parcelas ativas com status Pendente.
     * - Em atraso: parcelas com status Atrasado, ativas ou encerradas.
     */
    // Recupera o principal de uma parcela atrasada, inclusive de dados legados
    // cujo contrato histórico não possui mais período completo.
    function lateRentForRecord(unit, year, month) {
        var key = String(year) + "-" + String(month + 1).padStart(2, "0");
        var payment = getPaymentRecord(unit, year, month);
        // Em uma baixa parcial antiga, rentAmount pode ser justamente o valor
        // pago (e não o aluguel contratado). Nessa situação, usá-lo como
        // principal faria o saldo aberto virar zero no resumo de atrasos.
        var hasPartialPayments = payment && Array.isArray(payment.partialPayments) && payment.partialPayments.length;
        if (!hasPartialPayments && payment && Number.isFinite(Number(payment.rentAmount)) && Number(payment.rentAmount) > 0) {
            return Number(payment.rentAmount);
        }

        var history = Array.isArray(unit && unit.contractHistory) ? unit.contractHistory : [];
        var matching = history.slice().reverse().find(function (contract) {
            if (!contract) return false;
            var start = contract.startYm || contractMonthValue(contract.startDate);
            var end = contract.endYm || contractMonthValue(contract.endDate);
            return isValidStartYm(start) && isValidStartYm(end) && key >= start && key <= end &&
                Number.isFinite(Number(contract.rent)) && Number(contract.rent) > 0;
        });
        if (matching) return Number(matching.rent);

        var lastKnown = history.slice().reverse().find(function (contract) {
            return contract && Number.isFinite(Number(contract.rent)) && Number(contract.rent) > 0;
        });
        if (lastKnown) return Number(lastKnown.rent);

        return Math.max(0, Number(historicLateRent(unit, key)) || Number(unit && unit.rent) || 0);
    }

    function lateUpdatedTotalForRecord(unit, key, year, month) {
        // Para o ano que está aberto na grade, a parcela parcial deve ter
        // exatamente o mesmo valor mostrado em "Falta". Isso inclui o saldo
        // principal e os encargos incidentes somente sobre esse saldo.
        var visiblePartial = year === selectedYear ? partialPaymentInfo(unit, month) : null;
        if (visiblePartial) return Math.max(0, Number(visiblePartial.balanceWithCharges) || 0);

        var rent = lateRentForRecord(unit, year, month);
        var payment = getPaymentRecord(unit, year, month);
        var entries = payment && Array.isArray(payment.partialPayments)
            ? payment.partialPayments : [];
        // A foto de inadimplência precisa usar o mesmo saldo principal que a
        // parcela parcial exibe na grade. Antes, ela voltava ao aluguel cheio
        // e fazia o cartão divergir do valor "Falta".
        var receivedPrincipal = paymentPrincipalReceived({ partialPayments: entries });
        var discountedPrincipal = paymentPrincipalDiscounted({ partialPayments: entries });
        var balance = Math.max(0, rent - receivedPrincipal - discountedPrincipal);
        if (balance <= 0.009) return 0;
        var history = Array.isArray(unit && unit.contractHistory) ? unit.contractHistory : [];
        var contract = history.slice().reverse().find(function (item) {
            if (!item) return false;
            var start = item.startYm || contractMonthValue(item.startDate);
            var end = item.endYm || contractMonthValue(item.endDate);
            return isValidStartYm(start) && isValidStartYm(end) && key >= start && key <= end;
        });
        var dueDay = contract && Number.isInteger(contract.dueDay)
            ? contract.dueDay
            : unit && Number.isInteger(unit.dueDay) ? unit.dueDay : null;
        var startDate = contract && isValidDateValue(contract.startDate)
            ? contract.startDate
            : unit && isValidDateValue(unit.startDate) ? unit.startDate : "";
        var dueDate = null;

        if (startDate && startDate.slice(0, 7) === key) {
            dueDate = new Date(startDate + "T00:00:00");
        } else if (Number.isInteger(dueDay) && dueDay >= 1 && dueDay <= 31) {
            dueDate = new Date(year, month, Math.min(dueDay, new Date(year, month + 1, 0).getDate()));
        }
        if (payment && isValidDateValue(payment.balanceDueDate)) {
            dueDate = new Date(payment.balanceDueDate + "T00:00:00");
        }
        if (!dueDate || isNaN(dueDate.getTime())) return balance;

        // Historical arrears used to duplicate the late-charge formula here.
        // Keep the date/rent lookup above (it is contract-history specific),
        // then delegate the actual arithmetic to the same helper used by the
        // current grid and tenant portal.
        if (!window.TenantLateCharges || typeof window.TenantLateCharges.calculate !== "function") return balance;
        var result = window.TenantLateCharges.calculate({
            dueDate: dueDate,
            calculationDate: new Date(),
            principalAmount: rent,
            payments: entries.map(function (entry) {
                return {
                    paidAt: entry && entry.paidAt,
                    principal: entry && entry.rentAmount,
                    discount: entry && entry.discountAmount,
                    fine: entry && entry.fineAmount,
                    interest: entry && entry.interestAmount,
                    fineWaived: entry && entry.fineWaived === true,
                    interestWaived: entry && entry.interestWaived === true
                };
            }),
            finePercent: state.settings.finePercent,
            dailyInterestPercent: state.settings.dailyInterestPercent
        });
        return result ? Math.max(0, Number(result.totalAmount) || 0) : balance;
    }

    // Foto atual: todas as parcelas que continuam marcadas como Atrasado,
    // sem limitar o resultado ao ano que está sendo visualizado na grade.
    function openLateSnapshotMetrics(units) {
        var snapshot = { count: 0, total: 0 };
        var seen = {};

        function add(unit, key, year, month) {
            var marker = String(unit && unit.id || "") + "|" + key;
            if (seen[marker]) return;
            seen[marker] = true;
            snapshot.count += 1;
            snapshot.total += lateUpdatedTotalForRecord(unit, key, year, month);
        }

        (units || []).forEach(function (unit) {
            var statuses = unit && unit.status && typeof unit.status === "object" ? unit.status : {};
            var ledger = unit && unit.lateLedger && typeof unit.lateLedger === "object" ? unit.lateLedger : {};
            var keys = {};
            Object.keys(statuses).forEach(function (key) { keys[key] = true; });
            Object.keys(ledger).forEach(function (key) { keys[key] = true; });

            // Atrasos efetivamente registrados, inclusive dos contratos encerrados
            // e de anos anteriores.
            Object.keys(keys).forEach(function (key) {
                if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)) return;
                if (statuses[key] !== "atrasado" && ledger[key] !== true && ledger[key] !== "open") return;
                var parts = key.split("-").map(Number);
                add(unit, key, parts[0], parts[1] - 1);
            });

            // Mantém a mesma regra usada pela grade: uma parcela pendente cujo
            // vencimento já passou aparece visualmente como Atrasado e precisa
            // entrar na foto financeira, mesmo antes de existir um registro no ledger.
            months.forEach(function (_, month) {
                var key = monthKey(month);
                var recordedLate = ledger[key];
                var partial = partialPaymentInfo(unit, month);
                // Uma baixa parcial continua aberta até quitar o saldo. Mesmo
                // com o status legado ainda "pendente", ela deve entrar no
                // cartão assim que o vencimento (original ou acordado) passar.
                var partialIsLate = !!partial && daysOverdue(unit, month) !== null;
                if (
                    effectiveStatus(unit, month) === "atrasado" ||
                    statusFor(unit, month) === "atrasado" ||
                    recordedLate === true ||
                    recordedLate === "open" ||
                    partialIsLate
                ) {
                    add(unit, key, selectedYear, month);
                }
            });
        });
        return snapshot;
    }
    function monthlyFinancialMetrics(units, year, month) {
        var key = String(year) + "-" + String(month + 1).padStart(2, "0");
        var metrics = {
            expected: 0,
            received: 0,
            pending: 0,
            overdueBase: 0,
            overdueWithCharges: 0,
            overdueCount: 0
        };

        function addOpenLate(unit, rent) {
            // O marcador "Atrasado" é a fonte de verdade para a quantidade.
            // Se um registro legado não tiver valor recuperável, ele ainda
            // aparece na contagem para nunca passar despercebido.
            rent = Math.max(0, Number(rent) || 0);
            metrics.overdueCount += 1;
            metrics.overdueBase += rent;
            // A grade, os cards e o relatório anual precisam apresentar a
            // mesma fotografia da dívida: principal restante + encargos
            // incidentes sobre esse saldo na data atual.
            metrics.overdueWithCharges += Math.max(
                rent,
                Number(lateUpdatedTotalForRecord(unit, key, year, month)) || 0
            );
        }

        (units || []).forEach(function (unit) {
            var active = isActive(unit, month);
            var payment = getPaymentRecord(unit, year, month);
            var ledger = unit.lateLedger && typeof unit.lateLedger === "object" ? unit.lateLedger : {};
            var ledgerStatus = ledger[key];
            var activeLateCounted = false;
            var historicLateCounted = false;
            var historicReceivedCounted = false;

            // Contrato ativo: previsto, pago, pendente ou atrasado conforme o status da parcela.
            if (active) {
                var activeRent = Math.max(0, Number(rentForMonth(unit, year, month)) || 0);
                // A mesma classificação usada pela grade: uma parcela
                // Pendente cujo vencimento passou já é Atrasado, não "A receber".
                var activeStatus = effectiveStatus(unit, month);
                metrics.expected += activeRent;

                var partialOpen = partialPaymentInfo(unit, month);
                if (partialOpen) {
                    metrics.received += partialOpen.received;
                    if (activeStatus === "atrasado") {
                        addOpenLate(unit, partialOpen.balance);
                        activeLateCounted = true;
                    } else {
                        metrics.pending += partialOpen.balance;
                    }
                } else if (activeStatus === "pago") {
                    var paidDate = payment && payment.paidAt ? new Date(payment.paidAt) : null;
                    var contractStart = isValidDateValue(unit.startDate)
                        ? new Date(unit.startDate + "T00:00:00")
                        : null;
                    var currentPayment = payment && !payment.historicContractId &&
                        (!contractStart || (paidDate && !isNaN(paidDate.getTime()) && paidDate >= contractStart));
                    metrics.received += currentPayment
                        ? Math.max(0, Number.isFinite(Number(payment.rentAmount)) ? Number(payment.rentAmount) : activeRent)
                        : activeRent;
                } else if (activeStatus === "atrasado") {
                    addOpenLate(unit, activeRent);
                    activeLateCounted = true;
                } else {
                    metrics.pending += activeRent;
                }
            }

            /*
             * Contratos encerrados: só entram se a parcela foi registrada
             * como paga ("paid") ou atrasada ("open"). Isso conserva o
             * histórico sem colocá-lo em "A receber".
             */
            var history = Array.isArray(unit.contractHistory) ? unit.contractHistory : [];
            history.forEach(function (contract) {
                // Contratos distintos podem gerar duas parcelas legítimas na
                // mesma competência (fim de um contrato e início de outro).
                // O vínculo histórico do pagamento preserva ambos os recebimentos.
                if (!contract) return;
                var contractStartYm = contract.startYm || contractMonthValue(contract.startDate);
                var contractEndYm = contract.endYm || contractMonthValue(contract.endDate);
                if (!isValidStartYm(contractStartYm) || !isValidStartYm(contractEndYm) ||
                    key < contractStartYm || key > contractEndYm) return;

                var historicRent = Math.max(0, Number(contract.rent) || 0);
                if (!historicRent) return;

                var historicPaymentDate = payment && payment.paidAt ? new Date(payment.paidAt) : null;
                var activeStartDate = active && isValidDateValue(unit.startDate)
                    ? new Date(unit.startDate + "T00:00:00")
                    : null;
                var paidBeforeNewContract = activeStartDate && historicPaymentDate &&
                    !isNaN(historicPaymentDate.getTime()) &&
                    historicPaymentDate < activeStartDate;
                // Um marcador genérico de pagamento não deve reabrir a
                // competência de um contrato anterior quando já existe contrato
                // ativo no mesmo mês. Só atribuímos o recebimento ao histórico
                // durante sobreposição se o próprio pagamento o identificar ou
                // se ele ocorreu antes do início do novo contrato.
                var historicPaid = (payment && payment.historicContractId === contract.id) ||
                    paidBeforeNewContract ||
                    (!active && (ledgerStatus === "paid" ||
                        paymentIsConfirmedForTotals(unit, key, payment)));

                if (ledgerStatus === true || ledgerStatus === "open") {
                    addOpenLate(unit, historicRent);
                    historicLateCounted = true;
                } else if (historicPaid && !historicReceivedCounted) {
                    // A baixa continua disponível no histórico do contrato
                    // encerrado, mas não reaparece no total da grade do
                    // contrato atual da unidade.
                    historicReceivedCounted = true;
                }
            });

            /*
             * Dados legados podem ter somente status[ano-mês] = "atrasado".
             * Essa marca é suficiente para a parcela aparecer na foto de
             * inadimplência, mesmo sem ledger/contrato histórico completo.
             */
            if (!activeLateCounted && !historicLateCounted &&
                (statusFor(unit, month) === "atrasado" || ledgerStatus === true || ledgerStatus === "open")) {
                // O status aberto é suficiente para contar a parcela; o valor
                // é buscado em todas as fontes disponíveis do contrato.
                addOpenLate(unit, lateRentForRecord(unit, year, month));
            }
        });

        return metrics;
    }

    // Detalha a mesma regra usada em monthlyFinancialMetrics para que o total
    // da grade possa ser auditado sem obrigar o usuário a procurar recibos.
    function receivedBreakdownForMonth(units, year, month) {
        var key = String(year) + "-" + String(month + 1).padStart(2, "0");
        var rows = [];
        (units || []).forEach(function (unit) {
            if (!isActive(unit, month)) return;
            var payment = getPaymentRecord(unit, year, month);
            var activeRent = Math.max(0, Number(rentForMonth(unit, year, month)) || 0);
            var activeStatus = effectiveStatus(unit, month);
            var partial = partialPaymentInfo(unit, month);
            if (partial && (partial.received > 0 || partial.discounted > 0)) {
                var partialEntries = payment && Array.isArray(payment.partialPayments) ? payment.partialPayments.slice() : [];
                var latestPartial = partialEntries.sort(function (left, right) { return String(left.paidAt || "").localeCompare(String(right.paidAt || "")); }).pop();
                var paymentList = partialEntries.map(function (entry) { return Number(entry && entry.totalAmount) > 0 ? money(Number(entry.totalAmount)) : ""; }).filter(Boolean);
                var latestText = latestPartial && Number(latestPartial.totalAmount) > 0
                    ? "Pagamentos: " + paymentList.join(" + ") + " · última baixa: " + money(Number(latestPartial.totalAmount)) + (latestPartial.paidAt ? " em " + formatDate(new Date(latestPartial.paidAt)) : "")
                    : "Valor acumulado das baixas parciais";
                if (partial.discounted > 0) latestText += " · desconto no principal: " + money(partial.discounted);
                rows.push({ unit: unit, tenant: unit.tenantName || "Inquilino", kind: "Baixas parciais acumuladas", principal: partial.received, discounted: partial.discounted, payment: payment, detail: latestText, historic: false });
            } else if (activeStatus === "pago") {
                var paidDate = payment && payment.paidAt ? new Date(payment.paidAt) : null;
                var contractStart = isValidDateValue(unit.startDate) ? new Date(unit.startDate + "T00:00:00") : null;
                var currentPayment = payment && !payment.historicContractId && (!contractStart || (paidDate && !isNaN(paidDate.getTime()) && paidDate >= contractStart));
                var discountAmount = currentPayment ? Math.max(0, Number(payment.discountAmount) || 0) : 0;
                rows.push({ unit: unit, tenant: unit.tenantName || "Inquilino", kind: discountAmount > 0 ? "Quitação com desconto" : currentPayment ? "Contrato atual" : "Parcela ativa", principal: currentPayment ? Math.max(0, Number.isFinite(Number(payment.rentAmount)) ? Number(payment.rentAmount) : activeRent) : activeRent, discounted: discountAmount, payment: currentPayment ? payment : null, historic: false });
            }
        });
        return rows;
    }

    function receivedChargesForMonth(units, year, month) {
        var seen = {}, totals = { interest: 0, fine: 0 };
        receivedBreakdownForMonth(units, year, month).forEach(function (row) {
            if (!row.payment || seen[row.unit.id]) return;
            seen[row.unit.id] = true;
            totals.interest += Math.max(0, Number(row.payment.interestAmount) || 0);
            totals.fine += Math.max(0, Number(row.payment.fineAmount) || 0);
        });
        return totals;
    }

    var receivedBreakdownModal = document.getElementById("receivedBreakdownModal");
    function openReceivedBreakdown(month) {
        if (!receivedBreakdownModal || !Number.isInteger(month) || month < 0 || month > 11) return;
        var rows = receivedBreakdownForMonth(scopedUnits(), selectedYear, month);
        var interest = 0, fine = 0, principal = 0, discounted = 0;
        rows.forEach(function (row) {
            principal += row.principal;
            discounted += Math.max(0, Number(row.discounted) || 0);
        });
        var chargesForMonth = receivedChargesForMonth(scopedUnits(), selectedYear, month);
        interest = chargesForMonth.interest;
        fine = chargesForMonth.fine;
        document.getElementById("receivedBreakdownTitle").textContent = "Total recebido · " + months[month];
        document.getElementById("receivedBreakdownSubtitle").textContent = "Baixas que formam o total desta competência.";
        var list = document.getElementById("receivedBreakdownList");
        list.innerHTML = rows.length ? rows.map(function (row) {
            var charges = row.payment ? Math.max(0, Number(row.payment.interestAmount) || 0) + Math.max(0, Number(row.payment.fineAmount) || 0) : 0;
            return '<article class="received-breakdown-row' + (row.historic ? ' is-historic' : '') + '"><div><strong>' + escapeHtml(row.unit.name) + '</strong><span>' + escapeHtml(row.tenant) + ' · ' + escapeHtml(row.kind) + '</span>' +
                (row.detail ? '<small>' + escapeHtml(row.detail) + '</small>' : '') +
                (Number(row.discounted) > 0 ? '<small>Desconto concedido: ' + money(row.discounted) + '</small>' : '') +
                (charges ? '<small>Encargos recebidos: ' + money(charges) + '</small>' : '') + '</div><b>' + money(row.principal) + '</b></article>';
        }).join("") : '<p class="rent-changes-empty">Nenhuma baixa recebida nesta competência.</p>';
        document.getElementById("receivedBreakdownSummary").innerHTML = '<span>Aluguéis recebidos <strong>' + money(principal) + '</strong></span><span>Descontos concedidos <strong>' + money(discounted) + '</strong></span><span>Juros e multa <strong>' + money(interest + fine) + '</strong></span><span>Caixa total <strong>' + money(principal + interest + fine) + '</strong></span>';
        ModalManager.open(receivedBreakdownModal);
    }

    function recordedInterestAmount(payment) {
        if (!payment || typeof payment !== "object") return 0;

        var fine = Number(payment.fineAmount);
        if (!Number.isFinite(fine) || fine < 0) fine = 0;

        /*
         * Versões atuais registram chargesAmount = multa + juros. Esse é o
         * campo mais seguro: impede que um valor legado incorreto em
         * interestAmount (por exemplo, o valor do aluguel) infle o total.
         */
        var charges = Number(payment.chargesAmount);
        if (Number.isFinite(charges) && charges >= 0) {
            return Math.max(0, charges - fine);
        }

        /*
         * Para registros sem chargesAmount, o total efetivamente pago é a
         * segunda fonte de verdade. Se não houve valor acima do aluguel e
         * da multa, não houve juros a somar.
         */
        var total = Number(payment.totalAmount);
        var rent = Number(payment.rentAmount);
        if (Number.isFinite(total) && Number.isFinite(rent)) {
            return Math.max(0, total - rent - fine);
        }

        // Compatibilidade com o formato mais antigo, que só tinha juros.
        return Math.max(0, Number(payment.interestAmount) || 0);
    }

    function paymentWasLate(unit, key) {
        var ledger = unit && unit.lateLedger && typeof unit.lateLedger === "object"
            ? unit.lateLedger
            : {};
        var paidLate = unit && unit.paidLate && typeof unit.paidLate === "object"
            ? unit.paidLate
            : {};

        return ledger[key] === "paid" || paidLate[key] === true;
    }

    function historicalInterestAmount(unit, year, month) {
        var payment = getPaymentRecord(unit, year, month);
        if (!payment) return 0;

        // Juros digitados em uma baixa representam valor efetivamente recebido.
        // Por isso entram no total imediatamente, inclusive enquanto ainda resta
        // saldo principal em um pagamento parcial.
        return recordedInterestAmount(payment);
    }

    function recordedFineAmount(payment) {
        if (!payment || typeof payment !== "object") return 0;

        // A multa registrada na baixa é o valor efetivamente recebido. Não
        // inferimos multa a partir do saldo para não exibir uma cobrança que
        // ainda não foi paga.
        return Math.max(0, Number(payment.fineAmount) || 0);
    }

    function historicalFineAmount(unit, year, month) {
        var payment = getPaymentRecord(unit, year, month);
        return recordedFineAmount(payment);
    }

    function ensureFinancialHistory(unit) {
        unit.status = unit.status && typeof unit.status === "object" ? unit.status : {};
        unit.paidLate = unit.paidLate && typeof unit.paidLate === "object" ? unit.paidLate : {};
        unit.lateLedger = unit.lateLedger && typeof unit.lateLedger === "object" ? unit.lateLedger : {};
        // A competência pode coincidir com a de um contrato novo. Guardar a
        // origem evita que um débito antigo seja mostrado como do novo inquilino.
        unit.lateContractIds = unit.lateContractIds && typeof unit.lateContractIds === "object" ? unit.lateContractIds : {};
        unit.paymentHistory = unit.paymentHistory && typeof unit.paymentHistory === "object" ? unit.paymentHistory : {};
    }

    function archiveCurrentContract(rescission) {
        if (!requireWorkspacePermission("manageContracts")) return;
        var unit = editingId ? state.units.find(function (item) { return item.id === editingId; }) : null;
        if (!unit) return false;
        // A ação pode ser acionada com os painéis recolhidos; nesse caso,
        // preserva os dados já salvos da unidade em vez de abortar em silêncio.
        if (!tenantName.value.trim() && unit.tenantName) {
            tenantName.value = unit.tenantName;
            tenantPhone.value = tenantPhone.value || unit.tenantPhone || "";
            tenantEmail.value = tenantEmail.value || unit.tenantEmail || "";
            tenantNotes.value = tenantNotes.value || unit.tenantNotes || "";
            if (!unitRent.value) setMoneyInput(unitRent, unit.rent || 0);
            unitDueDay.value = unitDueDay.value || (unit.dueDay || "");
            unitStartYm.value = unitStartYm.value || unit.startDate || "";
            unitEndYm.value = unitEndYm.value || unit.endDate || "";
        }
        if (!tenantName.value.trim()) { notifyUser("Não foi possível identificar o inquilino deste contrato.", "error"); return false; }
        ensureFinancialHistory(unit);
        var startDate = unitStartYm.value || unit.startDate || null;
        var endDate = rescission && isValidDateValue(rescission.exitDate)
            ? rescission.exitDate
            : localDateValue(new Date());

        var archivedContract = {
            id: activeContractIdForUnit(unit) || newContractHistoryId(),
            tenantName: tenantName.value.trim(),
            tenantPhone: tenantPhone.value.trim(),
            tenantEmail: tenantEmail.value.trim(),
            tenantNotes: tenantNotes.value.trim(),
            startDate: startDate,
            endDate: endDate,
            startYm: contractMonthValue(startDate),
            endYm: contractMonthValue(endDate),
            rent: Number.isFinite(moneyInputValue(unitRent)) ? moneyInputValue(unitRent) : null,
            dueDay: unitDueDay.value === "" ? null : Number(unitDueDay.value),
            status: rescission ? "rescisao" : "encerrado",
            reason: rescission ? "Rescisão antecipada · demonstrativo " + money(rescission.total) : ""
        };

        months.forEach(function (_, month) {
            var key = monthKey(month);
            var currentStatus = effectiveStatus(unit, month);
            if (currentStatus === "atrasado" || unit.status[key] === "atrasado") {
                unit.status[key] = "atrasado";
                unit.lateLedger[key] = "open";
                unit.lateContractIds[key] = archivedContract.id;
            }
            if (unit.status[key] === "pago" && !unit.paymentHistory[key]) {
                var amount = rentForMonth(unit, selectedYear, month);
                unit.paymentHistory[key] = {
                    rentAmount: amount, totalAmount: amount, paidAt: null,
                    fineAmount: 0, interestAmount: 0, chargesAmount: 0
                };
            }
        });

        var hasOpenHistoricDebt = Object.keys(unit.lateLedger).some(function (key) {
            return (unit.lateLedger[key] === true || unit.lateLedger[key] === "open") &&
                unit.lateContractIds[key] === archivedContract.id;
        });
        if (hasOpenHistoricDebt) archivedContract.status = "pendente";
        pendingContractHistory.push(archivedContract);
        unit.contractHistory = serializeContractHistory(pendingContractHistory);
        unit.tenantName = "";
        unit.tenantPhone = "";
        unit.tenantEmail = "";
        unit.tenantNotes = "";
        unit.currentContractId = null;
        unit.tenantPortalEnabled = false;
        unit.tenantPortalContractId = "";
        unit.tenantPortalNotices = [];
        unit.rent = 0;
        unit.dueDay = null;
        unit.startDate = null;
        unit.endDate = null;
        unit.startYm = null;
        unit.endYm = null;
        unit.rentChanges = [];
        pendingRentChanges = [];
        saveState();
        syncCriticalContractNow();

        tenantName.value = "";
        tenantPhone.value = "";
        tenantEmail.value = "";
        tenantNotes.value = "";
        unitRent.value = "";
        unitDueDay.value = "";
        unitStartYm.value = "";
        unitEndYm.value = "";
        renderRentChanges();
        renderContractHistory();
        render();
        return true;
    }

    function reactivateHistoricalContract(index) {
        var unit = editingId ? state.units.find(function (item) { return item.id === editingId; }) : null;
        var contract = pendingContractHistory[index];
        if (!unit || !contract) return;
        if (String(unit.tenantName || "").trim()) {
            notifyUser("Esta unidade já possui um contrato ativo. Encerre-o antes de reativar um contrato antigo.");
            return;
        }
        var startDate = resolveHistoryDate(contract, "start", false);
        if (!startDate) {
            notifyUser("Este contrato não possui uma data de início válida.");
            return;
        }
        unit.tenantName = contract.tenantName || "";
        unit.currentContractId = contract.id || newContractHistoryId();
        unit.tenantPortalEnabled = false;
        unit.tenantPortalContractId = "";
        unit.tenantPortalNotices = [];
        unit.tenantPhone = contract.tenantPhone || "";
        unit.tenantEmail = "";
        unit.tenantNotes = contract.tenantNotes || "";
        unit.rent = Number.isFinite(Number(contract.rent)) ? Number(contract.rent) : 0;
        unit.dueDay = Number.isInteger(contract.dueDay) ? contract.dueDay : null;
        unit.startDate = startDate;
        unit.endDate = null;
        unit.startYm = contractMonthValue(startDate);
        unit.endYm = null;
        unit.rentChanges = [];
        ensureFinancialHistory(unit);
        pendingContractHistory.splice(index, 1);
        unit.contractHistory = serializeContractHistory(pendingContractHistory);
        saveState();
        openModal(unit.id);
        render();
    }

    function contractInstallmentKeys(contract) {
        var start = contract.startYm || contractMonthValue(contract.startDate);
        var end = contract.endYm || contractMonthValue(contract.endDate);
        if (!isValidStartYm(start) || !isValidStartYm(end) || end < start) return [];
        var result = [], cursor = start;
        while (cursor <= end) {
            result.push(cursor);
            var parts = cursor.split("-").map(Number);
            var next = new Date(parts[0], parts[1], 1);
            cursor = next.getFullYear() + "-" + String(next.getMonth() + 1).padStart(2, "0");
        }
        return result;
    }

    function historicLateKeysForContract(unit, contract) {
        var ledger = unit && unit.lateLedger && typeof unit.lateLedger === "object" ? unit.lateLedger : {};
        var owners = unit && unit.lateContractIds && typeof unit.lateContractIds === "object" ? unit.lateContractIds : {};
        return Object.keys(ledger).filter(function (key) {
            if (ledger[key] !== true && ledger[key] !== "open") return false;
            // Registros novos possuem proprietário explícito. Os antigos
            // continuam sendo reconhecidos pelo período para compatibilidade.
            if (owners[key]) return owners[key] === contract.id;
            return (!contract.startYm || key >= contract.startYm) &&
                (!contract.endYm || key <= contract.endYm);
        });
    }

    function historicOpenBalanceForContract(unit, contract) {
        return historicLateKeysForContract(unit, contract).reduce(function (total, key) {
            var parts = key.split("-").map(Number);
            return total + lateUpdatedTotalForRecord(unit, key, parts[0], parts[1] - 1);
        }, 0);
    }

    function historicalInstallmentState(unit, key) {
        var ledger = unit.lateLedger && typeof unit.lateLedger === "object" ? unit.lateLedger : {};
        if (ledger[key] === true || ledger[key] === "open") return "atrasado";
        if (ledger[key] === "paid") return "pago-atrasado";
        return getPaymentRecord(unit, Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1) ? "pago" : "pendente";
    }

    var contractInstallmentsModal = document.getElementById("contractInstallmentsModal");
    var contractInstallmentsTitle = document.getElementById("contractInstallmentsTitle");
    var contractInstallmentsSummary = document.getElementById("contractInstallmentsSummary");
    var contractInstallmentsList = document.getElementById("contractInstallmentsList");
    var historicPaymentAdjustContext = null;

    function openContractInstallments(index) {
        var unit = editingId ? state.units.find(function (item) { return item.id === editingId; }) : null;
        var contract = pendingContractHistory[index];
        if (!unit || !contract) return;
        var keys = contractInstallmentKeys(contract);
        var openLate = keys.filter(function (key) { return historicalInstallmentState(unit, key) === "atrasado"; }).length;
        var paidLate = keys.filter(function (key) { return historicalInstallmentState(unit, key) === "pago-atrasado"; }).length;
        var openBalance = historicOpenBalanceForContract(unit, contract);
        contractInstallmentsTitle.textContent = "Parcelas · " + (contract.tenantName || "Contrato encerrado");
        contractInstallmentsSummary.textContent = (openLate ? openLate + " em atraso" : "Nenhuma em atraso") +
            (paidLate ? " · " + paidLate + " paga(s) com atraso" : "") +
            " · " + money(Number(contract.rent) || 0) + " por parcela" +
            (openLate ? " · saldo atualizado " + money(openBalance) + " (com multa e juros)" : "");
        contractInstallmentsList.innerHTML = keys.length ? keys.map(function (key) {
            var stateName = historicalInstallmentState(unit, key);
            var label = stateName === "atrasado" ? "Em atraso" : stateName === "pago-atrasado" ? "Pago com atraso" : stateName === "pago" ? "Pago" : "Pendente";
            var klass = stateName === "atrasado" ? " is-late" : (stateName.indexOf("pago") === 0 ? " is-paid" : "");
            var parts = key.split("-").map(Number);
            var currentTotal = stateName === "atrasado"
                ? lateUpdatedTotalForRecord(unit, key, parts[0], parts[1] - 1)
                : Number(contract.rent) || 0;
            var action = stateName === "atrasado"
                ? '<button class="btn btn-primary" type="button" data-installment-settle="' + key + '">Dar baixa</button>'
                : (stateName.indexOf("pago") === 0
                    ? '<button class="btn btn-ghost" type="button" data-installment-receipt="' + key + '">Recibo</button><button class="btn btn-ghost" type="button" data-installment-adjust="' + key + '">Ajustar</button>'
                    : "");
            return '<div class="contract-installment-row' + klass + '"><div><strong>' + escapeHtml(ymLabel(key)) +
                '</strong><span>Vencimento: ' + String(contract.dueDay || "—") + ' · ' +
                escapeHtml(label) + ' · ' + money(Number(contract.rent) || 0) +
                (stateName === "atrasado" ? ' · saldo atualizado ' + money(currentTotal) : '') +
                '</span></div><div class="contract-installment-actions">' + action + '</div></div>';
        }).join("") : '<p class="rent-changes-empty">Não foi possível identificar o período deste contrato.</p>';
        contractInstallmentsList.querySelectorAll("[data-installment-settle]").forEach(function (button) {
            button.addEventListener("click", function () { openHistoricPaymentAdjust(index, button.dataset.installmentSettle); });
        });
        contractInstallmentsList.querySelectorAll("[data-installment-receipt]").forEach(function (button) {
            button.addEventListener("click", function () { openHistoricInstallmentReceipt(index, button.dataset.installmentReceipt); });
        });
        contractInstallmentsList.querySelectorAll("[data-installment-adjust]").forEach(function (button) {
            button.addEventListener("click", function () { openHistoricPaymentAdjust(index, button.dataset.installmentAdjust, true); });
        });
        ModalManager.open(contractInstallmentsModal);
    }

    function openHistoricPaymentAdjust(index, key, editExisting) {
        var unit = editingId ? state.units.find(function (item) { return item.id === editingId; }) : null;
        var contract = pendingContractHistory[index];
        if (!unit || !contract) return;
        var existingPayment = editExisting ? getPaymentRecord(unit, Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1) : null;
        historicPaymentAdjustContext = { unitId: unit.id, contractIndex: index, contractId: contract.id, key: key, editExisting: !!existingPayment };
        paymentAdjustContext = null;
        document.getElementById("paymentAdjustTitle").textContent = existingPayment ? "Ajustar pagamento" : "Dar baixa em parcela";
        document.getElementById("paymentAdjustInfo").textContent = unit.name + " · " +
            (contract.tenantName || "Contrato encerrado") + " · " + ymLabel(key);
        var historicPaidDate = existingPayment && existingPayment.paidAt ? new Date(existingPayment.paidAt) : new Date();
        document.getElementById("paymentAdjustDate").value = !isNaN(historicPaidDate.getTime()) ? localDateValue(historicPaidDate) : localDateValue(new Date());
        setMoneyInput(document.getElementById("paymentAdjustRent"), existingPayment && Number.isFinite(Number(existingPayment.rentAmount))
            ? Number(existingPayment.rentAmount) : Number(contract.rent) || 0);
        setMoneyInput(document.getElementById("paymentAdjustDiscount"), Number(existingPayment && existingPayment.discountAmount) || 0);
        setMoneyInput(document.getElementById("paymentAdjustFine"), Number(existingPayment && existingPayment.fineAmount) || 0);
        document.getElementById("paymentAdjustNoFine").checked = !!(existingPayment && existingPayment.fineWaived === true);
        document.getElementById("paymentAdjustFine").disabled = !!(existingPayment && existingPayment.fineWaived === true);
        setMoneyInput(document.getElementById("paymentAdjustInterest"), Number(existingPayment && existingPayment.interestAmount) || 0);
        document.getElementById("paymentAdjustNoInterest").checked = !!(existingPayment && existingPayment.interestWaived === true);
        document.getElementById("paymentAdjustInterest").disabled = !!(existingPayment && existingPayment.interestWaived === true);
        document.getElementById("paymentAdjustNotes").value = String(existingPayment && existingPayment.notes || "");
        document.getElementById("paymentAgreementFields").hidden = true;
        document.getElementById("paymentAdjustAgreement").checked = false;
        document.getElementById("paymentAdjustAgreementDueLabel").hidden = true;
        document.getElementById("paymentAdjustAgreementDueDate").value = "";
        var historicAdvancedPanel = document.getElementById("paymentAdjustAdvanced");
        if (historicAdvancedPanel) {
            historicAdvancedPanel.open = !!(existingPayment &&
                (existingPayment.fineWaived === true || existingPayment.interestWaived === true ||
                Number(existingPayment.discountAmount) > 0 || String(existingPayment.notes || "").trim()));
        }
        renderPaymentChargeCalculation(null,
            !!(existingPayment && existingPayment.interestWaived === true),
            !!(existingPayment && existingPayment.fineWaived === true));
        document.getElementById("savePaymentAdjust").textContent = existingPayment ? "Salvar ajuste" : "Registrar pagamento";
        updatePaymentAdjustTotal();
        ModalManager.open(document.getElementById("paymentAdjustModal"));
    }

    function paymentAdjustSelectedDate() {
        var value = document.getElementById("paymentAdjustDate").value;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
        var parts = value.split("-").map(Number);
        return new Date(parts[0], parts[1] - 1, parts[2], 12);
    }

    function renderPaymentChargeCalculation(breakdown, interestWaived, fineWaived) {
        var detail = document.getElementById("paymentAdjustChargeCalculation");
        if (!detail) return;
        if (interestWaived || fineWaived) {
            var waived = [];
            if (fineWaived) waived.push("multa");
            if (interestWaived) waived.push("juros");
            detail.textContent = "Dispensa aplicada nesta baixa: " + waived.join(" e ") + ".";
            detail.classList.add("is-zero");
            return;
        }
        if (!breakdown || !breakdown.overdue) {
            detail.textContent = "Sem juros: a data informada não ultrapassa o vencimento.";
            detail.classList.add("is-zero");
            return;
        }
        detail.classList.remove("is-zero");
        var rateLabel = (breakdown.monthlyInterestRate * 100).toLocaleString("pt-BR", {
            minimumFractionDigits: 0, maximumFractionDigits: 2
        });
        detail.textContent = "Juros: " + money(breakdown.rentAmount) + " × " + rateLabel +
            "% a.m. × " + breakdown.days + (breakdown.days === 1 ? " dia" : " dias") +
            " ÷ 30 = " + money(breakdown.interestAmount) + ". Multa: " +
            (breakdown.fineAmount > 0
                ? money(breakdown.rentAmount) + " × " +
                  (breakdown.fineRate * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) +
                  "% = " + money(breakdown.fineAmount)
                : "já considerada em uma baixa anterior") + ".";
    }

    function updatePaymentBalancePreview() {
        if (!paymentAdjustContext ||
            (paymentAdjustContext.mode !== "register" && paymentAdjustContext.mode !== "edit-partial")) return;
        var output = document.getElementById("paymentAdjustBalanceAfter");
        if (!output) return;
        var amount = Math.max(0, moneyInputValue(document.getElementById("paymentAdjustRent")) || 0);
        var fine = moneyInputValue(document.getElementById("paymentAdjustFine")) || 0;
        var interest = moneyInputValue(document.getElementById("paymentAdjustInterest")) || 0;
        var discount = Math.max(0, moneyInputValue(document.getElementById("paymentAdjustDiscount")) || 0);
        var principal = (paymentAdjustContext.mode === "register" || paymentAdjustContext.mode === "edit-partial")
            ? Math.max(0, amount - fine - interest) : amount;
        output.textContent = money(Math.max(0,
            Number(paymentAdjustContext.dueAmount) - Number(paymentAdjustContext.receivedOther) -
            Number(paymentAdjustContext.discountedOther || 0) - principal - discount));
    }

    function recalculatePaymentCharges() {
        if (!paymentAdjustContext ||
            (paymentAdjustContext.mode !== "register" && paymentAdjustContext.mode !== "edit-partial")) return;
        var unit = state.units.find(function (item) { return item.id === paymentAdjustContext.unitId; });
        var date = paymentAdjustSelectedDate();
        if (!unit || !date) return;
        var breakdown = lateChargeBreakdown(unit, paymentAdjustContext.month, date,
            paymentAdjustContext.mode === "edit-partial" ? Number(paymentAdjustContext.entryIndex) : undefined);
        var noInterest = document.getElementById("paymentAdjustNoInterest");
        var interestWaived = !!(noInterest && noInterest.checked);
        var noFine = document.getElementById("paymentAdjustNoFine");
        var fineWaived = !!(noFine && noFine.checked);
        setMoneyInput(document.getElementById("paymentAdjustFine"), fineWaived ? 0 : Number(breakdown && breakdown.fineAmount) || 0);
        setMoneyInput(document.getElementById("paymentAdjustInterest"), interestWaived ? 0 : Number(breakdown && breakdown.interestAmount) || 0);
        document.getElementById("paymentAdjustFine").disabled = fineWaived;
        document.getElementById("paymentAdjustInterest").disabled = interestWaived;
        renderPaymentChargeCalculation(breakdown, interestWaived, fineWaived);
        updatePaymentAdjustTotal();
    }

    function updatePaymentAdjustTotal() {
        var rent = moneyInputValue(document.getElementById("paymentAdjustRent")) || 0;
        var fine = moneyInputValue(document.getElementById("paymentAdjustFine")) || 0;
        var interest = moneyInputValue(document.getElementById("paymentAdjustInterest")) || 0;
        setMoneyInput(document.getElementById("paymentAdjustTotal"),
            paymentAdjustContext && (paymentAdjustContext.mode === "register" || paymentAdjustContext.mode === "edit-partial")
                ? rent : rent + fine + interest);
        updatePaymentBalancePreview();
    }

    function savePaymentAdjust() {
    if (!requireWorkspacePermission("managePayments")) return;
        var dateValue = document.getElementById("paymentAdjustDate").value;
        var rent = moneyInputValue(document.getElementById("paymentAdjustRent"));
        var fine = moneyInputValue(document.getElementById("paymentAdjustFine")) || 0;
        var fineWaived = !!document.getElementById("paymentAdjustNoFine").checked;
        var interest = moneyInputValue(document.getElementById("paymentAdjustInterest")) || 0;
        var interestWaived = !!document.getElementById("paymentAdjustNoInterest").checked;
        var discount = moneyInputValue(document.getElementById("paymentAdjustDiscount")) || 0;
        var notes = document.getElementById("paymentAdjustNotes").value.trim();
        var agreementToggle = document.getElementById("paymentAdjustAgreement");
        var agreementDueInput = document.getElementById("paymentAdjustAgreementDueDate");
        var agreementDueDate = agreementToggle && agreementToggle.checked
            ? agreementDueInput.value
            : "";
        if (!dateValue || !Number.isFinite(rent) || rent < 0 || fine < 0 || interest < 0 || discount < 0) {
            notifyUser("Informe a data e valores válidos, sem números negativos.");
            return;
        }
        var dateParts = dateValue.split("-");
        var paidAt = new Date(Number(dateParts[0]), Number(dateParts[1]) - 1, Number(dateParts[2]), 12).toISOString();

        if (historicPaymentAdjustContext) {
            var historicUnit = state.units.find(function (item) { return item.id === historicPaymentAdjustContext.unitId; });
            if (!historicUnit) return;
            ensureFinancialHistory(historicUnit);
            var historyIndex = historicPaymentAdjustContext.contractIndex;
            var historicContract = historicUnit.contractHistory[historyIndex] || null;
            var historicPrincipalDue = Math.max(0, Number(historicContract && historicContract.rent) || 0);
            if (historicPrincipalDue > 0 && rent + discount < historicPrincipalDue - 0.009) {
                notifyUser("O principal recebido mais o desconto precisa quitar o aluguel histórico de " + money(historicPrincipalDue) + ". Use o lançamento parcial quando ainda houver saldo.");
                return;
            }
            if (discount > Math.max(0, historicPrincipalDue - rent) + 0.009) {
                notifyUser("O desconto não pode ultrapassar a parte do aluguel histórico que não foi recebida.");
                return;
            }
            createVersionedBackup("Baixa de parcela histórica", historicPaymentAdjustContext.key);
            recordOperation("Baixa de parcela histórica", historicPaymentAdjustContext.key);
            if (historicPaymentOccurredLate(historicUnit, historicContract, historicPaymentAdjustContext.key, paidAt, fine, interest)) {
                historicUnit.lateLedger[historicPaymentAdjustContext.key] = "paid";
            } else {
                delete historicUnit.lateLedger[historicPaymentAdjustContext.key];
            }
            historicUnit.paymentHistory[historicPaymentAdjustContext.key] = {
                rentAmount: rent, discountAmount: discount, fineAmount: fine, interestAmount: interest,
                chargesAmount: fine + interest, totalAmount: rent + fine + interest,
                paidAt: paidAt, notes: notes, fineWaived: fineWaived, interestWaived: interestWaived,
                historicContractId: historicPaymentAdjustContext.contractId
            };
            historicPaymentAdjustContext = null;
            saveState();
            syncCriticalPaymentNow();
            ModalManager.close(document.getElementById("paymentAdjustModal"));
            ModalManager.close(contractInstallmentsModal);
            openContractInstallments(historyIndex);
            renderContractHistory();
            render();
            return;
        }

        if (!paymentAdjustContext) return;
        var activeUnit = state.units.find(function (item) { return item.id === paymentAdjustContext.unitId; });
        if (!activeUnit) return;

        if (paymentAdjustContext.mode === "register" || paymentAdjustContext.mode === "edit-partial") {
            var due = Math.max(0, Number(rentForMonth(activeUnit, selectedYear, paymentAdjustContext.month)) || 0);
            ensureFinancialHistory(activeUnit);
            var existing = activeUnit.paymentHistory[paymentAdjustContext.key] || {};
            var entries = Array.isArray(existing.partialPayments) ? existing.partialPayments.slice() : [];
            var editingEntry = paymentAdjustContext.mode === "edit-partial";
            var entryIndex = editingEntry ? Number(paymentAdjustContext.entryIndex) : entries.length;
            var previousEntry = editingEntry ? entries[entryIndex] : null;
            if (editingEntry && !previousEntry) return;

            var receivedOther = entries.reduce(function (sum, item, index) {
                return sum + (index === entryIndex ? 0 : Math.max(0, Number(item && item.rentAmount) || 0));
            }, 0);
            var discountedOther = entries.reduce(function (sum, item, index) {
                return sum + (index === entryIndex ? 0 : Math.max(0, Number(item && item.discountAmount) || 0));
            }, 0);
            var available = Math.max(0, due - receivedOther - discountedOther);
            var chargeTotal = fine + interest;
            var principal = Math.max(0, rent - chargeTotal);
            var maximumTotal = available + chargeTotal;
            if ((rent <= 0 && discount <= 0) || rent - maximumTotal > 0.009) {
                notifyUser("Informe um valor maior que zero e não superior ao total devido de " + money(maximumTotal) + ".");
                return;
            }
            if ((paymentAdjustContext.mode === "register" || paymentAdjustContext.mode === "edit-partial") && principal <= 0 && rent < chargeTotal - 0.009) {
                notifyUser("O valor recebido não cobre os encargos calculados para esta baixa.");
                return;
            }
            if (discount > available - principal + 0.009) {
                notifyUser("O desconto não pode ultrapassar o saldo principal restante de " + money(Math.max(0, available - principal)) + ".");
                return;
            }

            var entry = {
                id: previousEntry && previousEntry.id ? previousEntry.id : "payment-" + Date.now().toString(36),
                contractId: previousEntry && previousEntry.contractId || contractIdForInstallment(activeUnit, selectedYear, paymentAdjustContext.month),
                paidAt: paidAt,
                rentAmount: (paymentAdjustContext.mode === "register" || paymentAdjustContext.mode === "edit-partial") ? principal : rent,
                discountAmount: discount,
                fineAmount: fine,
                fineWaived: fineWaived,
                interestAmount: interest,
                interestWaived: interestWaived,
                totalAmount: (paymentAdjustContext.mode === "register" || paymentAdjustContext.mode === "edit-partial") ? rent : rent + fine + interest,
                notes: notes
            };
            if (editingEntry) entries[entryIndex] = entry;
            else entries.push(entry);

            var willSettle = receivedOther + discountedOther + principal + discount + 0.009 >= due;
            if (!willSettle && agreementToggle && agreementToggle.checked) {
                if (!isValidDateValue(agreementDueDate) || agreementDueDate < dateValue) {
                    notifyUser("Informe um novo vencimento igual ou posterior à data desta baixa.");
                    agreementDueInput.focus();
                    return;
                }
            } else if (willSettle) {
                agreementDueDate = "";
            }
            var action = editingEntry
                ? "Correção de baixa parcial"
                : (willSettle ? "Quitação de pagamento" : "Pagamento parcial");
            createVersionedBackup(action, paymentAdjustContext.key);
            var preview = applyPartialPaymentEntries(
                activeUnit,
                paymentAdjustContext.month,
                paymentAdjustContext.key,
                entries,
                agreementToggle && agreementToggle.checked ? agreementDueDate : ""
            );
            recordOperation(editingEntry ? "Baixa parcial corrigida" :
                (preview.settled ? "Pagamento quitado" : "Pagamento parcial registrado"), paymentAdjustContext.key);
            paymentAdjustContext = null;
            saveState();
            syncCriticalPaymentNow();
            render();
            ModalManager.close(document.getElementById("paymentAdjustModal"));
            return;
        }

        var activePrincipalDue = Math.max(0, Number(rentForMonth(activeUnit, selectedYear, paymentAdjustContext.month)) || 0);
        if (rent + discount < activePrincipalDue - 0.009) {
            notifyUser("O principal recebido mais o desconto precisa quitar o aluguel de " + money(activePrincipalDue) + ". Registre esta baixa como parcial para manter saldo em aberto.");
            return;
        }
        if (discount > Math.max(0, activePrincipalDue - rent) + 0.009) {
            notifyUser("O desconto não pode ultrapassar a parte do aluguel que não foi recebida.");
            return;
        }
        createVersionedBackup("Ajuste de pagamento", paymentAdjustContext.key);
        recordOperation("Ajuste de pagamento", paymentAdjustContext.key);
        ensureFinancialHistory(activeUnit);
        activeUnit.paymentHistory[paymentAdjustContext.key] = {
            rentAmount: rent, discountAmount: discount, fineAmount: fine, interestAmount: interest,
            chargesAmount: fine + interest, totalAmount: rent + fine + interest,
            paidAt: paidAt, notes: notes, fineWaived: fineWaived, interestWaived: interestWaived,
            contractId: contractIdForInstallment(activeUnit, selectedYear, paymentAdjustContext.month)
        };
        paymentAdjustContext = null;
        saveState();
        syncCriticalPaymentNow();
        render();
        ModalManager.close(document.getElementById("paymentAdjustModal"));
    }

    function openHistoricInstallmentReceipt(index, key) {
        var unit = editingId ? state.units.find(function (item) { return item.id === editingId; }) : null;
        var contract = pendingContractHistory[index];
        if (!unit || !contract) return;
        var parts = key.split("-").map(Number);
        var payment = getPaymentRecord(unit, parts[0], parts[1] - 1);
        receiptContext = {
            unit: { name: unit.name, tenantName: contract.tenantName || "" },
            month: parts[1] - 1, year: parts[0], monthName: fullMonths[parts[1] - 1],
            issuedAt: formatDate(new Date()), status: historicalInstallmentState(unit, key) === "pago-atrasado" ? "pago-atrasado" : "pago",
            amount: payment && Number.isFinite(Number(payment.rentAmount))
                ? Number(payment.rentAmount) : Number(contract.rent) || 0,
            discountAmount: Number(payment && payment.discountAmount) || 0,
            fineAmount: Number(payment && payment.fineAmount) || 0,
            interestAmount: Number(payment && payment.interestAmount) || 0,
            chargesAmount: Number(payment && payment.chargesAmount) || 0,
            totalAmount: payment && Number.isFinite(Number(payment.totalAmount)) ? Number(payment.totalAmount) : Number(contract.rent) || 0,
            paidAt: payment && payment.paidAt || null,
            tenantName: contract.tenantName || ""
        };
        document.getElementById("receiptTitle").textContent = "Recibo · " + unit.name;
        receiptPreview.innerHTML = receiptMarkup(receiptContext);
        ModalManager.open(receiptModal);
    }

    function cleanStateSnapshot() {
        var copy = JSON.parse(JSON.stringify(state));
        delete copy.versionedBackups;
        delete copy.operationHistory;
        return copy;
    }

    function createVersionedBackup(label, detail) {
        state.versionedBackups = Array.isArray(state.versionedBackups) ? state.versionedBackups : [];
        state.versionedBackups.unshift({
            id: "backup-" + Date.now().toString(36) + Math.random().toString(36).slice(2),
            createdAt: new Date().toISOString(), label: label, detail: detail || "", snapshot: cleanStateSnapshot()
        });
        state.versionedBackups = state.versionedBackups.slice(0, 12);
    }

    function recordOperation(action, detail) {
        state.operationHistory = Array.isArray(state.operationHistory) ? state.operationHistory : [];
        state.operationHistory.unshift({
            id: "operation-" + Date.now().toString(36) + Math.random().toString(36).slice(2),
            createdAt: new Date().toISOString(), action: action, detail: detail || ""
        });
        state.operationHistory = state.operationHistory.slice(0, 80);
    }

    function renderBackupHistory() {
        var list = document.getElementById("backupHistoryList");
        if (!list) return;
        var backups = Array.isArray(state.versionedBackups) ? state.versionedBackups : [];
        var operations = Array.isArray(state.operationHistory) ? state.operationHistory.slice(0, 4) : [];
        list.innerHTML = backups.slice(0, 5).map(function (backup) {
            var date = new Date(backup.createdAt);
            return '<div class="backup-history-row"><div><strong>' + escapeHtml(backup.label) +
                '</strong><span>' + escapeHtml(formatDate(date) + " " + String(date.getHours()).padStart(2, "0") + ":" +
                String(date.getMinutes()).padStart(2, "0")) + '</span></div><button class="btn btn-ghost" type="button" data-restore-backup="' +
                escapeHtml(backup.id) + '">Restaurar</button></div>';
        }).join("") + operations.map(function (operation) {
            return '<div class="backup-history-row"><div><strong>' + escapeHtml(operation.action) +
                '</strong><span>' + escapeHtml(operation.detail || "") + '</span></div></div>';
        }).join("") || '<p class="rent-changes-empty">Nenhum backup ou operação sensível registrado.</p>';
        list.querySelectorAll("[data-restore-backup]").forEach(function (button) {
            button.addEventListener("click", function () {
                var backup = backups.find(function (item) { return item.id === button.dataset.restoreBackup; });
                if (!backup || !backup.snapshot || !window.confirm("Restaurar este backup?")) return;
                createVersionedBackup("Antes de restaurar backup", backup.label);
                recordOperation("Restauração de backup", backup.label);
                var savedBackups = state.versionedBackups, savedOperations = state.operationHistory;
                state = normalizeState(backup.snapshot);
                state.versionedBackups = savedBackups;
                state.operationHistory = savedOperations;
                expenseCategories = state.expenseCategories;
                saveState();
                renderBackupHistory();
                render();
            });
        });
    }

    function renderContractHistory() {
        var unit = editingId ? state.units.find(function (item) { return item.id === editingId; }) : null;
        var cards = pendingContractHistory.map(function (contract, index) {
            var lateCount = unit ? historicLateKeysForContract(unit, contract).length : 0;
            var openBalance = unit ? historicOpenBalanceForContract(unit, contract) : 0;
            var installmentKeys = contractInstallmentKeys(contract);
            var pendingCount = unit ? installmentKeys.filter(function (key) {
                return historicalInstallmentState(unit, key) === "pendente";
            }).length : 0;
            var status = contractHistoryStatusInfo(contract.status);
            var tone = lateCount ? " is-alert" : " is-neutral";
            var summary = lateCount
                ? '<span class="contract-metric is-late">' + lateCount + ' em atraso · saldo atualizado ' + money(openBalance) + '</span>'
                : (pendingCount
                    ? '<span class="contract-metric is-pending">' + pendingCount + ' pendente' + (pendingCount === 1 ? '' : 's') + '</span>'
                    : '<span class="contract-metric is-ok">Sem pendências</span>');
            return '<article class="contract-timeline-card ' + status[1] + tone + '">' +
                '<span class="contract-timeline-node" aria-hidden="true"></span>' +
                '<div class="contract-timeline-heading"><div><strong>' +
                escapeHtml(contract.tenantName || "Inquilino não informado") +
                '</strong><span class="contract-period">' +
                escapeHtml(formatTimelineDate(resolveHistoryDate(contract, "start", false)) + " até " +
                formatTimelineDate(resolveHistoryDate(contract, "end", true))) +
                '</span></div><span class="contract-status">' + status[0] + '</span></div>' +
                '<div class="contract-timeline-details"><span class="contract-rent">' +
                money(Number(contract.rent) || 0) + ' / mês</span>' + summary + '</div>' +
                '<div class="contract-history-actions"><button class="btn btn-ghost" type="button" data-history-installments="' + index +
                '">Ver parcelas</button><button class="btn btn-ghost" type="button" data-history-end-date="' + index + '">Corrigir saída</button><button class="btn btn-ghost" type="button" data-history-reactivate="' + index +
                '">Reativar</button><button class="btn btn-danger" type="button" data-history-remove="' + index + '">Remover</button></div></article>';
        }).join("");
        contractHistoryList.innerHTML = cards ? '<div class="contract-timeline">' + cards + '</div>' :
            '<p class="rent-changes-empty">Nenhum contrato encerrado registrado.</p>';
        contractHistoryList.querySelectorAll("[data-history-installments]").forEach(function (button) {
            button.addEventListener("click", function () { openContractInstallments(Number(button.dataset.historyInstallments)); });
        });
        contractHistoryList.querySelectorAll("[data-history-end-date]").forEach(function (button) {
            button.addEventListener("click", function () {
                if (!requireWorkspacePermission("manageContracts") || !unit) return;
                var contract = pendingContractHistory[Number(button.dataset.historyEndDate)];
                if (!contract) return;
                var value = window.prompt("Informe a data real de saída (DD/MM/AAAA):", formatTimelineDate(resolveHistoryDate(contract, "end", true)));
                if (value === null) return;
                var match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
                var date = match ? match[3] + "-" + match[2] + "-" + match[1] : "";
                if (!isValidDateValue(date) || (contract.startDate && date < contract.startDate)) { notifyUser("Informe uma data válida posterior ao início do contrato."); return; }
                createVersionedBackup("Correção da saída do contrato", unit.name + " · " + contract.tenantName);
                contract.endDate = date; contract.endYm = date.slice(0, 7);
                unit.contractHistory = serializeContractHistory(pendingContractHistory);
                recordOperation("Data de saída corrigida", unit.name + " · " + contract.tenantName);
                saveState(); renderContractHistory(); render();
            });
        });
        contractHistoryList.querySelectorAll("[data-history-reactivate]").forEach(function (button) {
            button.addEventListener("click", function () { reactivateHistoricalContract(Number(button.dataset.historyReactivate)); });
        });
        contractHistoryList.querySelectorAll("[data-history-remove]").forEach(function (button) {
            button.addEventListener("click", function () {
                var index = Number(button.dataset.historyRemove);
                if (!window.confirm("Remover este contrato do histórico?")) return;
                createVersionedBackup("Remoção de contrato histórico", pendingContractHistory[index].tenantName || "");
                recordOperation("Contrato histórico removido", pendingContractHistory[index].tenantName || "");
                pendingContractHistory.splice(index, 1);
                if (unit) { unit.contractHistory = serializeContractHistory(pendingContractHistory); saveState(); }
                renderContractHistory();
            });
        });
    }

    function endCurrentContractOnlyNow() {
        if (!requireWorkspacePermission("manageContracts")) return;
        var unit = editingId ? state.units.find(function (item) { return item.id === editingId; }) : null;
        var previousTenant = String(tenantName.value || unit && unit.tenantName || "").trim();
        if (!unit || !previousTenant) { notifyUser("Não foi possível identificar o contrato a encerrar.", "error"); return; }
        if (!window.confirm("Encerrar o contrato de " + previousTenant + "? A unidade poderá ficar vaga.")) return;
        createVersionedBackup("Encerramento de contrato", unit.name + " · " + previousTenant);
        recordOperation("Contrato encerrado", unit.name + " · " + previousTenant);
        if (!archiveCurrentContract()) { notifyUser("O contrato não foi encerrado. Confira os dados da unidade e tente novamente.", "error"); return; }
        document.getElementById("modalTitle").textContent = "Unidade vaga · " + unit.name;
        startNewContractButton.hidden = false;
    }

    function prepareNewContractForm() {
        if (!requireWorkspacePermission("manageContracts")) return;
        var unit = editingId ? state.units.find(function (item) { return item.id === editingId; }) : null;
        document.getElementById("modalTitle").textContent = unit ? "Novo contrato · " + unit.name : "Novo contrato";
        tenantName.value = ""; tenantPhone.value = ""; tenantEmail.value = ""; tenantNotes.value = "";
        unitRent.value = ""; unitDueDay.value = ""; unitStartYm.value = ""; unitEndYm.value = "";
        pendingRentChanges = [];
        document.getElementById("rentChanges").open = false;
        renderRentChanges();
        startNewContractButton.hidden = true;
        tenantName.focus();
    }

    function deleteUnitNow() {
        if (!requireWorkspacePermission("manageContracts")) return;
        if (!editingId) return;
        var unit = state.units.find(function (item) { return item.id === editingId; });
        var hasHistory = !!(unit && (
            (unit.contractHistory && unit.contractHistory.length) ||
            (unit.paymentHistory && Object.keys(unit.paymentHistory).length) ||
            (unit.lateLedger && Object.keys(unit.lateLedger).length) ||
            (unit.chargeLog && unit.chargeLog.length) ||
            (unit.attachments && unit.attachments.length)
        ));
        if (hasHistory) {
            notifyUser("Esta unidade possui histórico. Encerre o contrato e mantenha o cadastro para preservar pagamentos e recibos.", "error");
            return;
        }
        if (!window.confirm("Excluir esta unidade sem histórico?")) return;
        createVersionedBackup("Exclusão de unidade", unit ? unit.name : "");
        recordOperation("Unidade excluída", unit ? unit.name : "");
        state.units = state.units.filter(function (item) { return item.id !== editingId; });
        saveState(); closeModal(); render();
    }

    function rescissionDateDifference(startValue, endValue) {
        if (!isValidDateValue(startValue) || !isValidDateValue(endValue)) return 0;
        var start = new Date(startValue + "T12:00:00");
        var end = new Date(endValue + "T12:00:00");
        return Math.floor((end - start) / 86400000);
    }

    function rescissionExtraRows() {
        return Array.prototype.slice.call(rescissionExtras.querySelectorAll(".rescission-extra")).map(function (row) {
            return {
                description: row.querySelector("[data-rescission-extra-description]").value.trim(),
                amount: Math.max(0, moneyInputValue(row.querySelector("[data-rescission-extra-amount]")) || 0)
            };
        }).filter(function (extra) { return extra.description || extra.amount; });
    }

    function addRescissionExtraRow(extra) {
        var row = document.createElement("div");
        row.className = "rescission-extra";
        row.innerHTML = '<label>Descrição<input type="text" maxlength="80" placeholder="Ex.: Pintura" data-rescission-extra-description></label>' +
            '<label>Valor (R$)<input type="text" inputmode="decimal" placeholder="0,00" data-money="true" data-rescission-extra-amount></label>' +
            '<button type="button" class="btn btn-danger" aria-label="Remover item">×</button>';
        row.querySelector("[data-rescission-extra-description]").value = extra && extra.description ? extra.description : "";
        if (extra && Number(extra.amount) > 0) setMoneyInput(row.querySelector("[data-rescission-extra-amount]"), extra.amount);
        row.querySelectorAll("input").forEach(function (input) { input.addEventListener("input", renderRescissionCalculation); });
        row.querySelector("button").addEventListener("click", function () { row.remove(); renderRescissionCalculation(); });
        rescissionExtras.appendChild(row);
        initializeMoneyInputs();
    }

    function rescissionValues() {
        var unit = editingId ? state.units.find(function (item) { return item.id === editingId; }) : null;
        var rent = unit ? Math.max(0, Number(unit.rent) || 0) : 0;
        var totalDays = rescissionDateDifference(rescissionStartDate.value, rescissionEndDate.value);
        var remainingDays = Math.max(0, rescissionDateDifference(rescissionExitDate.value, rescissionEndDate.value));
        var fineMonths = Math.max(0, Number(rescissionFineMonths.value) || 0);
        var contractualFine = rent * fineMonths;
        var proportionalFine = totalDays > 0 && rescissionExitDate.value && rescissionExitDate.value < rescissionEndDate.value
            ? contractualFine * remainingDays / totalDays : 0;
        var additionalRent = Math.max(0, moneyInputValue(rescissionAdditionalRent) || 0);
        var extras = rescissionExtraRows();
        var extrasTotal = extras.reduce(function (sum, extra) { return sum + extra.amount; }, 0);
        var total = proportionalFine + additionalRent + extrasTotal;
        var depositAvailable = Math.max(0, Number(unit && unit.depositAmount) || 0);
        var depositApplied = Math.min(total, depositAvailable, Math.max(0, moneyInputValue(rescissionDepositApplied) || 0));
        var balance = Math.max(0, total - depositApplied);
        var entryAmount = Math.min(balance, Math.max(0, moneyInputValue(rescissionEntryAmount) || 0));
        var installmentCount = Math.max(0, Math.min(48, Math.floor(Number(rescissionInstallmentCount.value) || 0)));
        var installmentBalance = Math.max(0, balance - entryAmount);
        return { rent: rent, totalDays: totalDays, remainingDays: remainingDays, fineMonths: fineMonths, contractualFine: contractualFine, proportionalFine: proportionalFine, additionalRent: additionalRent, extras: extras, extrasTotal: extrasTotal, total: total, depositAvailable: depositAvailable, depositApplied: depositApplied, balance: balance, entryAmount: entryAmount, installmentCount: installmentCount, installmentBalance: installmentBalance };
    }

    function rescissionInstallmentSchedule(values) {
        if (!values.installmentCount || !isValidDateValue(rescissionInstallmentFirstDue.value)) return [];
        var cents = Math.round(values.installmentBalance * 100);
        var base = Math.floor(cents / values.installmentCount);
        var remainder = cents - base * values.installmentCount;
        var first = new Date(rescissionInstallmentFirstDue.value + "T12:00:00");
        return Array.from({ length: values.installmentCount }, function (_, index) {
            var due = new Date(first.getFullYear(), first.getMonth() + index, first.getDate());
            return { number: index + 1, dueDate: localDateValue(due), amount: (base + (index < remainder ? 1 : 0)) / 100, paidAt: "" };
        });
    }

    function renderRescissionCalculation() {
        var values = rescissionValues();
        var datesReady = values.totalDays > 0 && rescissionExitDate.value && rescissionExitDate.value < rescissionEndDate.value;
        rescissionCalculation.innerHTML = datesReady
            ? '<strong>Multa proporcional: ' + money(values.proportionalFine) + '</strong><br>Multa cheia: ' + money(values.contractualFine) + ' (' + values.fineMonths + ' ' + (values.fineMonths === 1 ? 'aluguel' : 'aluguéis') + ') · Restam ' + values.remainingDays + ' de ' + values.totalDays + ' dias do contrato.'
            : 'Informe início, fim previsto e uma saída anterior ao fim do contrato para calcular a multa proporcional.';
        rescissionTotal.textContent = money(values.total);
        var schedule = rescissionInstallmentSchedule(values);
        rescissionAgreementPreview.innerHTML = values.depositAvailable
            ? 'Caução disponível: <strong>' + money(values.depositAvailable) + '</strong> · abatimento: <strong>' + money(values.depositApplied) + '</strong> · saldo: <strong>' + money(values.balance) + '</strong>' +
                (schedule.length ? '<br>Acordo: entrada de ' + money(values.entryAmount) + ' + ' + schedule.length + ' parcela(s) de ' + money(schedule[0].amount) + '.' : '')
            : (schedule.length ? 'Acordo: entrada de ' + money(values.entryAmount) + ' + ' + schedule.length + ' parcela(s) de ' + money(schedule[0].amount) + '.' : 'Sem caução informada para este contrato.');
        return values;
    }

    function defaultRescissionExitDate() {
        var today = new Date();
        var year = today.getFullYear();
        var month = today.getMonth();
        if (today.getDate() > 10) month += 1;
        return localDateValue(new Date(year, month, 10));
    }

    function openRescissionCalculatorNow() {
        if (!requireWorkspacePermission("manageContracts")) return;
        var unit = editingId ? state.units.find(function (item) { return item.id === editingId; }) : null;
        var last = unit && Array.isArray(unit.rescissionCalculations) && unit.rescissionCalculations[0];
        if (!unit || (!unit.tenantName && !last)) { notifyUser("Cadastre um contrato ativo ou recupere uma simulação já salva.", "error"); return; }
        rescissionUnitLabel.textContent = unit.name + " · " + (unit.tenantName || last.tenantName || "Contrato encerrado");
        rescissionStartDate.value = last ? last.startDate : (isValidDateValue(unit.startDate) ? unit.startDate : "");
        rescissionEndDate.value = last ? last.endDate : (isValidDateValue(unit.endDate) ? unit.endDate : "");
        rescissionExitDate.value = last ? last.exitDate : defaultRescissionExitDate();
        rescissionFineMonths.value = last ? String(last.fineMonths) : "3";
        setMoneyInput(rescissionAdditionalRent, last ? last.additionalRent : "");
        rescissionStatus.value = last ? last.status : "rascunho";
        setMoneyInput(rescissionDepositApplied, last ? last.depositApplied : (unit.depositAmount || ""));
        setMoneyInput(rescissionEntryAmount, last ? last.entryAmount : "");
        rescissionInstallmentCount.value = last && last.installments ? last.installments.length : "0";
        rescissionInstallmentFirstDue.value = last && last.installments && last.installments[0] ? last.installments[0].dueDate : "";
        rescissionExtras.innerHTML = "";
        rescissionSaved.textContent = "";
        rescissionSaved.dataset.tone = "";
        if (last) {
            last.extras.forEach(addRescissionExtraRow);
            rescissionSaved.textContent = last.isDraft
                ? "Rascunho recuperado. Complete as datas do contrato para gerar o demonstrativo."
                : "Simulação recuperada: " + money(last.total) + " · saída em " + formatTimelineDate(last.exitDate) + ".";
        }
        renderRescissionCalculation();
        ModalManager.open(rescissionModal);
    }

    function saveRescissionCalculation() {
        if (!requireWorkspacePermission("manageContracts")) return;
        var unit = editingId ? state.units.find(function (item) { return item.id === editingId; }) : null;
        var values = renderRescissionCalculation();
        if (!unit) return;
        var incomplete = values.totalDays <= 0 || !isValidDateValue(rescissionExitDate.value) || rescissionExitDate.value >= rescissionEndDate.value;
        if (incomplete && rescissionStatus.value !== "rascunho") {
            rescissionSaved.textContent = "Para registrar uma negociação, informe início, fim previsto e uma saída anterior ao fim do contrato.";
            rescissionSaved.dataset.tone = "error";
            return;
        }
        createVersionedBackup("Cálculo de multa rescisória", unit.name);
        unit.rescissionCalculations = Array.isArray(unit.rescissionCalculations) ? unit.rescissionCalculations : [];
        var installments = rescissionInstallmentSchedule(values);
        var record = {
            id: "rescission-" + Date.now().toString(36), createdAt: new Date().toISOString(),
            unitName: unit.name, tenantName: unit.tenantName,
            startDate: rescissionStartDate.value, endDate: rescissionEndDate.value, exitDate: rescissionExitDate.value,
            rent: Math.round(values.rent * 100) / 100,
            fineMonths: values.fineMonths, proportionalFine: Math.round(values.proportionalFine * 100) / 100,
            additionalRent: Math.round(values.additionalRent * 100) / 100,
            depositAvailable: Math.round(values.depositAvailable * 100) / 100,
            depositApplied: Math.round(values.depositApplied * 100) / 100,
            status: rescissionStatus.value, entryAmount: Math.round(values.entryAmount * 100) / 100,
            installments: installments, extras: values.extras, total: Math.round(values.total * 100) / 100,
            balanceDue: Math.round(values.balance * 100) / 100, isDraft: incomplete
        };
        unit.rescissionCalculations.unshift(record);
        unit.rescissionCalculations = unit.rescissionCalculations.slice(0, 20);
        recordOperation("Cálculo de multa rescisória salvo", unit.name + " · " + money(values.total));
        saveState();
        rescissionSaved.dataset.tone = "success";
        rescissionSaved.textContent = incomplete
            ? "Rascunho salvo. Informe as datas do contrato para gerar o demonstrativo."
            : "Cálculo salvo: " + money(values.total) + ".";
        if (!incomplete) openRescissionStatement(record);
    }

    function exitUtilitiesPending(unit, record) {
        var warnings = [];
        var exitYm = record && isValidDateValue(record.exitDate) ? record.exitDate.slice(0, 7) : "";
        if (!unit || !exitYm) return warnings;
        var allocations = (state.energyAllocations || []).filter(function (allocation) {
            return String(allocation.reference || "") <= exitYm && (allocation.readings || []).some(function (reading) { return reading.unitId === unit.id; });
        });
        allocations.forEach(function (allocation) {
            var reading = (allocation.readings || []).find(function (item) { return item.unitId === unit.id; });
            if (reading && !reading.paid) warnings.push("Energia de " + energyReferenceLabel(allocation.reference) + " pendente: " + money(reading.amount) + ".");
        });
        if (!allocations.some(function (allocation) { return allocation.reference === exitYm; })) warnings.push("Rateio ou leitura de energia da competência da saída ainda não informado.");
        var handover = record.keyHandover || {};
        if (!handover.water) warnings.push("Leitura final de água ainda não registrada no termo de chaves.");
        if (!handover.energy) warnings.push("Leitura final de energia ainda não registrada no termo de chaves.");
        return warnings;
    }

    function rescissionStatementMarkup(record) {
        var linkedUnit = editingId ? state.units.find(function (unit) { return unit.id === editingId; }) : null;
        var utilityWarnings = exitUtilitiesPending(linkedUnit, record);
        var extras = (record.extras || []).map(function (extra) {
            return '<div class="rescission-statement-row"><span>' + escapeHtml(extra.description || "Item adicional") + '</span><span>' + money(extra.amount) + '</span></div>';
        }).join("");
        return '<h2>💰 Valor da rescisão — ' + escapeHtml(record.unitName || "Unidade") + '</h2>' +
            '<p class="statement-subtitle">Demonstrativo para ' + escapeHtml(record.tenantName || "inquilino") + '</p>' +
            '<div class="rescission-statement-table">' +
            '<div class="rescission-statement-row"><span>Aluguel mensal</span><span>' + money(record.rent || rescissionValues().rent) + '</span></div>' +
            '<div class="rescission-statement-row"><span>Início do contrato</span><span>' + escapeHtml(formatTimelineDate(record.startDate)) + '</span></div>' +
            '<div class="rescission-statement-row"><span>Término previsto</span><span>' + escapeHtml(formatTimelineDate(record.endDate)) + '</span></div>' +
            '<div class="rescission-statement-row"><span>Entrega das chaves</span><span>' + escapeHtml(formatTimelineDate(record.exitDate)) + '</span></div>' +
            '<div class="rescission-statement-row"><span>Dias restantes do contrato</span><span>' + rescissionDateDifference(record.exitDate, record.endDate) + ' dias</span></div>' +
            '<div class="rescission-statement-row"><span>Multa contratual</span><span>' + record.fineMonths + ' ' + (record.fineMonths === 1 ? 'aluguel' : 'aluguéis') + '</span></div>' +
            '<div class="rescission-statement-row is-emphasis"><span>Multa rescisória proporcional</span><span>' + money(record.proportionalFine) + '</span></div>' +
            '<div class="rescission-statement-row"><span>Aluguel adicional</span><span>' + money(record.additionalRent) + '</span></div>' + extras +
            '<div class="rescission-statement-row"><span>Caução abatida</span><span>− ' + money(record.depositApplied) + '</span></div>' +
            '<div class="rescission-statement-row is-total"><span>Saldo a pagar</span><span>' + money(record.balanceDue === undefined ? Math.max(0, record.total - (record.depositApplied || 0)) : record.balanceDue) + '</span></div>' +
            ((record.installments || []).length ? '<div class="rescission-statement-row"><span>Acordo de pagamento</span><span>' + (record.installments || []).length + ' parcela(s)' + (record.entryAmount ? ' + entrada ' + money(record.entryAmount) : '') + '</span></div>' + (record.installments || []).map(function (item) { return '<div class="rescission-statement-row"><span>Parcela ' + item.number + ' · vence ' + escapeHtml(formatTimelineDate(item.dueDate)) + '</span><span>' + money(item.amount) + (item.paidAt ? ' · paga' : '') + '</span></div>'; }).join("") : '') +
            '</div>' + (utilityWarnings.length ? '<div class="rescission-utilities-alert"><strong>Conferir antes de encerrar</strong>' + utilityWarnings.map(function (warning) { return '<span>• ' + escapeHtml(warning) + '</span>'; }).join("") + '</div>' : '') + '<p class="rescission-statement-note">Situação: <strong>' + escapeHtml({ rascunho: 'Rascunho', enviado: 'Enviado ao inquilino', negociando: 'Em negociação', acordado: 'Acordado', quitado: 'Quitado', encerrado: 'Contrato encerrado' }[record.status] || 'Rascunho') + '</strong>. Valores sujeitos à conferência da vistoria final, dos encargos em aberto e da entrega efetiva das chaves.</p>';
    }

    function openRescissionStatement(record) {
        if (!record) return;
        activeRescissionStatement = record;
        rescissionStatementContent.innerHTML = rescissionStatementMarkup(record);
        document.getElementById("endContractWithRescission").hidden = !(editingId && state.units.some(function (unit) { return unit.id === editingId && unit.tenantName; }));
        document.getElementById("printDepositReturn").hidden = Math.max(0, Number(record.depositAvailable) - Number(record.depositApplied)) <= 0.009 || !!record.depositReturnedAt;
        ModalManager.open(rescissionStatementModal);
    }

    function recoverLatestRescission() {
        var unit = editingId ? state.units.find(function (item) { return item.id === editingId; }) : null;
        var record = unit && Array.isArray(unit.rescissionCalculations) ? unit.rescissionCalculations[0] : null;
        if (!record) { rescissionSaved.textContent = "Ainda não há uma simulação salva para esta unidade."; rescissionSaved.dataset.tone = "error"; return; }
        if (record.isDraft) { rescissionSaved.textContent = "Este rascunho ainda precisa das datas completas para gerar o demonstrativo."; rescissionSaved.dataset.tone = "error"; return; }
        openRescissionStatement(record);
    }

    function rescissionShareText(record) {
        return "Valor da rescisão — " + (record.unitName || "Unidade") + "\n" +
            "Aluguel mensal: " + money(record.rent) + "\n" +
            "Início do contrato: " + formatTimelineDate(record.startDate) + "\n" +
            "Término previsto: " + formatTimelineDate(record.endDate) + "\n" +
            "Entrega das chaves: " + formatTimelineDate(record.exitDate) + "\n" +
            "Dias restantes: " + rescissionDateDifference(record.exitDate, record.endDate) + "\n" +
            "Multa contratual: " + record.fineMonths + " " + (record.fineMonths === 1 ? "aluguel" : "aluguéis") + "\n" +
            "Multa rescisória: " + money(record.proportionalFine) + "\n" +
            "Aluguel adicional: " + money(record.additionalRent) + "\n" +
            "Total a cobrar: " + money(record.total) + "\n\n" +
            "Valores sujeitos à vistoria final e à conferência dos encargos em aberto.";
    }

    function drawRescissionStatementCanvas(record) {
        var extraRows = (record.extras || []).filter(function (extra) { return extra.description || Number(extra.amount); });
        var canvas = document.createElement("canvas");
        var width = 1080;
        var height = 1210 + Math.max(0, extraRows.length - 1) * 82;
        canvas.width = width;
        canvas.height = height;
        var ctx = canvas.getContext("2d");
        var left = 60, right = width - 60, y = 0;
        var remaining = rescissionDateDifference(record.exitDate, record.endDate);
        var currentUnit = editingId ? state.units.find(function (unit) { return unit.id === editingId; }) : null;
        var statementRent = Math.max(0, Number(record.rent) || Number(currentUnit && currentUnit.rent) || 0);
        var fullFine = statementRent * Number(record.fineMonths || 0);

        function line(label, value, emphasis) {
            ctx.fillStyle = emphasis ? "#0b6e67" : "#315754";
            ctx.font = emphasis ? "700 31px Arial" : "600 27px Arial";
            ctx.textAlign = "left";
            ctx.fillText(label, left, y);
            ctx.textAlign = "right";
            ctx.fillText(value, right, y);
            ctx.textAlign = "left";
            ctx.strokeStyle = "#d9e8e5";
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(left, y + 24); ctx.lineTo(right, y + 24); ctx.stroke();
            y += emphasis ? 78 : 70;
        }

        ctx.fillStyle = "#f4fbfa";
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = "#0f766e";
        ctx.fillRect(0, 0, width, 190);
        ctx.fillStyle = "#fff";
        ctx.font = "700 44px Arial";
        ctx.fillText("Valor da rescisão", left, 76);
        ctx.font = "28px Arial";
        ctx.fillText(record.unitName || "Unidade", left, 124);
        ctx.font = "23px Arial";
        ctx.fillText(record.tenantName ? "Demonstrativo para " + record.tenantName : "Demonstrativo de encerramento", left, 158);

        y = 250;
        line("Aluguel mensal", money(statementRent));
        line("Início do contrato", formatTimelineDate(record.startDate));
        line("Término previsto", formatTimelineDate(record.endDate));
        line("Entrega das chaves", formatTimelineDate(record.exitDate));
        line("Dias restantes do contrato", Math.max(0, remaining) + " dias");
        line("Multa contratual", record.fineMonths + " " + (record.fineMonths === 1 ? "aluguel" : "aluguéis"));
        line("Multa cheia", money(fullFine));
        line("Multa rescisória proporcional", money(record.proportionalFine), true);
        line("Aluguel adicional", money(record.additionalRent || 0));
        extraRows.forEach(function (extra) { line(extra.description || "Item adicional", money(extra.amount || 0)); });
        line("Total a cobrar", money(record.total), true);

        var formulaY = y + 18;
        ctx.fillStyle = "#e5f4f1";
        ctx.fillRect(left, formulaY, right - left, 124);
        ctx.fillStyle = "#285a56";
        ctx.font = "700 23px Arial";
        ctx.fillText("Como a multa foi calculada", left + 22, formulaY + 36);
        ctx.font = "21px Arial";
        ctx.fillText("Multa cheia × dias restantes ÷ total de dias do contrato", left + 22, formulaY + 70);
        ctx.fillText(money(fullFine) + " × " + Math.max(0, remaining) + " ÷ " + Math.max(0, rescissionDateDifference(record.startDate, record.endDate)), left + 22, formulaY + 102);
        ctx.fillStyle = "#5d7774";
        ctx.font = "19px Arial";
        ctx.fillText("Valores sujeitos à vistoria final, encargos em aberto e entrega efetiva das chaves.", left, height - 38);
        return canvas;
    }

    function downloadRescissionStatement(record, canvas) {
        var link = document.createElement("a");
        link.href = canvas.toDataURL("image/png");
        link.download = "rescisao-" + slugify(record.unitName || "unidade") + "-" + record.exitDate + ".png";
        document.body.appendChild(link);
        link.click();
        link.remove();
    }

    function shareRescissionStatement() {
        if (!activeRescissionStatement) return;
        var record = activeRescissionStatement;
        var canvas = drawRescissionStatementCanvas(record);
        canvas.toBlob(function (blob) {
            if (!blob) { notifyUser("Não foi possível gerar a imagem do demonstrativo.", "error"); return; }
            var file = new File([blob], "rescisao-" + slugify(record.unitName || "unidade") + "-" + record.exitDate + ".png", { type: "image/png" });
            if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
                navigator.share({ title: "Valor da rescisão", text: "Segue o demonstrativo completo da rescisão.", files: [file] }).then(function () { updateRescissionStatus("enviado"); }).catch(function () {});
                return;
            }
            downloadRescissionStatement(record, canvas);
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(rescissionShareText(record)).catch(function () {});
            }
            notifyUser("Imagem baixada. Anexe-a no WhatsApp; o resumo também foi copiado.");
        }, "image/png");
    }

    function updateRescissionStatus(status) {
        if (!activeRescissionStatement || !editingId) return;
        var unit = state.units.find(function (item) { return item.id === editingId; });
        var record = unit && (unit.rescissionCalculations || []).find(function (item) { return item.id === activeRescissionStatement.id; });
        if (!record) return;
        record.status = status;
        if (status === "enviado") record.sentAt = new Date().toISOString();
        activeRescissionStatement = record;
        saveState();
        rescissionStatementContent.innerHTML = rescissionStatementMarkup(record);
    }

    function printRescissionStatement() {
        if (!activeRescissionStatement) return;
        window.print();
    }

    function printDepositReturnReceipt() {
        if (!activeRescissionStatement) return;
        var record = activeRescissionStatement;
        var amount = Math.max(0, Number(record.depositAvailable) - Number(record.depositApplied));
        if (amount <= 0.009) { notifyUser("Não há saldo de caução para devolver.", "error"); return; }
        var today = localDateValue(new Date());
        record.depositReturnedAt = today;
        if (editingId) {
            var unit = state.units.find(function (item) { return item.id === editingId; });
            var saved = unit && (unit.rescissionCalculations || []).find(function (item) { return item.id === record.id; });
            if (saved) saved.depositReturnedAt = today;
            saveState();
        }
        var receipt = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Comprovante de devolução de caução</title><style>body{font:16px Arial;color:#223331;max-width:700px;margin:48px auto;line-height:1.6}h1{color:#0f766e}.box{border:1px solid #cfe4e1;border-radius:12px;padding:24px}.row{display:flex;justify-content:space-between;border-bottom:1px solid #e2efed;padding:10px 0}.total{font-size:20px;font-weight:700;color:#075f5b}</style></head><body><div class="box"><h1>Comprovante de devolução de caução</h1><p>Declaro a devolução da caução referente à unidade <strong>' + escapeHtml(record.unitName || "") + '</strong>, ao(à) inquilino(a) <strong>' + escapeHtml(record.tenantName || "") + '</strong>.</p><div class="row"><span>Caução recebida</span><strong>' + money(record.depositAvailable) + '</strong></div><div class="row"><span>Valor utilizado na rescisão</span><strong>− ' + money(record.depositApplied) + '</strong></div><div class="row total"><span>Valor devolvido</span><strong>' + money(amount) + '</strong></div><p>Data da devolução: <strong>' + escapeHtml(formatTimelineDate(today)) + '</strong>.</p><p>Este comprovante registra exclusivamente a devolução do saldo de caução após a conferência da rescisão.</p><br><br><p>__________________________________<br>LOCADOR(A)</p><p>__________________________________<br>LOCATÁRIO(A)</p></div><script>window.onload=function(){setTimeout(function(){window.print()},250)}</script></body></html>';
        var popup = window.open("", "_blank");
        if (!popup) { notifyUser("Permita pop-ups para gerar o comprovante em PDF.", "error"); return; }
        popup.document.write(receipt); popup.document.close();
        document.getElementById("printDepositReturn").hidden = true;
    }

    function openKeyHandoverTerm() {
        if (!activeRescissionStatement) return;
        openKeyHandoverTermFor({ unitId: editingId, unitName: activeRescissionStatement.unitName, tenantName: activeRescissionStatement.tenantName, defaultDate: activeRescissionStatement.exitDate, record: activeRescissionStatement });
    }

    function openStandaloneKeyHandover() {
        if (!requireWorkspacePermission("manageContracts")) return;
        var unit = editingId ? state.units.find(function (item) { return item.id === editingId; }) : null;
        if (!unit) return;
        openKeyHandoverTermFor({ unitId: unit.id, unitName: unit.name, tenantName: unit.tenantName || "", defaultDate: localDateValue(new Date()), record: null });
    }

    function openKeyHandoverTermFor(context) {
        keyHandoverContext = context;
        var handover = context.record && context.record.keyHandover ? context.record.keyHandover : (context.handover || {});
        document.getElementById("keyHandoverLabel").textContent = (context.unitName || "Unidade") + (context.tenantName ? " · " + context.tenantName : "") + (context.record ? " · termo vinculado à rescisão" : " · termo independente de rescisão");
        document.getElementById("keyHandoverDate").value = handover.date || context.defaultDate || localDateValue(new Date());
        document.getElementById("keyHandoverKeys").value = handover.keys === undefined ? 1 : handover.keys;
        document.getElementById("keyHandoverWater").value = handover.water || "";
        document.getElementById("keyHandoverEnergy").value = handover.energy || "";
        document.getElementById("keyHandoverInspection").value = handover.inspection || "pendente";
        document.getElementById("keyHandoverNotes").value = handover.notes || "";
        var handoverStatus = document.getElementById("keyHandoverStatus");
        handoverStatus.textContent = "";
        handoverStatus.dataset.tone = "";
        ModalManager.open(keyHandoverModal);
    }

    function printKeyHandoverTerm() {
        if (!keyHandoverContext) return;
        var handoverStatus = document.getElementById("keyHandoverStatus");
        var date = document.getElementById("keyHandoverDate").value;
        if (!isValidDateValue(date)) { handoverStatus.textContent = "Informe a data de entrega das chaves."; handoverStatus.dataset.tone = "error"; return; }
        var handover = {
            date: date, keys: Math.max(0, Number(document.getElementById("keyHandoverKeys").value) || 0),
            water: document.getElementById("keyHandoverWater").value.trim(), energy: document.getElementById("keyHandoverEnergy").value.trim(),
            inspection: document.getElementById("keyHandoverInspection").value, notes: document.getElementById("keyHandoverNotes").value.trim()
        };
        if (keyHandoverContext.record) keyHandoverContext.record.keyHandover = handover;
        if (keyHandoverContext.unitId) {
            var unit = state.units.find(function (item) { return item.id === keyHandoverContext.unitId; });
            var record = unit && keyHandoverContext.record && (unit.rescissionCalculations || []).find(function (item) { return item.id === keyHandoverContext.record.id; });
            if (record) record.keyHandover = handover;
            if (unit && !keyHandoverContext.record && !keyHandoverContext.saved) {
                unit.keyHandovers = Array.isArray(unit.keyHandovers) ? unit.keyHandovers : [];
                unit.keyHandovers.unshift({ id: "handover-" + Date.now().toString(36), createdAt: new Date().toISOString(), tenantName: keyHandoverContext.tenantName || "", date: handover.date, keys: handover.keys, water: handover.water, energy: handover.energy, inspection: handover.inspection, notes: handover.notes });
                unit.keyHandovers = unit.keyHandovers.slice(0, 20);
                keyHandoverContext.saved = true;
            }
            saveState();
        }
        var inspection = handover.inspection === "concluida" ? "concluída" : "pendente";
        var term = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Termo de entrega de chaves</title><style>body{font:16px Arial;color:#223331;max-width:760px;margin:48px auto;line-height:1.55}h1{color:#0f766e}.row{border-bottom:1px solid #d7e8e5;padding:10px 0;display:flex;justify-content:space-between}.sign{margin-top:90px;display:flex;justify-content:space-between;gap:60px}.sign div{border-top:1px solid #567;padding-top:8px;text-align:center;flex:1}</style></head><body><h1>Termo de entrega de chaves</h1><p>Unidade: <strong>' + escapeHtml(keyHandoverContext.unitName || "") + '</strong><br>Locatário(a): <strong>' + escapeHtml(keyHandoverContext.tenantName || "") + '</strong></p><p>Na data de <strong>' + escapeHtml(formatTimelineDate(handover.date)) + '</strong>, o(a) locatário(a) declara entregar a posse do imóvel e as chaves abaixo descritas, ficando a vistoria final registrada como ' + inspection + '.</p><div class="row"><span>Quantidade de chaves</span><strong>' + handover.keys + '</strong></div><div class="row"><span>Leitura de água</span><strong>' + escapeHtml(handover.water || "Não informada") + '</strong></div><div class="row"><span>Leitura de energia</span><strong>' + escapeHtml(handover.energy || "Não informada") + '</strong></div><div class="row"><span>Observações</span><strong>' + escapeHtml(handover.notes || "Nenhuma") + '</strong></div><p>Este termo não substitui a vistoria final nem afasta responsabilidades apuradas conforme o contrato e a legislação aplicável.</p><div class="sign"><div>LOCADOR(A)</div><div>LOCATÁRIO(A)</div></div><script>window.onload=function(){setTimeout(function(){window.print()},250)}</script></body></html>';
        var popup = window.open("", "_blank");
        if (!popup) { handoverStatus.textContent = "Permita pop-ups para gerar o termo em PDF."; handoverStatus.dataset.tone = "error"; return; }
        popup.document.write(term); popup.document.close();
        handoverStatus.textContent = "Termo salvo e aberto para impressão ou PDF.";
        handoverStatus.dataset.tone = "success";
    }

    function endContractWithRescissionNow() {
        if (!activeRescissionStatement) return;
        var unit = editingId ? state.units.find(function (item) { return item.id === editingId; }) : null;
        if (!unit || !unit.tenantName) return;
        var utilityWarnings = exitUtilitiesPending(unit, activeRescissionStatement);
        var confirmation = "Encerrar o contrato e registrar esta rescisão com saída em " + formatTimelineDate(activeRescissionStatement.exitDate) + "?";
        if (utilityWarnings.length) confirmation += "\n\nAinda há pendências para conferência:\n- " + utilityWarnings.join("\n- ") + "\n\nDeseja encerrar mesmo assim?";
        if (!window.confirm(confirmation)) return;
        createVersionedBackup("Encerramento com multa rescisória", unit.name);
        recordOperation("Contrato encerrado com multa rescisória", unit.name + " · " + money(activeRescissionStatement.total));
        activeRescissionStatement.status = "encerrado";
        if (!archiveCurrentContract(activeRescissionStatement)) return;
        ModalManager.close(rescissionStatementModal);
        ModalManager.close(rescissionModal);
        notifyUser("Contrato encerrado e demonstrativo de rescisão preservado.", "success");
    }

    archiveContract.removeEventListener("click", archiveCurrentContract);
    archiveContract.removeEventListener("click", endCurrentContractOnly);
    archiveContract.addEventListener("click", endCurrentContractOnly);
    openRescissionCalculator.addEventListener("click", openRescissionCalculatorNow);
    document.getElementById("openStandaloneKeyHandover").addEventListener("click", openStandaloneKeyHandover);
    [rescissionStartDate, rescissionEndDate, rescissionExitDate, rescissionFineMonths, rescissionAdditionalRent, rescissionDepositApplied, rescissionEntryAmount, rescissionInstallmentCount, rescissionInstallmentFirstDue].forEach(function (input) { input.addEventListener("input", renderRescissionCalculation); });
    addRescissionExtra.addEventListener("click", function () { addRescissionExtraRow(); renderRescissionCalculation(); });
    document.getElementById("closeRescission").addEventListener("click", function () { ModalManager.close(rescissionModal); });
    document.getElementById("saveRescission").addEventListener("click", saveRescissionCalculation);
    viewSavedRescission.addEventListener("click", recoverLatestRescission);
    document.getElementById("closeRescissionStatement").addEventListener("click", function () { ModalManager.close(rescissionStatementModal); });
    document.getElementById("closeRescissionStatementTop").addEventListener("click", function () { ModalManager.close(rescissionStatementModal); });
    document.getElementById("shareRescissionStatement").addEventListener("click", shareRescissionStatement);
    document.getElementById("printRescissionStatement").addEventListener("click", printRescissionStatement);
    document.getElementById("printDepositReturn").addEventListener("click", printDepositReturnReceipt);
    document.getElementById("openKeyHandoverTerm").addEventListener("click", openKeyHandoverTerm);
    document.getElementById("closeKeyHandover").addEventListener("click", function () { ModalManager.close(keyHandoverModal); });
    document.getElementById("printKeyHandover").addEventListener("click", printKeyHandoverTerm);
    document.getElementById("endContractWithRescission").addEventListener("click", endContractWithRescissionNow);
    document.getElementById("startNewContract").addEventListener("click", prepareNewContractForm);
    document.getElementById("closeContractInstallments").addEventListener("click", function () { ModalManager.close(contractInstallmentsModal); });
    document.getElementById("closeContractInstallmentsTop").addEventListener("click", function () { ModalManager.close(contractInstallmentsModal); });
    document.getElementById("paymentAdjustFine").addEventListener("input", updatePaymentAdjustTotal);
    document.getElementById("paymentAdjustDiscount").addEventListener("input", updatePaymentAdjustTotal);
    document.getElementById("createBackupNow").addEventListener("click", function () {
        createVersionedBackup("Backup manual", "");
        recordOperation("Backup manual criado", "");
        saveState(); renderBackupHistory();
    });



    /* Integrações de interface da auditoria. */
    function endCurrentContractOnly() {
        endCurrentContractOnlyNow();
    }

    function deleteUnit() {
        requireSensitiveAccess("excluir esta unidade", deleteUnitNow);
    }

    document.getElementById("cancelPaymentAdjust").addEventListener("click", function () {
        historicPaymentAdjustContext = null;
    });
    document.getElementById("settingsButton").addEventListener("click", function () {
        setTimeout(renderBackupHistory, 0);
    });

    /* Sincronização granular por workspace. */
    var cloudGranularUnsubscribes = [];
    var cloudGranularReloadTimer = null;
    var cloudGranularBaseline = null;
    var cloudFinancialMigrationNeeded = false;

    function granularMetaRef() {
        var workspace = firebaseUser && cloudWorkspaceId ? workspaceRef(cloudWorkspaceId) : null;
        return workspace ? workspace.collection("meta").doc("app") : null;
    }
    function granularUnitsRef() {
        var workspace = firebaseUser && cloudWorkspaceId ? workspaceRef(cloudWorkspaceId) : null;
        return workspace ? workspace.collection("units") : null;
    }
    function granularExpensesRef() {
        var workspace = firebaseUser && cloudWorkspaceId ? workspaceRef(cloudWorkspaceId) : null;
        return workspace ? workspace.collection("expenses") : null;
    }
    function granularEnergyAllocationsRef() {
        var workspace = firebaseUser && cloudWorkspaceId ? workspaceRef(cloudWorkspaceId) : null;
        return workspace ? workspace.collection("energyAllocations") : null;
    }
    function granularWaterAllocationsRef() {
        var workspace = firebaseUser && cloudWorkspaceId ? workspaceRef(cloudWorkspaceId) : null;
        return workspace ? workspace.collection("waterAllocations") : null;
    }
    function granularPaymentsRef() {
        var workspace = firebaseUser && cloudWorkspaceId ? workspaceRef(cloudWorkspaceId) : null;
        return workspace ? workspace.collection("payments") : null;
    }
    function granularChargesRef() {
        var workspace = firebaseUser && cloudWorkspaceId ? workspaceRef(cloudWorkspaceId) : null;
        return workspace ? workspace.collection("charges") : null;
    }
    function granularClone(value) { return JSON.parse(JSON.stringify(value)); }
    function stableContractId(contract, index) {
        if (contract && typeof contract.id === "string" && contract.id && contract.id.indexOf("/") < 0) return contract.id;
        var source = String((contract && contract.tenantName) || "") + "|" +
            String((contract && (contract.startDate || contract.startYm)) || "") + "|" +
            String((contract && (contract.endDate || contract.endYm)) || "") + "|" + index;
        var hash = 0;
        for (var i = 0; i < source.length; i++) hash = ((hash << 5) - hash + source.charCodeAt(i)) | 0;
        return "legacy-" + index + "-" + Math.abs(hash).toString(36);
    }
    function granularSnapshot(value) {
        var copy = granularClone(normalizeState(value));
        var snapshot = { meta: granularClone(copy), units: {}, expenses: {}, energyAllocations: {}, waterAllocations: {}, contracts: {}, payments: {}, charges: {} };
        delete snapshot.meta.units; delete snapshot.meta.expenses; delete snapshot.meta.energyAllocations; delete snapshot.meta.waterAllocations;
        (copy.units || []).forEach(function (unit) {
            if (!unit || typeof unit.id !== "string" || !unit.id) return;
            var unitCopy = granularClone(unit), history = Array.isArray(unitCopy.contractHistory) ? unitCopy.contractHistory : [];
            snapshot.payments[unit.id] = {
                status: granularClone(unitCopy.status || {}),
                paidLate: granularClone(unitCopy.paidLate || {}),
                lateLedger: granularClone(unitCopy.lateLedger || {}),
                lateContractIds: granularClone(unitCopy.lateContractIds || {}),
                paymentHistory: granularClone(unitCopy.paymentHistory || {})
            };
            snapshot.charges[unit.id] = { chargeLog: granularClone(unitCopy.chargeLog || []) };
            delete unitCopy.contractHistory;
            delete unitCopy.status;
            delete unitCopy.paidLate;
            delete unitCopy.lateLedger;
            delete unitCopy.lateContractIds;
            delete unitCopy.paymentHistory;
            delete unitCopy.chargeLog;
            snapshot.units[unit.id] = unitCopy;
            history.forEach(function (contract, index) {
                var data = granularClone(contract), id = stableContractId(data, index);
                data.id = id; data.order = index;
                snapshot.contracts[unit.id + "::" + id] = { unitId: unit.id, id: id, data: data };
            });
        });
        (copy.expenses || []).forEach(function (expense) {
            if (expense && typeof expense.id === "string" && expense.id) snapshot.expenses[expense.id] = granularClone(expense);
        });
        (copy.energyAllocations || []).forEach(function (allocation) {
            if (allocation && typeof allocation.id === "string" && allocation.id) snapshot.energyAllocations[allocation.id] = granularClone(allocation);
        });
        (copy.waterAllocations || []).forEach(function (allocation) {
            if (allocation && typeof allocation.id === "string" && allocation.id) snapshot.waterAllocations[allocation.id] = granularClone(allocation);
        });
        return snapshot;
    }
    function granularEqual(left, right) {
        return JSON.stringify(sortObject(left)) === JSON.stringify(sortObject(right));
    }

    function granularWriteOperations(current, force) {
        var baseline = cloudGranularBaseline || { meta: null, units: {}, expenses: {}, energyAllocations: {}, waterAllocations: {}, contracts: {}, payments: {}, charges: {} };
        var operations = [];
        if (force || !granularEqual(current.meta, baseline.meta || {})) {
            operations.push({ type: "set", ref: granularMetaRef(), data: { payload: current.meta, updatedAt: Date.now(), schemaVersion: 4 } });
        }
        var roots = {
            units: granularUnitsRef,
            expenses: granularExpensesRef,
            energyAllocations: granularEnergyAllocationsRef,
            waterAllocations: granularWaterAllocationsRef,
            payments: granularPaymentsRef,
            charges: granularChargesRef
        };
        ["units", "expenses", "energyAllocations", "waterAllocations", "payments", "charges"].forEach(function (kind) {
            Object.keys(current[kind] || {}).forEach(function (id) {
                if (force || !granularEqual(current[kind][id], (baseline[kind] || {})[id])) {
                    operations.push({ type: "set", ref: roots[kind]().doc(id), data: current[kind][id] });
                }
            });
            Object.keys(baseline[kind] || {}).forEach(function (id) {
                if (!current[kind][id]) operations.push({ type: "delete", ref: roots[kind]().doc(id) });
            });
        });
        Object.keys(current.contracts).forEach(function (key) {
            var contract = current.contracts[key];
            if (force || !granularEqual(contract.data, (baseline.contracts || {})[key] && baseline.contracts[key].data)) {
                operations.push({ type: "set", ref: granularUnitsRef().doc(contract.unitId).collection("contracts").doc(contract.id), data: contract.data });
            }
        });
        Object.keys(baseline.contracts || {}).forEach(function (key) {
            if (!current.contracts[key]) {
                var contract = baseline.contracts[key];
                operations.push({ type: "delete", ref: granularUnitsRef().doc(contract.unitId).collection("contracts").doc(contract.id) });
            }
        });
        return operations;
    }
    function granularConflictError() {
        var error = new Error("Os dados foram alterados por outra pessoa.");
        error.code = "app/cloud-conflict";
        return error;
    }

    function verifyGranularWriteBase(current, force) {
        if (force) return Promise.resolve();
        var baseline = cloudGranularBaseline || { meta: null, units: {}, expenses: {}, energyAllocations: {}, waterAllocations: {}, contracts: {}, payments: {}, charges: {} };
        var checks = [];

        function check(ref, expected, read) {
            if (!ref) return;
            checks.push(ref.get().then(function (snapshot) {
                var remote = snapshot.exists ? read(snapshot.data() || {}) : null;
                if (!granularEqual(remote, expected || null)) throw granularConflictError();
            }));
        }

        if (!granularEqual(current.meta, baseline.meta || {})) {
            check(granularMetaRef(), baseline.meta || null, function (data) {
                // Documentos antigos podem não conter campos adicionados por versões novas.
                // Normalize antes de comparar para não tratar migração de esquema como conflito.
                return data.payload ? granularSnapshot(data.payload).meta : null;
            });
        }
        var roots = {
            units: granularUnitsRef,
            expenses: granularExpensesRef,
            energyAllocations: granularEnergyAllocationsRef,
            waterAllocations: granularWaterAllocationsRef,
            payments: granularPaymentsRef,
            charges: granularChargesRef
        };
        ["units", "expenses", "energyAllocations", "waterAllocations", "payments", "charges"].forEach(function (kind) {
            var ids = {};
            Object.keys(current[kind] || {}).forEach(function (id) { ids[id] = true; });
            Object.keys(baseline[kind] || {}).forEach(function (id) { ids[id] = true; });
            Object.keys(ids).forEach(function (id) {
                var now = current[kind][id] || null;
                var before = (baseline[kind] || {})[id] || null;
                if (!granularEqual(now, before)) {
                    check(roots[kind]().doc(id), before, function (data) {
                        if (kind === "units") {
                            // A leitura remota pode omitir campos opcionais antigos.
                            // Compare a mesma representação normalizada usada na base,
                            // para que uma simples edição de contrato não vire conflito.
                            var normalizedUnit = normalizeState({
                                empreendimentos: granularClone(state.empreendimentos),
                                units: [Object.assign({}, granularClone(data), { id: id })]
                            });
                            return normalizedUnit.units[0] || null;
                        }
                        if (kind !== "energyAllocations" && kind !== "waterAllocations") return data;
                        // Rateios de versões anteriores não possuem os campos de baixa.
                        // Normalize o documento remoto antes de validar a concorrência.
                        var normalized = normalizeState({
                            empreendimentos: granularClone(state.empreendimentos),
                            energyAllocations: kind === "energyAllocations" ? [Object.assign({}, granularClone(data), { id: id })] : [],
                            waterAllocations: kind === "waterAllocations" ? [Object.assign({}, granularClone(data), { id: id })] : []
                        });
                        return kind === "energyAllocations" ? (normalized.energyAllocations[0] || null) : (normalized.waterAllocations[0] || null);
                    });
                }
            });
        });
        var contractKeys = {};
        Object.keys(current.contracts || {}).forEach(function (key) { contractKeys[key] = true; });
        Object.keys(baseline.contracts || {}).forEach(function (key) { contractKeys[key] = true; });
        Object.keys(contractKeys).forEach(function (key) {
            var now = current.contracts[key] ? current.contracts[key].data : null;
            var before = baseline.contracts[key] ? baseline.contracts[key].data : null;
            if (!granularEqual(now, before)) {
                var source = current.contracts[key] || baseline.contracts[key];
                check(granularUnitsRef().doc(source.unitId).collection("contracts").doc(source.id), before, function (data) {
                    // "order" faz parte do documento gravado e da base local.
                    // Removê-lo somente do remoto fazia toda alteração de contrato
                    // parecer concorrente, mesmo sem outra edição.
                    return granularClone(data);
                });
            }
        });
        return Promise.all(checks);
    }

    function commitGranularOperations(operations) {
        if (!operations.length) return Promise.resolve();
        var index = 0;
        function nextBatch() {
            if (index >= operations.length) return Promise.resolve();
            var batch = firebaseDb.batch();
            operations.slice(index, index + 400).forEach(function (operation) {
                if (operation.type === "delete") batch.delete(operation.ref); else batch.set(operation.ref, operation.data);
            });
            index += 400;
            return batch.commit().then(nextBatch);
        }
        return nextBatch();
    }
    function writeGranularState(force) {
        if (!firebaseDb || !firebaseUser || !cloudWorkspaceId) return Promise.resolve();
        var current = granularSnapshot(state);
        return verifyGranularWriteBase(current, !!force)
            .then(function () { return commitGranularOperations(granularWriteOperations(current, !!force)); })
            .then(function () { cloudGranularBaseline = current; });
    }

    function mergeChangedPaymentKeys(remoteMap, localMap, baseMap) {
        var merged = granularClone(remoteMap || {});
        var keys = {};
        Object.keys(localMap || {}).forEach(function (key) { keys[key] = true; });
        Object.keys(baseMap || {}).forEach(function (key) { keys[key] = true; });
        Object.keys(keys).forEach(function (key) {
            var localValue = (localMap || {})[key];
            var baseValue = (baseMap || {})[key];
            if (granularEqual(localValue === undefined ? null : localValue, baseValue === undefined ? null : baseValue)) return;
            if (localValue === undefined) delete merged[key];
            else merged[key] = granularClone(localValue);
        });
        return merged;
    }

    // Em uma baixa, o que importa é a competência alterada. Ao receber uma
    // versão nova da nuvem, reaplicamos apenas as chaves financeiras que este
    // aparelho mudou desde a última base conhecida, sem sobrescrever contratos,
    // gastos ou alterações feitas em outro aparelho.
    function mergeCriticalPaymentChange(remoteValue, localValue) {
        var remote = normalizeState(granularClone(remoteValue || {}));
        var localSnapshot = granularSnapshot(localValue || state);
        var base = cloudGranularBaseline || { payments: {} };
        var financialFields = ["status", "paidLate", "lateLedger", "lateContractIds", "paymentHistory"];
        (remote.units || []).forEach(function (remoteUnit) {
            var localPayment = localSnapshot.payments[remoteUnit.id];
            var basePayment = (base.payments || {})[remoteUnit.id] || {};
            if (!localPayment) return;
            financialFields.forEach(function (field) {
                remoteUnit[field] = mergeChangedPaymentKeys(
                    remoteUnit[field] || {},
                    localPayment[field] || {},
                    basePayment[field] || {}
                );
            });
        });
        remote.lastUpdatedAt = Date.now();
        return normalizeState(remote);
    }

    function mergeChangedObjectFields(remoteObject, localObject, baseObject) {
        var merged = granularClone(remoteObject || {}), keys = {};
        Object.keys(localObject || {}).forEach(function (key) { keys[key] = true; });
        Object.keys(baseObject || {}).forEach(function (key) { keys[key] = true; });
        Object.keys(keys).forEach(function (key) {
            if (key === "id") return;
            var localValue = (localObject || {})[key];
            var baseValue = (baseObject || {})[key];
            if (granularEqual(localValue === undefined ? null : localValue, baseValue === undefined ? null : baseValue)) return;
            if (localValue === undefined) delete merged[key];
            else merged[key] = granularClone(localValue);
        });
        return merged;
    }

    // O encerramento altera o cadastro da unidade, o histórico do contrato e
    // possíveis parcelas em atraso. Em caso de versão remota mais recente,
    // reaplica somente esses campos que mudaram neste aparelho.
    function mergeCriticalContractChange(remoteValue, localValue) {
        var remote = normalizeState(granularClone(remoteValue || {}));
        var localSnapshot = granularSnapshot(localValue || state);
        var base = cloudGranularBaseline || { units: {}, contracts: {}, payments: {} };
        var paymentFields = ["status", "paidLate", "lateLedger", "lateContractIds", "paymentHistory"];
        (remote.units || []).forEach(function (remoteUnit) {
            var localUnit = localSnapshot.units[remoteUnit.id];
            var baseUnit = (base.units || {})[remoteUnit.id] || {};
            if (localUnit) {
                var mergedUnit = mergeChangedObjectFields(remoteUnit, localUnit, baseUnit);
                Object.keys(mergedUnit).forEach(function (key) { if (key !== "contractHistory") remoteUnit[key] = mergedUnit[key]; });
            }
            var localPayment = localSnapshot.payments[remoteUnit.id];
            var basePayment = (base.payments || {})[remoteUnit.id] || {};
            if (localPayment) paymentFields.forEach(function (field) {
                remoteUnit[field] = mergeChangedPaymentKeys(remoteUnit[field] || {}, localPayment[field] || {}, basePayment[field] || {});
            });
        });
        Object.keys(localSnapshot.contracts || {}).forEach(function (key) {
            var localContract = localSnapshot.contracts[key];
            var baseContract = (base.contracts || {})[key];
            if (baseContract && granularEqual(localContract.data, baseContract.data)) return;
            var unit = (remote.units || []).find(function (item) { return item.id === localContract.unitId; });
            if (!unit) return;
            unit.contractHistory = Array.isArray(unit.contractHistory) ? unit.contractHistory : [];
            var index = unit.contractHistory.findIndex(function (item) { return item && item.id === localContract.id; });
            var data = granularClone(localContract.data); delete data.order;
            if (index >= 0) unit.contractHistory[index] = data; else unit.contractHistory.push(data);
        });
        remote.lastUpdatedAt = Date.now();
        return normalizeState(remote);
    }

    function recoverCriticalPaymentConflict() {
        var localBeforeRecovery = granularClone(state);
        return readGranularState().then(function (remote) {
            if (!remote) throw granularConflictError();
            state = mergeCriticalPaymentChange(remote, localBeforeRecovery);
            expenseCategories = state.expenseCategories;
            cloudGranularBaseline = granularSnapshot(remote);
            writeLocalStateSnapshot(state);
            render();
            setSyncStatus("Mesclando pagamento com a nuvem…");
            return writeGranularState(false);
        }).then(function () {
            cloudCriticalPaymentPending = false;
            cloudHasPendingWrite = false;
            cloudPendingRemote = null;
            cloudReconcile.hidden = true;
            cloudBanner.hidden = true;
            setCloudStatus("Conta conectada. Sincronização automática ativa.");
            setSyncStatus("Pagamento sincronizado");
            showSaveFeedback("Pagamento salvo e sincronizado.", "success");
        });
    }

    function recoverCriticalContractConflict() {
        var localBeforeRecovery = granularClone(state);
        return readGranularState().then(function (remote) {
            if (!remote) throw granularConflictError();
            state = mergeCriticalContractChange(remote, localBeforeRecovery);
            expenseCategories = state.expenseCategories;
            cloudGranularBaseline = granularSnapshot(remote);
            writeLocalStateSnapshot(state);
            render();
            setSyncStatus("Mesclando encerramento com a nuvem…");
            return writeGranularState(false);
        }).then(function () {
            cloudCriticalContractPending = false;
            cloudHasPendingWrite = false;
            cloudPendingRemote = null;
            cloudReconcile.hidden = true;
            cloudBanner.hidden = true;
            setCloudStatus("Conta conectada. Sincronização automática ativa.");
            setSyncStatus("Encerramento sincronizado");
            showSaveFeedback("Contrato encerrado e sincronizado.", "success");
        });
    }

    function readGranularState() {
        cloudFinancialMigrationNeeded = false;
        var meta = granularMetaRef(), units = granularUnitsRef(), expenses = granularExpensesRef();
        var energyAllocations = granularEnergyAllocationsRef(), waterAllocations = granularWaterAllocationsRef();
        var payments = granularPaymentsRef(), charges = granularChargesRef();
        if (!meta || !units || !expenses || !energyAllocations || !waterAllocations || !payments || !charges) return Promise.resolve(null);
        return Promise.all([meta.get(), units.get(), expenses.get(), payments.get(), charges.get(), energyAllocations.get(), waterAllocations.get()]).then(function (results) {
            var metaSnapshot = results[0], unitsSnapshot = results[1], expensesSnapshot = results[2];
            var paymentsSnapshot = results[3], chargesSnapshot = results[4], energySnapshot = results[5], waterSnapshot = results[6];
            if (!metaSnapshot.exists || !(metaSnapshot.data() || {}).payload) return null;
            var base = granularClone((metaSnapshot.data() || {}).payload);
            var legacyEnergyAllocations = Array.isArray(base.energyAllocations) ? base.energyAllocations : [];
            var legacyWaterAllocations = Array.isArray(base.waterAllocations) ? base.waterAllocations : [];
            base.units = []; base.expenses = []; base.energyAllocations = []; base.waterAllocations = [];
            var unitsById = {};
            unitsSnapshot.forEach(function (item) {
                var raw = item.data() || {};
                if (raw.status || raw.paidLate || raw.lateLedger || raw.lateContractIds || raw.paymentHistory || raw.chargeLog) {
                    cloudFinancialMigrationNeeded = true;
                }
                var unit = granularClone(raw); unit.id = unit.id || item.id;
                base.units.push(unit); unitsById[unit.id] = unit;
            });
            paymentsSnapshot.forEach(function (item) {
                var unit = unitsById[item.id];
                if (!unit) return;
                var data = item.data() || {};
                unit.status = granularClone(data.status || {});
                unit.paidLate = granularClone(data.paidLate || {});
                unit.lateLedger = granularClone(data.lateLedger || {});
                unit.lateContractIds = granularClone(data.lateContractIds || {});
                unit.paymentHistory = granularClone(data.paymentHistory || {});
            });
            chargesSnapshot.forEach(function (item) {
                var unit = unitsById[item.id];
                if (unit) unit.chargeLog = granularClone((item.data() || {}).chargeLog || []);
            });
            expensesSnapshot.forEach(function (item) {
                var expense = granularClone(item.data() || {}); expense.id = expense.id || item.id; base.expenses.push(expense);
            });
            var energyIds = {};
            energySnapshot.forEach(function (item) {
                var allocation = granularClone(item.data() || {});
                allocation.id = allocation.id || item.id;
                energyIds[allocation.id] = true;
                base.energyAllocations.push(allocation);
            });
            legacyEnergyAllocations.forEach(function (allocation) {
                if (!allocation || energyIds[allocation.id]) return;
                base.energyAllocations.push(granularClone(allocation));
            });
            var waterIds = {};
            waterSnapshot.forEach(function (item) {
                var allocation = granularClone(item.data() || {});
                allocation.id = allocation.id || item.id;
                waterIds[allocation.id] = true;
                base.waterAllocations.push(allocation);
            });
            legacyWaterAllocations.forEach(function (allocation) {
                if (!allocation || waterIds[allocation.id]) return;
                base.waterAllocations.push(granularClone(allocation));
            });
            if (legacyEnergyAllocations.length || legacyWaterAllocations.length) cloudFinancialMigrationNeeded = true;
            return Promise.all(base.units.map(function (unit) {
                return units.doc(unit.id).collection("contracts").get().then(function (contracts) {
                    unit.contractHistory = [];
                    contracts.forEach(function (item) {
                        var contract = granularClone(item.data() || {});
                        contract.id = contract.id || item.id; unit.contractHistory.push(contract);
                    });
                    unit.contractHistory.sort(function (a, b) { return Number(a.order) - Number(b.order); });
                    unit.contractHistory.forEach(function (contract) { delete contract.order; });
                });
            })).then(function () { return normalizeState(base); });
        });
    }
    function applyRemoteState(payload) {
        cloudApplyingRemote = true;
        state = normalizeState(payload); expenseCategories = state.expenseCategories;
        writeLocalStateSnapshot(state);
        cloudGranularBaseline = granularSnapshot(state);
        renderEmpreendimentoFilter(); render();
        cloudApplyingRemote = false;
    }

    function migrateSeparatedFinancialDataIfNeeded() {
        if (!cloudFinancialMigrationNeeded) return Promise.resolve();
        cloudFinancialMigrationNeeded = false;
        return writeGranularState(true);
    }
    function migrateLegacyCloudState() {
        return granularMetaRef().get().then(function (meta) {
            if (meta.exists) return false;
            return cloudDocRef().get().then(function (legacySnapshot) {
                var legacy = legacySnapshot.exists ? legacySnapshot.data() || {} : {};
                if (!legacy.payload) return writeGranularState(true).then(function () { return true; });
                var previous = state; state = normalizeState(legacy.payload);
                return writeGranularState(true).then(function () { state = previous; return true; });
            });
        });
    }

    function clearGranularSubscriptions() {
        cloudGranularUnsubscribes.forEach(function (unsubscribe) { unsubscribe(); });
        cloudGranularUnsubscribes = []; clearTimeout(cloudGranularReloadTimer);
    }
    function reloadGranularState() {
        if (cloudHasPendingWrite) return;
        readGranularState().then(function (remote) {
            if (!remote || cloudHasPendingWrite) return;
            if (!cloudStatesEqual(state, remote)) applyRemoteState(remote);
            setSyncStatus(navigator.onLine ? "Sincronizado" : "Offline — alterações salvas localmente");
        }).catch(function (error) { setCloudError(cloudErrorMessage(error)); });
    }
    function subscribeCloud() {
        if (firebaseUnsubscribe) { firebaseUnsubscribe(); firebaseUnsubscribe = null; }
        clearGranularSubscriptions();
        if (!firebaseUser || !cloudWorkspaceId) return;
        function scheduleReload() {
            clearTimeout(cloudGranularReloadTimer);
            cloudGranularReloadTimer = setTimeout(reloadGranularState, 180);
        }
        [granularMetaRef(), granularUnitsRef(), granularExpensesRef(), granularEnergyAllocationsRef(), granularWaterAllocationsRef(), granularPaymentsRef(), granularChargesRef()].forEach(function (ref) {
            cloudGranularUnsubscribes.push(ref.onSnapshot(scheduleReload, function (error) { setCloudError(cloudErrorMessage(error)); }));
        });
    }
    function reconcileCloud() {
        if (!firebaseUser || !cloudWorkspaceId) return;
        updateConnectionStatus();
        migrateLegacyCloudState().then(readGranularState).then(function (remote) {
            if (!remote) return writeGranularState(true).then(function () {
                cloudHasPendingWrite = false; subscribeCloud(); setSyncStatus("Sincronizado");
            });
            if (cloudStatesEqual(state, remote)) {
                applyRemoteState(remote);
                return migrateSeparatedFinancialDataIfNeeded().then(function () {
                    finishCloudReconciliation(); updateConnectionStatus();
                });
            }

            // Rateios são registros históricos independentes. Quando todo o restante
            // é igual, mescla os dois lados automaticamente para recuperar lançamentos
            // antigos que ainda existiam apenas neste aparelho.
            var localWithoutUtilities = granularClone(state);
            var remoteWithoutUtilities = granularClone(remote);
            localWithoutUtilities.energyAllocations = [];
            localWithoutUtilities.waterAllocations = [];
            remoteWithoutUtilities.energyAllocations = [];
            remoteWithoutUtilities.waterAllocations = [];
            if (cloudStatesEqual(localWithoutUtilities, remoteWithoutUtilities)) {
                function mergeAllocations(remoteItems, localItems) {
                    var merged = (remoteItems || []).map(granularClone), ids = {};
                    merged.forEach(function (item) { if (item && item.id) ids[item.id] = true; });
                    (localItems || []).forEach(function (item) {
                        if (!item || !item.id || ids[item.id]) return;
                        ids[item.id] = true;
                        merged.push(granularClone(item));
                    });
                    return merged;
                }
                var remoteEnergy = Array.isArray(remote.energyAllocations) ? remote.energyAllocations : [];
                var remoteWater = Array.isArray(remote.waterAllocations) ? remote.waterAllocations : [];
                var mergedEnergy = mergeAllocations(remoteEnergy, state.energyAllocations);
                var mergedWater = mergeAllocations(remoteWater, state.waterAllocations);
                var needsUtilityUpload = mergedEnergy.length !== remoteEnergy.length || mergedWater.length !== remoteWater.length;
                var needsLegacyMigration = cloudFinancialMigrationNeeded;
                applyRemoteState(remote);
                state.energyAllocations = normalizeState({
                    empreendimentos: state.empreendimentos,
                    energyAllocations: mergedEnergy
                }).energyAllocations;
                state.waterAllocations = normalizeState({
                    empreendimentos: state.empreendimentos,
                    waterAllocations: mergedWater
                }).waterAllocations;
                writeLocalStateSnapshot(state);
                render();
                return migrateSeparatedFinancialDataIfNeeded().then(function () {
                    finishCloudReconciliation();
                    if (needsUtilityUpload && !needsLegacyMigration) scheduleCloudWrite();
                    else setSyncStatus("Sincronizado");
                    updateConnectionStatus();
                });
            }
            if (state.units.length === 0 && state.expenses.length === 0) {
                applyRemoteState(remote);
                return migrateSeparatedFinancialDataIfNeeded().then(function () {
                    finishCloudReconciliation(); updateConnectionStatus();
                });
            }
            cloudPendingRemote = remote;
            // O conflito pede uma decisão de sincronização, mas não deve deixar
            // o conteúdo principal vazio enquanto a pessoa compara as versões.
            render();
            setCloudReconcilePrompt(remote);
            setSyncStatus("Aguardando escolha");
        }).catch(function (error) {
            setCloudError(cloudErrorMessage(error)); setSyncStatus("Não sincronizado — salvo localmente");
        });
    }
    function writeCloudState() {
        if (!cloudHasPendingWrite || cloudWriteInFlight) return;
        if (!navigator.onLine) { setSyncStatus("Offline — alterações salvas localmente"); return; }
        var revision = cloudWriteRevision;
        cloudWriteInFlight = true; cloudWriteQueued = false;
        writeGranularState(false).then(function () {
            cloudHasPendingWrite = revision < cloudWriteRevision;
            if (!cloudHasPendingWrite) {
                cloudCriticalPaymentPending = false;
                cloudCriticalContractPending = false;
            }
            cloudPendingRemote = null; cloudReconcile.hidden = true; cloudBanner.hidden = true;
            setCloudStatus("Conta conectada. Sincronização automática ativa.");
            setSyncStatus(cloudHasPendingWrite ? "Sincronizando..." : "Sincronizado");
        }).catch(function (error) {
            cloudHasPendingWrite = true;
            if (error && error.code === "app/cloud-conflict") {
                if (cloudCriticalPaymentPending) {
                    return recoverCriticalPaymentConflict().catch(function (recoveryError) {
                        cloudCriticalPaymentPending = false;
                        setCloudError(cloudErrorMessage(recoveryError));
                        setSyncStatus("Não sincronizado — pagamento salvo neste aparelho");
                    });
                }
                if (cloudCriticalContractPending) {
                    return recoverCriticalContractConflict().catch(function (recoveryError) {
                        cloudCriticalContractPending = false;
                        setCloudError(cloudErrorMessage(recoveryError));
                        setSyncStatus("Não sincronizado — contrato encerrado salvo neste aparelho");
                    });
                }
                return readGranularState().then(function (remote) {
                    if (remote) {
                        cloudPendingRemote = remote;
                        setCloudReconcilePrompt(remote);
                    }
                    setCloudError("Outra pessoa alterou estes dados antes da sincronização. Escolha qual versão deseja manter.");
                    setSyncStatus("Conflito de sincronização — escolha uma versão");
                });
            }
            setCloudError(cloudErrorMessage(error));
            setSyncStatus("Não sincronizado — salvo localmente");
        }).then(function () {
            cloudWriteInFlight = false;
            if (cloudWriteQueued || cloudWriteRevision > revision) {
                cloudWriteQueued = false; clearTimeout(cloudWriteTimer);
                cloudWriteTimer = setTimeout(writeCloudState, 0);
            }
        });
    }

    function flushWorkspaceState() {
        if (!cloudHasPendingWrite) return Promise.resolve();
        return writeGranularState(false).then(function () {
            cloudHasPendingWrite = false;
        });
    }

    function activateWorkspace(workspaceId) {
        if (!firebaseUser || !workspaceId) return Promise.resolve();
        if (!cloudWorkspaces.some(function (item) { return item.id === workspaceId; })) {
            return Promise.reject(new Error("Você não tem acesso a esta área de trabalho."));
        }
        return flushWorkspaceState().then(function () {
            clearGranularSubscriptions();
            cloudWorkspaceId = workspaceId;
            cloudUpdatedAt = 0;
            return updateWorkspaceRole();
        }).then(function () {
            return readGranularState();
        }).then(function (remote) {
            if (!remote) throw new Error("Esta área ainda não possui dados sincronizados.");
            applyRemoteState(remote);
            return migrateSeparatedFinancialDataIfNeeded().then(function () {
                saveWorkspaceSelection();
                subscribeCloud();
                setSyncStatus("Sincronizado");
                renderWorkspaceControls();
            });
        });
    }


    document.addEventListener("click", function (event) {
        var chargeButton = event.target.closest("[data-charge-unit]");
        if (chargeButton) {
            event.preventDefault();
            openChargeModal(chargeButton.dataset.chargeUnit);
        }
    });
    document.getElementById("openChargeModal").addEventListener("click", function () {
        if (editingId) openChargeModal(editingId);
    });
    document.getElementById("cancelCharge").addEventListener("click", function () {
        chargeModalUnitId = null;
        ModalManager.close(chargeModal);
    });
    document.getElementById("saveCharge").addEventListener("click", function () { saveChargeRecord(false); });
    document.getElementById("saveChargeAndOpenWhatsapp").addEventListener("click", function () { saveChargeRecord(true); });

    applySuggestedRentAdjustment.addEventListener("click", suggestAdjustment);

    // Rateio de energia: reproduz a regra da planilha, mantendo cada mês auditável.
    function energyRateModalElements() {
        return {
            modal: document.getElementById("energyRateModal"),
            reference: document.getElementById("energyRateReference"),
            enterprise: document.getElementById("energyRateEnterprise"),
            invoice: document.getElementById("energyRateInvoice"),
            dueDate: document.getElementById("energyRateDueDate"),
            billed: document.getElementById("energyRateBilledKwh"),
            readings: document.getElementById("energyRateReadings"),
            modeNotice: document.getElementById("energyRateModeNotice"),
            saveButton: document.getElementById("saveEnergyRate"),
            preview: document.getElementById("energyRatePreview"),
            alerts: document.getElementById("energyConsumptionAlerts"),
            billing: document.getElementById("energyBillingSummary"),
            comparison: document.getElementById("energyRateComparison"),
            historicalComparison: document.getElementById("energyHistoricalComparison"),
            history: document.getElementById("energyRateHistory")
        };
    }

    function energyRateCalculate() {
        var el = energyRateModalElements();
        var invoiceAmount = Math.max(0, moneyInputValue(el.invoice) || 0);
        var billedKwh = Math.max(0, Number(el.billed.value) || 0);
        var rows = Array.prototype.slice.call(el.readings.querySelectorAll("[data-energy-unit]")).map(function (input) {
            var previousControl = el.readings.querySelector('[data-energy-previous-unit="' + CSS.escape(input.dataset.energyUnit) + '"]');
            var previousValue = previousControl
                ? (previousControl.dataset.value !== undefined ? previousControl.dataset.value : previousControl.value)
                : "";
            return { unitId: input.dataset.energyUnit, unitName: input.dataset.energyName, tenantName: input.dataset.energyTenant, previousReading: previousValue, meterReading: input.value };
        });
        var result = EnergyCalculations.calculateAllocation(rows, invoiceAmount);
        result.billedKwh = billedKwh;
        result.difference = billedKwh ? billedKwh - result.totalKwh : null;
        return result;
    }

    function renderEnergyRate() {
        var el = energyRateModalElements(), calc = energyRateCalculate();
        calc.readings.forEach(function (row) {
            var card = el.readings.querySelector('[data-energy-card="' + CSS.escape(row.unitId) + '"]');
            var consumption = el.readings.querySelector('[data-energy-consumption="' + CSS.escape(row.unitId) + '"]');
            var currentInput = el.readings.querySelector('[data-energy-unit="' + CSS.escape(row.unitId) + '"]');
            var informed = !!(currentInput && String(currentInput.value).trim());
            var invalid = informed && calc.errors.some(function (error) { return error.unitId === row.unitId; });
            if (card) {
                card.classList.toggle("is-invalid", invalid);
                card.classList.toggle("is-empty", !informed);
            }
            var error = calc.errors.find(function (item) { return item.unitId === row.unitId; });
            if (consumption) consumption.textContent = !informed ? "Informe a leitura atual" : (error ? error.message : "Consumo: " + row.kwh.toFixed(2).replace(".", ",") + " kWh");
        });
        el.preview.innerHTML = '<div class="energy-metrics"><span><small>Consumo calculado</small><strong>' + calc.totalKwh.toFixed(2).replace(".", ",") + ' kWh</strong></span><span><small>Tarifa efetiva</small><strong>' + money(calc.rate) + '/kWh</strong></span><span class="' + (calc.difference !== null && Math.abs(calc.difference) > 5 ? "warning" : "") + '"><small>Diferença da fatura</small><strong>' + (calc.difference === null ? "—" : calc.difference.toFixed(2).replace(".", ",") + " kWh") + '</strong></span></div>' +
            '<div class="energy-results">' + calc.readings.map(function (row) { return '<div><span><strong>' + escapeHtml(row.unitName) + '</strong><small>' + escapeHtml(row.tenantName) + ' · ' + row.kwh.toFixed(2).replace(".", ",") + ' kWh</small></span><b>' + money(row.amount) + '</b></div>'; }).join("") + '</div><p class="energy-check">Valor distribuído proporcionalmente: ' + money(calc.distributedAmount) + '.</p>';

        var alerts = [];
        calc.readings.forEach(function (row) {
            if (!row.kwh) return;
            var history = (state.energyAllocations || []).filter(function (item) {
                return item.enterpriseId === el.enterprise.value && String(item.reference) < String(el.reference.value);
            }).map(function (item) {
                var oldReading = (item.readings || []).find(function (reading) { return reading.unitId === row.unitId; });
                return oldReading ? Number(oldReading.kwh) : 0;
            });
            var alert = EnergyCalculations.anomaly(history, row.kwh, 0.3);
            if (alert) alerts.push({ row: row, alert: alert });
        });
        el.alerts.innerHTML = alerts.length ? alerts.map(function (item) {
            var percent = Math.abs(item.alert.variation * 100).toFixed(0);
            var direction = item.alert.direction === "above" ? "acima" : "abaixo";
            return '<div class="energy-consumption-alert ' + item.alert.direction + '"><strong>' + escapeHtml(item.row.unitName) + '</strong><span>' + percent + '% ' + direction + ' da média histórica (' + item.alert.average.toFixed(2).replace(".", ",") + ' kWh).</span></div>';
        }).join("") : '<p class="energy-alert-empty">Nenhum consumo fora do padrão identificado.</p>';

        var ranked = calc.readings.slice().sort(function (left, right) { return right.kwh - left.kwh; });
        var maximum = ranked.length ? ranked[0].kwh : 0;
        el.comparison.innerHTML = calc.totalKwh
            ? '<div class="energy-comparison-summary"><span><small>Maior consumo</small><strong>' + escapeHtml(ranked[0].unitName) + '</strong></span><span><small>Média por unidade</small><strong>' + (calc.totalKwh / ranked.length).toFixed(2).replace(".", ",") + ' kWh</strong></span></div>' +
              '<div class="energy-ranking">' + ranked.map(function (row, index) {
                  var share = calc.totalKwh ? row.kwh / calc.totalKwh * 100 : 0;
                  var width = maximum ? row.kwh / maximum * 100 : 0;
                  return '<article class="' + (index === 0 ? 'is-highest' : '') + '"><span class="energy-rank">' + (index + 1) + 'º</span><div><div class="energy-rank-heading"><strong>' + escapeHtml(row.unitName) + '</strong><b>' + row.kwh.toFixed(2).replace(".", ",") + ' kWh · ' + share.toFixed(1).replace(".", ",") + '%</b></div><div class="energy-rank-bar"><i style="width:' + width.toFixed(2) + '%"></i></div><small>' + escapeHtml(row.tenantName || "Sem inquilino") + '</small></div></article>';
              }).join("") + '</div>'
            : '<p class="settings-note energy-comparison-empty">Informe as leituras para visualizar o comparativo.</p>';
    }

    function previousEnergyReading(unitId, reference, enterpriseId) {
        var previousAllocation = (state.energyAllocations || []).filter(function (item) {
            return item.enterpriseId === enterpriseId && String(item.reference || "") < String(reference || "") &&
                (item.readings || []).some(function (reading) {
                    return reading.unitId === unitId && Number.isFinite(Number(reading.meterReading));
                });
        }).sort(function (left, right) {
            return String(right.reference).localeCompare(String(left.reference));
        })[0];
        if (!previousAllocation) return null;
        var reading = (previousAllocation.readings || []).find(function (item) { return item.unitId === unitId; });
        return reading ? { value: Number(reading.meterReading), reference: previousAllocation.reference } : null;
    }

    function populateEnergyReadings() {
        var el = energyRateModalElements();
        var units = state.units.filter(function (unit) { return unit.empreendimentoId === el.enterprise.value; });
        el.readings.innerHTML = units.length ? units.map(function (unit) {
            var previous = previousEnergyReading(unit.id, el.reference.value, el.enterprise.value);
            var previousControl = previous
                ? '<label class="energy-reading-previous"><span data-energy-previous-label="' + escapeHtml(unit.id) + '">Leitura anterior</span><output class="energy-reading-value" data-energy-previous-unit="' + escapeHtml(unit.id) + '" data-value="' + previous.value.toFixed(2) + '" title="Preenchida automaticamente pelo último rateio">' + previous.value.toFixed(2).replace(".", ",") + ' kWh</output></label>'
                : '<label><span data-energy-previous-label="' + escapeHtml(unit.id) + '">Leitura inicial</span><input type="number" min="0" step="0.01" inputmode="decimal" placeholder="0,00" data-energy-previous-unit="' + escapeHtml(unit.id) + '" title="Informe a leitura inicial do medidor"></label>';
            return '<article class="energy-reading is-empty" data-energy-card="' + escapeHtml(unit.id) + '"><span class="energy-reading-identity"><strong>' + escapeHtml(unit.name) + '</strong><small>' + escapeHtml(String(unit.tenantName || "").trim() || "Sem inquilino") + '</small><small class="energy-reading-consumption" data-energy-consumption="' + escapeHtml(unit.id) + '">Informe a leitura atual</small></span><div class="energy-reading-fields">' + previousControl + '<label><span>Leitura atual</span><input type="number" min="0" step="0.01" inputmode="decimal" placeholder="0,00" data-energy-unit="' + escapeHtml(unit.id) + '" data-energy-name="' + escapeHtml(unit.name) + '" data-energy-tenant="' + escapeHtml(unit.tenantName) + '"></label></div></article>';
        }).join("") : '<div class="empty empty-inline"><p>Nenhuma unidade cadastrada neste empreendimento.</p><button class="btn btn-primary" type="button" data-energy-add-unit>Nova unidade</button></div>';
        el.readings.querySelectorAll("input").forEach(function (input) { input.addEventListener("input", renderEnergyRate); });
        var addButton = el.readings.querySelector("[data-energy-add-unit]");
        if (addButton) addButton.addEventListener("click", function () { ModalManager.close(el.modal); openModal(); });
        renderEnergyRate();
    }

    function currentEnergyAllocation() {
        var el = energyRateModalElements();
        return (state.energyAllocations || []).find(function (item) {
            return item.enterpriseId === el.enterprise.value && item.reference === el.reference.value;
        }) || null;
    }

    function loadEnergyRateReference() {
        var el = energyRateModalElements();
        populateEnergyReadings();
        renderEnergyHistoricalComparison();
        renderEnergyBillingSummary();
        var existing = currentEnergyAllocation();
        if (!existing) {
            el.invoice.value = "";
            el.dueDate.value = "";
            el.billed.value = "";
            el.modeNotice.textContent = "Nenhum rateio lançado nesta referência. Informe as leituras anterior e atual de cada medidor.";
            el.modeNotice.classList.remove("is-existing");
            el.saveButton.textContent = "Salvar rateio";
            renderEnergyRate();
            return;
        }

        setMoneyInput(el.invoice, Number.isFinite(Number(existing.invoiceAmount)) ? Number(existing.invoiceAmount) : "");
        el.dueDate.value = existing.dueDate || "";
        el.billed.value = existing.billedKwh || "";
        var readingsByUnit = {};
        (existing.readings || []).forEach(function (reading) { readingsByUnit[reading.unitId] = reading; });
        el.readings.querySelectorAll("[data-energy-unit]").forEach(function (input) {
            var reading = readingsByUnit[input.dataset.energyUnit];
            var previousInput = el.readings.querySelector('[data-energy-previous-unit="' + CSS.escape(input.dataset.energyUnit) + '"]');
            if (!reading) { input.value = ""; return; }
            var legacy = !Number.isFinite(Number(reading.meterReading));
            input.value = legacy ? Number(reading.kwh || 0).toFixed(2) : Number(reading.meterReading).toFixed(2);
            if (previousInput) {
                var savedPrevious = Number(reading.previousReading || 0);
                previousInput.dataset.value = savedPrevious.toFixed(2);
                previousInput.title = legacy ? "Base automática do registro antigo" : "Preenchida automaticamente pelo rateio salvo";
                if (previousInput.tagName === "OUTPUT") previousInput.textContent = savedPrevious.toFixed(2).replace(".", ",") + " kWh";
                else { previousInput.value = savedPrevious.toFixed(2); previousInput.readOnly = true; previousInput.setAttribute("aria-readonly", "true"); }
                var previousLabel = el.readings.querySelector('[data-energy-previous-label="' + CSS.escape(input.dataset.energyUnit) + '"]');
                if (previousLabel) previousLabel.textContent = "Leitura anterior";
            }
        });
        el.modeNotice.textContent = "Rateio já lançado. As leituras e o vencimento podem ser atualizados.";
        el.modeNotice.classList.add("is-existing");
        el.saveButton.textContent = "Salvar alterações";
        renderEnergyRate();
    }

    function energyReferenceLabel(reference) {
        var parts = String(reference).split("-");
        return fullMonths[Number(parts[1]) - 1] ? fullMonths[Number(parts[1]) - 1] + " de " + parts[0] : reference;
    }

    function energyShareImage(record, reading) {
        var canvas = document.createElement("canvas"), ctx;
        canvas.width = 1080; canvas.height = 900; ctx = canvas.getContext("2d");
        ctx.fillStyle = "#f5fbfa"; ctx.fillRect(0, 0, 1080, 900);
        ctx.fillStyle = "#0f766e"; ctx.fillRect(0, 0, 1080, 170);
        ctx.fillStyle = "#fff"; ctx.font = "700 43px Arial"; ctx.fillText("Rateio de energia", 60, 78);
        ctx.font = "28px Arial"; ctx.fillText(energyReferenceLabel(record.reference), 60, 125);
        var status = EnergyCalculations.dueStatus(record.dueDate, reading.paid === true, localDateValue(new Date()));
        var badge = reading.paid ? "PAGO" : status === "overdue" ? "ATRASADO" : "PENDENTE";
        ctx.fillStyle = reading.paid ? "#dff5ef" : status === "overdue" ? "#ffe4e6" : "#f5f1df";
        ctx.fillRect(790, 42, 230, 78);
        ctx.fillStyle = reading.paid ? "#08756b" : status === "overdue" ? "#b42335" : "#796b32";
        ctx.textAlign = "center"; ctx.font = "700 27px Arial"; ctx.fillText(badge, 905, 76);
        ctx.font = "19px Arial";
        ctx.fillText(reading.paid && reading.paidAt ? formatDate(reading.paidAt) : record.dueDate ? "Vence " + formatDate(record.dueDate) : "", 905, 104);
        ctx.textAlign = "left";

        var total = record.readings.reduce(function (sum, item) { return sum + Number(item.kwh || 0); }, 0);
        var rate = total ? record.invoiceAmount / total : 0;
        var share = total ? Number(reading.kwh || 0) / total * 100 : 0;
        var hasMeterReadings = Number.isFinite(Number(reading.meterReading));
        var lines = [["Unidade", reading.unitName]];
        if (hasMeterReadings) {
            lines.push(["Leitura anterior", Number(reading.previousReading || 0).toFixed(2).replace(".", ",") + " kWh"]);
            lines.push(["Leitura atual", Number(reading.meterReading || 0).toFixed(2).replace(".", ",") + " kWh"]);
        }
        lines.push(["Consumo do mês", Number(reading.kwh || 0).toFixed(2).replace(".", ",") + " kWh"]);
        lines.push(["Participação", share.toFixed(1).replace(".", ",") + "% do consumo"]);
        lines.push(["Tarifa efetiva", money(rate) + " por kWh"]);
        lines.push(["Valor a cobrar", money(reading.amount)]);
        lines.push(["Vencimento", record.dueDate ? formatDate(record.dueDate) : "Não informado"]);
        var y = 220, lineGap = hasMeterReadings ? 68 : 77;
        lines.forEach(function (line) {
            var isTotal = line[0] === "Valor a cobrar";
            ctx.fillStyle=isTotal?"#0f766e":"#355b58";ctx.font=isTotal?"700 36px Arial":"600 27px Arial";ctx.fillText(line[0],60,y);ctx.textAlign="right";ctx.fillText(line[1],1020,y);ctx.textAlign="left";ctx.strokeStyle="#d7e8e5";ctx.beginPath();ctx.moveTo(60,y+20);ctx.lineTo(1020,y+20);ctx.stroke();y+=lineGap;
        });
        ctx.fillStyle="#607a78";ctx.font="22px Arial";ctx.fillText("Consumo = leitura atual − leitura anterior.",60,825);
        ctx.fillText("Rateio proporcional: consumo × (fatura total ÷ consumo total).",60,858);
        return canvas;
    }

    function waterShareImage(record, reading) {
        var canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
        canvas.width = 1080; canvas.height = 820;
        ctx.fillStyle = "#f5fbfa"; ctx.fillRect(0, 0, 1080, 820);
        ctx.fillStyle = "#0f766e"; ctx.fillRect(0, 0, 1080, 170);
        ctx.fillStyle = "#fff"; ctx.font = "700 43px Arial"; ctx.fillText("Rateio de água", 60, 78);
        ctx.font = "28px Arial"; ctx.fillText(energyReferenceLabel(record.reference), 60, 125);
        var total = (record.readings || []).reduce(function (sum, item) { return sum + Number(item.m3 || 0); }, 0);
        var rate = total ? Number(record.invoiceAmount || 0) / total : 0;
        var share = total ? Number(reading.m3 || 0) / total * 100 : 0;
        var lines = [["Unidade", reading.unitName], ["Leitura anterior", Number(reading.previousReading || 0).toFixed(2).replace(".", ",") + " m³"], ["Leitura atual", Number(reading.meterReading || 0).toFixed(2).replace(".", ",") + " m³"], ["Consumo do mês", Number(reading.m3 || 0).toFixed(2).replace(".", ",") + " m³"], ["Participação", share.toFixed(1).replace(".", ",") + "% do consumo"], ["Tarifa efetiva", money(rate) + " por m³"], ["Valor a cobrar", money(reading.amount)], ["Vencimento", record.dueDate ? formatDate(record.dueDate) : "Não informado"]];
        var y = 220;
        lines.forEach(function (line) {
            var totalLine = line[0] === "Valor a cobrar";
            ctx.fillStyle = totalLine ? "#0f766e" : "#355b58"; ctx.font = totalLine ? "700 36px Arial" : "600 27px Arial"; ctx.fillText(line[0], 60, y); ctx.textAlign = "right"; ctx.fillText(line[1], 1020, y); ctx.textAlign = "left"; ctx.strokeStyle = "#d7e8e5"; ctx.beginPath(); ctx.moveTo(60, y + 20); ctx.lineTo(1020, y + 20); ctx.stroke(); y += 68;
        });
        ctx.fillStyle = "#607a78"; ctx.font = "22px Arial"; ctx.fillText("Consumo = leitura atual − leitura anterior.", 60, 770);
        return canvas;
    }

    function renderEnergyBillingSummary() {
        var el = energyRateModalElements();
        if (!el.billing) return;
        var allocations = (state.energyAllocations || []).filter(function (item) {
            return item.enterpriseId === el.enterprise.value;
        });
        var summary = EnergyCalculations.billingSummary(allocations, localDateValue(new Date()));
        el.billing.innerHTML =
            '<div class="energy-billing-cards"><span><small>Recebido</small><strong>' + money(summary.paid) + '</strong><em>' + summary.paidCount + ' pagamento(s)</em></span>' +
            '<span><small>A receber</small><strong>' + money(summary.pending) + '</strong><em>' + summary.pendingCount + ' pendente(s)</em></span>' +
            '<span class="' + (summary.overdueCount ? 'is-overdue' : '') + '"><small>Em atraso</small><strong>' + money(summary.overdue) + '</strong><em>' + summary.overdueCount + ' vencido(s)</em></span></div>';
    }

    function renderEnergyHistoricalComparison() {
        var el = energyRateModalElements();
        if (!el.historicalComparison) return;
        var yearMatch = String(el.reference.value || "").match(/^(\d{4})/);
        var year = yearMatch ? yearMatch[1] : String(selectedYear);
        var allocations = (state.energyAllocations || []).filter(function (item) {
            return item.enterpriseId === el.enterprise.value && String(item.reference || "").slice(0, 4) === year;
        }).sort(function (left, right) { return String(left.reference).localeCompare(String(right.reference)); });

        if (!allocations.length) {
            el.historicalComparison.innerHTML = '<p class="settings-note energy-comparison-empty">Ainda não há rateios salvos em ' + escapeHtml(year) + '.</p>';
            return;
        }

        var units = {};
        var portfolioKwh = 0;
        allocations.forEach(function (allocation) {
            var monthRows = (allocation.readings || []).filter(function (reading) { return Number(reading.kwh) >= 0; });
            var winner = monthRows.slice().sort(function (left, right) { return Number(right.kwh) - Number(left.kwh); })[0];
            monthRows.forEach(function (reading) {
                var key = reading.unitId || reading.unitName;
                if (!units[key]) units[key] = { unitName: reading.unitName || "Unidade", total: 0, months: 0, wins: 0, values: [] };
                units[key].values.push({ reference: allocation.reference, kwh: Math.max(0, Number(reading.kwh) || 0) });
                units[key].total += Math.max(0, Number(reading.kwh) || 0);
                units[key].months += 1;
                portfolioKwh += Math.max(0, Number(reading.kwh) || 0);
            });
            if (winner && Number(winner.kwh) > 0) {
                var winnerKey = winner.unitId || winner.unitName;
                if (units[winnerKey]) units[winnerKey].wins += 1;
            }
        });

        var ranking = Object.keys(units).map(function (key) {
            var unit = units[key];
            unit.average = unit.months ? unit.total / unit.months : 0;
            unit.share = portfolioKwh ? unit.total / portfolioKwh * 100 : 0;
            return unit;
        }).sort(function (left, right) {
            return right.average - left.average || right.total - left.total;
        });
        var maximumAverage = ranking.length ? ranking[0].average : 0;

        var monthTotals = allocations.map(function (allocation, index) {
            var total = (allocation.readings || []).reduce(function (sum, reading) {
                return sum + Math.max(0, Number(reading.kwh) || 0);
            }, 0);
            var previous = index > 0
                ? (allocations[index - 1].readings || []).reduce(function (sum, reading) {
                    return sum + Math.max(0, Number(reading.kwh) || 0);
                }, 0)
                : null;
            var variation = previous && previous > 0 ? (total - previous) / previous * 100 : null;
            return { reference: allocation.reference, total: total, variation: variation };
        });
        var maximumMonthlyTotal = monthTotals.reduce(function (maximum, item) {
            return Math.max(maximum, item.total);
        }, 0);

        var monthLeaders = allocations.map(function (allocation) {
            var rows = (allocation.readings || []).slice().sort(function (left, right) { return Number(right.kwh) - Number(left.kwh); });
            var leader = rows[0] && Number(rows[0].kwh) > 0 ? rows[0] : null;
            return { reference: allocation.reference, leader: leader };
        });

        el.historicalComparison.innerHTML =
            '<div class="energy-history-overview"><span><small>Ano analisado</small><strong>' + escapeHtml(year) + '</strong></span><span><small>Meses lançados</small><strong>' + allocations.length + '</strong></span><span><small>Consumo acumulado</small><strong>' + portfolioKwh.toFixed(2).replace(".", ",") + ' kWh</strong></span></div>' +
            '<section class="energy-total-evolution"><div class="energy-section-heading"><strong>Consumo total por mês</strong><small>Soma do consumo de todas as unidades</small></div><div class="energy-total-bars">' + monthTotals.map(function (item) {
                var width = maximumMonthlyTotal ? item.total / maximumMonthlyTotal * 100 : 0;
                var variationLabel = item.variation === null
                    ? "Primeiro mês"
                    : (item.variation > 0 ? "+" : "") + item.variation.toFixed(1).replace(".", ",") + "% vs. mês anterior";
                var variationClass = item.variation === null ? "is-neutral" : item.variation > 0 ? "is-up" : item.variation < 0 ? "is-down" : "is-neutral";
                return '<article><div><strong>' + escapeHtml(energyReferenceLabel(item.reference)) + '</strong><b>' + item.total.toFixed(2).replace(".", ",") + ' kWh</b></div><span class="energy-total-track"><i style="width:' + width.toFixed(2) + '%"></i></span><small class="' + variationClass + '">' + variationLabel + '</small></article>';
            }).join("") + '</div></section>' +
            '<div class="energy-historical-ranking">' + ranking.map(function (unit, index) {
                var width = maximumAverage ? unit.average / maximumAverage * 100 : 0;
                return '<article class="' + (index === 0 ? 'is-leader' : '') + '"><span class="energy-rank">' + (index + 1) + 'º</span><div><div class="energy-rank-heading"><strong>' + escapeHtml(unit.unitName) + '</strong><b>' + unit.average.toFixed(2).replace(".", ",") + ' kWh/mês</b></div><div class="energy-rank-bar"><i style="width:' + width.toFixed(2) + '%"></i></div><small>' + unit.total.toFixed(2).replace(".", ",") + ' kWh acumulados · ' + unit.months + ' mês(es) · maior em ' + unit.wins + ' mês(es)</small></div></article>';
            }).join("") + '</div>' +
            '<div class="energy-month-leaders"><strong>Maior consumo por mês</strong>' + monthLeaders.map(function (entry) {
                var label = energyReferenceLabel(entry.reference);
                return '<span><small>' + escapeHtml(label) + '</small><b>' + (entry.leader ? escapeHtml(entry.leader.unitName) + ' · ' + Number(entry.leader.kwh || 0).toFixed(2).replace(".", ",") + ' kWh' : "Sem leitura") + '</b></span>';
            }).join("") + '</div>' +
            '<div class="energy-evolution"><strong>Evolução mensal por unidade</strong>' + ranking.map(function (unit) {
                var max = unit.values.reduce(function (value, item) { return Math.max(value, item.kwh); }, 0);
                return '<article><b>' + escapeHtml(unit.unitName) + '</b><div class="energy-evolution-bars">' + unit.values.map(function (item) {
                    var height = max ? Math.max(8, item.kwh / max * 100) : 8;
                    return '<span title="' + escapeHtml(energyReferenceLabel(item.reference)) + ': ' + item.kwh.toFixed(2).replace(".", ",") + ' kWh"><i style="height:' + height.toFixed(1) + '%"></i><small>' + escapeHtml(months[Number(String(item.reference).slice(5, 7)) - 1]) + '</small></span>';
                }).join("") + '</div></article>';
            }).join("") + '</div>';
    }

    function renderEnergyHistory() {
        var el = energyRateModalElements();
        var today = localDateValue(new Date());
        var list = (state.energyAllocations || []).filter(function (item) { return item.enterpriseId === el.enterprise.value; }).sort(function(a,b){return String(b.reference).localeCompare(String(a.reference));}).slice(0,12);
        el.history.innerHTML = list.length ? list.map(function (item) {
            var dueLabel = item.dueDate ? ' · vence ' + formatDate(item.dueDate) : ' · sem vencimento';
            return '<details class="energy-history"><summary><span><strong>' + escapeHtml(energyReferenceLabel(item.reference)) + '</strong><small>' + item.readings.length + ' unidade(s) · ' + money(item.invoiceAmount) + dueLabel + '</small></span></summary><div>' +
                item.readings.map(function (row) {
                    var status = EnergyCalculations.dueStatus(item.dueDate, row.paid === true, today);
                    var paidLabel = row.paid ? 'Pago' : 'Marcar pago';
                    var paidDate = row.paid && row.paidAt ? ' · pago em ' + formatDate(row.paidAt) : '';
                    var statusLabel = status === "overdue" ? ' · energia atrasada' : status === "pending" ? ' · energia pendente' : '';
                    return '<div class="energy-history-item is-' + status + '"><span><strong>' + escapeHtml(row.unitName) + '</strong><small>' + Number(row.kwh || 0).toFixed(2).replace(".", ",") + ' kWh · ' + escapeHtml(row.tenantName || "Sem inquilino") + statusLabel + paidDate + '</small></span><b>' + money(row.amount) + '</b><div class="energy-history-actions"><button class="btn ' + (row.paid ? 'btn-energy-paid' : 'btn-ghost') + '" type="button" data-energy-paid="' + escapeHtml(item.id) + '" data-energy-unit="' + escapeHtml(row.unitId) + '">' + paidLabel + '</button><button class="btn btn-ghost" type="button" data-energy-image="' + escapeHtml(item.id) + '" data-energy-unit="' + escapeHtml(row.unitId) + '">Imagem</button></div></div>';
                }).join("") + '<div class="energy-history-actions"><button class="btn btn-danger utility-history-delete" type="button" data-energy-delete="' + escapeHtml(item.id) + '">Excluir mês</button></div></div></details>';
        }).join("") : '<p class="settings-note">Nenhum rateio salvo ainda.</p>';
        renderEnergyBillingSummary();
    }

    function openEnergyRate(reference, enterpriseId) {
        if (reference && typeof reference === "object" && typeof reference.preventDefault === "function") reference = null;
        if (!requireWorkspacePermission("manageExpenses")) return;
        var targetEnterpriseId = enterpriseId || selectedEmpreendimentoId;
        if (!state.empreendimentos.some(function (enterprise) { return enterprise.id === targetEnterpriseId; })) {
            notifyUser("Selecione um empreendimento específico no cabeçalho antes de abrir o rateio.");
            return;
        }
        var el = energyRateModalElements(), now = new Date();
        el.enterprise.disabled = true;
        el.reference.value = reference || (now.getFullYear() + "-" + String(now.getMonth()+1).padStart(2,"0"));
        el.enterprise.innerHTML = state.empreendimentos.map(function (enterprise) { return '<option value="' + escapeHtml(enterprise.id) + '"' + (enterprise.id===targetEnterpriseId?" selected":"") + '>' + escapeHtml(enterprise.name) + '</option>'; }).join("");
        loadEnergyRateReference(); renderEnergyHistory(); ModalManager.open(el.modal);
    }

    function persistEnergyAllocationNow(allocation) {
        if (!firebaseUser || !firebaseDb || !cloudWorkspaceReady || !cloudWorkspaceId || !navigator.onLine) {
            return Promise.resolve({ cloud: false });
        }
        var ref = granularEnergyAllocationsRef();
        if (!ref || !allocation || !allocation.id) return Promise.resolve({ cloud: false });
        setSyncStatus("Salvando rateio na nuvem...");
        return ref.doc(allocation.id).set(granularClone(allocation)).then(function () {
            cloudGranularBaseline = cloudGranularBaseline || {
                meta: null, units: {}, expenses: {}, energyAllocations: {},
                contracts: {}, payments: {}, charges: {}
            };
            cloudGranularBaseline.energyAllocations = cloudGranularBaseline.energyAllocations || {};
            cloudGranularBaseline.energyAllocations[allocation.id] = granularClone(allocation);
            setSyncStatus("Rateio salvo na nuvem");
            return { cloud: true };
        });
    }

    function persistWaterAllocationNow(allocation) {
        if (!firebaseUser || !firebaseDb || !cloudWorkspaceReady || !cloudWorkspaceId || !navigator.onLine) {
            return Promise.resolve({ cloud: false });
        }
        var ref = granularWaterAllocationsRef();
        if (!ref || !allocation || !allocation.id) return Promise.resolve({ cloud: false });
        setSyncStatus("Salvando rateio de água na nuvem...");
        return ref.doc(allocation.id).set(granularClone(allocation)).then(function () {
            cloudGranularBaseline = cloudGranularBaseline || { meta: null, units: {}, expenses: {}, energyAllocations: {}, waterAllocations: {}, contracts: {}, payments: {}, charges: {} };
            cloudGranularBaseline.waterAllocations = cloudGranularBaseline.waterAllocations || {};
            cloudGranularBaseline.waterAllocations[allocation.id] = granularClone(allocation);
            setSyncStatus("Rateio de água salvo na nuvem");
            return { cloud: true };
        });
    }

    // Excluir um rateio remove a competência inteira, inclusive as marcações de
    // pagamento das unidades. A remoção é confirmada diretamente na coleção
    // granular para não deixar um lançamento de teste reaparecer ao sincronizar.
    function deleteUtilityAllocationNow(kind, allocation) {
        if (!firebaseUser || !firebaseDb || !cloudWorkspaceReady || !cloudWorkspaceId || !navigator.onLine) {
            return Promise.resolve({ cloud: false });
        }
        var ref = kind === "energy" ? granularEnergyAllocationsRef() : granularWaterAllocationsRef();
        var field = kind === "energy" ? "energyAllocations" : "waterAllocations";
        if (!ref || !allocation || !allocation.id) return Promise.resolve({ cloud: false });
        setSyncStatus("Excluindo rateio da nuvem...");
        return ref.doc(allocation.id).delete().then(function () {
            cloudGranularBaseline = cloudGranularBaseline || { meta: null, units: {}, expenses: {}, energyAllocations: {}, waterAllocations: {}, contracts: {}, payments: {}, charges: {} };
            cloudGranularBaseline[field] = cloudGranularBaseline[field] || {};
            delete cloudGranularBaseline[field][allocation.id];
            setSyncStatus("Rateio excluído da nuvem");
            return { cloud: true };
        });
    }

    function deleteUtilityAllocation(kind, allocationId) {
        if (!requireWorkspacePermission("manageExpenses")) return;
        var field = kind === "energy" ? "energyAllocations" : "waterAllocations";
        var label = kind === "energy" ? "energia" : "água";
        var allocation = (state[field] || []).find(function (item) { return item.id === allocationId; });
        if (!allocation) return;
        var reference = energyReferenceLabel(allocation.reference);
        if (!window.confirm("Excluir o rateio de " + label + " de " + reference + "? Esta ação remove toda a competência, inclusive as marcações de pagamento, e não pode ser desfeita.")) return;

        state[field] = state[field].filter(function (item) { return item.id !== allocation.id; });
        createVersionedBackup("Rateio de " + label + " excluído", reference);
        recordOperation("Rateio de " + label + " excluído", reference);
        saveState();
        if (kind === "energy") {
            loadEnergyRateReference();
            renderEnergyHistory();
            renderEnergyHistoricalComparison();
        } else {
            loadWaterRateReference();
            renderWaterHistory();
        }
        render();
        deleteUtilityAllocationNow(kind, allocation).then(function (result) {
            notifyUser(result.cloud
                ? "Rateio de " + label + " excluído e removido da nuvem."
                : "Rateio de " + label + " excluído neste aparelho. A nuvem sincronizará quando estiver disponível.");
        }).catch(function (error) {
            setCloudError(cloudErrorMessage(error));
            setSyncStatus("Rateio excluído apenas neste aparelho");
            notifyUser("O rateio foi excluído neste aparelho, mas a nuvem não confirmou a exclusão. Verifique a conexão ou as permissões.");
        });
    }

    function saveEnergyRate() {
        if (!requireWorkspacePermission("manageExpenses")) return;
        var el = energyRateModalElements(), calc = energyRateCalculate();
        state.energyAllocations = Array.isArray(state.energyAllocations) ? state.energyAllocations : [];
        var existing = currentEnergyAllocation();
        // Rateios antigos não possuíam vencimento. Eles precisam continuar
        // editáveis; a obrigatoriedade vale somente para um novo lançamento.
        if (!/^\d{4}-\d{2}$/.test(el.reference.value) || !calc.invoiceAmount || !calc.totalKwh || (!existing && !el.dueDate.value)) {
            notifyUser(existing
                ? "Informe referência, valor da fatura e as leituras dos medidores."
                : "Informe referência, vencimento, valor da fatura e as leituras dos medidores.");
            return;
        }
        if (calc.errors.length) { notifyUser(calc.errors[0].message); return; }
        var nowIso = new Date().toISOString();
        var savedAllocation;
        if (existing) {
            var previousByUnit = {};
            (existing.readings || []).forEach(function (reading) { previousByUnit[reading.unitId] = reading; });
            existing.invoiceAmount = calc.invoiceAmount;
            existing.dueDate = el.dueDate.value;
            existing.billedKwh = calc.billedKwh;
            existing.readings = calc.readings.map(function (reading) {
                var previous = previousByUnit[reading.unitId] || {};
                reading.paid = previous.paid === true;
                reading.paidAt = reading.paid ? String(previous.paidAt || "") : "";
                return reading;
            });
            existing.updatedAt = nowIso;
            savedAllocation = existing;
        } else {
            savedAllocation = { id:"energy-"+Date.now().toString(36), reference:el.reference.value, enterpriseId:el.enterprise.value, dueDate:el.dueDate.value, invoiceAmount:calc.invoiceAmount, billedKwh:calc.billedKwh, readings:calc.readings, createdAt:nowIso, updatedAt:nowIso };
            state.energyAllocations.unshift(savedAllocation);
        }
        // Garante uma única competência por empreendimento, inclusive para dados antigos.
        var keptKey = el.enterprise.value + "::" + el.reference.value;
        var kept = false;
        state.energyAllocations = state.energyAllocations.filter(function (item) {
            var key = item.enterpriseId + "::" + item.reference;
            if (key !== keptKey) return true;
            if (!kept) { kept = true; return true; }
            return false;
        });
        createVersionedBackup(existing ? "Rateio de energia atualizado" : "Rateio de energia salvo", energyReferenceLabel(el.reference.value));
        recordOperation(existing ? "Rateio de energia atualizado" : "Rateio de energia salvo", energyReferenceLabel(el.reference.value));
        saveState();
        loadEnergyRateReference();
        renderEnergyHistory();
        render();
        persistEnergyAllocationNow(savedAllocation).then(function (result) {
            notifyUser(result.cloud
                ? (existing ? "Alterações salvas e confirmadas na nuvem." : "Rateio salvo e confirmado na nuvem.")
                : (existing ? "Alterações salvas neste aparelho. A nuvem sincronizará quando estiver disponível." : "Rateio salvo neste aparelho. A nuvem sincronizará quando estiver disponível."));
        }).catch(function (error) {
            setCloudError(cloudErrorMessage(error));
            setSyncStatus("Rateio salvo apenas neste aparelho");
            notifyUser("O rateio foi preservado neste aparelho, mas a nuvem não confirmou a alteração. Verifique a conexão ou as permissões.");
        });
    }

    // Rateio de água: usa a mesma divisão proporcional da energia, trocando
    // apenas a unidade de medida para m³ e mantendo um histórico separado.
    function waterRateModalElements() {
        return {
            modal: document.getElementById("waterRateModal"), reference: document.getElementById("waterRateReference"),
            enterprise: document.getElementById("waterRateEnterprise"), invoice: document.getElementById("waterRateInvoice"),
            dueDate: document.getElementById("waterRateDueDate"), readings: document.getElementById("waterRateReadings"),
            notice: document.getElementById("waterRateNotice"), preview: document.getElementById("waterRatePreview"),
            history: document.getElementById("waterRateHistory"), saveButton: document.getElementById("saveWaterRate")
        };
    }
    function waterRateCalculate() {
        var el = waterRateModalElements();
        var rows = Array.prototype.slice.call(el.readings.querySelectorAll("[data-water-unit]")).map(function (input) {
            var previous = el.readings.querySelector('[data-water-previous-unit="' + CSS.escape(input.dataset.waterUnit) + '"]');
            return { unitId: input.dataset.waterUnit, unitName: input.dataset.waterName, tenantName: input.dataset.waterTenant,
                previousReading: previous ? (previous.dataset.value !== undefined ? previous.dataset.value : previous.value) : "", meterReading: input.value };
        });
        return EnergyCalculations.calculateAllocation(rows, Math.max(0, moneyInputValue(el.invoice) || 0));
    }
    function previousWaterReading(unitId, reference, enterpriseId) {
        var allocation = (state.waterAllocations || []).filter(function (item) {
            return item.enterpriseId === enterpriseId && String(item.reference) < String(reference) && (item.readings || []).some(function (row) { return row.unitId === unitId && Number.isFinite(Number(row.meterReading)); });
        }).sort(function (a, b) { return String(b.reference).localeCompare(String(a.reference)); })[0];
        var reading = allocation && (allocation.readings || []).find(function (row) { return row.unitId === unitId; });
        return reading ? { value: Number(reading.meterReading), reference: allocation.reference } : null;
    }
    function populateWaterReadings() {
        var el = waterRateModalElements();
        var units = state.units.filter(function (unit) { return unit.empreendimentoId === el.enterprise.value; });
        el.readings.innerHTML = units.length ? units.map(function (unit) {
            var previous = previousWaterReading(unit.id, el.reference.value, el.enterprise.value);
            var previousControl = previous
                ? '<label class="energy-reading-previous"><span>Leitura anterior</span><output class="energy-reading-value" data-water-previous-unit="' + escapeHtml(unit.id) + '" data-value="' + previous.value.toFixed(2) + '" title="Preenchida pelo último rateio de água">' + previous.value.toFixed(2).replace(".", ",") + ' m³</output></label>'
                : '<label><span>Leitura inicial</span><input type="number" min="0" step="0.01" inputmode="decimal" placeholder="0,00" data-water-previous-unit="' + escapeHtml(unit.id) + '"></label>';
            return '<article class="energy-reading is-empty" data-water-card="' + escapeHtml(unit.id) + '"><span class="energy-reading-identity"><strong>' + escapeHtml(unit.name) + '</strong><small>' + escapeHtml(String(unit.tenantName || "").trim() || "Sem inquilino") + '</small><small class="energy-reading-consumption" data-water-consumption="' + escapeHtml(unit.id) + '">Informe a leitura atual</small></span><div class="energy-reading-fields">' + previousControl + '<label><span>Leitura atual</span><input type="number" min="0" step="0.01" inputmode="decimal" placeholder="0,00" data-water-unit="' + escapeHtml(unit.id) + '" data-water-name="' + escapeHtml(unit.name) + '" data-water-tenant="' + escapeHtml(unit.tenantName) + '"></label></div></article>';
        }).join("") : '<div class="empty empty-inline"><p>Nenhuma unidade cadastrada neste empreendimento.</p></div>';
        el.readings.querySelectorAll("input").forEach(function (input) { input.addEventListener("input", renderWaterRate); });
    }
    function renderWaterRate() {
        var el = waterRateModalElements(), calc = waterRateCalculate();
        calc.readings.forEach(function (row) {
            var input = el.readings.querySelector('[data-water-unit="' + CSS.escape(row.unitId) + '"]');
            var card = el.readings.querySelector('[data-water-card="' + CSS.escape(row.unitId) + '"]');
            var consumption = el.readings.querySelector('[data-water-consumption="' + CSS.escape(row.unitId) + '"]');
            var informed = !!(input && String(input.value).trim());
            var invalid = calc.errors.some(function (error) { return error.unitId === row.unitId; });
            if (card) { card.classList.toggle("is-empty", !informed); card.classList.toggle("is-invalid", informed && invalid); }
            var error = calc.errors.find(function (item) { return item.unitId === row.unitId; });
            if (consumption) consumption.textContent = !informed ? "Informe a leitura atual" : error ? error.message : "Consumo: " + row.kwh.toFixed(2).replace(".", ",") + " m³";
        });
        el.preview.innerHTML = '<div class="energy-metrics"><span><small>Consumo calculado</small><strong>' + calc.totalKwh.toFixed(2).replace(".", ",") + ' m³</strong></span><span><small>Tarifa efetiva</small><strong>' + money(calc.rate) + '/m³</strong></span><span><small>Fatura de água</small><strong>' + money(calc.invoiceAmount) + '</strong></span></div><div class="energy-results">' + calc.readings.map(function (row) { return '<div><span><strong>' + escapeHtml(row.unitName) + '</strong><small>' + escapeHtml(row.tenantName || "Sem inquilino") + ' · ' + row.kwh.toFixed(2).replace(".", ",") + ' m³</small></span><b>' + money(row.amount) + '</b></div>'; }).join("") + '</div><p class="energy-check">Valor distribuído proporcionalmente: ' + money(calc.distributedAmount) + '.</p>';
    }
    function currentWaterAllocation() {
        var el = waterRateModalElements();
        return (state.waterAllocations || []).find(function (item) { return item.enterpriseId === el.enterprise.value && item.reference === el.reference.value; }) || null;
    }
    function loadWaterRateReference() {
        var el = waterRateModalElements(), existing = currentWaterAllocation();
        populateWaterReadings();
        if (!existing) {
            el.invoice.value = ""; el.dueDate.value = ""; el.notice.textContent = "Nenhum rateio lançado nesta referência. Informe as leituras inicial e atual de cada medidor.";
            el.notice.classList.remove("is-existing"); el.saveButton.textContent = "Salvar rateio"; renderWaterRate(); return;
        }
        setMoneyInput(el.invoice, existing.invoiceAmount); el.dueDate.value = existing.dueDate || "";
        var readings = {}; (existing.readings || []).forEach(function (row) { readings[row.unitId] = row; });
        el.readings.querySelectorAll("[data-water-unit]").forEach(function (input) {
            var row = readings[input.dataset.waterUnit], previous = el.readings.querySelector('[data-water-previous-unit="' + CSS.escape(input.dataset.waterUnit) + '"]');
            if (!row) return;
            input.value = Number(row.meterReading).toFixed(2);
            if (previous) { previous.dataset.value = Number(row.previousReading || 0).toFixed(2); if (previous.tagName === "OUTPUT") previous.textContent = previous.dataset.value.replace(".", ",") + " m³"; else { previous.value = previous.dataset.value; previous.readOnly = true; } }
        });
        el.notice.textContent = "Rateio já lançado. As leituras, o valor e o vencimento podem ser atualizados."; el.notice.classList.add("is-existing"); el.saveButton.textContent = "Salvar alterações"; renderWaterRate();
    }
    function renderWaterHistory() {
        var el = waterRateModalElements();
        var list = (state.waterAllocations || []).filter(function (item) { return item.enterpriseId === el.enterprise.value; }).sort(function (a, b) { return String(b.reference).localeCompare(String(a.reference)); }).slice(0, 12);
        el.history.innerHTML = list.length ? list.map(function (item) { return '<details class="energy-history"><summary><span><strong>' + escapeHtml(energyReferenceLabel(item.reference)) + '</strong><small>' + item.readings.length + ' unidade(s) · ' + money(item.invoiceAmount) + (item.dueDate ? ' · vence ' + formatDate(item.dueDate) : '') + '</small></span></summary><div>' + item.readings.map(function (row) { return '<div class="energy-history-item"><span><strong>' + escapeHtml(row.unitName) + '</strong><small>' + Number(row.m3 || 0).toFixed(2).replace(".", ",") + ' m³ · ' + escapeHtml(row.tenantName || "Sem inquilino") + '</small></span><b>' + money(row.amount) + '</b></div>'; }).join("") + '<div class="energy-history-actions"><button class="btn btn-danger utility-history-delete" type="button" data-water-delete="' + escapeHtml(item.id) + '">Excluir mês</button></div></div></details>'; }).join("") : '<p class="settings-note">Nenhum rateio de água salvo ainda.</p>';
    }
    function openWaterRate(reference, enterpriseId) {
        if (reference && typeof reference === "object" && typeof reference.preventDefault === "function") reference = null;
        if (!requireWorkspacePermission("manageExpenses")) return;
        var targetEnterpriseId = enterpriseId || selectedEmpreendimentoId;
        if (!state.empreendimentos.some(function (enterprise) { return enterprise.id === targetEnterpriseId; })) { notifyUser("Selecione um empreendimento específico no cabeçalho antes de abrir o rateio."); return; }
        var el = waterRateModalElements(), now = new Date();
        el.enterprise.disabled = true;
        el.reference.value = reference || (now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0"));
        el.enterprise.innerHTML = state.empreendimentos.map(function (enterprise) { return '<option value="' + escapeHtml(enterprise.id) + '"' + (enterprise.id === targetEnterpriseId ? " selected" : "") + '>' + escapeHtml(enterprise.name) + '</option>'; }).join("");
        loadWaterRateReference(); renderWaterHistory(); ModalManager.open(el.modal);
    }
    function saveWaterRate() {
        if (!requireWorkspacePermission("manageExpenses")) return;
        var el = waterRateModalElements(), calc = waterRateCalculate(), existing = currentWaterAllocation();
        if (!/^\d{4}-\d{2}$/.test(el.reference.value) || !calc.invoiceAmount || !calc.totalKwh || !el.dueDate.value) { notifyUser("Informe referência, vencimento, valor da fatura e as leituras dos medidores."); return; }
        if (calc.errors.length) { notifyUser(calc.errors[0].message); return; }
        state.waterAllocations = Array.isArray(state.waterAllocations) ? state.waterAllocations : [];
        var previousReadings = {};
        (existing && existing.readings || []).forEach(function (row) { previousReadings[row.unitId] = row; });
        var now = new Date().toISOString(), saved = { id: existing ? existing.id : "water-" + Date.now().toString(36), reference: el.reference.value, enterpriseId: el.enterprise.value, dueDate: el.dueDate.value, invoiceAmount: calc.invoiceAmount, readings: calc.readings.map(function (row) { var previous = previousReadings[row.unitId] || {}; return { unitId: row.unitId, unitName: row.unitName, tenantName: row.tenantName, previousReading: row.previousReading, meterReading: row.meterReading, m3: row.kwh, amount: row.amount, paid: previous.paid === true, paidAt: previous.paid === true ? String(previous.paidAt || "") : "" }; }), createdAt: existing ? existing.createdAt : now, updatedAt: now };
        if (existing) Object.assign(existing, saved); else state.waterAllocations.unshift(saved);
        var kept = false, key = saved.enterpriseId + "::" + saved.reference;
        state.waterAllocations = state.waterAllocations.filter(function (item) { if (item.enterpriseId + "::" + item.reference !== key) return true; if (!kept) { kept = true; return true; } return false; });
        createVersionedBackup(existing ? "Rateio de água atualizado" : "Rateio de água salvo", energyReferenceLabel(el.reference.value)); recordOperation(existing ? "Rateio de água atualizado" : "Rateio de água salvo", energyReferenceLabel(el.reference.value));
        saveState(); loadWaterRateReference(); renderWaterHistory(); render();
        persistWaterAllocationNow(saved).then(function (result) {
            notifyUser(result.cloud
                ? (existing ? "Alterações de água salvas e confirmadas na nuvem." : "Rateio de água salvo e confirmado na nuvem.")
                : "Rateio de água salvo neste aparelho. A nuvem sincronizará quando estiver disponível.");
        }).catch(function (error) {
            setCloudError(cloudErrorMessage(error));
            setSyncStatus("Rateio de água salvo apenas neste aparelho");
            notifyUser("O rateio de água foi preservado neste aparelho, mas a nuvem não confirmou a alteração.");
        });
    }

    function documentCenterMarkup() {
        var receipts = [], rescissions = [], handovers = [];
        state.units.forEach(function (unit) {
            months.forEach(function (_, month) {
                var payment = getPaymentRecord(unit, selectedYear, month);
                var status = displayStatus(unit, month);
                if (!isActive(unit, month) || !payment || (status !== "pago" && status !== "pago-atrasado")) return;
                receipts.push({ unitId: unit.id, unitName: unit.name, tenantName: unit.tenantName || "Sem inquilino", month: month, date: payment.paidAt || "" });
            });
            (unit.rescissionCalculations || []).forEach(function (record) {
                rescissions.push({ unitId: unit.id, recordId: record.id, unitName: unit.name, tenantName: record.tenantName || unit.tenantName || "Sem inquilino", date: record.exitDate || record.createdAt || "", status: record.status || "rascunho", hasDeposit: Number(record.depositAvailable || record.depositApplied || 0) > 0 });
                if (record.keyHandover) handovers.push({ unitId: unit.id, recordId: record.id, unitName: unit.name, tenantName: record.tenantName || unit.tenantName || "Sem inquilino", handover: record.keyHandover, relatedToRescission: true });
            });
            (unit.keyHandovers || []).forEach(function (handover) {
                handovers.push({ unitId: unit.id, handoverId: handover.id, unitName: unit.name, tenantName: handover.tenantName || unit.tenantName || "Sem inquilino", handover: handover, relatedToRescission: false });
            });
        });
        receipts.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
        rescissions.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
        handovers.sort(function (a, b) { return String((b.handover || {}).date || "").localeCompare(String((a.handover || {}).date || "")); });
        function section(title, description, items, empty) {
            return '<section class="document-center-section"><header><div><h3>' + title + '</h3><p>' + description + '</p></div><b>' + items.length + '</b></header>' +
                (items.length ? '<div class="document-center-list">' + items.join("") + '</div>' : '<p class="document-center-empty">' + empty + '</p>') + '</section>';
        }
        var receiptItems = receipts.map(function (item) {
            return '<article class="document-center-item"><div><strong>Recibo de aluguel</strong><span>' + escapeHtml(item.unitName) + ' · ' + escapeHtml(item.tenantName) + ' · ' + escapeHtml(months[item.month] + " de " + selectedYear) + '</span></div><button class="btn btn-ghost" type="button" data-document-receipt="' + escapeHtml(item.unitId) + '" data-document-month="' + item.month + '">Abrir</button></article>';
        });
        var rescissionItems = rescissions.map(function (item) {
            var status = { rascunho: "Rascunho", enviado: "Enviado", negociando: "Em negociação", acordado: "Acordado", quitado: "Quitado", encerrado: "Encerrado" }[item.status] || "Rascunho";
            return '<article class="document-center-item"><div><strong>Demonstrativo de rescisão' + (item.hasDeposit ? " · caução" : "") + '</strong><span>' + escapeHtml(item.unitName) + ' · ' + escapeHtml(item.tenantName) + ' · ' + escapeHtml(status) + '</span></div><button class="btn btn-ghost" type="button" data-document-rescission="' + escapeHtml(item.unitId) + '" data-document-record="' + escapeHtml(item.recordId) + '">Abrir</button></article>';
        });
        var handoverItems = handovers.map(function (item) {
            var handover = item.handover || {};
            return '<article class="document-center-item"><div><strong>Termo de entrega de chaves</strong><span>' + escapeHtml(item.unitName) + ' · ' + escapeHtml(item.tenantName) + ' · ' + escapeHtml(formatTimelineDate(handover.date)) + (item.relatedToRescission ? " · rescisão" : "") + '</span></div><button class="btn btn-ghost" type="button" data-document-handover="' + escapeHtml(item.unitId) + '" data-document-record="' + escapeHtml(item.recordId || "") + '" data-document-handover-id="' + escapeHtml(item.handoverId || "") + '">Abrir</button></article>';
        });
        return '<div class="document-center-intro"><p class="financial-eyebrow">Arquivo do empreendimento</p><h2>Central de documentos</h2><p>Documentos gerados e registros que podem ser recuperados pelo aplicativo.</p></div>' +
            section("Recibos", "Pagamentos quitados no ano selecionado.", receiptItems, "Ainda não há recibos disponíveis neste ano.") +
            section("Rescisões e cauções", "Demonstrativos salvos, incluindo caução quando vinculada.", rescissionItems, "Nenhuma simulação de rescisão salva.") +
            section("Entrega de chaves", "Termos independentes ou vinculados a uma rescisão.", handoverItems, "Nenhum termo de entrega de chaves salvo.");
    }

    function openReportDetail(kind) {
        var existing = document.getElementById("reportDetailModal");
        if (!existing) {
            existing = document.createElement("div");
            existing.id = "reportDetailModal";
            existing.className = "modal-backdrop";
            existing.hidden = true;
            existing.innerHTML = '<div class="modal report-detail-modal workspace-modal"><div class="settings-heading report-detail-header"><div><p class="financial-eyebrow">Relatório</p><h2 id="reportDetailTitle"></h2><p id="reportDetailDescription" class="financial-summary-description"></p></div><div class="modal-actions report-detail-header-actions"><button class="btn btn-primary" type="button" data-print-report>Salvar / imprimir PDF</button><button class="btn btn-ghost" type="button" data-close-report>Fechar</button></div></div><div id="reportDetailContent" class="report-detail-content"></div></div>';
            document.body.appendChild(existing);
            existing.querySelectorAll("[data-close-report]").forEach(function (button) { button.addEventListener("click", function () { ModalManager.close(existing); }); });
            existing.querySelector("[data-print-report]").addEventListener("click", function () {
                var printWindow = window.open("", "_blank");
                if (!printWindow) { notifyUser("Permita pop-ups no navegador para salvar ou imprimir o relatório."); return; }
                printWindow.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório</title><style>*{box-sizing:border-box}body{margin:0;padding:28px;background:#f1f7f6;color:#173333;font-family:Inter,Arial,sans-serif}.report{max-width:980px;margin:auto;padding:24px;border:1px solid #d7e8e5;border-radius:18px;background:#fff}.eyebrow{margin:0 0 4px;color:#08756b;font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}h1{margin:0;color:#075f5b;font-size:24px}.description{margin:7px 0 20px;color:#607a78;font-size:12px}.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px}.metrics article,.row{padding:12px;border:1px solid #d7e8e5;border-radius:12px;background:#fff}.metrics article:first-child{background:#edf9f6}.metrics small,.metrics span{display:block;color:#66817e;font-size:10px}.metrics strong{display:block;margin:5px 0 3px;color:#075f5b;font-size:14px}.list{display:grid;gap:9px}.row{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}.row small,.row strong{display:block}.row small{color:#69827f;font-size:10px}.row strong{margin-top:3px;color:#175750;font-size:12px}@media print{body{padding:0;background:#fff}.report{max-width:none;padding:0;border:0}}<\/style></head><body><main class="report"><p class="eyebrow">Relatório</p><h1>' + escapeHtml(existing.querySelector("#reportDetailTitle").textContent) + '</h1><p class="description">' + escapeHtml(existing.querySelector("#reportDetailDescription").textContent) + '</p><div class="metrics">' + existing.querySelector(".report-detail-metrics").innerHTML + '</div><div class="list">' + existing.querySelector(".report-result-list").innerHTML + '</div></main><script>window.onload=function(){setTimeout(function(){window.print()},250)}<\/script></body></html>');
                printWindow.document.close();
            });
            existing.addEventListener("click", function (event) { if (event.target === existing) ModalManager.close(existing); });
        }
        var title = kind === "tenant" ? "Extrato por inquilino" : kind === "partial" ? "Pagamentos parciais" : kind === "closures" ? "Encerramentos" : kind === "documents" ? "Central de documentos" : kind === "late" ? "Inadimplência" : kind === "contracts" ? "Contratos" : kind === "expenses" ? "Gastos por categoria" : kind === "reconciliation" ? "Conferência financeira" : kind === "portal-usage" ? "Uso do Portal do Inquilino" : "Comparativo entre empreendimentos";
        var description = kind === "tenant" ? "Situação atual de cada contrato e valor mensal." : kind === "partial" ? "Baixas parciais e o saldo ainda em aberto." : kind === "closures" ? "Rescisões, acordos e saldos registrados." : kind === "documents" ? "Recupere recibos, termos e demonstrativos salvos." : kind === "late" ? "Parcelas vencidas e pagamentos realizados após o vencimento." : kind === "contracts" ? "Contratos ativos, renovações próximas e encerramentos." : kind === "expenses" ? "Despesas agrupadas pela categoria no ano selecionado." : kind === "reconciliation" ? "Foto mensal de valores previstos, baixados, encargos, saldo aberto e gastos." : kind === "portal-usage" ? "Cadastro e uso recente por inquilino; os acessos são registrados no contrato autorizado." : "Comparação financeira entre empreendimentos.";
        existing.querySelector("#reportDetailDescription").textContent = description;
        if (kind === "documents") {
            existing.querySelector("#reportDetailTitle").textContent = title;
            existing.querySelector("#reportDetailContent").innerHTML = documentCenterMarkup();
            existing.querySelectorAll("[data-document-receipt]").forEach(function (button) {
                button.addEventListener("click", function () { ModalManager.close(existing); openReceipt(button.dataset.documentReceipt, Number(button.dataset.documentMonth)); });
            });
            existing.querySelectorAll("[data-document-rescission]").forEach(function (button) {
                button.addEventListener("click", function () {
                    var unit = state.units.find(function (item) { return item.id === button.dataset.documentRescission; });
                    var record = unit && (unit.rescissionCalculations || []).find(function (item) { return item.id === button.dataset.documentRecord; });
                    if (!record) return;
                    editingId = unit.id;
                    ModalManager.close(existing);
                    openRescissionStatement(record);
                });
            });
            existing.querySelectorAll("[data-document-handover]").forEach(function (button) {
                button.addEventListener("click", function () {
                    var unit = state.units.find(function (item) { return item.id === button.dataset.documentHandover; });
                    if (!unit) return;
                    var record = button.dataset.documentRecord && (unit.rescissionCalculations || []).find(function (item) { return item.id === button.dataset.documentRecord; });
                    var saved = !record && (unit.keyHandovers || []).find(function (item) { return item.id === button.dataset.documentHandoverId; });
                    ModalManager.close(existing);
                    openKeyHandoverTermFor({ unitId: unit.id, unitName: unit.name, tenantName: (record || saved || {}).tenantName || unit.tenantName || "", defaultDate: (record && record.exitDate) || (saved && saved.date) || "", record: record || null, handover: saved || null, saved: !!saved });
                });
            });
            ModalManager.open(existing);
            return;
        }
        if (kind === "portal-usage") {
            existing.querySelector("#reportDetailTitle").textContent = title;
            existing.querySelector("#reportDetailContent").innerHTML = '<div class="report-detail-metrics"><article><small>Unidades na consulta</small><strong>—</strong><span>Carregando status</span></article><article><small>Cadastro ativado</small><strong>—</strong><span>Consultando</span></article><article><small>Período de uso</small><strong>30 dias</strong><span>Últimos acessos registrados</span></article></div><div class="report-result-list"><article class="report-result-row"><span><small>Status</small><strong>Consultando o Portal do Inquilino…</strong></span></article></div>';
            ModalManager.open(existing);
            refreshTenantPortalUsageReport(existing);
            return;
        }
        var rows = [];
        if (kind === "tenant") {
            scopedUnits().forEach(function (unit) { rows.push([unit.name, String(unit.tenantName || "").trim() || "Sem inquilino", money(rentForMonth(unit, selectedYear, mobileMonthIndex)), displayStatus(unit, mobileMonthIndex)]); });
        } else if (kind === "partial") {
            scopedUnits().forEach(function (unit) { months.forEach(function (_, month) { var info = partialPaymentInfo(unit, month); if (info) rows.push([unit.name, months[month], money(info.received), money(info.balance)]); }); });
        } else if (kind === "closures") {
            state.units.forEach(function (unit) {
                (unit.rescissionCalculations || []).forEach(function (record) {
                    rows.push([unit.name, record.tenantName || "—", record.exitDate ? formatTimelineDate(record.exitDate) : "—", money(record.total), money(record.balanceDue === undefined ? Math.max(0, record.total - (record.depositApplied || 0)) : record.balanceDue), { rascunho: "Rascunho", enviado: "Enviado", negociando: "Negociando", acordado: "Acordado", quitado: "Quitado", encerrado: "Encerrado" }[record.status] || "Rascunho"]);
                });
            });
        } else if (kind === "late") {
            scopedUnits().forEach(function (unit) {
                var breakdown = lateReportBreakdown(unit);
                if (breakdown.openLate || breakdown.paidLate) rows.push([unit.name, breakdown.tenantName || "Sem inquilino", breakdown.openLate + " em atraso", breakdown.paidLate + " pago(s) com atraso"]);
            });
        } else if (kind === "contracts") {
            var today = new Date(); today.setHours(0, 0, 0, 0);
            scopedUnits().forEach(function (unit) {
                if (String(unit.tenantName || "").trim()) {
                    var end = chargeLogDate(unit.endDate);
                    var days = end ? Math.ceil((end - today) / 86400000) : null;
                    rows.push([unit.name, unit.tenantName, "Ativo", days !== null && days >= 0 && days <= 60 ? "Renovação em " + days + " dia(s)" : "Sem renovação próxima"]);
                }
                (unit.contractHistory || []).slice(0, 2).forEach(function (contract) { rows.push([unit.name, contract.tenantName || "Inquilino anterior", "Encerrado", contract.endDate ? formatTimelineDate(contract.endDate) : "Histórico"]); });
            });
        } else if (kind === "expenses") {
            var categories = {};
            scopedExpenses().forEach(function (expense) { if (String(expense.ym || "").slice(0, 4) === String(selectedYear)) categories[expense.category || "Outros"] = (categories[expense.category || "Outros"] || 0) + Number(expense.amount || 0); });
            Object.keys(categories).sort(function (a, b) { return categories[b] - categories[a]; }).forEach(function (category) { rows.push([category, money(categories[category]), selectedYear]); });
        } else if (kind === "reconciliation") {
            months.forEach(function (_, month) {
                var metrics = monthlyFinancialMetrics(scopedUnits(), selectedYear, month);
                var charges = receivedChargesForMonth(scopedUnits(), selectedYear, month);
                var spent = scopedExpenses().reduce(function (sum, expense) { return sum + (expense.ym === monthKey(month) ? Number(expense.amount || 0) : 0); }, 0);
                rows.push([months[month], money(metrics.expected), money(metrics.received), money(charges.interest + charges.fine), money(metrics.overdueWithCharges), money(spent)]);
            });
        } else {
            state.empreendimentos.forEach(function (enterprise) {
                var units = state.units.filter(function (unit) { return unit.empreendimentoId === enterprise.id; });
                var metrics = months.reduce(function (acc, _, month) { var item = monthlyFinancialMetrics(units, selectedYear, month); acc.received += item.received; acc.pending += item.pending; return acc; }, { received: 0, pending: 0 });
                rows.push([enterprise.name, String(units.length), money(metrics.received), money(metrics.pending)]);
            });
        }
        var headings = kind === "tenant" ? ["Unidade","Inquilino","Aluguel do mês","Situação"] : kind === "partial" ? ["Unidade","Mês","Recebido","Saldo"] : kind === "closures" ? ["Unidade","Inquilino","Saída","Total","Saldo","Situação"] : kind === "late" ? ["Unidade","Inquilino","Em aberto","Histórico"] : kind === "contracts" ? ["Unidade","Inquilino","Situação","Próximo passo"] : kind === "expenses" ? ["Categoria","Total","Ano"] : kind === "reconciliation" ? ["Mês","Previsto","Aluguel recebido","Juros e multa","Em atraso","Gastos"] : ["Empreendimento","Unidades","Recebido no ano","Em aberto"];
        var enterpriseLabel = selectedEmpreendimentoId === "todos" ? "Todos os empreendimentos" : ((state.empreendimentos.find(function (item) { return item.id === selectedEmpreendimentoId; }) || {}).name || "Empreendimento");
        var periodLabel = kind === "partial" || kind === "tenant" ? months[mobileMonthIndex] + " de " + selectedYear : "Ano de " + selectedYear;
        var summary = '<div class="report-detail-metrics"><article><small>Registros encontrados</small><strong>' + rows.length + '</strong><span>' + escapeHtml(title) + '</span></article><article><small>Período</small><strong>' + escapeHtml(periodLabel) + '</strong><span>Consulta selecionada</span></article><article><small>Escopo</small><strong>' + escapeHtml(enterpriseLabel) + '</strong><span>Dados consolidados</span></article></div>';
        existing.querySelector("#reportDetailTitle").textContent = title;
        existing.querySelector("#reportDetailContent").innerHTML = summary + (rows.length ? '<div class="report-result-list">' + rows.map(function (row) { return '<article class="report-result-row">' + row.map(function (cell, index) { return '<span><small>' + escapeHtml(headings[index]) + '</small><strong>' + escapeHtml(String(cell)) + '</strong></span>'; }).join("") + '</article>'; }).join("") + '</div>' : '<div class="empty empty-inline"><p>Nenhum registro encontrado para este relatório.</p></div>');
        var emptyAction = existing.querySelector("[data-report-empty-action]");
        ModalManager.open(existing);
    }

    async function refreshTenantPortalUsageReport(modal) {
        var requestId = Number(modal.dataset.portalUsageRequest || 0) + 1;
        modal.dataset.portalUsageRequest = String(requestId);
        var units = scopedUnits().slice();
        var title = "Uso do Portal do Inquilino";
        var statusRows = [];
        var enabledCount = 0;
        var registeredCount = 0;
        if (!activateTenantPortalCloudContext()) {
            statusRows = [["—", "—", "Conecte a conta do proprietário no Portal de uma unidade para consultar os status.", "—", "—"]];
        } else {
            statusRows = await Promise.all(units.map(async function (unit) {
                var tenant = String(unit.tenantName || "").trim();
                if (!tenant) return [unit.name, "—", "Sem inquilino ativo", "—", "—"];
                if (!activeContractIdForUnit(unit)) return [unit.name, tenant, "Sem contrato ativo", "—", "—"];
                if (!String(unit.tenantEmail || "").trim()) return [unit.name, tenant, "E-mail não cadastrado", "—", "—"];
                try {
                    var result = await window.TenantInvitations.getTenantPortalStatus(
                        tenantPortalEmulatorDb,
                        { workspaceId: tenantPortalWorkspaceId(), unitId: String(unit.id) },
                        tenantPortalEmulatorAuth
                    );
                    if (result.enabled) enabledCount += 1;
                    if (result.accessActive) registeredCount += 1;
                    var hasRegistration = result.everRegistered === true || result.registered === true;
                    var labels = { pending: "Aguardando cadastro", accepted: result.accessActive ? "Cadastrado e autorizado" : hasRegistration ? "Cadastro feito; acesso inativo" : "Vínculo a confirmar", revoked: "Acesso revogado", expired: "Convite expirado", enabled: "Convite ainda não gerado", disabled: "Portal desabilitado", not_found: "Ainda não habilitado" };
                    var lastAccess = result.lastAccessAt && result.lastAccessAt.toDate
                        ? result.lastAccessAt.toDate()
                        : (result.lastAccessAt ? new Date(result.lastAccessAt) : null);
                    var lastText = lastAccess && !isNaN(lastAccess.getTime())
                        ? lastAccess.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })
                        : "Ainda não acessou";
                    var sessionCount = Number(result.sessionsLast30Days != null ? result.sessionsLast30Days : result.accessesLast30Days) || 0;
                    var frequency = hasRegistration
                        ? (result.accessCountCapped ? "100+ sessões" : sessionCount + " sessões") +
                            (!result.accessCountCapped && Number(result.activeDaysLast30Days) > 0 ? " · " + Number(result.activeDaysLast30Days) + " dias com acesso" : "")
                        : "—";
                    return [unit.name, tenant, labels[result.status] || result.status, lastText, frequency];
                } catch (error) {
                    return [unit.name, tenant, "Consulta indisponível: " + (error.message || "falha no Firebase"), "—", "—"];
                }
            }));
        }
        if (!document.body.contains(modal) || Number(modal.dataset.portalUsageRequest) !== requestId) return;
        var enterpriseLabel = selectedEmpreendimentoId === "todos" ? "Todos os empreendimentos" : ((state.empreendimentos.find(function (item) { return item.id === selectedEmpreendimentoId; }) || {}).name || "Empreendimento");
        var headings = ["Unidade", "Inquilino", "Cadastro / acesso", "Último acesso", "Sessões · 30 dias"];
        var summary = '<div class="report-detail-metrics"><article><small>Unidades na consulta</small><strong>' + units.length + '</strong><span>Escopo selecionado</span></article><article><small>Portal habilitado</small><strong>' + enabledCount + '</strong><span>' + registeredCount + ' acesso(s) ativo(s)</span></article><article><small>Sinal de uso</small><strong>Últimos 30 dias</strong><span>Conta sessões iniciadas; não mede tempo no aplicativo</span></article></div>';
        var rowsHtml = '<div class="report-result-list">' + (statusRows.length ? statusRows.map(function (row) {
            return '<article class="report-result-row">' + row.map(function (cell, index) {
                return '<span><small>' + escapeHtml(headings[index]) + '</small><strong>' + escapeHtml(String(cell)) + '</strong></span>';
            }).join("") + '</article>';
        }).join("") : '<article class="report-result-row"><span><strong>Nenhuma unidade encontrada no escopo selecionado.</strong></span></article>') + '</div>';
        modal.querySelector("#reportDetailTitle").textContent = title;
        modal.querySelector("#reportDetailDescription").textContent = "Empreendimento: " + enterpriseLabel + ". Sessão é uma abertura do portal registrada neste aparelho; não representa minutos de uso. O histórico permanece visível após revogação somente para o mesmo contrato e e-mail autorizado.";
        modal.querySelector("#reportDetailContent").innerHTML = summary + rowsHtml;
    }

    document.addEventListener("click", function (event) {
        var expenseEmpty = event.target.closest("[data-empty-expense]");
        if (expenseEmpty) openExpenseModal();
    });
    document.addEventListener("focusin", function (event) {
        if (!isMobileNavigation() || !event.target.matches(".modal input, .modal select, .modal textarea")) return;
        window.setTimeout(function () { event.target.scrollIntoView({ behavior: "smooth", block: "center" }); }, 180);
    });
    // Rateios são fluxos curtos: o fechamento fica ao lado do salvamento e
    // não precisam de um segundo atalho de Início no topo do modal.
    ["energy", "water"].forEach(function (utility) {
        var back = document.getElementById(utility + "BackHome");
        if (back) back.remove();
        var cancel = document.getElementById("cancel" + utility.charAt(0).toUpperCase() + utility.slice(1) + "Rate");
        if (cancel) cancel.textContent = "Fechar";
        var modal = document.getElementById(utility + "RateModal");
        var footer = modal && modal.querySelector(".settings-footer");
        var spacer = footer && footer.querySelector(".spacer");
        if (spacer) spacer.remove();
    });
    var energyBackHome = document.getElementById("energyBackHome");
    if (energyBackHome) energyBackHome.addEventListener("click", function () {
        ModalManager.close(energyRateModalElements().modal);
        closeMobileShortcut();
    });
    var waterBackHome = document.getElementById("waterBackHome");
    if (waterBackHome) waterBackHome.addEventListener("click", function () {
        ModalManager.close(waterRateModalElements().modal);
        closeMobileShortcut();
    });
    var emptyAddUnit = document.getElementById("emptyAddUnit");
    if (emptyAddUnit) emptyAddUnit.addEventListener("click", function () { openModal(); });
    var mergeDataButton = document.getElementById("bannerMergeData");
    if (mergeDataButton) mergeDataButton.addEventListener("click", mergeCloudData);
    var compareDataButton = document.getElementById("bannerCompareData");
    if (compareDataButton) compareDataButton.addEventListener("click", function () {
        var comparison = document.getElementById("cloudComparison");
        if (comparison) comparison.hidden = !comparison.hidden;
    });
    document.querySelectorAll("[data-report-destination]").forEach(function (button) {
        button.addEventListener("click", function () {
            var destination = button.dataset.reportDestination;
            if (destination === "energy") { openEnergyRate(); return; }
            if (destination === "water") { openWaterRate(); return; }
            if (destination === "tenant" || destination === "partial" || destination === "enterprises" || destination === "closures" || destination === "documents" || destination === "contracts" || destination === "late" || destination === "expenses" || destination === "reconciliation" || destination === "portal-usage") { openReportDetail(destination); return; }
            if (destination === "tax") { activeMobileShortcut = "tax"; showAppView("tax"); return; }
        });
    });

    document.getElementById("mobileEnergyRateNav").addEventListener("click", function () { openEnergyRate(); });
    document.getElementById("mobileWaterRateNav").addEventListener("click", function () { openWaterRate(); });
    document.getElementById("desktopEnergyRateNav").addEventListener("click", function () { openEnergyRate(); });
    document.getElementById("desktopWaterRateNav").addEventListener("click", function () { openWaterRate(); });
    document.getElementById("cancelEnergyRate").addEventListener("click", function () { ModalManager.close(energyRateModalElements().modal); });
    document.getElementById("saveEnergyRate").addEventListener("click", saveEnergyRate);
    document.getElementById("energyRateEnterprise").addEventListener("change", function () { loadEnergyRateReference(); renderEnergyHistory(); });
    document.getElementById("energyRateReference").addEventListener("change", loadEnergyRateReference);
    document.getElementById("energyRateInvoice").addEventListener("input", renderEnergyRate);
    document.getElementById("energyRateDueDate").addEventListener("change", renderEnergyBillingSummary);
    document.getElementById("energyRateInvoice").addEventListener("blur", function (event) {
        if (event.target.value === "") return;
        var value = moneyInputValue(event.target);
        if (!Number.isFinite(value)) return;
        setMoneyInput(event.target, Math.max(0, value));
        renderEnergyRate();
    });
    document.getElementById("energyRateBilledKwh").addEventListener("input", renderEnergyRate);
    document.getElementById("cancelWaterRate").addEventListener("click", function () { ModalManager.close(waterRateModalElements().modal); });
    document.getElementById("saveWaterRate").addEventListener("click", saveWaterRate);
    document.getElementById("waterRateEnterprise").addEventListener("change", function () { loadWaterRateReference(); renderWaterHistory(); });
    document.getElementById("waterRateReference").addEventListener("change", function () { loadWaterRateReference(); renderWaterHistory(); });
    document.getElementById("waterRateInvoice").addEventListener("input", renderWaterRate);
    document.getElementById("waterRateInvoice").addEventListener("blur", function (event) {
        if (!event.target.value) return;
        var value = moneyInputValue(event.target);
        if (Number.isFinite(value)) { setMoneyInput(event.target, Math.max(0, value)); renderWaterRate(); }
    });
    function toggleEnergyPayment(allocationId, unitId) {
        if (!requireWorkspacePermission("manageExpenses")) return;
        var allocation = (state.energyAllocations || []).find(function (item) { return item.id === allocationId; });
        var reading = allocation && (allocation.readings || []).find(function (item) { return item.unitId === unitId; });
        if (!reading) return;
        reading.paid = reading.paid !== true;
        reading.paidAt = reading.paid ? new Date().toISOString().slice(0, 10) : "";
        saveState();
        renderEnergyHistory();
        renderEnergyHistoricalComparison();
        render();
        persistEnergyAllocationNow(allocation).then(function (result) {
            notifyUser(result.cloud ? (reading.paid ? "Energia marcada como paga e sincronizada." : "Baixa de energia desfeita e sincronizada.") : "Alteração de energia salva neste aparelho.");
        }).catch(function () { notifyUser("A baixa de energia foi salva neste aparelho, mas a nuvem não confirmou a alteração."); });
    }
    document.addEventListener("click", function (event) {
        var paidButton = event.target.closest("[data-energy-paid]");
        if (!paidButton) return;
        toggleEnergyPayment(paidButton.dataset.energyPaid, paidButton.dataset.energyUnit);
    });
    document.addEventListener("click", function (event) {
        var toggleButton = event.target.closest("[data-energy-toggle]");
        if (!toggleButton) return;
        toggleEnergyPayment(toggleButton.dataset.energyToggle, toggleButton.dataset.energyUnit);
    });

    function toggleWaterPayment(allocationId, unitId) {
        if (!requireWorkspacePermission("manageExpenses")) return;
        var allocation = (state.waterAllocations || []).find(function (item) { return item.id === allocationId; });
        var reading = allocation && (allocation.readings || []).find(function (item) { return item.unitId === unitId; });
        if (!reading) return;
        reading.paid = reading.paid !== true;
        reading.paidAt = reading.paid ? new Date().toISOString().slice(0, 10) : "";
        saveState();
        renderWaterHistory();
        render();
        persistWaterAllocationNow(allocation).then(function (result) {
            notifyUser(result.cloud ? (reading.paid ? "Água marcada como paga e sincronizada." : "Baixa de água desfeita e sincronizada.") : "Alteração de água salva neste aparelho.");
        }).catch(function () { notifyUser("A baixa de água foi salva neste aparelho, mas a nuvem não confirmou a alteração."); });
    }
    document.addEventListener("click", function (event) {
        var toggleButton = event.target.closest("[data-water-toggle]");
        if (!toggleButton) return;
        toggleWaterPayment(toggleButton.dataset.waterToggle, toggleButton.dataset.waterUnit);
    });

    document.addEventListener("click", function (event) {
        var button = event.target.closest("[data-energy-open]"); if (!button) return;
        var record = (state.energyAllocations || []).find(function (item) { return item.id === button.dataset.energyOpen; });
        if (record) openEnergyRate(record.reference, record.enterpriseId);
    });
    document.addEventListener("click", function (event) {
        var button = event.target.closest("[data-water-open]"); if (!button) return;
        var record = (state.waterAllocations || []).find(function (item) { return item.id === button.dataset.waterOpen; });
        if (record) openWaterRate(record.reference, record.enterpriseId);
    });
    document.addEventListener("click", function (event) {
        var button = event.target.closest("[data-energy-delete]");
        if (!button) return;
        deleteUtilityAllocation("energy", button.dataset.energyDelete);
    });
    document.addEventListener("click", function (event) {
        var button = event.target.closest("[data-water-delete]");
        if (!button) return;
        deleteUtilityAllocation("water", button.dataset.waterDelete);
    });

    document.addEventListener("click", function (event) {
        var button = event.target.closest("[data-energy-image]"); if (!button) return;
        var record=(state.energyAllocations||[]).find(function(item){return item.id===button.dataset.energyImage;}), reading=record&&record.readings.find(function(item){return item.unitId===button.dataset.energyUnit;}); if(!record||!reading)return;
        energyShareImage(record,reading).toBlob(function(blob){var file=new File([blob],"rateio-"+record.reference+"-"+reading.unitName.replace(/\s+/g,"-")+".png",{type:"image/png"});if(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){navigator.share({title:"Rateio de energia",files:[file]}).catch(function(){});return;}var link=document.createElement("a");link.href=URL.createObjectURL(blob);link.download=file.name;link.click();setTimeout(function(){URL.revokeObjectURL(link.href);},500);},"image/png");
    });
    document.addEventListener("click", function (event) {
        var button = event.target.closest("[data-water-image]"); if (!button) return;
        var record = (state.waterAllocations || []).find(function (item) { return item.id === button.dataset.waterImage; });
        var reading = record && (record.readings || []).find(function (item) { return item.unitId === button.dataset.waterUnit; });
        if (!record || !reading) return;
        waterShareImage(record, reading).toBlob(function (blob) {
            var file = new File([blob], "rateio-agua-" + record.reference + "-" + reading.unitName.replace(/\s+/g, "-") + ".png", { type: "image/png" });
            if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ title: "Rateio de água", files: [file] }).catch(function () {}); return; }
            var link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = file.name; link.click(); setTimeout(function () { URL.revokeObjectURL(link.href); }, 500);
        }, "image/png");
    });

    bindTenantPortalControls();
    renderTenantPortalPanel();

})();
