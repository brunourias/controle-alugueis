'use strict';

const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
if (!globalThis.crypto) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
globalThis.location = { hostname: '127.0.0.1' };
globalThis.firebase = require('firebase/compat/app');
require('firebase/compat/auth');
require('firebase/compat/firestore');
const service = require('../inquilino/tenant-invitations.js');

async function main() {
  const app = service.emulatorApp();
  const auth = app.auth();
  const db = app.firestore();
  await service.connectDemoOwner(app);
  const ownerUid = auth.currentUser.uid;
  const unitId = 'service-test-' + Date.now();
  const contractId = 'contract-service-' + Date.now();
  const unit = {
    workspaceId: service.demoWorkspaceId, ownerId: auth.currentUser.uid,
    unitId, contractId, name: 'Unidade 03', tenantName: 'João da Silva', email: 'joao@example.com',
    projection: {
      rent: 1500, dueDay: 10,
      chargesPolicy: { finePercent: 10, dailyInterestPercent: 1 },
      installments: [{
        period: '2026-12', dueDate: '2026-12-10', amount: 1500, status: 'parcial-atrasado',
        payments: [{ paidAt: '2026-12-11', principal: 500, fine: 0, interest: 0, total: 500,
          fineWaived: true, interestWaived: false }]
      }]
    }
  };

  await service.enableTenantPortal(db, unit, auth);
  const created = await service.createTenantInvitation(db, unit, auth);
  assert.match(created.id, /^[a-f0-9]{64}$/);
  assert.ok(created.expiresAt.toMillis() > Date.now());
  assert.ok(created.expiresAt.toMillis() <= Date.now() + 72 * 60 * 60 * 1000 + 1000);
  let status = await service.getTenantPortalStatus(db, { workspaceId: unit.workspaceId, unitId }, auth);
  assert.equal(status.enabled, true);
  assert.equal(status.status, 'pending');
  assert.equal(status.invitation.id, created.id);
  const savedProjection = await db.collection('tenantViews').doc(contractId).get();
  assert.deepEqual(savedProjection.data().chargesPolicy, { finePercent: 10, dailyInterestPercent: 1 });
  assert.equal(savedProjection.data().installments[0].payments[0].fineWaived, true);
  assert.equal(savedProjection.data().installments[0].payments[0].interestWaived, false);

  // Workspace admins/operators may manage contracts without being the owner.
  // Portal records must retain the workspace owner ID required by the rules.
  const managerEmail = `portal-manager-${Date.now()}@example.com`;
  const managerPassword = 'ManagerPortal#2026';
  const managerCredential = await auth.createUserWithEmailAndPassword(managerEmail, managerPassword);
  const managerUid = managerCredential.user.uid;
  await auth.signOut();
  await service.connectDemoOwner(app);
  await db.collection('workspaces').doc(unit.workspaceId).collection('members').doc(managerUid).set({ role: 'admin', demoOnly: true });
  await auth.signOut();
  await auth.signInWithEmailAndPassword(managerEmail, managerPassword);
  const delegatedUnit = {
    workspaceId: unit.workspaceId, ownerId: managerUid,
    unitId: 'manager-test-' + Date.now(), contractId: 'contract-manager-' + Date.now(),
    name: 'Unidade administrada', tenantName: 'Ana Exemplo', email: 'ana@example.com'
  };
  await service.enableTenantPortal(db, delegatedUnit, auth);
  const delegatedInvite = await service.createTenantInvitation(db, delegatedUnit, auth);
  const delegatedInviteSnapshot = await db.collection('tenantInvitations').doc(delegatedInvite.id).get();
  const delegatedView = await db.collection('tenantViews').doc(delegatedUnit.contractId).get();
  assert.equal(delegatedInviteSnapshot.data().ownerId, ownerUid, 'convite deve usar o proprietário do workspace, não o admin operador');
  assert.equal(delegatedView.data().ownerId, ownerUid, 'projeção deve usar o proprietário do workspace, não o admin operador');
  await auth.signOut();
  await service.connectDemoOwner(app);

  const replacement = await service.createTenantInvitation(db, unit, auth);
  assert.notEqual(replacement.id, created.id);
  const oldInvite = await db.collection('tenantInvitations').doc(created.id).get();
  assert.equal(oldInvite.data().status, 'revoked');
  status = await service.getTenantPortalStatus(db, { workspaceId: unit.workspaceId, unitId }, auth);
  assert.equal(status.status, 'pending');
  assert.equal(status.invitation.id, replacement.id);

  const tenantEmail = `tenant-${Date.now()}@example.com`;
  await auth.signOut();
  const tenantGoogle = firebase.auth.GoogleAuthProvider.credential(
    JSON.stringify({ email: tenantEmail, email_verified: true, sub: `tenant-${Date.now()}` }),
    'FirebaseAuthEmulatorFakeAccessToken_google.com'
  );
  const tenantCredential = await auth.signInWithCredential(tenantGoogle);
  assert.equal(auth.currentUser.emailVerified, true);
  unit.email = tenantEmail;
  // O proprietário precisa habilitar o e-mail atualizado antes de aceitar o novo convite.
  await auth.signOut();
  await service.connectDemoOwner(app);
  await service.enableTenantPortal(db, unit, auth);
  const activeInvite = await service.createTenantInvitation(db, unit, auth);
  await auth.signOut();
  await auth.signInWithCredential(tenantGoogle);
  const valid = await service.validateTenantInvitation(db, activeInvite.id, auth);
  assert.equal(valid.valid, true);
  const accepted = await service.acceptTenantInvitation(db, activeInvite.id, auth);
  assert.equal(accepted.contractId, contractId);
  const projection = await service.getTenantContractView(db, contractId, auth);
  assert.equal(projection.tenantEmail, tenantEmail);
  const accessEventId = await service.recordTenantPortalAccess(db, contractId, auth);
  assert.match(accessEventId, /^[a-zA-Z0-9]+$/);
  await auth.signOut();
  await service.connectDemoOwner(app);
  status = await service.getTenantPortalStatus(db, { workspaceId: unit.workspaceId, unitId }, auth);
  assert.equal(status.registered, true);
  assert.equal(status.accessActive, true);
  assert.equal(status.accessesLast30Days, 1);
  assert.equal(status.sessionsLast30Days, 1);
  assert.equal(status.activeDaysLast30Days, 1);
  assert.ok(status.lastAccessAt && status.lastAccessAt.toMillis() <= Date.now());
  unit.tenantPortalEnabled = true;
  unit.tenantPortalContractId = contractId;
  unit.projection = {
    propertyName: 'Residencial Boa Vista', rent: 1725, dueDay: 10, installments: [{
      period: '2026-11', amount: 1500, status: 'parcial', received: 700, discounted: 200,
      balance: 600, payments: [{ paidAt: '2026-11-20', principal: 700, discount: 200, fine: 0, interest: 0, total: 700 }]
    }],
    utilities: [{ kind: 'energia', period: '2026-11', usage: 42.5, unitLabel: 'kWh', amount: 67.3, dueDate: '2026-12-10', paid: false }],
    notices: [{ id: 'notice-test', title: 'Manutenção', message: 'Portão em manutenção no sábado.', createdAt: '2026-12-20T12:00:00.000Z', active: true }],
    pix: { key: 'bruno@example.com', label: 'Chave PIX do proprietário' }
  };
  const projectionSync = await service.syncTenantPortalFromAdmin(db, unit, auth);
  assert.equal(projectionSync.synced, true);
  await auth.signOut();
  await auth.signInWithCredential(tenantGoogle);
  const syncedProjection = await service.getTenantContractView(db, contractId, auth);
  assert.equal(syncedProjection.rent, 1725);
  assert.equal(syncedProjection.pix.key, 'bruno@example.com');
  assert.equal(syncedProjection.installments[0].discounted, 200);
  assert.equal(syncedProjection.installments[0].payments[0].discount, 200);
  assert.equal(syncedProjection.utilities[0].kind, 'energia');
  assert.equal(syncedProjection.utilities[0].amount, 67.3);
  assert.equal(syncedProjection.notices[0].title, 'Manutenção');
  assert.equal(syncedProjection.notices[0].message, 'Portão em manutenção no sábado.');
  await auth.signOut();
  await service.connectDemoOwner(app);
  unit.projection.notices = [];
  await service.syncTenantPortalFromAdmin(db, unit, auth);
  await auth.signOut();
  await auth.signInWithCredential(tenantGoogle);
  assert.deepEqual((await service.getTenantContractView(db, contractId, auth)).notices, []);
  await assert.rejects(() => service.acceptTenantInvitation(db, activeInvite.id, auth));
  await auth.signOut();
  await service.connectDemoOwner(app);
  await service.revokeTenantPortal(db, { workspaceId: unit.workspaceId, unitId, contractId }, auth);
  status = await service.getTenantPortalStatus(db, { workspaceId: unit.workspaceId, unitId }, auth);
  assert.equal(status.status, 'revoked');
  assert.equal(status.registered, false, 'cadastro histórico não deve ser confundido com autorização ativa');
  assert.equal(status.everRegistered, true, 'cadastro histórico deve permanecer visível após revogação');
  assert.equal(status.accessActive, false, 'histórico não significa autorização atual');
  assert.equal(status.sessionsLast30Days, 1, 'revogação não apaga o histórico de sessões do mesmo contrato/e-mail');
  await auth.signOut();
  await auth.signInWithCredential(tenantGoogle);
  await assert.rejects(() => service.getTenantContractView(db, contractId, auth), /revogado|autorizado/i);
  await auth.signOut();

  await service.connectDemoOwner(app);
  await service.enableTenantPortal(db, unit, auth);
  const renewed = await service.createTenantInvitation(db, unit, auth);
  await auth.signOut();
  await auth.signInWithCredential(tenantGoogle);
  await service.acceptTenantInvitation(db, renewed.id, auth);
  assert.equal((await service.getTenantContractView(db, contractId, auth)).tenantEmail, tenantEmail);
  await auth.signOut();
  await service.connectDemoOwner(app);
  unit.tenantPortalEnabled = false;
  unit.tenantPortalContractId = '';
  const autoRevoke = await service.syncTenantPortalFromAdmin(db, unit, auth);
  assert.equal(autoRevoke.revoked, true);
  await auth.signOut();
  await auth.signInWithCredential(tenantGoogle);
  await assert.rejects(() => service.getTenantContractView(db, contractId, auth), /revogado|autorizado/i);
  await auth.signOut();
  await service.connectDemoOwner(app);
  await service.revokeTenantPortal(db, { workspaceId: unit.workspaceId, unitId }, auth);
  status = await service.getTenantPortalStatus(db, { workspaceId: unit.workspaceId, unitId }, auth);
  assert.equal(status.enabled, false);
  assert.equal(status.status, 'revoked');
  await auth.signOut();
  console.log('PASS: SDK compat no Emulator — habilitar, criar token 256-bit/72h, consultar status e revogar.');
  console.log('PASS: acesso ativo registra sessão; proprietário consulta cadastro, último acesso e sessões dos últimos 30 dias.');
  console.log('PASS: Auth Emulator — e-mail verificado, convite ativado uma vez, projeção mínima lida e acesso revogado/bloqueado.');
  console.log('PASS: um convite novo permite reativar o próprio contrato após revogação; convite antigo não reativa.');
  console.log('PASS: administrador delegado gera convite e projeção com o ownerId autorizado do workspace.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
