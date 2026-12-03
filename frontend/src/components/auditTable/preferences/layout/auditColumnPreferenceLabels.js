export function getOriginLabel(source) {
  return (
    {
      user: "Usuário",
      profile: "Perfil atual",
      area: "Área do perfil",
      system: "Padrão do sistema",
    }[source] || "Padrão do sistema"
  );
}
