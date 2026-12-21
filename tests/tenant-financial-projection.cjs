'use strict';

// Exercise the real admin-to-tenant projection adapter with deterministic
// versions of its existing financial helpers. This guards the mapping layer
// without introducing a second rent/interest formula for the portal.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('app.js', 'utf8');
function extractFunction(name, nextName) {
  const start = source.indexOf(`function ${name}(`);
  const end = source.indexOf(`\n    function ${nextName}`, start);
  assert.ok(start >= 0 && end > start, `source function ${name} must exist`);
  return source.slice(start, end).trim();
}

const context = {
  selectedYear: 2026,
  selectedYearValue: 2026,
  selectedYearRef: null,
  contractMonthValue: value => value ? String(value).slice(0, 7) : '',
  isValidStartYm: value => typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value),
  isActive: unit => unit.active !== false,
  getPaymentRecord: (unit, year, month) => (unit.paymentHistory || {})[`${year}-${String(month + 1).padStart(2, '0')}`] || null,
  activeContractIdForUnit: unit => unit.currentContractId,
  dueDateFor: () => new Date(2026, 9, 10),
  localDateValue: value => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`,
  displayStatus: (unit, month) => unit.status || 'pendente',
  daysOverdue: unit => Number(unit.daysLate) || 0,
  partialPaymentInfo: unit => unit.partialInfo || null,
  lateChargeBreakdown: unit => unit.late || null,
  empreendimentoName: () => 'Residencial Boa Vista',
  buildTenantUtilityProjection: () => [],
  console
};
const rentCode = extractFunction('rentForMonth', 'rentForYm');
context.rentForMonth = vm.runInNewContext(`(${rentCode})`, context);
const projectionCode = extractFunction('buildTenantPortalProjection', 'buildTenantUtilityProjection');
const buildProjection = vm.runInNewContext(`(${projectionCode})`, context);

function baseUnit(overrides = {}) {
  return {
    id: 'unit-03', name: 'Unidade 03', tenantName: 'João da Silva', tenantEmail: 'joao@example.com',
    empreendimentoId: 'property-1', startYm: '2026-10', endYm: '2026-10',
    currentContractId: 'contract-current', rent: 1500, rentChanges: [], paymentHistory: {}, ...overrides
  };
}

const adjustedAndPaid = buildProjection(baseUnit({
  rentChanges: [{ fromYm: '2026-10', rent: 1700 }],
  status: 'pago-atrasado',
  paymentHistory: { '2026-10': {
    rentAmount: 1700, fineAmount: 34, interestAmount: 51, totalAmount: 1785,
    paidAt: '2026-10-20T12:00:00.000Z'
  } }
}));
assert.equal(adjustedAndPaid.installments[0].amount, 1700, 'reajuste publicado deve ser o aluguel da competência');
assert.equal(adjustedAndPaid.installments[0].received, 1785, 'total recebido deve preservar aluguel e encargos pagos');
assert.equal(adjustedAndPaid.installments[0].fine, 34, 'multa registrada deve ser preservada');
assert.equal(adjustedAndPaid.installments[0].interest, 51, 'juros registrados devem ser preservados');
assert.equal(adjustedAndPaid.installments[0].payments[0].total, 1785, 'composição do comprovante deve fechar com o total registrado');

const partial = buildProjection(baseUnit({
  rentChanges: [{ fromYm: '2026-10', rent: 1600 }],
  status: 'atrasado', daysLate: 15,
  partialInfo: { balanceWithCharges: 1125 },
  late: { fineAmount: 50, interestAmount: 75 },
  paymentHistory: { '2026-10': { partialPayments: [{
    contractId: 'contract-current', paidAt: '2026-10-20T12:00:00.000Z', rentAmount: 500,
    fineAmount: 25, interestAmount: 10, totalAmount: 535
  }] } }
})).installments[0];
assert.equal(partial.status, 'parcial-atrasado');
assert.equal(partial.amount, 1600);
assert.equal(partial.received, 535, 'baixa parcial deve usar o total realmente recebido');
assert.equal(partial.balance, 1125, 'saldo deve vir do cálculo administrativo de principal mais encargos');
assert.equal(partial.fine, 50);
assert.equal(partial.interest, 75);
assert.equal(partial.totalDue, 1125);

const ambiguous = buildProjection(baseUnit({
  currentContractId: 'contract-new',
  contractHistory: [{ id: 'contract-old', startYm: '2026-10', endYm: '2026-10', rent: 1500 }],
  status: 'pago',
  paymentHistory: { '2026-10': { historicContractId: 'contract-old', rentAmount: 1500, totalAmount: 1500 } }
})).installments[0];
assert.equal(ambiguous.status, 'conferir', 'pagamento potencialmente de outro contrato não pode ser atribuído');
assert.equal(ambiguous.needsReview, true);
assert.equal(ambiguous.amount, null, 'valor ambíguo deve ficar oculto');
assert.equal(ambiguous.received, null);

console.log('PASS: projeção usa aluguel reajustado e preserva total, multa e juros registrados.');
console.log('PASS: baixa parcial preserva cada pagamento e o saldo com encargos calculado pelo administrativo.');
console.log('PASS: competências com vínculo de contrato ambíguo ocultam os valores e pedem conferência.');
