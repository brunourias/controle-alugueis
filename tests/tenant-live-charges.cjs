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
assert.ok(Math.abs(partial.interestAmount - (1000 * 0.01 / 30 + 600 * 0.01 / 30)) < 1e-9,
  'juros devem refletir o principal realmente aberto em cada intervalo antes e depois da baixa parcial');

const partialWithDiscount = charges.calculate({
  dueDate: '2026-12-10', calculationDate: new Date(2026, 11, 12), principalAmount: 1000,
  payments: [{ paidAt: '2026-12-11T12:00:00.000Z', principal: 200, discount: 300, fine: 0, interest: 0 }], ...policy
});
assert.equal(partialWithDiscount.receivedPrincipal, 200, 'desconto não pode ser somado ao dinheiro recebido');
assert.equal(partialWithDiscount.discountedPrincipal, 300, 'desconto deve ser identificado como abatimento de principal');
assert.equal(partialWithDiscount.rentAmount, 500, 'saldo principal deve abater recebimento e desconto');
assert.equal(partialWithDiscount.fineAmount, 50, 'multa deve incidir apenas no saldo principal após desconto');
assert.ok(Math.abs(partialWithDiscount.interestAmount - 0.5) < 1e-9,
  'juros devem passar de R$ 1.000 para R$ 500 somente depois da data do desconto');

const multiplePartials = charges.calculate({
  dueDate: '2026-12-10', calculationDate: new Date(2026, 11, 15), principalAmount: 1000,
  payments: [
    { paidAt: '2026-12-12T12:00:00.000Z', principal: 400 },
    { paidAt: '2026-12-14T12:00:00.000Z', principal: 200 }
  ], ...policy
});
assert.equal(multiplePartials.rentAmount, 400);
assert.equal(multiplePartials.fineAmount, 40);
assert.ok(Math.abs(multiplePartials.interestAmount - 1.2) < 1e-9,
  'pagamentos sucessivos devem reduzir juros somente a partir de suas próprias datas');

const partialBeforeDue = charges.calculate({
  dueDate: '2026-12-10', calculationDate: new Date(2026, 11, 12), principalAmount: 1000,
  payments: [{ paidAt: '2026-12-09T12:00:00.000Z', principal: 400 }], ...policy
});
assert.ok(Math.abs(partialBeforeDue.interestAmount - 0.4) < 1e-9,
  'pagamento anterior ao vencimento reduz o saldo desde o primeiro dia de atraso');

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

console.log('PASS: cálculo compartilhado atualiza multa/juros em pagamentos parciais sucessivos, dispensas, datas e parcelas protegidas.');
