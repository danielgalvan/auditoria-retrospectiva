const PROTOCOL_ITEM_CONTEXT_PREFIX = "audit-protocol-item-context:";
const PROTOCOL_ITEM_WINDOW_NAME = "audit-protocol-item";
const POPUP_FEATURES = "popup=yes,width=1200,height=900,resizable=yes,scrollbars=yes";

let protocolItemWindow = null;
let contextSequence = 0;
const consumedContexts = new Map();

export function getAuditProtocolItemContextKey(contextId) {
  return `${PROTOCOL_ITEM_CONTEXT_PREFIX}${contextId}`;
}

export function consumeAuditProtocolItemContext(contextId, storage = window.sessionStorage) {
  if (!contextId) return null;

  const key = getAuditProtocolItemContextKey(contextId);
  if (consumedContexts.has(key)) return consumedContexts.get(key);

  try {
    const serializedContext = storage.getItem(key);
    storage.removeItem(key);
    if (!serializedContext) return null;

    const context = JSON.parse(serializedContext);
    if (!context?.item || !Array.isArray(context.protocols) || context.protocols.length === 0) {
      return null;
    }
    consumedContexts.set(key, context);
    return context;
  } catch {
    try {
      storage.removeItem(key);
    } catch {
      // Storage can be unavailable in restricted browser contexts.
    }
    return null;
  }
}

export function openAuditProtocolItemWindow(auditNumber, item, protocols) {
  if (!auditNumber || !item || !Array.isArray(protocols) || protocols.length === 0) return false;

  const contextId = `${Date.now()}-${++contextSequence}`;
  const contextKey = getAuditProtocolItemContextKey(contextId);
  const url = `/audits/${auditNumber}/protocol-item?context=${encodeURIComponent(contextId)}`;
  const context = JSON.stringify({ auditNumber: String(auditNumber), item, protocols });
  const isOpen = protocolItemWindow && !protocolItemWindow.closed;
  const popup = isOpen
    ? protocolItemWindow
    : window.open("about:blank", PROTOCOL_ITEM_WINDOW_NAME, POPUP_FEATURES);

  if (!popup) return false;

  try {
    popup.sessionStorage.setItem(contextKey, context);
    if (popup.location.href !== new URL(url, window.location.origin).href) {
      popup.location.href = url;
    }
    popup.focus();
    protocolItemWindow = popup;
    return true;
  } catch {
    if (!isOpen) popup.close?.();
    protocolItemWindow = null;
    return false;
  }
}
