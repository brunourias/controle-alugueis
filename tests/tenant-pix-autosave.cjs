'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('app.js', 'utf8');
const start = source.indexOf('function saveTenantPortalPixKey(');
const end = source.indexOf('function saveUnit()', start);
assert.ok(start >= 0 && end > start, 'a chave PIX precisa ter um fluxo de salvamento próprio');

let pendingSave = null;
let saveCalls = 0;
let unit = { tenantPortalPixKey: 'chave-antiga' };
const context = {
  tenantPortalPixKey: { value: '' },
  tenantPortalPixStatus: { textContent: '' },
  tenantPortalPixSaveTimer: null,
  tenantPortalPixSyncPending: false,
  firebaseUser: { uid: 'owner-1' },
  navigator: { onLine: true },
  selectedTenantPortalUnit: () => unit,
  saveState: () => { saveCalls += 1; return true; },
  clearTimeout: () => {},
  setTimeout: callback => { pendingSave = callback; return 1; }
};
const moduleFunctions = vm.runInNewContext(`(() => {
${source.slice(start, end)}
return { saveTenantPortalPixKey, queueTenantPortalPixAutoSave };
})()`, context);

context.tenantPortalPixKey.value = '  nova-chave-pix  ';
moduleFunctions.queueTenantPortalPixAutoSave(false);
assert.equal(saveCalls, 0, 'a digitação deve aguardar o debounce curto');
assert.match(context.tenantPortalPixStatus.textContent, /Salvando chave PIX/);
pendingSave();
assert.equal(unit.tenantPortalPixKey, 'nova-chave-pix', 'a chave deve ser normalizada e salva no contrato atual');
assert.equal(saveCalls, 1, 'a chave alterada deve disparar a persistência local e a sincronização usual');
assert.match(context.tenantPortalPixStatus.textContent, /Confirmando na nuvem/);
assert.equal(context.tenantPortalPixSyncPending, true);

const failedUnit = { tenantPortalPixKey: 'mantida' };
context.selectedTenantPortalUnit = () => failedUnit;
context.saveState = () => false;
context.tenantPortalPixKey.value = 'nao-deve-perder';
assert.equal(moduleFunctions.saveTenantPortalPixKey(), false);
assert.equal(failedUnit.tenantPortalPixKey, 'mantida', 'falha local deve preservar a chave anteriormente gravada');
assert.match(context.tenantPortalPixStatus.textContent, /Não foi possível salvar/);

context.selectedTenantPortalUnit = () => null;
context.tenantPortalPixKey.value = 'nova-unidade';
moduleFunctions.queueTenantPortalPixAutoSave(true);
assert.match(context.tenantPortalPixStatus.textContent, /unidade nova/);
console.log('PASS: chave PIX salva automaticamente com debounce; falha preserva valor e unidade nova aguarda salvar cadastro.');
