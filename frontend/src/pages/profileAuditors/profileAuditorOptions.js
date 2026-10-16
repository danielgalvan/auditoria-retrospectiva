export const PROFILE_AUDITOR_ROLE_OPTIONS = [
  ["G", "Gestão"],
  ["E", "Enfermagem"],
  ["M", "Médica"],
];

export const USER_AUDITOR_ROLE_OPTIONS = [...PROFILE_AUDITOR_ROLE_OPTIONS, ["V", "Visualização"]];

export const PROFILE_AUDITOR_STATUS_OPTIONS = [
  ["all", "Todos"],
  ["active", "Ativos"],
  ["unconfigured", "Não Configurados"],
  ["inactive", "Inativos"],
  ["unavailable", "Indisponíveis no Tasy"],
];
