(function (root) {
  'use strict';

  // Emulator-only Firebase compat service. Firestore rules, not this module,
  // are the authority for owner rights, e-mail, expiry, contract and replay.
  function emulatorApp() {
    if (!root.location || !['localhost', '127.0.0.1'].includes(root.location.hostname)) {
      throw new Error('Portal indisponível: integração liberada somente no emulador local.');
    }
    if (!root.firebase) throw new Error('SDK Firebase indisponível.');
    const name = 'tenant-portal-emulator';
    const app = root.firebase.apps.find(item => item.name === name) || root.firebase.initializeApp({
      apiKey: 'demo-key', authDomain: 'demo-meu-aluguel.firebaseapp.com', projectId: 'demo-meu-aluguel'
    }, name);
    if (!app.__tenantEmulatorsReady) {
      app.auth().useEmulator('http://127.0.0.1:9099', { disableWarnings: true });
      app.firestore().useEmulator('127.0.0.1', 8787);
      app.__tenantEmulatorsReady = true;
    }
    return app;
  }

  // Public Firebase web configuration is not a secret. Production access is
  // still authorized by Firebase Auth and Firestore Security Rules.
  const PRODUCTION_CONFIG = {
    apiKey: 'AIzaSyC9G72amaYJ4CiBgNcyMcNyi1MDva_8J1I',
    authDomain: 'controle-alugueis-38871.firebaseapp.com',
    projectId: 'controle-alugueis-38871',
    storageBucket: 'controle-alugueis-38871.firebasestorage.app',
    messagingSenderId: '36592018809',
    appId: '1:36592018809:web:c4d7237fbfba0901487ba8'
  };
  const PRODUCTION_HOSTS = new Set(['brunourias.github.io']);

  function isProductionHost() {
    return !!(root.location && PRODUCTION_HOSTS.has(root.location.hostname));
  }

  function appForCurrentEnvironment() {
    if (root.location && ['localhost', '127.0.0.1'].includes(root.location.hostname)) return emulatorApp();
    if (!isProductionHost()) throw new Error('Portal indisponível neste domínio. Acesse pelo endereço oficial do Meu Aluguel.');
    if (!root.firebase) throw new Error('SDK Firebase indisponível.');
    return root.firebase.apps.find(item => item.name === 'tenant-portal-production') ||
      root.firebase.initializeApp(PRODUCTION_CONFIG, 'tenant-portal-production');
  }

  function secureToken() {
    const bytes = root.crypto.getRandomValues(new Uint8Array(32));
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function cleanEmail(value) { return String(value || '').trim().toLowerCase(); }
  const DEMO_OWNER_EMAIL = 'portal-owner@demo.meualuguel.test';
  const DEMO_OWNER_PASSWORD = 'MeuAluguelLocal#2026';
  const DEMO_WORKSPACE_ID = 'tenant-portal-local-demo';

  async function connectDemoOwner(app) {
    const auth = (app || emulatorApp()).auth();
    if (auth.currentUser && cleanEmail(auth.currentUser.email) === DEMO_OWNER_EMAIL) return auth.currentUser;
    const credential = await auth.signInWithEmailAndPassword(DEMO_OWNER_EMAIL, DEMO_OWNER_PASSWORD);
    return credential.user;
  }

  async function getWorkspaceOwnerId(db, workspaceId) {
    const snapshot = await db.collection('workspaces').doc(String(workspaceId || '')).get();
    const ownerId = snapshot.exists && snapshot.data() && snapshot.data().ownerId;
    if (typeof ownerId !== 'string' || !ownerId) throw new Error('Não foi possível confirmar o proprietário deste empreendimento.');
    return ownerId;
  }

  async function enableTenantPortal(db, data, auth) {
    const user = assertAuthenticated(auth);
    const workspaceId = data && data.workspaceId || DEMO_WORKSPACE_ID;
    const unitId = String(data && data.unitId || '');
    const contractId = String(data && data.contractId || '');
    const email = cleanEmail(data && data.email);
    if (!unitId || !contractId || !email || !String(data.name || '').trim() || !String(data.tenantName || '').trim()) {
      throw new Error('Salve a unidade com contrato ativo, identificador e e-mail do inquilino antes de habilitar.');
    }
    const workspaceOwnerId = await getWorkspaceOwnerId(db, workspaceId);
    const member = await db.collection('workspaces').doc(workspaceId).collection('members').doc(user.uid).get();
    if (!member.exists || !['owner', 'admin', 'operator'].includes(member.data().role)) throw new Error('Esta conta não é gestora do workspace de demonstração.');
    const unitRef = db.collection('workspaces').doc(workspaceId).collection('units').doc(unitId);
    const viewRef = db.collection('tenantViews').doc(contractId);
    const [existingUnit, existingView] = await Promise.all([unitRef.get(), viewRef.get()]);
    const sameAuthorization = existingUnit.exists && existingView.exists &&
      existingUnit.data().tenantPortalEnabled === true && existingUnit.data().currentContractId === contractId &&
      cleanEmail(existingUnit.data().tenantEmail) === email && existingView.data().enabled === true;
    const invitations = await db.collection('tenantInvitations').where('workspaceId', '==', workspaceId).where('unitId', '==', unitId).get();
    const batch = db.batch();
    if (!sameAuthorization) invitations.docs.forEach(snapshot => {
      const old = snapshot.data();
      if (old.status === 'pending' || old.status === 'accepted') {
        batch.update(snapshot.ref, { status: 'revoked', revokedAt: root.firebase.firestore.FieldValue.serverTimestamp() });
        if (old.tenantUid) batch.update(db.collection('tenantAccess').doc(old.tenantUid).collection('contracts').doc(old.contractId), {
          active: false, revokedAt: root.firebase.firestore.FieldValue.serverTimestamp(), revokedBy: user.uid
        });
      }
    });
    batch.set(unitRef, {
      name: String(data.name).trim(), tenantName: String(data.tenantName).trim(), tenantEmail: email,
      currentContractId: contractId, tenantPortalContractId: contractId,
      tenantPortalEnabled: true, updatedAt: root.firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    const inputView = data.projection || {};
    const projectionAmount = value => value == null ? null : finiteAmount(value);
    const installments = Array.isArray(inputView.installments) ? inputView.installments.slice(-60).map(item => ({
      period: String(item.period || '').slice(0, 7), dueDate: String(item.dueDate || '').slice(0, 10),
      amount: projectionAmount(item.amount), status: String(item.status || 'indisponível').slice(0, 30),
      needsReview: item.needsReview === true,
      daysLate: Math.max(0, Number(item.daysLate) || 0), received: projectionAmount(item.received),
      discounted: projectionAmount(item.discounted),
      balance: projectionAmount(item.balance), fine: projectionAmount(item.fine), interest: projectionAmount(item.interest),
      totalDue: projectionAmount(item.totalDue), paidAt: String(item.paidAt || '').slice(0, 40),
      payments: Array.isArray(item.payments) ? item.payments.slice(0, 12).map(payment => ({
        paidAt: String(payment.paidAt || '').slice(0, 40), principal: finiteAmount(payment.principal),
        discount: finiteAmount(payment.discount),
        fine: finiteAmount(payment.fine), interest: finiteAmount(payment.interest), total: finiteAmount(payment.total),
        fineWaived: payment.fineWaived === true, interestWaived: payment.interestWaived === true
      })) : []
    })) : [];
    const policyInput = inputView.chargesPolicy && typeof inputView.chargesPolicy === 'object' ? inputView.chargesPolicy : null;
    const policyRate = value => Number.isFinite(Number(value)) ? Math.min(100, Math.max(0, Number(value))) : 0;
    const rawPix = inputView.pix && typeof inputView.pix === 'object' ? inputView.pix : null;
    const pixKey = rawPix && typeof rawPix.key === 'string' ? rawPix.key.trim().slice(0, 180) : '';
    const utilities = Array.isArray(inputView.utilities) ? inputView.utilities.slice(0, 60).map(item => ({
      kind: String(item.kind || '').slice(0, 20), period: String(item.period || '').slice(0, 7),
      usage: item.usage == null ? null : finiteAmount(item.usage), unitLabel: String(item.unitLabel || '').slice(0, 10),
      amount: item.amount == null ? null : finiteAmount(item.amount), dueDate: String(item.dueDate || '').slice(0, 10),
      paid: item.paid === true, paidAt: String(item.paidAt || '').slice(0, 40), needsReview: item.needsReview === true
    })) : [];
    const notices = Array.isArray(inputView.notices) ? inputView.notices.slice(0, 20).map(item => ({
      id: String(item.id || '').slice(0, 100), title: String(item.title || '').trim().slice(0, 80),
      message: String(item.message || '').trim().slice(0, 800), createdAt: String(item.createdAt || '').slice(0, 40)
    })).filter(item => item.title && item.message) : [];
    batch.set(viewRef, {
      ownerId: workspaceOwnerId, workspaceId, unitId, contractId,
      tenantUid: sameAuthorization ? existingView.data().tenantUid || null : null, enabled: true,
      propertyName: String(inputView.propertyName || '').slice(0, 120),
      unitName: String(data.name).trim().slice(0, 80), tenantName: String(data.tenantName).trim().slice(0, 120),
      tenantEmail: email, rent: finiteAmount(inputView.rent), dueDay: Number(inputView.dueDay) || null,
      startDate: String(inputView.startDate || '').slice(0, 10), endDate: String(inputView.endDate || '').slice(0, 10),
      chargesPolicy: policyInput ? {
        finePercent: policyRate(policyInput.finePercent),
        dailyInterestPercent: policyRate(policyInput.dailyInterestPercent)
      } : null,
      installments, utilities, notices,
      pix: pixKey ? { key: pixKey, label: String(rawPix.label || 'Chave PIX').slice(0, 80) } : null,
      updatedAt: root.firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    await batch.commit();
    return { workspaceId, unitId, contractId, enabled: true };
  }

  async function syncTenantPortalFromAdmin(db, data, auth) {
    const user = assertAuthenticated(auth);
    const workspaceId = data && data.workspaceId || DEMO_WORKSPACE_ID;
    const unitId = String(data && data.unitId || '');
    if (!unitId) throw new Error('Unidade não informada para sincronizar o portal.');
    const unitRef = db.collection('workspaces').doc(workspaceId).collection('units').doc(unitId);
    const snapshot = await unitRef.get();
    if (!snapshot.exists || snapshot.data().tenantPortalEnabled !== true) return { synced: false, reason: 'not_enabled' };
    const remote = snapshot.data();
    const stillAuthorized = data.tenantPortalEnabled === true &&
      String(data.contractId || '') === String(remote.tenantPortalContractId || '') &&
      String(data.contractId || '') === String(remote.currentContractId || '') &&
      cleanEmail(data.email) === cleanEmail(remote.tenantEmail);
    if (!stillAuthorized) {
      await revokeTenantPortal(db, { workspaceId, unitId, contractId: remote.tenantPortalContractId || remote.currentContractId }, auth);
      return { synced: true, revoked: true };
    }
    await enableTenantPortal(db, data, auth);
    return { synced: true, revoked: false };
  }
  function finiteAmount(value) {
    const amount = Number(value);
    return Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) / 100 : 0;
  }
  function assertAuthenticated(auth) {
    const user = auth && auth.currentUser;
    if (!user) throw new Error('Entre na sua conta para continuar.');
    return user;
  }
  function assertVerifiedTenant(auth) {
    const user = assertAuthenticated(auth);
    if (!user.email || !user.emailVerified) throw new Error('Use uma conta com e-mail verificado para ativar o convite.');
    return user;
  }

  async function createTenantInvitation(db, data, auth) {
    const user = assertAuthenticated(auth);
    const email = cleanEmail(data && data.email);
    if (!data || !data.workspaceId || !data.unitId || !data.contractId || !email) {
      throw new Error('Unidade, contrato vigente e e-mail são obrigatórios.');
    }
    const workspaceOwnerId = await getWorkspaceOwnerId(db, data.workspaceId);
    const id = secureToken();
    const expiry = root.firebase.firestore.Timestamp.fromMillis(Date.now() + 72 * 60 * 60 * 1000);
    const oldInvitations = await db.collection('tenantInvitations')
      .where('workspaceId', '==', data.workspaceId).where('unitId', '==', data.unitId)
      .where('contractId', '==', data.contractId).get();
    const batch = db.batch();
    let revokeAccepted = false;
    oldInvitations.docs.forEach(snapshot => {
      const old = snapshot.data();
      if (old.status === 'pending' || old.status === 'accepted') batch.update(snapshot.ref, {
        status: 'revoked', revokedAt: root.firebase.firestore.FieldValue.serverTimestamp()
      });
      if (old.status === 'accepted' && old.tenantUid) {
        revokeAccepted = true;
        batch.update(db.collection('tenantAccess').doc(old.tenantUid).collection('contracts').doc(old.contractId),
          { active: false, revokedAt: root.firebase.firestore.FieldValue.serverTimestamp(), revokedBy: user.uid });
      }
    });
    if (revokeAccepted) batch.set(db.collection('tenantViews').doc(String(data.contractId)), { tenantUid: null }, { merge: true });
    batch.set(db.collection('tenantInvitations').doc(id), {
      ownerId: workspaceOwnerId, workspaceId: data.workspaceId, unitId: data.unitId,
      contractId: data.contractId, email, createdBy: user.uid,
      createdAt: root.firebase.firestore.FieldValue.serverTimestamp(), expiresAt: expiry,
      status: 'pending', tenantUid: null
    });
    await batch.commit();
    return { id, expiresAt: expiry };
  }

  async function validateTenantInvitation(db, id, auth) {
    const user = assertVerifiedTenant(auth);
    if (!/^[a-f0-9]{64}$/.test(String(id || ''))) return { valid: false, reason: 'invalid' };
    const snapshot = await db.collection('tenantInvitations').doc(id).get();
    if (!snapshot.exists) return { valid: false, reason: 'invalid' };
    const invite = snapshot.data();
    if (invite.status !== 'pending') return { valid: false, reason: 'used_or_revoked' };
    if (!invite.expiresAt || invite.expiresAt.toMillis() <= Date.now()) return { valid: false, reason: 'expired' };
    if (cleanEmail(user.email) !== invite.email) return { valid: false, reason: 'email_mismatch' };
    return { valid: true, invitation: {
      id: snapshot.id, email: invite.email, unitId: invite.unitId,
      workspaceId: invite.workspaceId, contractId: invite.contractId
    } };
  }

  async function acceptTenantInvitation(db, id, auth) {
    const user = assertVerifiedTenant(auth);
    const inviteRef = db.collection('tenantInvitations').doc(id);
    return db.runTransaction(async transaction => {
      const snapshot = await transaction.get(inviteRef);
      if (!snapshot.exists) throw new Error('Convite inválido ou revogado.');
      const invitation = snapshot.data();
      if (invitation.status !== 'pending') throw new Error('Este convite já foi utilizado ou revogado.');
      if (invitation.expiresAt.toMillis() <= Date.now()) throw new Error('Este convite expirou.');
      if (invitation.email !== cleanEmail(user.email)) throw new Error('Este convite foi enviado para outro e-mail.');
      const accessRef = db.collection('tenantAccess').doc(user.uid)
        .collection('contracts').doc(invitation.contractId);
      transaction.update(inviteRef, {
        status: 'accepted', tenantUid: user.uid,
        acceptedAt: root.firebase.firestore.FieldValue.serverTimestamp()
      });
      transaction.set(accessRef, {
        uid: user.uid, email: invitation.email, ownerId: invitation.ownerId,
        workspaceId: invitation.workspaceId, unitId: invitation.unitId,
        contractId: invitation.contractId, invitationId: snapshot.id,
        active: true, createdAt: root.firebase.firestore.FieldValue.serverTimestamp()
      });
      transaction.update(db.collection('tenantViews').doc(invitation.contractId), {
        tenantUid: user.uid, joinedAt: root.firebase.firestore.FieldValue.serverTimestamp()
      });
      return { uid: user.uid, workspaceId: invitation.workspaceId, unitId: invitation.unitId, contractId: invitation.contractId };
    });
  }

  async function revokeTenantAccess(db, uid, contractId, auth) {
    const user = assertAuthenticated(auth);
    if (!uid || !contractId) throw new Error('Inquilino e contrato são obrigatórios.');
    const ref = db.collection('tenantAccess').doc(uid).collection('contracts').doc(contractId);
    await ref.update({ active: false, revokedAt: root.firebase.firestore.FieldValue.serverTimestamp(), revokedBy: user.uid });
  }

  async function revokeTenantPortal(db, data, auth) {
    const user = assertAuthenticated(auth);
    const workspaceId = data && data.workspaceId || DEMO_WORKSPACE_ID;
    const unitId = String(data && data.unitId || '');
    if (!unitId) throw new Error('Unidade não informada.');
    const member = await db.collection('workspaces').doc(workspaceId).collection('members').doc(user.uid).get();
    if (!member.exists || !['owner', 'admin', 'operator'].includes(member.data().role)) throw new Error('Esta conta não pode revogar o acesso.');
    const invitations = await db.collection('tenantInvitations').where('workspaceId', '==', workspaceId).where('unitId', '==', unitId).get();
    const batch = db.batch();
    invitations.docs.forEach(snapshot => {
      const item = snapshot.data();
      if (item.status === 'pending' || item.status === 'accepted') batch.update(snapshot.ref, {
        status: 'revoked', revokedAt: root.firebase.firestore.FieldValue.serverTimestamp()
      });
      if (item.tenantUid && item.contractId) batch.update(db.collection('tenantAccess').doc(item.tenantUid).collection('contracts').doc(item.contractId), {
        active: false, revokedAt: root.firebase.firestore.FieldValue.serverTimestamp(), revokedBy: user.uid
      });
    });
    batch.set(db.collection('workspaces').doc(workspaceId).collection('units').doc(unitId), {
      tenantPortalEnabled: false, tenantPortalContractId: '', updatedAt: root.firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    const projection = data.contractId && db.collection('tenantViews').doc(String(data.contractId));
    if (projection) batch.set(projection, {
      enabled: false, tenantUid: null, updatedAt: root.firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    await batch.commit();
    return { enabled: false };
  }

  async function getTenantPortalStatus(db, data, auth) {
    const user = assertAuthenticated(auth);
    const workspaceId = data && data.workspaceId || DEMO_WORKSPACE_ID;
    const query = await db.collection('tenantInvitations').where('workspaceId', '==', workspaceId)
      .where('unitId', '==', String(data && data.unitId || '')).get();
    const invitations = query.docs.map(snapshot => ({ id: snapshot.id, ...snapshot.data() }))
      .sort((left, right) => (right.createdAt && right.createdAt.toMillis ? right.createdAt.toMillis() : 0) -
        (left.createdAt && left.createdAt.toMillis ? left.createdAt.toMillis() : 0));
    const unit = await db.collection('workspaces').doc(workspaceId).collection('units')
      .doc(String(data && data.unitId || '')).get();
    if (!unit.exists) return { enabled: false, status: 'not_found', invitation: null };
    const unitData = unit.data();
    if (!invitations.length) return { enabled: unitData.tenantPortalEnabled === true, status: unitData.tenantPortalEnabled ? 'enabled' : 'disabled', invitation: null };
    const invitation = { ...invitations[0] };
    if (invitation.status === 'pending' && invitation.expiresAt && invitation.expiresAt.toMillis() <= Date.now()) invitation.status = 'expired';
    // Reissuing a link revokes the previous invitation. Keep showing that
    // contract's usage history only when the authorized e-mail and contract
    // are unchanged; never attribute a former tenant's sessions to a new one.
    const cleanAuthorizedEmail = cleanEmail(invitation.email || unitData.tenantEmail);
    const usageInvitation = invitations.find(item => item.tenantUid && item.contractId === invitation.contractId &&
      cleanEmail(item.email) === cleanAuthorizedEmail) || null;
    let everRegistered = !!usageInvitation;
    let accessActive = false;
    let lastAccessAt = null;
    let accessesLast30Days = 0;
    let activeDaysLast30Days = 0;
    let accessCountCapped = false;
    if (usageInvitation && usageInvitation.contractId) {
      const viewSnapshot = await db.collection('tenantViews').doc(String(usageInvitation.contractId)).get();
      accessActive = usageInvitation.status === 'accepted' && unitData.tenantPortalEnabled === true &&
        String(unitData.tenantPortalContractId || '') === String(usageInvitation.contractId) &&
        String(unitData.currentContractId || '') === String(usageInvitation.contractId) &&
        viewSnapshot.exists && viewSnapshot.data().enabled === true &&
        viewSnapshot.data().tenantUid === usageInvitation.tenantUid &&
        String(viewSnapshot.data().unitId) === String(usageInvitation.unitId) &&
        String(viewSnapshot.data().workspaceId) === String(usageInvitation.workspaceId);
      everRegistered = true;
      const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
      const events = await db.collection('tenantUsage').doc(String(usageInvitation.contractId))
        .collection('users').doc(String(usageInvitation.tenantUid)).collection('events')
        .orderBy('accessedAt', 'desc').limit(100).get();
      const rows = events.docs.map(snapshot => snapshot.data());
      lastAccessAt = rows.length ? rows[0].accessedAt || null : null;
      const recentRows = rows.filter(row => row.accessedAt && row.accessedAt.toMillis && row.accessedAt.toMillis() >= since);
      accessesLast30Days = recentRows.length;
      activeDaysLast30Days = new Set(recentRows.map(row => row.accessedAt.toDate().toLocaleDateString('pt-BR'))).size;
      accessCountCapped = rows.length === 100 && accessesLast30Days === 100;
    }
    return { enabled: unitData.tenantPortalEnabled === true, status: invitation.status, invitation,
      registered: accessActive, everRegistered, accessActive, lastAccessAt, accessesLast30Days, sessionsLast30Days: accessesLast30Days,
      activeDaysLast30Days, accessCountCapped };
  }

  async function getTenantContractView(db, contractId, auth) {
    const user = assertAuthenticated(auth);
    if (!contractId) throw new Error('Contrato não informado.');
    const access = await db.collection('tenantAccess').doc(user.uid).collection('contracts').doc(String(contractId)).get();
    if (!access.exists || access.data().active !== true) throw new Error('Este acesso foi revogado ou o contrato não está autorizado.');
    const view = await db.collection('tenantViews').doc(String(contractId)).get();
    if (!view.exists || view.data().tenantUid !== user.uid || view.data().enabled !== true) throw new Error('Os dados deste contrato não estão disponíveis para sua conta.');
    return view.data();
  }

  async function recordTenantPortalAccess(db, contractId, auth) {
    const user = assertVerifiedTenant(auth);
    const safeContractId = String(contractId || '');
    if (!safeContractId) throw new Error('Contrato não informado para registrar o acesso.');
    // Re-read both the access grant and the minimized projection before each
    // event. Firestore rules repeat these checks so bypassing this client call
    // cannot create activity for another UID or an ended/revoked contract.
    await getTenantContractView(db, safeContractId, auth);
    const eventRef = db.collection('tenantUsage').doc(safeContractId)
      .collection('users').doc(user.uid).collection('events').doc();
    await eventRef.set({
      uid: user.uid,
      contractId: safeContractId,
      accessedAt: root.firebase.firestore.FieldValue.serverTimestamp()
    });
    return eventRef.id;
  }

  async function getTenantAccessStatus(db, uid, contractId, auth) {
    const user = assertAuthenticated(auth);
    if (!uid || user.uid !== uid) throw new Error('A consulta só pode ser feita pela própria conta.');
    const query = db.collection('tenantAccess').doc(uid).collection('contracts');
    const snapshot = contractId ? await query.doc(contractId).get() : await query.get();
    if (contractId) return snapshot.exists ? snapshot.data() : null;
    return snapshot.docs.map(item => item.data());
  }

  async function createTenantMaintenanceRequest(db, data, auth) {
    const user = assertVerifiedTenant(auth);
    const contractId = String(data && data.contractId || '');
    const category = String(data && data.category || 'outro').trim().slice(0, 40);
    const title = String(data && data.title || '').trim().slice(0, 100);
    const description = String(data && data.description || '').trim().slice(0, 1200);
    if (!contractId || !title || !description) throw new Error('Informe o contrato, um título e descreva o problema.');
    if (!['hidráulica', 'elétrica', 'estrutura', 'acesso', 'outro'].includes(category)) throw new Error('Categoria inválida.');
    const access = await db.collection('tenantAccess').doc(user.uid).collection('contracts').doc(contractId).get();
    const view = await db.collection('tenantViews').doc(contractId).get();
    if (!access.exists || access.data().active !== true || !view.exists || view.data().tenantUid !== user.uid || view.data().enabled !== true) {
      throw new Error('Este contrato não está autorizado para abrir uma solicitação.');
    }
    const ref = db.collection('tenantRequests').doc();
    await ref.set({
      ownerId: view.data().ownerId, workspaceId: view.data().workspaceId, unitId: view.data().unitId,
      contractId, tenantUid: user.uid, tenantEmail: cleanEmail(user.email), category, title, description,
      status: 'open', ownerMessage: '', createdAt: root.firebase.firestore.FieldValue.serverTimestamp(),
      updatedAt: root.firebase.firestore.FieldValue.serverTimestamp()
    });
    return ref.id;
  }

  async function listTenantMaintenanceRequests(db, contractId, auth) {
    const user = assertAuthenticated(auth);
    if (!contractId) return [];
    const view = await db.collection('tenantViews').doc(String(contractId)).get();
    if (!view.exists || view.data().tenantUid !== user.uid || view.data().enabled !== true) return [];
    const snapshot = await db.collection('tenantRequests').where('ownerId', '==', String(view.data().ownerId))
      .where('workspaceId', '==', String(view.data().workspaceId)).where('unitId', '==', String(view.data().unitId))
      .where('tenantUid', '==', user.uid)
      .where('contractId', '==', String(contractId)).get();
    return snapshot.docs.map(item => ({ id: item.id, ...item.data() }))
      .sort((left, right) => (right.createdAt && right.createdAt.toMillis ? right.createdAt.toMillis() : 0) -
        (left.createdAt && left.createdAt.toMillis ? left.createdAt.toMillis() : 0));
  }

  async function listTenantMaintenanceRequestsForOwner(db, workspaceId, unitId, auth) {
    const user = assertAuthenticated(auth);
    const snapshot = await db.collection('tenantRequests').where('ownerId', '==', user.uid)
      .where('workspaceId', '==', String(workspaceId))
      .where('unitId', '==', String(unitId)).get();
    return snapshot.docs.map(item => ({ id: item.id, ...item.data() }))
      .sort((left, right) => (right.createdAt && right.createdAt.toMillis ? right.createdAt.toMillis() : 0) -
        (left.createdAt && left.createdAt.toMillis ? left.createdAt.toMillis() : 0));
  }

  async function updateTenantMaintenanceRequest(db, requestId, data, auth) {
    const user = assertAuthenticated(auth);
    const status = String(data && data.status || '');
    if (!['open', 'in_progress', 'resolved'].includes(status)) throw new Error('Status da solicitação inválido.');
    const ref = db.collection('tenantRequests').doc(String(requestId || ''));
    await ref.update({
      status, ownerMessage: String(data && data.ownerMessage || '').trim().slice(0, 500),
      updatedAt: root.firebase.firestore.FieldValue.serverTimestamp(), updatedBy: user.uid
    });
  }

  const api = {
    emulatorApp, appForCurrentEnvironment, isProductionHost, connectDemoOwner, enableTenantPortal, createTenantInvitation,
    validateTenantInvitation, acceptTenantInvitation, revokeTenantAccess,
    revokeTenantPortal, getTenantPortalStatus, getTenantContractView, getTenantAccessStatus, recordTenantPortalAccess,
    createTenantMaintenanceRequest, listTenantMaintenanceRequests, listTenantMaintenanceRequestsForOwner,
    updateTenantMaintenanceRequest,
    demoWorkspaceId: DEMO_WORKSPACE_ID, demoOwnerEmail: DEMO_OWNER_EMAIL, syncTenantPortalFromAdmin
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TenantInvitations = api;
})(globalThis);
