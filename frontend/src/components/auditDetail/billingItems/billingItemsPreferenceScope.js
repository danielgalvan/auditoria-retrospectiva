export function getBillingItemsUserScopeKey() {
  const username = window.sessionStorage.getItem("username") || "anonymous";
  return encodeURIComponent(username.trim().toLowerCase());
}

export function getLegacyBillingItemsConnectionScopeKey() {
  const connection = window.sessionStorage.getItem("connection") || "default";
  const username = window.sessionStorage.getItem("username") || "anonymous";
  return `${encodeURIComponent(connection)}:${encodeURIComponent(username)}`;
}
