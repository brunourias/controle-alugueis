'use strict';

const assert = require('node:assert/strict');
const alerts = require('../inquilino/payment-alerts.js');

const today = new Date(2026, 5, 15, 12, 0, 0);
const dateAfter = days => {
  const value = new Date(today);
  value.setDate(value.getDate() + days);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
};

const result = alerts.list({ installments: [
  { period: '2026-06', dueDate: dateAfter(-2), balance: 100, status: 'Pendente' },
  { period: '2026-06', dueDate: dateAfter(0), balance: 60, status: 'Parcial' },
  { period: '2026-06', dueDate: dateAfter(5), balance: 80, status: 'Pendente' },
  { period: '2026-06', dueDate: dateAfter(6), balance: 90 },
  { period: '2026-06', dueDate: dateAfter(-1), balance: 0, status: 'Pago' },
  { period: '2026-06', dueDate: dateAfter(-1), balance: 120, needsReview: true },
  { period: '2026-06', dueDate: '2026-02-30', balance: 130 }
] }, today);

assert.deepEqual(result.map(row => row.days), [-2, 0, 5], 'Inclui vencidas, vencendo hoje e próximos cinco dias; omite fora da janela e registros inválidos/quitados/em revisão');
assert.deepEqual(result.map(row => row.kind), ['late', 'today', 'upcoming']);
const summary = alerts.openingSummary({ installments: [
  { period: '2026-06', dueDate: dateAfter(-2), balance: 100 },
  { period: '2026-06', dueDate: dateAfter(0), balance: 60 },
  { period: '2026-06', dueDate: dateAfter(3), balance: 80 }
] }, today);
assert.equal(summary.kind, 'late', 'A mensagem inicial deve priorizar parcela vencida');
assert.equal(summary.days, -2);
assert.equal(summary.amount, 100);
assert.equal(summary.lateCount, 1);
assert.equal(summary.todayCount, 1);
assert.equal(summary.count, 3);
assert.equal(alerts.openingSummary({ installments: [{ dueDate: dateAfter(0), balance: 60 }] }, today).kind, 'today', 'Sem atraso, deve priorizar vencimento de hoje');
assert.equal(alerts.openingSummary({ installments: [{ dueDate: dateAfter(2), balance: 60 }] }, today).kind, 'upcoming', 'Deve avisar sobre vencimento próximo');
assert.equal(alerts.openingSummary({ installments: [{ dueDate: dateAfter(0), balance: 0 }] }, today).kind, 'clear', 'Parcela quitada não deve gerar alerta de atraso');
assert.equal(alerts.daysUntilDue(dateAfter(1), today), 1, 'Diferença de vencimento deve usar dias civis e evitar erro de fuso/DST');
assert.equal(alerts.daysUntilDue('2026-02-30', today), null, 'Data impossível não deve gerar aviso');
console.log('PASS: alertas de parcela, janela de cinco dias, pagamento quitado, revisão e datas inválidas.');
