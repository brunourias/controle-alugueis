"use strict";

(function (root) {
  function localDay(value) {
    if (value == null || value === "") return null;
    let date;
    if (value instanceof Date) date = new Date(value.getTime());
    else {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
      date = match
        ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
        : new Date(value);
    }
    if (Number.isNaN(date.getTime())) return null;
    date.setHours(0, 0, 0, 0);
    return date;
  }

  function amount(value) {
    const parsed = Number(value) || 0;
    return Math.max(0, parsed);
  }

  // Single financial rule used by the administrative app and tenant portal.
  // `dailyInterestPercent` is the monthly rate configured in the admin app;
  // the existing agreement spreads it across 30 days.
  function calculate(input) {
    input = input && typeof input === "object" ? input : {};
    const due = localDay(input.dueDate);
    const target = localDay(input.calculationDate) || localDay(new Date());
    if (!due || !target) return null;

    const allPayments = Array.isArray(input.payments) ? input.payments : [];
    const payments = allPayments.filter((payment, index) => {
      if (index === input.ignoredEntryIndex) return false;
      const paidAt = localDay(payment && payment.paidAt);
      return !paidAt || paidAt <= target;
    });
    const originalRent = amount(input.principalAmount);
    const receivedPrincipal = payments.reduce((sum, payment) => sum + amount(payment && payment.principal), 0);
    const discountedPrincipal = payments.reduce((sum, payment) => sum + amount(payment && payment.discount), 0);
    const balance = Math.max(0, originalRent - receivedPrincipal - discountedPrincipal);
    const fineRate = amount(input.finePercent) / 100;
    const monthlyInterestRate = amount(input.dailyInterestPercent) / 100;
    const dailyInterestRate = monthlyInterestRate / 30;
    const hasFineSettlement = payments.some(payment =>
      Number(payment && payment.fine) > 0 || !!(payment && payment.fineWaived === true)
    );
    const latestInterestSettlementDate = payments.reduce((latest, payment) => {
      if (amount(payment && payment.interest) <= 0 && !(payment && payment.interestWaived === true)) return latest;
      const paidAt = localDay(payment && payment.paidAt);
      return paidAt && (!latest || paidAt > latest) ? paidAt : latest;
    }, null);
    const interestStart = latestInterestSettlementDate && latestInterestSettlementDate > due
      ? latestInterestSettlementDate
      : due;
    const days = Math.max(0, Math.floor((target - interestStart) / 86400000));
    const overdue = target > due;
    const fineAmount = overdue && !hasFineSettlement ? balance * fineRate : 0;
    // Accrue interest against the principal that was actually outstanding on
    // each day. A partial principal payment must not retroactively reduce the
    // balance for days before it was received.
    let interestAmount = 0;
    if (overdue && dailyInterestRate > 0 && days > 0) {
      const datedPayments = payments.map((payment, index) => ({
        date: localDay(payment && payment.paidAt),
        principal: amount(payment && payment.principal) + amount(payment && payment.discount),
        index
      })).filter(payment => payment.date && payment.principal > 0 && payment.date <= target)
        .sort((left, right) => left.date - right.date || left.index - right.index);
      let outstanding = Math.max(0, originalRent - datedPayments
        .filter(payment => payment.date <= interestStart)
        .reduce((sum, payment) => sum + payment.principal, 0));
      let cursor = interestStart;
      for (let index = 0; index < datedPayments.length;) {
        const paymentDate = datedPayments[index].date;
        let principalPaidOnDate = 0;
        while (index < datedPayments.length && datedPayments[index].date.getTime() === paymentDate.getTime()) {
          if (paymentDate > interestStart) principalPaidOnDate += datedPayments[index].principal;
          index += 1;
        }
        if (paymentDate <= interestStart || paymentDate >= target) continue;
        const intervalDays = Math.max(0, Math.floor((paymentDate - cursor) / 86400000));
        interestAmount += outstanding * dailyInterestRate * intervalDays;
        outstanding = Math.max(0, outstanding - principalPaidOnDate);
        cursor = paymentDate;
      }
      const remainingDays = Math.max(0, Math.floor((target - cursor) / 86400000));
      interestAmount += outstanding * dailyInterestRate * remainingDays;
    }
    const chargesAmount = fineAmount + interestAmount;

    return {
      days,
      overdue,
      calculationDate: target,
      interestStart,
      rentAmount: balance,
      originalRentAmount: originalRent,
      receivedPrincipal,
      discountedPrincipal,
      fineRate,
      monthlyInterestRate,
      fineAmount,
      interestAmount,
      chargesAmount,
      totalAmount: balance + chargesAmount
    };
  }

  function refreshProjection(view, calculationDate) {
    if (!view || !Array.isArray(view.installments) || !view.chargesPolicy) return view;
    const finePercent = Number(view.chargesPolicy.finePercent);
    const dailyInterestPercent = Number(view.chargesPolicy.dailyInterestPercent);
    if (!Number.isFinite(finePercent) || finePercent < 0 || finePercent > 100 ||
        !Number.isFinite(dailyInterestPercent) || dailyInterestPercent < 0 || dailyInterestPercent > 100) return view;

    const today = calculationDate instanceof Date ? calculationDate : new Date();
    const installments = view.installments.map(item => {
      if (!item || item.needsReview === true || !item.dueDate ||
          /^(pago|pago-atrasado)$/i.test(String(item.status || ""))) return item;
      const result = calculate({
        dueDate: item.dueDate,
        calculationDate: today,
        principalAmount: item.amount,
        payments: item.payments,
        finePercent,
        dailyInterestPercent
      });
      if (!result || result.rentAmount <= 0.009) return item;
      const hasPrincipalPayment = result.receivedPrincipal + result.discountedPrincipal > 0.009;
      return {
        ...item,
        status: hasPrincipalPayment
          ? (result.overdue ? "parcial-atrasado" : "parcial")
          : (result.overdue ? "atrasado" : "pendente"),
        daysLate: result.overdue ? result.days : 0,
        balance: result.totalAmount,
        fine: result.fineAmount,
        interest: result.interestAmount,
        totalDue: result.totalAmount
      };
    });
    return { ...view, installments };
  }

  const api = Object.freeze({ calculate, refreshProjection });
  root.TenantLateCharges = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis === "object" ? globalThis : this);
