(function (root) {
  'use strict';
  // Classification is deliberately conservative: unit/month is not an identity.
  function resolvePaymentContract(payment, candidates) {
    const list = Array.isArray(candidates) ? candidates.filter(c => c && typeof c.id === 'string' && c.id) : [];
    const id = payment && (payment.historicContractId || payment.contractId);
    if (id) {
      const matches = list.filter(c => c.id === id);
      return matches.length === 1 ? {status:'identified',contractId:id} : {status:'unresolved',reason:'unknown_contract'};
    }
    return {status:'unresolved',reason:'missing_contract_id'};
  }
  function contractCoversMonth(contract, month) {
    if (!contract || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return false;
    const start = String(contract.startDate || '').slice(0,7), end = String(contract.endDate || '').slice(0,7);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(start) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(end)) return false;
    return start <= month && month <= end;
  }
  const api={resolvePaymentContract,contractCoversMonth};
  if (typeof module !== 'undefined' && module.exports) module.exports=api; else root.TenantContractIdentity=api;
})(globalThis);
