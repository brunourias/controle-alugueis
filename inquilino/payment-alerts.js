"use strict";

(function (root) {
  function daysUntilDue(value, now) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const due = Date.UTC(year, month - 1, day);
    const parsedDue = new Date(due);
    if (parsedDue.getUTCFullYear() !== year || parsedDue.getUTCMonth() !== month - 1 || parsedDue.getUTCDate() !== day) return null;
    const today = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
    const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    return Math.round((due - todayUtc) / 86400000);
  }

  function list(view, now) {
    const installments = view && Array.isArray(view.installments) ? view.installments : [];
    return installments.map(item => ({ item, days: daysUntilDue(item && item.dueDate, now), balance: Number(item && item.balance) }))
      .filter(row => row.item && row.item.needsReview !== true && Number.isFinite(row.balance) && row.balance > 0 && row.days !== null && row.days <= 5)
      .sort((a, b) => a.days - b.days)
      .map(row => ({ ...row, kind: row.days < 0 ? "late" : row.days === 0 ? "today" : "upcoming" }));
  }

  const api = Object.freeze({ daysUntilDue, list });
  root.TenantPaymentAlerts = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis === "object" ? globalThis : this);
