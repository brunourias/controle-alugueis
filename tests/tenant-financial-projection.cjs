'use strict';

// Exercise the real admin-to-tenant projection adapter with deterministic
// versions of its existing financial helpers. This guards the mapping layer
// without introducing a second rent/interest formula for the portal.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const TenantLateCharges = require('../inquilino/late-charge-calculations.js');

const source = fs.readFileSync('app.js', 'utf8');
function extractFunction(name, nextName) {
  const start = source.indexOf(`function ${name}(`);
  const end = source.indexOf(`function ${nextName}(`, start);
  assert.ok(start >= 0 && end > start, `source function ${name} must exist`);
  // Keep the wrapper's closing parenthesis off a trailing line comment.
  return source.slice(start, end).trim() + '\n';
}

const context = {
  selectedYear: 2026,
  state: { settings: { finePercent: 10, dailyInterestPercent: 1 } },
  selectedYearValue: 2026,
  selectedYearRef: null,
  contractMonthValue: value => value ? String(value).slice(0, 7) : '',
  isValidStartYm: value => typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value),
  isActive: unit => unit.active !== false,
  getPaymentRecord: (unit, year, month) => (unit.paymentHistory || {})[`${year}-${String(month + 1).padStart(2, '0')}`] || null,
  activeContractIdForUnit: unit => unit.currentContractId,
  dueDateFor: () => new Date(2026, 9, 10),
  dueDateForCollection: () => new Date(2026, 9, 10),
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
assert.equal(adjustedAndPaid.chargesPolicy.finePercent, 10, 'a projeção deve publicar a taxa de multa necessária ao recálculo de exibição');
assert.equal(adjustedAndPaid.chargesPolicy.dailyInterestPercent, 1, 'a projeção deve publicar a taxa de juros necessária ao recálculo de exibição');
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
    discountAmount: 100, fineAmount: 25, interestAmount: 10, totalAmount: 535
  }] } }
})).installments[0];
assert.equal(partial.status, 'parcial-atrasado');
assert.equal(partial.amount, 1600);
assert.equal(partial.received, 535, 'baixa parcial deve usar o total realmente recebido');
assert.equal(partial.discounted, 100, 'a projeção deve publicar desconto separado do dinheiro recebido');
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

// This is the production due-date/partial-payment/late-charge call chain.
// A balanceDueDate used to recurse through partialPaymentInfo -> lateChargeBreakdown.
const agreementContext = {
  selectedYear: 2099,
  state: { settings: { finePercent: 2, dailyInterestPercent: 1 } },
  window: { TenantLateCharges },
  isValidDateValue: value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')),
  getPaymentRecord: (unit, year, month) => (unit.paymentHistory || {})[`${year}-${String(month + 1).padStart(2, '0')}`] || null,
  rentForMonth: () => 1500,
  dueDateFor: () => new Date(2099, 9, 10)
};
agreementContext.paymentPrincipalReceived = vm.runInNewContext(
  `(${extractFunction('paymentPrincipalReceived', 'paymentPrincipalDiscounted')})`, agreementContext
);
agreementContext.paymentPrincipalDiscounted = vm.runInNewContext(
  `(${extractFunction('paymentPrincipalDiscounted', 'partialPaymentInfo')})`, agreementContext
);
const dueDateStart = source.indexOf('function dueDateForCollection(');
const dueDateEnd = source.indexOf('var DUE_SOON_DAYS', dueDateStart);
assert.ok(dueDateStart >= 0 && dueDateEnd > dueDateStart, 'source dueDateForCollection must exist');
agreementContext.dueDateForCollection = vm.runInNewContext(`(${source.slice(dueDateStart, dueDateEnd).trim()})`, agreementContext);
agreementContext.lateChargeBreakdown = vm.runInNewContext(
  `(${extractFunction('lateChargeBreakdown', 'updatedAmount')})`, agreementContext
);
agreementContext.partialPaymentInfo = vm.runInNewContext(
  `(${extractFunction('partialPaymentInfo', 'toggleStatus')})`, agreementContext
);
const agreementUnit = {
  rent: 1500,
  rentChanges: [],
  paymentHistory: { '2099-10': {
    balanceDueDate: '2099-10-25',
    partialPayments: [{ rentAmount: 500, fineAmount: 0, interestAmount: 0, paidAt: '2099-10-15T12:00:00.000Z' }]
  } }
};
assert.equal(agreementContext.partialPaymentInfo(agreementUnit, 9).balance, 1000);
assert.equal(agreementContext.dueDateForCollection(agreementUnit, 9).getDate(), 25, 'saldo parcial deve respeitar a data acordada');
const agreedCalculationDate = vm.runInNewContext('new Date(2099, 9, 30)', agreementContext);
const adminBreakdown = agreementContext.lateChargeBreakdown(agreementUnit, 9, agreedCalculationDate);
const portalBreakdown = TenantLateCharges.calculate({
  dueDate: '2099-10-25', calculationDate: new Date(2099, 9, 30), principalAmount: 1500,
  payments: [{ paidAt: '2099-10-15T12:00:00.000Z', principal: 500, fine: 0, interest: 0 }],
  finePercent: 2, dailyInterestPercent: 1
});
assert.equal(adminBreakdown.days, 5, 'encargos devem iniciar na data acordada, sem recursão');
assert.equal(adminBreakdown.totalAmount, portalBreakdown.totalAmount, 'administrativo e portal devem usar o mesmo resultado para a mesma parcela');

