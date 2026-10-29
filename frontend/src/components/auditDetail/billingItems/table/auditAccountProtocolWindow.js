let accountProtocolWindow = null;

export function openAuditAccountProtocolWindow(auditNumber, accountNumber) {
  if (!auditNumber || !accountNumber) return false;

  const parameters = new URLSearchParams({ nr_seq_conta: String(accountNumber) });
  const url = `/audits/${encodeURIComponent(auditNumber)}/protocols?${parameters}`;

  if (accountProtocolWindow && !accountProtocolWindow.closed) {
    if (accountProtocolWindow.location.href !== new URL(url, window.location.origin).href)
      accountProtocolWindow.location.href = url;
    accountProtocolWindow.focus();
    return true;
  }

  accountProtocolWindow = window.open(
    url,
    "audit-protocols",
    "popup=yes,width=1200,height=900,resizable=yes,scrollbars=yes",
  );
  accountProtocolWindow?.focus();
  return Boolean(accountProtocolWindow);
}
