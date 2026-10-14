/** Verifica o papel efetivo, resolvido por perfil ou usuário no login/troca. */
export function hasManagementRole(roleCode, roleName = "") {
  const normalizedCode = String(roleCode || "")
    .trim()
    .toUpperCase();
  if (normalizedCode) return normalizedCode === "G";

  const normalizedName = String(roleName || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
  return normalizedName === "gestao" || normalizedName === "gestor";
}
