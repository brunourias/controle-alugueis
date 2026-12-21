'use strict';

const assert = require('node:assert/strict');
const charges = require('../inquilino/late-charge-calculations.js');

const policy = { finePercent: 10, dailyInterestPercent: 1 };
const unpaidAtTwoDays = charges.calculate({
  dueDate: '2026-12-10', calculationDate: new Date(2026, 11, 12), principalAmount: 1000,
  payments: [], ...policy
});
assert.equal(unpaidAtTwoDays.days, 2);
assert.equal(unpaidAtTwoDays.fineAmount, 100);
assert.ok(Math.abs(unpaidAtTwoDays.interestAmount - (1000 * 0.01 / 30 * 2)) < 1e-9);
assert.ok(Math.abs(unpaidAtTwoDays.totalAmount - (1100 + 1000 * 0.01 / 30 * 2)) < 1e-9);

const partial = charges.calculate({
  dueDate: '2026-12-10', calculationDate: new Date(2026, 11, 12), principalAmount: 1000,
  payments: [{ paidAt: '2026-12-11T12:00:00.000Z', principal: 400, fine: 0, interest: 0 }], ...policy
});
assert.equal(partial.rentAmount, 600);
assert.equal(partial.fineAmount, 60);
assert.ok(Math.abs(partial.interestAmount - 0.4) < 1e-9);

const settledCharges = charges.calculate({
  dueDate: '2026-12-10', calculationDate: new Date(2026, 11, 13), principalAmount: 1000,
  payments: [{
    paidAt: '2026-12-11T12:00:00.000Z', principal: 400, fine: 0, interest: 0,
    fineWaived: true, interestWaived: true
  }], ...policy
});
assert.equal(settledCharges.fineAmount, 0, 'multa dispensada não deve ser cobrada de novo');
assert.ok(Math.abs(settledCharges.interestAmount - 0.4) < 1e-9, 'juros futuros contam do último acerto registrado');

const view = {
  chargesPolicy: policy,
  installments: [
    { period: '2026-12', dueDate: '2026-12-10', amount: 1000, status: 'pendente', balance: 1000, payments: [] },
    { period: '2026-11', dueDate: '2026-11-10', amount: 1000, status: 'parcial', balance: 600, payments: [{ paidAt: '2026-11-20', principal: 400 }] },
    { period: '2026-10', dueDate: '2026-10-10', amount: 1000, status: 'pago-atrasado', balance: 0, payments: [{ principal: 1000 }] },
    { period: '2026-09', dueDate: '2026-09-10', amount: null, status: 'conferir', balance: null, needsReview: true, payments: [] }
  ]
};
const refreshed = charges.refreshProjection(view, new Date(2026, 11, 12));
assert.equal(refreshed.installments[0].status, 'atrasado');
assert.equal(refreshed.installments[0].daysLate, 2);
assert.ok(refreshed.installments[0].totalDue > 1100);
assert.equal(refreshed.installments[1].status, 'parcial-atrasado');
assert.equal(refreshed.installments[2].status, 'pago-atrasado', 'parcelas quitadas não devem reabrir');
assert.equal(refreshed.installments[3].status, 'conferir', 'competências ambíguas seguem ocultas');

const dayAfter = charges.refreshProjection(view, new Date(2026, 11, 13));
assert.ok(dayAfter.installments[0].interest > refreshed.installments[0].interest, 'o saldo exibido deve acompanhar a passagem do dia');

console.log('PASS: cálculo compartilhado atualiza multa/juros, pagamento parcial, dispensas, datas e parcelas protegidas.');
