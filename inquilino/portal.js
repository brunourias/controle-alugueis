"use strict";

(() => {
  const appEl = document.querySelector("#app");
  const navEl = document.querySelector("#nav");
  const toastEl = document.querySelector("#toast");
  const installButton = document.querySelector("#installButton");
  const installHelp = document.querySelector("#installHelp");
  const homeButton = document.querySelector("#homeButton");
  const tabs = [
    ["inicio", "⌂", "Início"], ["parcelas", "▤", "Parcelas"], ["rateios", "⚡", "Água/luz"],
    ["avisos", "✉", "Avisos"], ["recibos", "▧", "Recibos"], ["contrato", "▣", "Contrato"], ["pix", "◇", "PIX"]
  ];
  const state = { app: null, auth: null, db: null, user: null, invitationId: null, invitation: null,
    contracts: [], views: new Map(), requests: new Map(), selectedContractId: null, unsubscribe: null, viewUnsubscribes: [], tab: "inicio", busy: false,
    showOpeningPaymentNotice: true };
  let installPrompt = null;
  let chargeRefreshTimer = null;

  const money = value => Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const escapeHtml = value => String(value == null ? "" : value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const date = value => {
    if (!value) return "Não informado";
    if (typeof value.toDate === "function") value = value.toDate();
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
    const parsed = value instanceof Date ? value : dateOnly
      ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
      : new Date(value);
    return Number.isNaN(parsed.getTime()) ? escapeHtml(value) : parsed.toLocaleDateString("pt-BR");
  };
  const monthName = period => {
    const match = /^(\d{4})-(\d{2})$/.exec(String(period || ""));
    return match ? new Date(Number(match[1]), Number(match[2]) - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) : "Período";
  };
  const toast = message => {
    toastEl.textContent = message;
    toastEl.classList.add("visible");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => toastEl.classList.remove("visible"), 3600);
  };
  const currentView = () => {
    const view = state.views.get(state.selectedContractId) || null;
    return view && window.TenantLateCharges && typeof window.TenantLateCharges.refreshProjection === "function"
      ? window.TenantLateCharges.refreshProjection(view, new Date())
      : view;
  };
  const sortedInstallments = view => (view && Array.isArray(view.installments) ? [...view.installments] : []).sort((a, b) => String(b.period).localeCompare(String(a.period)));
  const paymentAlerts = view => (window.TenantPaymentAlerts && typeof window.TenantPaymentAlerts.list === "function" ? window.TenantPaymentAlerts.list(view) : []).map(row => ({
      ...row,
      title: row.days < 0 ? "Parcela vencida" : row.days === 0 ? "Parcela vence hoje" : `Parcela vence em ${row.days} ${row.days === 1 ? "dia" : "dias"}`,
      detail: `${monthName(row.item.period)} · ${row.days < 0 ? `vencida há ${Math.abs(row.days)} ${Math.abs(row.days) === 1 ? "dia" : "dias"}` : row.days === 0 ? "pague até hoje" : `vencimento em ${row.days} ${row.days === 1 ? "dia" : "dias"}`}`,
      amount: row.item.totalDue != null && Number.isFinite(Number(row.item.totalDue)) && Number(row.item.totalDue) > 0 ? Number(row.item.totalDue) : row.balance
    }));
  const statusTone = value => /atras|vencid/i.test(value || "") ? "late" : /parcial/i.test(value || "") ? "info" : /pago/i.test(value || "") ? "paid" : "pending";
  const utilityStatus = item => {
    if (item.needsReview) return "Conferir";
    if (item.paid) return "Pago";
    const today = new Date();
    const localToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    return item.dueDate && item.dueDate < localToday ? "Em atraso" : "Pendente";
  };
  const setHomeScreen = enabled => {
    appEl.classList.toggle("portal-home-screen", enabled);
    document.body.classList.toggle("portal-home-screen", enabled);
  };

  function initialize() {
    if (!window.TenantInvitations || !window.firebase) {
      renderFatal("O Firebase SDK do portal não carregou. Verifique a conexão local e recarregue.");
      return;
    }
    try {
      state.app = TenantInvitations.appForCurrentEnvironment();
      state.auth = state.app.auth();
      state.db = state.app.firestore();
      state.invitationId = new URL(location.href).searchParams.get("convite") || new URL(location.href).searchParams.get("invite") || null;
      const environmentTag = document.querySelector("#environmentTag");
      const environmentNotice = document.querySelector("#environmentNotice");
      const isEmulator = ["localhost", "127.0.0.1"].includes(location.hostname);
      if (environmentTag) environmentTag.textContent = isEmulator ? "EMULADOR LOCAL" : "PORTAL SEGURO";
      if (environmentNotice) environmentNotice.textContent = isEmulator
        ? "Ambiente local de validação. Os dados vêm somente do Firebase Emulator; nenhuma informação de produção é usada."
        : "Acesso vinculado ao seu contrato. Você só verá as informações autorizadas para sua conta.";
      state.auth.onAuthStateChanged(user => {
        state.user = user;
        stopAccessListener();
        if (!user) {
          state.contracts = [];
          state.views.clear();
          state.requests.clear();
          state.invitation = null;
          renderLogin();
          return;
        }
        if (state.invitationId && String(user.email || "").toLowerCase() === String(TenantInvitations.demoOwnerEmail || "").toLowerCase()) {
          // The admin preview shares local Auth persistence in the browser.
          // Never treat the owner session as the invited tenant identity.
          state.auth.signOut().catch(() => {});
          return;
        }
        if (state.invitationId) validateInvitation(); else loadContracts();
      });
    } catch (error) {
      renderFatal(error.message || "Não foi possível conectar ao serviço de acesso do portal.");
    }
  }

  function renderFatal(message) {
    setHomeScreen(false);
    navEl.hidden = true;
    appEl.innerHTML = `<section class="auth-card"><div class="eyebrow">PORTAL DO INQUILINO</div><h1>Não foi possível conectar</h1><p class="muted">${escapeHtml(message)}</p><p class="small muted">Endereço: ${escapeHtml(location.origin)}</p></section>`;
  }

  function renderLogin() {
    setHomeScreen(false);
    navEl.hidden = true;
    const inviteMessage = state.invitationId ? `<div class="inline-notice">Você recebeu um convite. Entre com uma Conta Google usando exatamente o e-mail autorizado.</div>` : "";
    appEl.innerHTML = `<section class="auth-card"><div class="eyebrow">PORTAL DO INQUILINO</div><h1>Seu aluguel, com clareza.</h1><p class="muted">Acompanhe parcelas, pagamentos, recibos e os dados do seu contrato em um só lugar.</p>${inviteMessage}<button class="primary wide" type="button" data-action="google-login" ${state.busy ? "disabled" : ""}>${state.busy ? "Conectando…" : "Entrar com Conta Google"}</button><p class="small muted center">Pode ser Gmail, Hotmail ou Outlook, desde que esse endereço esteja cadastrado em uma Conta Google. O e-mail deve ser o mesmo do convite.</p></section>`;
  }

  async function signInGoogle() {
    state.busy = true;
    renderLogin();
    try {
      const provider = new firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await state.auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
      await state.auth.signInWithPopup(provider);
    } catch (error) {
      state.busy = false;
      renderLogin();
      toast(error.code === "auth/popup-closed-by-user" ? "A janela de autenticação foi fechada." : (error.message || "Não foi possível entrar com Google."));
    }
  }

  async function validateInvitation() {
    state.busy = true;
    appEl.innerHTML = `<section class="loading-card">Validando convite e e-mail…</section>`;
    navEl.hidden = true;
    try {
      const result = await TenantInvitations.validateTenantInvitation(state.db, state.invitationId, state.auth);
      state.busy = false;
      if (!result.valid) {
        state.invitation = null;
        renderInvitationError(result.reason);
        return;
      }
      state.invitation = result.invitation;
      renderInvitationAcceptance();
    } catch (error) {
      state.busy = false;
      if (error && error.code === "permission-denied") {
        try {
          const accessRows = await TenantInvitations.getTenantAccessStatus(state.db, state.user.uid, null, state.auth);
          if (Array.isArray(accessRows) && accessRows.some(item => item.active === true && item.contractId)) {
            state.invitationId = null;
            state.invitation = null;
            const url = new URL(location.href);
            url.searchParams.delete("convite");
            url.searchParams.delete("invite");
            history.replaceState({}, "", url.pathname + url.search + url.hash);
            await loadContracts();
            toast("Seu acesso já estava ativado. O portal foi aberto neste aparelho.");
            return;
          }
        } catch (_) { /* keep the generic, non-revealing invitation error below */ }
      }
      const reason = error && error.code === "permission-denied" ? "invalid_or_email_mismatch" : (error.message || "Não foi possível validar este convite.");
      renderInvitationError(reason);
    }
  }

  function renderInvitationError(reason) {
    const copy = {
      expired: "Este convite expirou. Peça ao proprietário para gerar um novo link.",
      invalid_or_email_mismatch: "Não foi possível confirmar este convite para a conta conectada. Confira se o e-mail autorizado é o mesmo da Conta Google. Se você já ativou o acesso em outro aparelho, não precisa usar o convite de novo: abra o portal sem o código e entre com a mesma conta. Se ainda não ativou, o convite pode ter expirado, sido revogado ou ter vindo do emulador local; peça ao proprietário um novo link publicado.",
      email_mismatch: "A conta Google usada não corresponde ao e-mail autorizado neste convite.",
      used_or_revoked: "Este convite já foi utilizado ou foi revogado.",
      invalid: "O link de convite é inválido. Confira o link ou solicite outro ao proprietário."
    };
    navEl.hidden = true;
    appEl.innerHTML = `<section class="auth-card"><div class="eyebrow">CONVITE</div><h1>Não foi possível ativar</h1><p class="muted">${escapeHtml(copy[reason] || reason || "Convite indisponível.")}</p><p class="small">Conta conectada: ${escapeHtml(state.user && state.user.email)}</p><button class="secondary" data-action="logout" type="button">Sair e trocar de conta</button></section>`;
  }

  function renderInvitationAcceptance() {
    navEl.hidden = true;
    appEl.innerHTML = `<section class="auth-card"><div class="eyebrow">CONVITE VALIDADO</div><h1>Ativar acesso ao contrato</h1><p class="muted">O convite está vinculado a <strong>${escapeHtml(state.user.email)}</strong>. Ao continuar, este acesso ficará ligado à sua conta enquanto o contrato estiver autorizado.</p><div class="summary-line"><span>Acesso</span><strong>Contrato autorizado pelo proprietário</strong></div><button class="primary wide" type="button" data-action="accept-invite" ${state.busy ? "disabled" : ""}>${state.busy ? "Ativando…" : "Ativar meu acesso"}</button><button class="text-button wide" type="button" data-action="logout">Sair</button></section>`;
  }

  async function acceptInvitation() {
    if (state.busy) return;
    state.busy = true;
    renderInvitationAcceptance();
    try {
      await TenantInvitations.acceptTenantInvitation(state.db, state.invitationId, state.auth);
      state.invitationId = null;
      history.replaceState({}, "", location.pathname);
      state.busy = false;
      await loadContracts();
      toast("Acesso ao contrato ativado.");
    } catch (error) {
      state.busy = false;
      renderInvitationError(error.message || "Não foi possível ativar o convite.");
    }
  }

  async function loadContracts() {
    navEl.hidden = true;
    appEl.innerHTML = `<section class="loading-card">Buscando seus contratos autorizados…</section>`;
    try {
      const accessRows = await TenantInvitations.getTenantAccessStatus(state.db, state.user.uid, null, state.auth);
      const active = (accessRows || []).filter(item => item.active === true && item.contractId);
      const loaded = await Promise.all(active.map(async access => {
        try {
          const projection = await TenantInvitations.getTenantContractView(state.db, access.contractId, state.auth);
          return { access, projection };
        } catch (_) { return null; }
      }));
      state.contracts = loaded.filter(Boolean);
      state.views = new Map(state.contracts.map(item => [item.access.contractId, item.projection]));
      await Promise.all(state.contracts.map(async item => {
        const sessionKey = "tenant-portal-session:" + state.user.uid + ":" + item.access.contractId;
        try {
          if (sessionStorage.getItem(sessionKey)) return;
          sessionStorage.setItem(sessionKey, "pending");
          await TenantInvitations.recordTenantPortalAccess(state.db, item.access.contractId, state.auth);
          sessionStorage.setItem(sessionKey, "recorded");
        } catch (error) {
          try { sessionStorage.removeItem(sessionKey); } catch (_) { /* storage may be unavailable */ }
          // Usage telemetry must never prevent an authorized tenant from
          // seeing their contract. Firestore rules remain the authority.
          console.warn("Portal do Inquilino: não foi possível registrar o acesso", error);
        }
      }));
      const requestsByContract = await Promise.all(state.contracts.map(async item => {
        try { return [item.access.contractId, await TenantInvitations.listTenantMaintenanceRequests(state.db, item.access.contractId, state.auth)]; }
        catch (_) { return [item.access.contractId, []]; }
      }));
      state.requests = new Map(requestsByContract);
      state.selectedContractId = state.contracts[0] ? state.contracts[0].access.contractId : null;
      if (!state.contracts.length) {
        renderNoAccess();
        return;
      }
      watchAccess();
      renderPortal(state.tab);
    } catch (error) {
      renderFatal(error.message || "Não foi possível carregar seus contratos.");
    }
  }

  function watchAccess() {
    stopAccessListener();
    if (!state.user) return;
    state.contracts.forEach(item => {
      const contractId = item.access.contractId;
      const unsubscribeView = state.db.collection("tenantViews").doc(contractId).onSnapshot(snapshot => {
        if (!snapshot.exists || snapshot.data().tenantUid !== state.user.uid || snapshot.data().enabled !== true) {
          state.contracts = state.contracts.filter(contract => contract.access.contractId !== contractId);
          state.views.delete(contractId);
          if (state.selectedContractId === contractId) state.selectedContractId = state.contracts[0] && state.contracts[0].access.contractId;
          if (!state.contracts.length) { stopAccessListener(); renderRevoked(); }
          else renderPortal(state.tab);
          return;
        }
        state.views.set(contractId, snapshot.data());
        if (state.selectedContractId === contractId) renderPortal(state.tab);
      }, error => {
        if (error.code === "permission-denied") {
          state.contracts = state.contracts.filter(contract => contract.access.contractId !== contractId);
          state.views.delete(contractId);
          if (!state.contracts.length) { stopAccessListener(); renderRevoked(); }
        }
      });
      state.viewUnsubscribes.push(unsubscribeView);
      const projection = state.views.get(contractId);
      if (projection) {
        const unsubscribeRequests = state.db.collection("tenantRequests")
          .where("ownerId", "==", String(projection.ownerId))
          .where("workspaceId", "==", String(projection.workspaceId))
          .where("unitId", "==", String(projection.unitId))
          .where("tenantUid", "==", state.user.uid)
          .where("contractId", "==", String(contractId))
          .onSnapshot(snapshot => {
            state.requests.set(contractId, snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
              .sort((left, right) => (right.createdAt && right.createdAt.toMillis ? right.createdAt.toMillis() : 0) -
                (left.createdAt && left.createdAt.toMillis ? left.createdAt.toMillis() : 0)));
            if (state.selectedContractId === contractId && state.tab === "contrato") renderPortal(state.tab);
          }, error => {
            if (error.code === "permission-denied") state.requests.set(contractId, []);
          });
        state.viewUnsubscribes.push(unsubscribeRequests);
      }
    });
    state.unsubscribe = state.db.collection("tenantAccess").doc(state.user.uid).collection("contracts")
      .onSnapshot(snapshot => {
        const activeIds = new Set(snapshot.docs.filter(doc => doc.data().active === true).map(doc => doc.id));
        const removed = state.contracts.filter(item => !activeIds.has(item.access.contractId));
        if (removed.length) {
          state.contracts = state.contracts.filter(item => activeIds.has(item.access.contractId));
          removed.forEach(item => state.views.delete(item.access.contractId));
          if (!activeIds.has(state.selectedContractId)) state.selectedContractId = state.contracts[0] && state.contracts[0].access.contractId;
          if (!state.contracts.length) {
            stopAccessListener();
            renderRevoked();
          } else renderPortal(state.tab);
        }
      }, error => {
        if (error.code === "permission-denied") {
          state.contracts = [];
          state.views.clear();
          stopAccessListener();
          renderRevoked();
        }
      });
  }

  function stopAccessListener() {
    if (state.unsubscribe) state.unsubscribe();
    state.unsubscribe = null;
    state.viewUnsubscribes.forEach(unsubscribe => unsubscribe());
    state.viewUnsubscribes = [];
  }

  function renderNoAccess() {
    setHomeScreen(false);
    navEl.hidden = true;
    appEl.innerHTML = `<section class="auth-card"><div class="eyebrow">ACESSO AO PORTAL</div><h1>Nenhum contrato vinculado</h1><p class="muted">Esta conta ainda não tem um contrato autorizado. Abra o link individual enviado pelo proprietário, ou peça que ele confira o e-mail cadastrado no convite.</p><div class="account-row"><span>Conta conectada</span><strong>${escapeHtml(state.user.email || "E-mail indisponível")}</strong></div><button class="secondary" type="button" data-action="logout">Sair</button></section>`;
  }

  function renderRevoked() {
    setHomeScreen(false);
    navEl.hidden = true;
    appEl.innerHTML = `<section class="auth-card"><div class="eyebrow">ACESSO ENCERRADO</div><h1>Este contrato não está mais disponível</h1><p class="muted">O proprietário encerrou ou revogou a autorização. Os dados deste contrato foram removidos da tela e não podem mais ser consultados.</p><button class="secondary" type="button" data-action="logout">Sair da conta</button></section>`;
  }

  function contractPicker() {
    if (state.contracts.length < 2) return "";
    return `<label class="contract-picker"><span>Contrato</span><select id="contractSelect">${state.contracts.map(item => `<option value="${escapeHtml(item.access.contractId)}" ${item.access.contractId === state.selectedContractId ? "selected" : ""}>${escapeHtml(item.projection.unitName || item.projection.unitId)}</option>`).join("")}</select></label>`;
  }

  function renderPortal(tab) {
    if (!currentView()) { renderNoAccess(); return; }
    state.tab = tab;
    setHomeScreen(tab === "inicio");
    navEl.hidden = false;
    const view = currentView();
    const noticeCount = paymentAlerts(view).length + (Array.isArray(view.notices) ? view.notices.filter(item => item && item.active !== false).length : 0);
    navEl.innerHTML = tabs.map(([id, icon, label]) => `<button type="button" data-tab="${id}" ${id === tab ? 'aria-current="page"' : ""}><span aria-hidden="true">${icon}</span>${label}${id === "avisos" && noticeCount ? `<b class="nav-alert-count" aria-label="${noticeCount} avisos disponíveis">${noticeCount > 99 ? "99+" : noticeCount}</b>` : ""}</button>`).join("");
    const panels = { inicio: renderHome(view), parcelas: renderInstallments(view), rateios: renderUtilities(view), avisos: renderNotices(view), recibos: renderReceipts(view), contrato: renderContract(view), pix: renderPix(view) };
    const openingNotice = state.showOpeningPaymentNotice && tab !== "inicio" ? renderOpeningPaymentNotice(view) : "";
    state.showOpeningPaymentNotice = false;
    appEl.innerHTML = `${openingNotice}${contractPicker()}${panels[tab] || panels.inicio}`;
  }

  function renderOpeningPaymentNotice(view) {
    const summary = TenantPaymentAlerts.openingSummary(view);
    if (summary.kind === "clear") {
      return `<section class="payment-opening-notice is-clear" role="status"><span class="payment-opening-icon" aria-hidden="true">✓</span><div><div class="eyebrow">RESUMO DO PAGAMENTO</div><strong>Você está em dia</strong><p>Não há parcelas vencidas ou com vencimento nos próximos 5 dias.</p></div><button class="payment-opening-dismiss" type="button" data-action="dismiss-payment-opening" aria-label="Fechar aviso">×</button></section>`;
    }
    const item = summary.item;
    const title = summary.kind === "late"
      ? (summary.lateCount === 1 ? "Você tem uma parcela em atraso" : `Você tem ${summary.lateCount} parcelas em atraso`)
      : summary.kind === "today"
        ? (summary.todayCount === 1 ? "Sua parcela vence hoje" : `${summary.todayCount} parcelas vencem hoje`)
        : `Sua parcela vence em ${summary.days} ${summary.days === 1 ? "dia" : "dias"}`;
    const dateLine = summary.kind === "late"
      ? `Venceu em ${date(item.dueDate)} · ${Math.abs(summary.days)} ${Math.abs(summary.days) === 1 ? "dia de atraso" : "dias de atraso"}`
      : summary.kind === "today" ? `Vencimento hoje · ${monthName(item.period)}` : `Vencimento em ${date(item.dueDate)} · ${monthName(item.period)}`;
    const extra = summary.count > 1 ? ` Há mais ${summary.count - 1} ${summary.count - 1 === 1 ? "parcela" : "parcelas"} na janela de atenção.` : "";
    return `<section class="payment-opening-notice is-${summary.kind}" role="alert"><span class="payment-opening-icon" aria-hidden="true">${summary.kind === "late" ? "!" : "⌛"}</span><div class="payment-opening-copy"><div class="eyebrow">AVISO DE PAGAMENTO</div><strong>${escapeHtml(title)}</strong><p>${escapeHtml(dateLine)}. Saldo publicado: <b>${money(summary.amount)}</b>.${escapeHtml(extra)}</p><button class="secondary" type="button" data-open-tab="parcelas">Ver parcelas</button></div><button class="payment-opening-dismiss" type="button" data-action="dismiss-payment-opening" aria-label="Fechar aviso">×</button></section>`;
  }

  function scheduleChargeRefresh() {
    clearTimeout(chargeRefreshTimer);
    const now = new Date();
    const nextLocalDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    chargeRefreshTimer = setTimeout(() => {
      if (state.user && currentView()) renderPortal(state.tab);
      scheduleChargeRefresh();
    }, Math.max(1000, nextLocalDay.getTime() - now.getTime()));
  }

  function renderHome(view) {
    const installments = sortedInstallments(view);
    const now = new Date();
    const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const paymentSummary = TenantPaymentAlerts.openingSummary(view);
    const currentPeriodItem = installments.find(item => item.period === currentPeriod);
    const nearestOpen = installments.filter(item => Number(item.balance) > 0).sort((a, b) => String(a.dueDate || a.period).localeCompare(String(b.dueDate || b.period)))[0];
    const current = paymentSummary.item || (currentPeriodItem && Number(currentPeriodItem.balance) > 0 ? currentPeriodItem : null) || nearestOpen || currentPeriodItem || installments[0];
    const alerts = paymentAlerts(view);
    const overdue = alerts.filter(item => item.kind === "late").length;
    const property = [view.propertyName, view.unitName].filter(Boolean).join(" · ");
    const currentDays = current ? TenantPaymentAlerts.daysUntilDue(current.dueDate) : null;
    const openingMessage = current && current.needsReview === true ? "Esta parcela aguarda conferência do proprietário."
      : paymentSummary.kind === "late"
        ? (paymentSummary.lateCount === 1 ? "Você tem uma parcela em atraso" : `Você tem ${paymentSummary.lateCount} parcelas em atraso`)
        : paymentSummary.kind === "today" ? "Sua parcela vence hoje"
          : paymentSummary.kind === "upcoming" ? `Sua parcela vence em ${paymentSummary.days} ${paymentSummary.days === 1 ? "dia" : "dias"}`
            : Number(current && current.balance) > 0 && currentDays !== null ? `Próxima parcela em ${currentDays} ${currentDays === 1 ? "dia" : "dias"}`
              : current ? "Você está em dia" : "Nenhuma parcela publicada ainda";
    return `<section class="home-welcome"><div class="eyebrow">SEU CONTRATO</div><h1>Olá, ${escapeHtml((view.tenantName || state.user.displayName || "").split(" ")[0] || "bem-vindo")}</h1><p class="muted home-property">${escapeHtml(property || "Contrato autorizado")}</p></section>${current ? renderHomePaymentCard(current, paymentSummary, openingMessage, view) : `<section class="home-payment-card is-clear"><div class="eyebrow">SEU ALUGUEL</div><h2>Nenhuma parcela publicada ainda</h2><p class="home-payment-message">Quando o proprietário publicar uma parcela, ela aparecerá aqui.</p><button class="secondary" type="button" data-open-tab="parcelas">Ver parcelas</button></section>`}<div class="metric-grid home-metric-grid"><article class="metric"><span>Parcelas em aberto</span><strong>${installments.filter(item => Number(item.balance) > 0).length}</strong></article><article class="metric ${overdue ? "metric-alert" : ""}"><span>Em atraso</span><strong>${overdue}</strong></article></div>`;
  }

  function renderHomePaymentCard(item, summary, openingMessage, view) {
    const review = item.needsReview === true;
    const openBalance = Number(item.balance) > 0;
    const amountDue = Number(item.totalDue) > 0 ? Number(item.totalDue) : Number(item.balance);
    const status = review ? "Conferir" : summary.kind === "late" ? "Em atraso" : summary.kind === "today" ? "Vence hoje" : summary.kind === "upcoming" ? `Vence em ${summary.days} ${summary.days === 1 ? "dia" : "dias"}` : String(item.status || (openBalance ? "Pendente" : "Pago"));
    const kind = summary.kind !== "clear" ? summary.kind : review ? "review" : openBalance ? "pending" : "paid";
    const statusClass = review ? "pending" : kind === "late" ? "late" : kind === "upcoming" ? "info" : statusTone(status);
    const message = review ? "Esta parcela aguarda conferência do proprietário." : summary.kind === "late"
      ? `Venceu em ${date(item.dueDate)} · ${Math.abs(summary.days)} ${Math.abs(summary.days) === 1 ? "dia de atraso" : "dias de atraso"}`
      : summary.kind === "today" ? `Vencimento hoje · ${date(item.dueDate)}`
        : summary.kind === "upcoming" ? `Vencimento em ${date(item.dueDate)}`
          : openBalance ? `Vencimento em ${date(item.dueDate)}` : "Parcela quitada";
    const received = Number(item.received) || 0;
    const charges = Number(item.fine) + Number(item.interest);
    const showBreakdown = !review && openBalance && (received > 0 || Number(item.discounted) > 0 || charges > 0 || Math.abs(amountDue - Number(item.amount)) > 0.009);
    const details = showBreakdown ? `<div class="home-payment-details">${received > 0 ? `<div><span>Já pago</span><strong>${money(received)}</strong></div>` : ""}${Number(item.discounted) > 0 ? `<div><span>Desconto</span><strong>−${money(item.discounted)}</strong></div>` : ""}${Number(item.fine) > 0 ? `<div><span>Multa</span><strong>${money(item.fine)}</strong></div>` : ""}${Number(item.interest) > 0 ? `<div><span>Juros</span><strong>${money(item.interest)}</strong></div>` : ""}</div>` : "";
    const pix = view.pix || {};
    const pixValue = pix.copyPaste || pix.key || "";
    const pixButton = pixValue
      ? `<button class="secondary" type="button" data-action="copy-pix" data-copy="${escapeHtml(pixValue)}">Copiar PIX</button>`
      : `<button class="secondary" type="button" data-open-tab="pix">Ver PIX</button>`;
    return `<section class="home-payment-card is-${kind}"><div class="home-payment-head"><div><div class="eyebrow">PARCELA EM DESTAQUE</div><h2>${escapeHtml(monthName(item.period))}</h2></div><span class="status-badge ${statusClass}">${escapeHtml(status)}</span></div><p class="home-payment-message">${escapeHtml(openingMessage || message)}</p><div class="home-payment-amount"><span>${review ? "Situação" : openBalance ? "Total para pagar" : "Valor recebido"}</span><strong>${review ? "Em conferência" : money(openBalance ? amountDue : received || item.amount)}</strong></div><div class="home-payment-meta"><span>Vencimento</span><strong>${escapeHtml(date(item.dueDate))}</strong></div>${details}<div class="home-payment-actions"><button class="primary" type="button" data-open-tab="parcelas">Ver parcelas</button>${pixButton}</div></section>`;
  }

  function installmentCard(item, compact, priorityKind) {
    const priorityDays = priorityKind && priorityKind !== "clear" ? TenantPaymentAlerts.daysUntilDue(item.dueDate) : null;
    const priorityStatus = priorityKind === "late" ? "Em atraso" : priorityKind === "today" ? "Vence hoje" : priorityKind === "upcoming" && priorityDays !== null ? `Vence em ${priorityDays} ${priorityDays === 1 ? "dia" : "dias"}` : "";
    const label = priorityStatus || item.status || (Number(item.balance) > 0 ? "Pendente" : "Pago");
    const payments = Array.isArray(item.payments) ? item.payments : [];
    const review = item.needsReview === true;
    const detail = Number(item.balance) > 0 ? `<div class="money-line"><span>${compact ? "Total para pagar" : "Saldo calculado"}</span><strong>${money(item.totalDue == null ? item.balance : item.totalDue)}</strong></div>` : Number(item.received) > 0 ? `<div class="money-line"><span>Recebido</span><strong>${money(item.received)}</strong></div>` : Number(item.discounted) > 0 ? `<div class="money-line"><span>Situação</span><strong>Quitada com desconto</strong></div>` : `<div class="money-line"><span>Situação</span><strong>${/pago/i.test(label) ? "Pago · valor não detalhado" : escapeHtml(label)}</strong></div>`;
    return `<article class="installment-card ${compact ? "compact" : ""} ${priorityKind && priorityKind !== "clear" ? `payment-priority is-${priorityKind}` : ""}"><div class="installment-head"><div><strong>${escapeHtml(monthName(item.period))}</strong><small>Vencimento ${date(item.dueDate)}</small></div><span class="status-badge ${review ? "pending" : statusTone(label)}">${review ? "Conferir" : escapeHtml(label)}</span></div>${review ? `<p class="inline-notice small">Este período precisa de conferência pelo proprietário; os valores foram ocultados para evitar um saldo incorreto.</p>` : `<div class="money-line"><span>Aluguel</span><strong>${money(item.amount)}</strong></div>${Number(item.balance) > 0 && Number(item.received) > 0 ? `<div class="money-line"><span>Já recebido</span><strong>${money(item.received)}</strong></div>` : ""}${Number(item.discounted) > 0 ? `<div class="money-line"><span>Desconto concedido</span><strong>−${money(item.discounted)}</strong></div>` : ""}${Number(item.fine) > 0 ? `<div class="money-line charge"><span>Multa</span><strong>${money(item.fine)}</strong></div>` : ""}${Number(item.interest) > 0 ? `<div class="money-line charge"><span>Juros</span><strong>${money(item.interest)}</strong></div>` : ""}${detail}${payments.length ? `<small class="payment-count">${payments.length} ${payments.length === 1 ? "lançamento" : "lançamentos"} de pagamento</small>` : ""}`}</article>`;
  }

  function renderInstallments(view) {
    const items = sortedInstallments(view);
    return `<div class="eyebrow">ACOMPANHAMENTO FINANCEIRO</div><h1>Parcelas</h1><p class="muted">Valores e situações do seu contrato.</p>${items.length ? items.map(item => installmentCard(item, false)).join("") : `<section class="empty-card">Nenhuma parcela foi disponibilizada ainda.</section>`}<p class="small muted">Em parcelas abertas, juros e multa são recalculados até hoje conforme as taxas configuradas pelo proprietário. Os pagamentos registrados não são alterados.</p>`;
  }

  function renderUtilities(view) {
    const utilities = Array.isArray(view.utilities) ? [...view.utilities].sort((a, b) => String(b.period).localeCompare(String(a.period))) : [];
    const icon = item => item.kind === "água" ? "💧" : "⚡";
    const title = item => item.kind === "água" ? "Rateio de água" : "Rateio de energia";
    return `<div class="eyebrow">CONSUMOS DA SUA UNIDADE</div><h1>Água e energia</h1><p class="muted">Consumos, valores e situação dos rateios publicados.</p>${utilities.length ? utilities.map(item => { const status = utilityStatus(item); return `<article class="utility-card"><div class="utility-head"><span class="utility-icon">${icon(item)}</span><div><strong>${title(item)}</strong><small>${escapeHtml(monthName(item.period))}</small></div><span class="status-badge ${statusTone(status)}">${status}</span></div>${item.needsReview ? `<p class="inline-notice small">Este rateio coincide com uma mudança de contrato ou cadastro de inquilino. Peça ao proprietário para confirmar a competência antes de considerar o valor.</p>` : `<div class="money-line"><span>Consumo</span><strong>${item.usage == null ? "Não informado" : `${Number(item.usage).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} ${escapeHtml(item.unitLabel)}`}</strong></div><div class="money-line"><span>Valor do rateio</span><strong>${money(item.amount)}</strong></div><div class="money-line"><span>Vencimento</span><strong>${date(item.dueDate)}</strong></div>${item.paid && item.paidAt ? `<div class="money-line"><span>Pago em</span><strong>${date(item.paidAt)}</strong></div>` : ""}<p class="small muted">${item.paid ? "Pagamento marcado pelo proprietário." : "Confirme a forma de pagamento com o proprietário; o portal não inicia pagamentos."}</p>`}</article>`; }).join("") : `<section class="empty-card"><strong>Nenhum rateio publicado</strong><p>Quando houver um rateio de água ou energia para sua unidade, ele aparecerá aqui.</p></section>`}`;
  }

  function renderNotices(view) {
    const notices = Array.isArray(view.notices) ? [...view.notices].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))) : [];
    const alerts = paymentAlerts(view);
    const paymentCards = alerts.map(alert => `<article class="notice-card payment-alert-card is-${alert.kind}"><div class="notice-card-icon">${alert.kind === "late" ? "!" : "⌛"}</div><div class="notice-card-body"><div class="notice-card-meta"><span>${alert.kind === "late" ? "Atenção: vencida" : "Lembrete de vencimento"}</span><time>${date(alert.item.dueDate)}</time></div><h2>${escapeHtml(alert.title)}</h2><p>${escapeHtml(alert.detail)}</p><strong class="payment-alert-amount">Saldo publicado: ${money(alert.amount)}</strong></div></article>`).join("");
    const ownerCards = notices.map(item => `<article class="notice-card"><div class="notice-card-icon">i</div><div class="notice-card-body"><div class="notice-card-meta"><span>Mensagem do proprietário</span><time>${date(item.createdAt)}</time></div><h2>${escapeHtml(item.title)}</h2><p>${escapeHtml(item.message)}</p></div></article>`).join("");
    const hasAlerts = alerts.length || notices.length;
    return `<div class="eyebrow">COMUNICAÇÃO DA LOCAÇÃO</div><h1>Avisos</h1><p class="muted">Vencimentos, parcelas em atraso e mensagens do proprietário para este contrato.</p>${hasAlerts ? `${paymentCards}${ownerCards}<p class="small muted">Os avisos de vencimento são exibidos dentro do portal. Eles não enviam notificação para fora do aplicativo.</p>` : `<section class="empty-card"><strong>Tudo em dia</strong><p>Não há vencimentos próximos, parcelas vencidas ou mensagens do proprietário no momento.</p></section>`}`;
  }

  function renderReceipts(view) {
    const receipts = sortedInstallments(view).flatMap(item => (Array.isArray(item.payments) ? item.payments : []).map((payment, index) => ({ item, payment, index }))).filter(row => Number(row.payment.total) > 0);
    return `<div class="eyebrow">COMPROVANTES REGISTRADOS</div><h1>Recibos</h1><p class="muted">Baixas registradas no seu contrato. Você pode imprimir ou salvar cada comprovante como PDF.</p>${receipts.length ? receipts.map(({ item, payment, index }) => `<article class="receipt-card"><div class="receipt-symbol">✓</div><div class="receipt-copy"><strong>${escapeHtml(monthName(item.period))}</strong><small>Pagamento ${index + 1} · ${date(payment.paidAt || item.paidAt)}</small></div><strong class="receipt-value">${money(payment.total)}</strong><details><summary>Ver composição</summary><div class="receipt-detail"><span>Aluguel</span><strong>${money(payment.principal)}</strong>${Number(payment.discount) ? `<span>Desconto no principal</span><strong>−${money(payment.discount)}</strong>` : ""}${Number(payment.fine) ? `<span>Multa</span><strong>${money(payment.fine)}</strong>` : ""}${Number(payment.interest) ? `<span>Juros</span><strong>${money(payment.interest)}</strong>` : ""}</div></details><button class="secondary receipt-print-button" type="button" data-action="print-receipt" data-period="${escapeHtml(item.period)}" data-payment-index="${index}">Salvar / imprimir PDF</button></article>`).join("") : `<section class="empty-card"><strong>Nenhum recibo publicado</strong><p>Quando um pagamento for baixado e registrado pelo proprietário, o comprovante aparecerá aqui.</p></section>`}<div class="inline-notice">Comprovante informativo gerado com os valores registrados pelo proprietário. Não contém assinatura digital nem substitui um recibo assinado.</div>`;
  }

  function printReceipt(period, paymentIndex) {
    const view = currentView();
    const item = view && (view.installments || []).find(row => row.period === period);
    const payment = item && Array.isArray(item.payments) ? item.payments[paymentIndex] : null;
    if (!view || !item || !payment) return toast("Este comprovante não está mais disponível.");
    const popup = window.open("", "_blank");
    if (!popup) return toast("Permita a abertura da janela para imprimir ou salvar o PDF.");
    const detail = [
      ["Aluguel", money(payment.principal)],
      ...(Number(payment.discount) > 0 ? [["Desconto no principal", "−" + money(payment.discount)]] : []),
      ...(Number(payment.fine) > 0 ? [["Multa", money(payment.fine)]] : []),
      ...(Number(payment.interest) > 0 ? [["Juros", money(payment.interest)]] : [])
    ];
    const rows = detail.map(([label, value]) => `<div class="row"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join("");
    const issuedAt = new Date().toLocaleDateString("pt-BR");
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Comprovante · ${escapeHtml(monthName(item.period))}</title><style>*{box-sizing:border-box}body{margin:0;padding:30px;background:#f2f7f5;color:#123e3a;font:15px/1.5 Arial,sans-serif}.paper{max-width:720px;margin:0 auto;padding:34px;border:1px solid #d7e8e3;border-radius:16px;background:white}.eyebrow{color:#087f75;font-size:11px;font-weight:bold;letter-spacing:.12em}h1{margin:7px 0 3px;font-size:25px}.sub{margin:0 0 24px;color:#638078}.row{display:flex;justify-content:space-between;gap:18px;padding:11px 0;border-top:1px solid #e5efec}.total{margin-top:8px;color:#075d57;font-size:20px}.note{margin-top:25px;padding:12px;border-radius:10px;background:#f2f7f5;color:#526b64;font-size:12px}.toolbar{max-width:720px;margin:0 auto 12px;text-align:right}button{padding:10px 15px;border:0;border-radius:9px;background:#087f75;color:white;font-weight:bold}@media print{body{padding:0;background:white}.paper{border:0;border-radius:0;padding:10mm}.toolbar{display:none}}</style></head><body><div class="toolbar"><button type="button" onclick="window.print()">Imprimir / salvar PDF</button></div><main class="paper"><div class="eyebrow">MEU ALUGUEL · COMPROVANTE INFORMATIVO</div><h1>Pagamento registrado</h1><p class="sub">${escapeHtml(view.propertyName || "Empreendimento")} · ${escapeHtml(view.unitName || "Unidade")}</p><div class="row"><span>Inquilino</span><strong>${escapeHtml(view.tenantName || "Não informado")}</strong></div><div class="row"><span>Competência</span><strong>${escapeHtml(monthName(item.period))}</strong></div><div class="row"><span>Data registrada</span><strong>${escapeHtml(date(payment.paidAt || item.paidAt))}</strong></div>${rows}<div class="row total"><span>Total registrado</span><strong>${escapeHtml(money(payment.total))}</strong></div><p class="note">Emitido em ${escapeHtml(issuedAt)}. Este documento reproduz uma baixa publicada pelo proprietário no Portal do Inquilino; não contém assinatura digital e não substitui um recibo assinado.</p></main><script>window.addEventListener("load",function(){setTimeout(function(){window.print()},200)})<\/script></body></html>`;
    const returnUrl = JSON.stringify(location.origin + location.pathname).replace(/</g, "\\u003c");
    const returnScript = `<script>(function(){var returning=false;function returnToPortal(){if(returning)return;returning=true;try{window.close()}catch(_){}setTimeout(function(){if(!window.closed)window.location.replace(${returnUrl})},150)}var button=document.querySelector("[data-return-portal]");if(button)button.addEventListener("click",returnToPortal);window.addEventListener("afterprint",function(){setTimeout(returnToPortal,100)})})()<\/script>`;
    const returnMarkup = '<button class="receipt-return" data-return-portal type="button">Voltar ao Portal</button>';
    const printableHtml = html
      .replace('<div class="toolbar"><button type="button" onclick="window.print()">Imprimir / salvar PDF</button></div>',
        `<div class="toolbar">${returnMarkup}<button type="button" onclick="window.print()">Imprimir / salvar PDF</button></div>`)
      .replace('</head>', '<style>.toolbar{display:flex;justify-content:flex-end;gap:8px}.receipt-return{background:#e8f3f0;color:#075d57}@media(max-width:520px){body{padding:14px}.paper{padding:20px}.toolbar{justify-content:stretch}.toolbar button{flex:1}}</style></head>')
      .replace('</body></html>', `${returnScript}</body></html>`);
    popup.document.open();
    popup.document.write(printableHtml);
    popup.document.close();
  }

  function renderContract(view) {
    const requests = state.requests.get(state.selectedContractId) || [];
    const statusLabels = { open: "Aberta", in_progress: "Em andamento", resolved: "Concluída" };
    const categoryLabels = { hidraulica: "Hidráulica", elétrica: "Elétrica", estrutura: "Estrutura", acesso: "Acesso/portão", outro: "Outro" };
    const requestsHtml = requests.length ? requests.map(item => `<article class="maintenance-request"><div class="maintenance-request-head"><strong>${escapeHtml(item.title)}</strong><span class="status-badge ${item.status === "resolved" ? "paid" : item.status === "in_progress" ? "info" : "pending"}">${escapeHtml(statusLabels[item.status] || item.status)}</span></div><small>${escapeHtml(categoryLabels[item.category] || item.category)} · ${date(item.createdAt)}</small><p>${escapeHtml(item.description)}</p>${item.ownerMessage ? `<div class="owner-reply"><strong>Resposta do proprietário</strong><p>${escapeHtml(item.ownerMessage)}</p></div>` : ""}</article>`).join("") : `<p class="small muted">Você ainda não enviou solicitações para esta unidade.</p>`;
    return `<div class="eyebrow">DADOS COMPARTILHADOS</div><h1>Contrato</h1><p class="muted">Resumo dos dados autorizados pelo proprietário.</p><section class="contract-card"><div class="contract-icon">▣</div><h2>${escapeHtml(view.unitName || "Unidade")}</h2><p class="muted">${escapeHtml(view.propertyName || "Empreendimento")}</p><div class="detail-list">${detailRow("Inquilino", view.tenantName)}${detailRow("Aluguel atual", money(view.rent))}${detailRow("Vencimento", view.dueDay ? `Dia ${view.dueDay}` : "Não informado")}${detailRow("Início", date(view.startDate))}${detailRow("Término", date(view.endDate))}<div class="detail-row"><span>Situação</span><strong>Contrato autorizado</strong></div></div></section><div class="privacy-note">O documento integral do contrato ainda não foi publicado pelo proprietário para o portal. Este resumo não substitui o contrato assinado.</div><h2>Solicitar manutenção</h2><p class="muted">Descreva um problema da unidade. Não envie senhas, dados bancários ou informações pessoais sensíveis.</p><form id="maintenanceRequestForm" class="maintenance-form"><label>Categoria<select name="category"><option value="outro">Outro</option><option value="hidráulica">Hidráulica</option><option value="elétrica">Elétrica</option><option value="estrutura">Estrutura</option><option value="acesso">Acesso/portão</option></select></label><label>Título<input name="title" maxlength="100" required placeholder="Ex.: Vazamento na cozinha"></label><label>Descrição<textarea name="description" maxlength="1200" rows="4" required placeholder="Conte o que aconteceu e onde"></textarea></label><button class="primary wide" type="submit">Enviar solicitação</button></form><h2>Minhas solicitações</h2>${requestsHtml}<div class="account-footer"><span>${escapeHtml(state.user.email)}</span><button class="text-button" type="button" data-action="logout">Sair</button></div>`;
  }

  async function submitMaintenanceRequest(form) {
    const data = new FormData(form);
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await TenantInvitations.createTenantMaintenanceRequest(state.db, {
        contractId: state.selectedContractId, category: data.get("category"),
        title: data.get("title"), description: data.get("description")
      }, state.auth);
      state.requests.set(state.selectedContractId, await TenantInvitations.listTenantMaintenanceRequests(state.db, state.selectedContractId, state.auth));
      renderPortal("contrato");
      toast("Solicitação enviada ao proprietário.");
    } catch (error) {
      button.disabled = false;
      toast(error.message || "Não foi possível enviar a solicitação.");
    }
  }

  function detailRow(label, value) { return `<div class="detail-row"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value == null || value === "" ? "Não informado" : value)}</strong></div>`; }

  function renderPix(view) {
    const pix = view.pix;
    if (!pix || !(pix.key || pix.copyPaste)) return `<div class="eyebrow">PAGAMENTO</div><h1>PIX</h1><section class="empty-card pix-empty"><div class="pix-mark">◇</div><strong>PIX ainda não configurado</strong><p>O proprietário não publicou uma chave ou código PIX para este contrato. Confirme os dados de pagamento diretamente com ele antes de transferir.</p></section>`;
    const value = pix.copyPaste || pix.key;
    return `<div class="eyebrow">PAGAMENTO</div><h1>Chave PIX</h1><section class="pix-card"><div class="pix-mark">◇</div><strong>${escapeHtml(pix.label || "Chave PIX do proprietário")}</strong><p class="pix-key">${escapeHtml(pix.key || "Código copia e cola")}</p><button class="primary wide" data-action="copy-pix" type="button" data-copy="${escapeHtml(value)}">Copiar chave PIX</button><small>Depois, abra o aplicativo do seu banco, cole a chave e confira o recebedor antes de pagar. Este portal não inicia pagamentos.</small></section>`;
  }

  async function logout() {
    stopAccessListener();
    state.contracts = [];
    state.views.clear();
    state.requests.clear();
    state.invitationId = null;
    try { await state.auth.signOut(); } catch (_) { /* auth state handler renders login */ }
    history.replaceState({}, "", location.pathname);
  }

  appEl.addEventListener("click", async event => {
    const tabLink = event.target.closest("[data-open-tab]");
    if (tabLink) return renderPortal(tabLink.dataset.openTab);
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    if (action === "dismiss-payment-opening") {
      button.closest(".payment-opening-notice")?.remove();
      return;
    }
    if (action === "google-login") return signInGoogle();
    if (action === "accept-invite") return acceptInvitation();
    if (action === "logout") return logout();
    if (action === "copy-pix") {
      try { await navigator.clipboard.writeText(button.dataset.copy); toast("Chave PIX copiada. Agora use o app do seu banco."); }
      catch (_) { toast("Não foi possível copiar. Selecione a chave e copie manualmente."); }
    }
    if (action === "print-receipt") printReceipt(button.dataset.period, Number(button.dataset.paymentIndex));
  });
  appEl.addEventListener("submit", event => {
    if (event.target.id !== "maintenanceRequestForm") return;
    event.preventDefault();
    submitMaintenanceRequest(event.target);
  });
  navEl.addEventListener("click", event => {
    const button = event.target.closest("[data-tab]");
    if (button) renderPortal(button.dataset.tab);
  });
  homeButton.addEventListener("click", () => {
    if (state.user && currentView()) renderPortal("inicio");
    else if (state.user) toast("A página inicial ficará disponível quando o contrato carregar.");
  });
  appEl.addEventListener("change", event => {
    if (event.target.id !== "contractSelect") return;
    state.selectedContractId = event.target.value;
    renderPortal(state.tab);
  });
  function showInstallHelp() {
    installHelp.hidden = false;
    installHelp.querySelector(".install-help-close").focus();
  }

  function closeInstallHelp() {
    installHelp.hidden = true;
    installButton.focus();
  }

  const isStandaloneWindow = () => (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  if (isStandaloneWindow()) {
    // display-mode only says that *some* PWA opened this page. It cannot
    // identify which manifest launched it (for example, the Duster PWA).
    installButton.textContent = "Ajuda para instalar";
    installButton.title = "Para instalar o Portal separado, abra o link diretamente no Chrome ou Safari.";
  }

  window.addEventListener("beforeinstallprompt", event => { event.preventDefault(); installPrompt = event; });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    installButton.textContent = "Portal instalado";
    installButton.disabled = true;
    installButton.title = "O Portal do Inquilino foi instalado neste aparelho.";
    installHelp.hidden = true;
    toast("Pronto! O Portal do Inquilino foi instalado.");
  });
  installButton.addEventListener("click", async () => {
    if (installPrompt) {
      const prompt = installPrompt;
      installPrompt = null;
      try {
        await prompt.prompt();
        const choice = await prompt.userChoice;
        if (choice && choice.outcome === "accepted") toast("Siga a confirmação do navegador para concluir a instalação.");
        else showInstallHelp();
      } catch (_) { showInstallHelp(); }
    } else showInstallHelp();
  });
  installHelp.addEventListener("click", event => { if (event.target.closest("[data-install-close]")) closeInstallHelp(); });
  window.addEventListener("keydown", event => { if (event.key === "Escape" && !installHelp.hidden) closeInstallHelp(); });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && state.user && currentView()) {
      state.showOpeningPaymentNotice = true;
      renderPortal(state.tab);
    }
  });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(() => {});
  scheduleChargeRefresh();
  initialize();
})();
