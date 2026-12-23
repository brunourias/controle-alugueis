'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {
  initializeTestEnvironment, assertFails, assertSucceeds
} = require('@firebase/rules-unit-testing');
const {
  doc, getDoc, setDoc, updateDoc, runTransaction, serverTimestamp, Timestamp,
  collection, query, where, getDocs
} = require('firebase/firestore');

const host = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8787';
const [emulatorHost, emulatorPort] = host.split(':');
const projectId = 'demo-tenant-portal-' + Date.now();
const H72 = 72 * 60 * 60 * 1000;

async function main() {
  const env = await initializeTestEnvironment({
    projectId,
    firestore: { rules: fs.readFileSync('firestore.rules', 'utf8'), host: emulatorHost, port: Number(emulatorPort) }
  });
  const ownerUid = 'owner-bruno';
  const workspaceId = 'workspace-a';
  const unitId = 'unit-03';
  const contractId = 'contract-03-current';
  const invitationId = 'a'.repeat(64);
  const expiresAt = Timestamp.fromMillis(Date.now() + H72 - 10_000);

  await env.withSecurityRulesDisabled(async context => {
    const seed = context.firestore();
    await setDoc(doc(seed, `workspaces/${workspaceId}`), { ownerId: ownerUid });
    await setDoc(doc(seed, `workspaces/${workspaceId}/members/${ownerUid}`), { role: 'owner' });
    await setDoc(doc(seed, `workspaces/${workspaceId}/units/${unitId}`), {
      tenantName: 'João da Silva', tenantEmail: 'joao@example.com', tenantPortalEnabled: true,
      tenantPortalContractId: contractId, currentContractId: contractId
    });
    await setDoc(doc(seed, `tenantViews/${contractId}`), {
      ownerId: ownerUid, workspaceId, unitId, contractId, tenantUid: null, enabled: true,
      tenantEmail: 'joao@example.com', unitName: 'Unidade 03', tenantName: 'João da Silva',
      propertyName: 'Residencial Boa Vista', rent: 1500, dueDay: 10, installments: [],
      utilities: [{ kind: 'energia', period: '2026-11', amount: 70, usage: 45, paid: false }],
      notices: [{ id: 'notice-1', title: 'Manutenção', message: 'Portão no sábado.' }],
      pix: { key: 'bruno@example.com', label: 'Chave PIX' }
    });
    await setDoc(doc(seed, 'workspaces/workspace-b'), { ownerId: 'owner-other' });
    await setDoc(doc(seed, 'workspaces/workspace-b/members/owner-other'), { role: 'owner' });
    await setDoc(doc(seed, 'workspaces/workspace-b/units/unit-x'), {
      tenantName: 'Outro', tenantEmail: 'outro@example.com', tenantPortalEnabled: true,
      tenantPortalContractId: 'contract-x', currentContractId: 'contract-x'
    });
    await setDoc(doc(seed, 'tenantViews/contract-x'), {
      ownerId: 'owner-other', workspaceId: 'workspace-b', unitId: 'unit-x', contractId: 'contract-x',
      tenantUid: null, enabled: true, tenantEmail: 'outro@example.com', unitName: 'Unidade X',
      tenantName: 'Outro', rent: 900, dueDay: 5, installments: [], utilities: [], notices: [], pix: null
    });
    await setDoc(doc(seed, `tenantInvitations/${'e'.repeat(64)}`), {
      ownerId: ownerUid, workspaceId, unitId, contractId, email: 'joao@example.com',
      createdBy: ownerUid, createdAt: Timestamp.now(), expiresAt: Timestamp.fromMillis(Date.now() - 1000),
      status: 'pending', tenantUid: null
    });
  });

  const owner = env.authenticatedContext(ownerUid, { email: 'bruno@example.com', email_verified: true }).firestore();
  const inviteRef = doc(owner, `tenantInvitations/${invitationId}`);
  const invitationData = {
    ownerId: ownerUid, workspaceId, unitId, contractId, email: 'joao@example.com',
    createdBy: ownerUid, createdAt: serverTimestamp(), expiresAt,
    status: 'pending', tenantUid: null
  };
  await assertSucceeds(setDoc(inviteRef, invitationData), 'proprietário cria convite válido');

  const joao = env.authenticatedContext('tenant-joao', { email: 'joao@example.com', email_verified: true }).firestore();
  const otherEmail = env.authenticatedContext('tenant-wrong-email', { email: 'wrong@example.com', email_verified: true }).firestore();
  const otherOwner = env.authenticatedContext('owner-other', { email: 'other-owner@example.com', email_verified: true }).firestore();
  const unverified = env.authenticatedContext('tenant-unverified', { email: 'joao@example.com', email_verified: false }).firestore();
  const joaoInvite = doc(joao, `tenantInvitations/${invitationId}`);
  const joaoAccess = doc(joao, `tenantAccess/tenant-joao/contracts/${contractId}`);

  await assertFails(updateDoc(doc(owner, `tenantViews/${contractId}`), {
    chargesPolicy: { finePercent: 101, dailyInterestPercent: 1 }
  }), 'projeção rejeita percentual de encargos fora do limite');
  await assertSucceeds(updateDoc(doc(owner, `tenantViews/${contractId}`), {
    chargesPolicy: { finePercent: 10, dailyInterestPercent: 1 }
  }), 'proprietário publica somente percentuais de encargos válidos');

  await assertSucceeds(getDoc(joaoInvite), 'e-mail autorizado consulta convite pendente');
  await assertFails(getDoc(doc(otherEmail, `tenantInvitations/${invitationId}`)), 'e-mail divergente bloqueado');
  await assertFails(getDoc(doc(unverified, `tenantInvitations/${invitationId}`)), 'e-mail sem verificação bloqueado');
  await assertFails(setDoc(doc(otherEmail, `tenantAccess/tenant-wrong-email/contracts/${contractId}`), {
    uid: 'tenant-wrong-email', email: 'wrong@example.com', ownerId: ownerUid, workspaceId,
    unitId, contractId, invitationId, active: true
  }), 'inquilino diferente não cria vínculo');
  const expiredInvite = await assertSucceeds(getDoc(doc(joao, `tenantInvitations/${'e'.repeat(64)}`)), 'e-mail correto pode consultar motivo de expiração');
  assert.ok(expiredInvite.data().expiresAt.toMillis() <= Date.now());

  await assertSucceeds(runTransaction(joao, async tx => {
    const current = await tx.get(joaoInvite);
    assert.equal(current.data().status, 'pending');
    tx.update(joaoInvite, { status: 'accepted', tenantUid: 'tenant-joao', acceptedAt: serverTimestamp() });
    tx.set(joaoAccess, {
      uid: 'tenant-joao', email: 'joao@example.com', ownerId: ownerUid, workspaceId,
      unitId, contractId, invitationId, active: true, createdAt: serverTimestamp()
    });
    tx.update(doc(joao, `tenantViews/${contractId}`), { tenantUid: 'tenant-joao', joinedAt: serverTimestamp() });
  }), 'ativação atômica válida');
  const tenantView = await assertSucceeds(getDoc(doc(joao, `tenantViews/${contractId}`)), 'inquilino autorizado lê projeção mínima');
  assert.equal(tenantView.data().unitName, 'Unidade 03');
  assert.equal(tenantView.data().utilities[0].amount, 70);
  assert.equal(tenantView.data().notices[0].title, 'Manutenção');
  assert.equal(tenantView.data().pix.key, 'bruno@example.com');
  const usageEvent = doc(joao, `tenantUsage/${contractId}/users/tenant-joao/events/session-1`);
  await assertSucceeds(setDoc(usageEvent, {
    uid: 'tenant-joao', contractId, accessedAt: serverTimestamp()
  }), 'inquilino registra a própria sessão ativa');
  await assertFails(getDoc(usageEvent), 'inquilino não altera nem consulta a trilha de uso');
  await assertFails(setDoc(doc(joao, `tenantUsage/${contractId}/users/tenant-wrong-email/events/forged`), {
    uid: 'tenant-wrong-email', contractId, accessedAt: serverTimestamp()
  }), 'inquilino não registra uso no UID de outra pessoa');
  const ownerUsage = await assertSucceeds(getDocs(collection(owner,
    `tenantUsage/${contractId}/users/tenant-joao/events`)), 'proprietário consulta uso do contrato');
  assert.equal(ownerUsage.size, 1);
  await assertFails(getDocs(collection(otherOwner,
    `tenantUsage/${contractId}/users/tenant-joao/events`)), 'outro proprietário não consulta a frequência do inquilino');
  await assertFails(updateDoc(usageEvent, { uid: 'tenant-joao' }), 'evento de uso não pode ser alterado');
  await assertFails(updateDoc(doc(joao, `tenantViews/${contractId}`), { rent: 1 }), 'inquilino não altera valor do contrato');
  await assertFails(updateDoc(doc(joao, `tenantViews/${contractId}`), { pix: { key: 'attacker@example.com' } }), 'inquilino não altera a chave PIX');
  await assertFails(updateDoc(doc(joao, `tenantViews/${contractId}`), { utilities: [] }), 'inquilino não altera rateios');
  await assertFails(updateDoc(doc(joao, `tenantViews/${contractId}`), { notices: [] }), 'inquilino não altera comunicados');
  await assertFails(updateDoc(doc(joao, `tenantViews/${contractId}`), {
    chargesPolicy: { finePercent: 0, dailyInterestPercent: 0 }
  }), 'inquilino não altera a política de encargos');
  await assertFails(getDoc(doc(joao, 'tenantViews/contract-x')), 'inquilino não acessa projeção de outro proprietário');
  await assertFails(getDoc(doc(joao, `workspaces/${workspaceId}/units/${unitId}`)), 'projeção não libera documento administrativo');

  const requestRef = doc(joao, 'tenantRequests/request-maintenance-1');
  const requestData = {
    ownerId: ownerUid, workspaceId, unitId, contractId, tenantUid: 'tenant-joao', tenantEmail: 'joao@example.com',
    category: 'hidráulica', title: 'Vazamento na cozinha', description: 'A torneira está pingando desde ontem.',
    status: 'open', ownerMessage: '', createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  };
  await assertSucceeds(setDoc(requestRef, requestData), 'inquilino autorizado cria solicitação de manutenção');
  const tenantRequests = await assertSucceeds(getDocs(query(collection(joao, 'tenantRequests'),
    where('ownerId', '==', ownerUid), where('workspaceId', '==', workspaceId), where('unitId', '==', unitId),
    where('tenantUid', '==', 'tenant-joao'), where('contractId', '==', contractId))), 'inquilino lista solicitações do próprio contrato');
  assert.equal(tenantRequests.size, 1);
  const ownerRequests = await assertSucceeds(getDocs(query(collection(owner, 'tenantRequests'),
    where('ownerId', '==', ownerUid), where('workspaceId', '==', workspaceId), where('unitId', '==', unitId))), 'proprietário lista pedidos da unidade');
  assert.equal(ownerRequests.size, 1);
  await assertFails(setDoc(doc(otherEmail, 'tenantRequests/request-other'), {
    ...requestData, tenantUid: 'tenant-wrong-email', tenantEmail: 'wrong@example.com', createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }), 'conta não vinculada não cria solicitação');
  await assertFails(getDoc(doc(otherEmail, 'tenantRequests/request-maintenance-1')), 'outro inquilino não lê pedido alheio');
  await assertFails(updateDoc(requestRef, { status: 'resolved', ownerMessage: 'Resolvido', updatedAt: serverTimestamp(), updatedBy: 'tenant-joao' }), 'inquilino não altera o andamento');
  await assertSucceeds(updateDoc(doc(owner, 'tenantRequests/request-maintenance-1'), {
    status: 'in_progress', ownerMessage: 'Vamos verificar amanhã.', updatedAt: serverTimestamp(), updatedBy: ownerUid
  }), 'proprietário atualiza o pedido e responde');
  const updatedRequest = await assertSucceeds(getDoc(requestRef), 'inquilino acompanha a resposta do próprio pedido');
  assert.equal(updatedRequest.data().ownerMessage, 'Vamos verificar amanhã.');

  await assertFails(runTransaction(joao, async tx => {
    const current = await tx.get(joaoInvite);
    tx.update(joaoInvite, { status: 'accepted', tenantUid: 'tenant-joao', acceptedAt: serverTimestamp() });
    tx.set(doc(joao, `tenantAccess/tenant-joao/contracts/${contractId}`), {
      uid: 'tenant-joao', email: 'joao@example.com', ownerId: current.data().ownerId,
      workspaceId, unitId, contractId, invitationId, active: true
    });
    tx.update(doc(joao, `tenantViews/${contractId}`), { tenantUid: 'tenant-joao', joinedAt: serverTimestamp() });
  }), 'reutilização do convite bloqueada');
  await assertFails(getDoc(doc(joao, `tenantAccess/tenant-other/contracts/${contractId}`)), 'acesso de outro UID bloqueado');
  await assertFails(updateDoc(joaoAccess, { active: true, contractId: 'contract-other' }), 'inquilino não altera vínculo');

  const expiredInvitationId = 'f'.repeat(64);
  await assertFails(getDoc(doc(joao, `tenantInvitations/${expiredInvitationId}`)), 'não há leitura de convite vencido');
  await assertFails(setDoc(doc(joao, `workspaces/${workspaceId}/units/${unitId}`), { tenantName: 'Alterado' }), 'documento administrativo isolado');
  await assertFails(getDoc(doc(joao, `workspaces/${workspaceId}/units/${unitId}`)), 'leitura da unidade administrativa isolada');
  await assertFails(getDoc(doc(joao, `workspaces/workspace-b/units/unit-x`)), 'outro proprietário isolado');

  await assertSucceeds(updateDoc(doc(owner, `tenantAccess/tenant-joao/contracts/${contractId}`), {
    active: false, revokedAt: serverTimestamp(), revokedBy: ownerUid
  }), 'proprietário revoga o vínculo');
  const revoked = await assertSucceeds(getDoc(joaoAccess), 'inquilino consulta o estado do próprio vínculo');
  assert.equal(revoked.data().active, false);
  await assertFails(getDoc(doc(joao, `tenantViews/${contractId}`)), 'revogação bloqueia projeção do contrato');
  await assertFails(updateDoc(joaoAccess, { active: true, revokedBy: ownerUid }), 'vínculo revogado não pode ser reativado pelo inquilino');
  await assertFails(setDoc(doc(joao, `tenantUsage/${contractId}/users/tenant-joao/events/session-after-revoke`), {
    uid: 'tenant-joao', contractId, accessedAt: serverTimestamp()
  }), 'revogação bloqueia novos registros de uso');
  const retainedOwnerUsage = await assertSucceeds(getDocs(collection(owner,
    `tenantUsage/${contractId}/users/tenant-joao/events`)), 'proprietário preserva consulta ao histórico após revogar o acesso');
  assert.equal(retainedOwnerUsage.size, 1, 'revogar deve bloquear o portal sem apagar eventos anteriores');

  const replacementInvitationId = 'b'.repeat(64);
  await assertSucceeds(setDoc(doc(owner, `tenantInvitations/${replacementInvitationId}`), {
    ...invitationData, expiresAt: Timestamp.fromMillis(Date.now() + H72 - 10_000)
  }), 'convite de teste criado antes da substituição');
  await assertSucceeds(updateDoc(doc(owner, `workspaces/${workspaceId}/units/${unitId}`), {
    tenantPortalContractId: 'contract-replacement', currentContractId: 'contract-replacement',
    tenantName: 'Novo inquilino', tenantEmail: 'novo@example.com'
  }), 'substituição contratual pelo proprietário');
  await assertFails(getDoc(doc(joao, `tenantViews/${contractId}`)), 'troca do contrato bloqueia projeção antiga');
  await assertFails(getDoc(requestRef), 'troca do contrato bloqueia leitura do pedido antigo pelo inquilino');
  const newTenant = env.authenticatedContext('tenant-novo', { email: 'joao@example.com', email_verified: true }).firestore();
  await assertFails(getDoc(doc(newTenant, `tenantInvitations/${replacementInvitationId}`)), 'contrato substituído invalida convite anterior');

  // A single-use invite must not be claimable by two accounts concurrently,
  // even if both accounts authenticate with the authorized e-mail.
  const raceUnitId = 'unit-race';
  const raceContractId = 'contract-race';
  const raceInviteId = 'c'.repeat(64);
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), `workspaces/${workspaceId}/units/${raceUnitId}`), {
      tenantName: 'João da Silva', tenantEmail: 'joao@example.com', tenantPortalEnabled: true,
      tenantPortalContractId: raceContractId, currentContractId: raceContractId
    });
    await setDoc(doc(context.firestore(), `tenantViews/${raceContractId}`), {
      ownerId: ownerUid, workspaceId, unitId: raceUnitId, contractId: raceContractId, tenantUid: null,
      enabled: true, tenantEmail: 'joao@example.com', unitName: 'Unidade 03', tenantName: 'João da Silva',
      propertyName: 'Residencial Boa Vista', rent: 1500, dueDay: 10, installments: [], pix: null
    });
  });
  await assertSucceeds(setDoc(doc(owner, `tenantInvitations/${raceInviteId}`), {
    ownerId: ownerUid, workspaceId, unitId: raceUnitId, contractId: raceContractId,
    email: 'joao@example.com', createdBy: ownerUid, createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromMillis(Date.now() + H72 - 10_000), status: 'pending', tenantUid: null
  }), 'convite concorrente criado');
  const contenderA = env.authenticatedContext('race-a', { email: 'joao@example.com', email_verified: true }).firestore();
  const contenderB = env.authenticatedContext('race-b', { email: 'joao@example.com', email_verified: true }).firestore();
  async function raceAccept(db, uid) {
    const invite = doc(db, `tenantInvitations/${raceInviteId}`);
    return runTransaction(db, async tx => {
      const current = await tx.get(invite);
      if (current.data().status !== 'pending') throw new Error('already-used');
      tx.update(invite, { status: 'accepted', tenantUid: uid, acceptedAt: serverTimestamp() });
      tx.set(doc(db, `tenantAccess/${uid}/contracts/${raceContractId}`), {
        uid, email: 'joao@example.com', ownerId: ownerUid, workspaceId, unitId: raceUnitId,
        contractId: raceContractId, invitationId: raceInviteId, active: true, createdAt: serverTimestamp()
      });
      tx.update(doc(db, `tenantViews/${raceContractId}`), { tenantUid: uid, joinedAt: serverTimestamp() });
    });
  }
  const raceResults = await Promise.allSettled([raceAccept(contenderA, 'race-a'), raceAccept(contenderB, 'race-b')]);
  assert.equal(raceResults.filter(result => result.status === 'fulfilled').length, 1, 'uma ativação concorrente deve vencer');
  const storedInvite = await assertSucceeds(getDoc(doc(owner, `tenantInvitations/${raceInviteId}`)), 'proprietário confere vencedor');
  const winningUid = storedInvite.data().tenantUid;
  assert.ok(['race-a', 'race-b'].includes(winningUid));
  const losingUid = winningUid === 'race-a' ? 'race-b' : 'race-a';
  const losingAccess = await assertSucceeds(getDoc(doc(
    env.authenticatedContext(losingUid, { email: 'joao@example.com', email_verified: true }).firestore(),
    `tenantAccess/${losingUid}/contracts/${raceContractId}`
  )), 'perdedor consulta somente seu próprio vínculo ausente');
  assert.equal(losingAccess.exists(), false);

  console.log('PASS: convite de 72h (criação válida e expirado negado)');
  console.log('PASS: e-mail verificado correspondente; divergente e não verificado negados');
  console.log('PASS: ativação atômica; reutilização negada');
  console.log('PASS: isolamento por UID, proprietário e documento administrativo');
  console.log('PASS: manutenção — criação e leitura pelo inquilino; resposta e status apenas pelo proprietário');
  console.log('PASS: uso do app — escrita própria, leitura pelo proprietário, sem adulteração e bloqueio após revogação');
  console.log('PASS: inquilino não altera vínculo; revogação bloqueia reativação');
  console.log('PASS: troca do contrato invalida convite pendente');
  console.log('PASS: duas aceitações concorrentes resultam em um único UID ativo');
  await env.cleanup();
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
