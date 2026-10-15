/** Verifica o papel efetivo, priorizando a configuração do usuário sobre o perfil. */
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
