// O cursor de itens ganhou o período da conta e as datas de entrada/alta.
// A versão evita reutilizar respostas antigas sem essas colunas.
const CACHE_PREFIX = "auditBillingItems:v2:";

function cacheKey(auditNumber) {
  return `${CACHE_PREFIX}${auditNumber}`;
}

export function getCachedAuditBillingItems(auditNumber) {
  try {
    const cached = sessionStorage.getItem(cacheKey(auditNumber));
    return cached ? JSON.parse(cached) : null;
  } catch {
    sessionStorage.removeItem(cacheKey(auditNumber));
    return null;
  }
}

export function cacheAuditBillingItems(auditNumber, response) {
  sessionStorage.setItem(cacheKey(auditNumber), JSON.stringify(response));
}

export function clearCachedAuditBillingItems(auditNumber) {
  sessionStorage.removeItem(cacheKey(auditNumber));
}
