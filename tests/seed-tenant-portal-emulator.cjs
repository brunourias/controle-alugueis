'use strict';

const { initializeTestEnvironment } = require('@firebase/rules-unit-testing');
const { doc, setDoc } = require('firebase/firestore');
const fs = require('node:fs');

const HOST = '127.0.0.1';
const PROJECT = 'demo-meu-aluguel';
const EMAIL = 'portal-owner@demo.meualuguel.test';
const PASSWORD = 'MeuAluguelLocal#2026';
const WORKSPACE = 'tenant-portal-local-demo';

async function authRequest(method, payload) {
  const response = await fetch(`http://${HOST}:9099/identitytoolkit.googleapis.com/v1/accounts:${method}?key=demo-key`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(`${method}: ${result.error && result.error.message || response.statusText}`);
  return result;
}

async function main() {
  if (!PROJECT.startsWith('demo-') || HOST !== '127.0.0.1') throw new Error('Recusado: este script só pode usar emulador demo em loopback.');
  if (!fs.existsSync('firebase.demo.json')) throw new Error('Execute na raiz de controle-alugueis.');

  let account;
  try {
    account = await authRequest('signUp', { email: EMAIL, password: PASSWORD, returnSecureToken: true });
  } catch (error) {
    if (!String(error.message).includes('EMAIL_EXISTS')) throw error;
    account = await authRequest('signInWithPassword', { email: EMAIL, password: PASSWORD, returnSecureToken: true });
  }
  account = await authRequest('update', { idToken: account.idToken, emailVerified: true, returnSecureToken: true });

  const env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { host: HOST, port: 8787, rules: fs.readFileSync('firestore.rules', 'utf8') }
  });
  try {
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      await setDoc(doc(db, `workspaces/${WORKSPACE}`), {
        ownerId: account.localId, name: 'Portal local de demonstração', demoOnly: true
      });
      await setDoc(doc(db, `workspaces/${WORKSPACE}/members/${account.localId}`), {
        role: 'owner', demoOnly: true
      });
    });
  } finally {
    await env.cleanup();
  }
  console.log(`Workspace local preparado: ${WORKSPACE}`);
  console.log(`Login local do proprietário: ${EMAIL}`);
  console.log(`Senha local do proprietário: ${PASSWORD}`);
  console.log(`UID de emulador: ${account.localId}`);
  console.log('Somente Authentication Emulator (9099) e Firestore Emulator (8787); nenhum endpoint de produção.');
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