// Historical arrears are also routed through the shared helper. This guards
// the dashboard's overdue snapshot against drifting from the portal when a
// contract has multiple partial payments.
const historicalContext = {
  selectedYear: 2025,
  state: { settings: { finePercent: 10, dailyInterestPercent: 1 } },
  window: { TenantLateCharges },
  isValidStartYm: value => typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value),
  isValidDateValue: value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')),
  contractMonthValue: value => value ? String(value).slice(0, 7) : '',
  rentForMonth: () => 1000,
  getPaymentRecord: (unit, year, month) => (unit.paymentHistory || {})[`${year}-${String(month + 1).padStart(2, '0')}`] || null,
  paymentPrincipalReceived: payment => (payment.partialPayments || []).reduce((sum, entry) => sum + Math.max(0, Number(entry.rentAmount) || 0), 0),
  paymentPrincipalDiscounted: payment => (payment.partialPayments || []).reduce((sum, entry) => sum + Math.max(0, Number(entry.discountAmount) || 0), 0),
  partialPaymentInfo: () => null
};
historicalContext.lateRentForRecord = vm.runInNewContext(
  `(${extractFunction('lateRentForRecord', 'lateUpdatedTotalForRecord')})`, historicalContext
);
historicalContext.lateUpdatedTotalForRecord = vm.runInNewContext(
  `(${extractFunction('lateUpdatedTotalForRecord', 'openLateSnapshotMetrics')})`, historicalContext
);
const historicalUnit = {
  id: 'unit-historical', rent: 1000, dueDay: 10,
  contractHistory: [{ startYm: '2026-10', endYm: '2026-10', rent: 1000, dueDay: 10 }],
  paymentHistory: { '2026-10': { partialPayments: [
    { paidAt: '2026-10-12T12:00:00.000Z', rentAmount: 400, discountAmount: 100, fineAmount: 0, interestAmount: 0 },
    { paidAt: '2026-10-14T12:00:00.000Z', rentAmount: 200, fineAmount: 0, interestAmount: 0 }
  ] } }
};
const historicalAdminTotal = historicalContext.lateUpdatedTotalForRecord(historicalUnit, '2026-10', 2026, 9);
const historicalPortalTotal = TenantLateCharges.calculate({
  dueDate: '2026-10-10', calculationDate: new Date(), principalAmount: 1000,
  payments: historicalUnit.paymentHistory['2026-10'].partialPayments.map(entry => ({
    paidAt: entry.paidAt, principal: entry.rentAmount, discount: entry.discountAmount,
    fine: entry.fineAmount, interest: entry.interestAmount
  })),
  finePercent: 10, dailyInterestPercent: 1
});
assert.equal(historicalAdminTotal, historicalPortalTotal.totalAmount,
  'inadimplência histórica do administrativo e Portal devem fechar com pagamentos parciais múltiplos');

console.log('PASS: projeção usa aluguel reajustado e preserva total, multa e juros registrados.');
console.log('PASS: baixa parcial preserva cada pagamento e o saldo com encargos calculado pelo administrativo.');
console.log('PASS: competências com vínculo de contrato ambíguo ocultam os valores e pedem conferência.');
console.log('PASS: saldo parcial usa o vencimento acordado sem recursão e calcula encargos a partir dele.');
console.log('PASS: inadimplência histórica com baixas parciais usa o mesmo cálculo do Portal.');
