/* Pure validation shared by local tests. Firestore rules remain authoritative. */
(function (root) {
  'use strict';
  function activationError(invite, user, currentContract, now) {
    if (!invite || invite.status !== 'pending') return 'invalid';
    if (!Number.isFinite(invite.expiresAt) || now >= invite.expiresAt) return 'expired';
    if (!user || !user.uid || user.emailVerified !== true || typeof user.email !== 'string' || user.email.toLowerCase() !== String(invite.email || '').toLowerCase()) return 'email';
    if (!currentContract || currentContract.active !== true || currentContract.id !== invite.contractId || currentContract.unitId !== invite.unitId || currentContract.workspaceId !== invite.workspaceId) return 'contract';
    return null;
  }
  function canRead(access, uid, workspaceId, unitId, contractId) {
    return !!(access && access.active === true && access.uid === uid && access.workspaceId === workspaceId && access.unitId === unitId && access.contractId === contractId);
  }
  const api = {activationError, canRead};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TenantAccessPolicy = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
