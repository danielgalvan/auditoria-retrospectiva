export const QUESTIONS = [
  "Procedimento principal realizado foi autorizado?",
  "Houve mudança de procedimento durante o atendimento?",
  "Quimioterápico foi liberado diferente do utilizado?",
  "Alterações de tratamento cirúrgico por adição de procedimento?",
  "Alterações de tratamento cirúrgico por exclusão de procedimento?",
  "Alterações de tratamento cirúrgico por modificação de técnica?",
  "Alterações de tratamento cirúrgico por adição de OPME?",
  "Alterações de tratamento cirúrgico por exclusão de OPME?",
];

export const QUESTION_FIELDS = [
  ["IE_PROCED_PRINC_AUT", "DT_PROCED_PRINC_AUT", "DS_PROCED_PRINC_AUT"],
  ["IE_ALT_PROCED_ATEND", "DT_ALT_PROCED_ATEND", "DS_ALT_PROCED_ATEND"],
  ["IE_QUIMIO_DIFERENTE_UTIL", "DT_QUIMIO_DIFERENTE_UTIL", "DS_QUIMIO_DIFERENTE_UTIL"],
  ["IE_ALT_CIRURGICO_ADIC_PROC", "DT_ALT_CIRURGICO_ADIC_PROC", "DS_ALT_CIRURGICO_ADIC_PROC"],
  ["IE_ALT_CIRURGICO_EXC_PROC", "DT_ALT_CIRURGICO_EXC_PROC", "DS_ALT_CIRURGICO_EXC_PROC"],
  ["IE_ALT_CIRURGICO_MOD_TEC", "DT_ALT_CIRURGICO_MOD_TEC", "DS_ALT_CIRURGICO_MOD_TEC"],
  ["IE_ALT_CIRURGICO_ADIC_OPME", "DT_ALT_CIRURGICO_ADIC_OPME", "DS_ALT_CIRURGICO_ADIC_OPME"],
  ["IE_ALT_CIRURGICO_EXC_OPME", "DT_ALT_CIRURGICO_EXC_OPME", "DS_ALT_CIRURGICO_EXC_OPME"],
];

export const UTILIZATION_FIELDS = {
  Antibióticos: ["IE_ANTIBIOTICO", "DS_ANTIBIOTICO", "DS_ANTIBIOTICO_POSOLOGIA"],
  Antifúngicos: ["IE_ANTIFUNGICO", "DS_ANTIFUNGICO", "DS_ANTIFUNGICO_POSOLOGIA"],
  Imunobiológicos: ["IE_IMUNOBIOLOGICO", "DS_IMUNOBIOLOGICO", "DS_IMUNOBIO_POSOLOGIA"],
  "Sangue e derivados": ["IE_SANGUE", "DS_SANGUE", "DS_SANGUE_POSOLOGIA"],
  OPME: ["IE_OPME_PROC", "DS_OPME_PROC", "DS_OPME_PROC_POSOLOGIA"],
  Nutrição: ["IE_NUTRICAO_PROC", "DS_NUTRICAO_PROC", "DS_NUTRICAO_PROC_POSOLOGIA"],
  "Terapia renal substitutiva": [
    "IE_TERAPIA_RENAL",
    "DS_TERAPIA_RENAL",
    "DS_TERAPIA_RENAL_POSOLOGIA",
  ],
  "Curativos especiais": ["IE_CURATIVO_ESPEC", "DS_CURATIVO_ESPEC", "DS_CURATIVO_ESPEC_POSOLOGIA"],
  Gasoterapia: ["IE_GASOTERAPIA", "DS_GASOTERAPIA", "DS_GASOTERAPIA_POSOLOGIA"],
  Anatomopatológico: ["IE_ANATOMOPATOLOGICO", "DS_ANATOMOPATOLOGICO", "DS_ANATOMOP_POSOLOGIA"],
  "O2 hiperbárico": ["IE_OXIGENIO_HIPER", "DS_OXIGENIO_HIPER", "DS_OXIGENIO_HIPER_POSOLOGIA"],
};

export const UTILIZATION_NAMES = Object.keys(UTILIZATION_FIELDS);

export const EMPTY_ANALYSIS_DATA = {
  partialAccount: null,
  periodStart: "",
  periodEnd: "",
  patientName: "",
  requirementNumber: "",
  beneficiaryCode: "",
  patientAge: "",
  admissionAt: "",
  dischargeAt: "",
  procedures: [],
};

export function createInitialProcedureAnswers() {
  return Object.fromEntries(
    QUESTIONS.map((question, index) => [question, index === 0 ? "yes" : "no"]),
  );
}

export function createInitialUtilizations() {
  return Object.fromEntries(UTILIZATION_NAMES.map((name) => [name, true]));
}

export function createInitialReportDetails() {
  return {
    ...Object.fromEntries(
      QUESTION_FIELDS.map(([field], index) => [field, index === 0 ? "yes" : "no"]),
    ),
    ...Object.fromEntries(Object.values(UTILIZATION_FIELDS).map(([field]) => [field, "no"])),
  };
}

export function createProcedureAnswersFromDetails(details) {
  return Object.fromEntries(
    QUESTIONS.map((question, index) => [
      question,
      details[QUESTION_FIELDS[index][0]] || (index === 0 ? "yes" : "no"),
    ]),
  );
}

export function createUtilizationsFromDetails(details) {
  return Object.fromEntries(
    Object.entries(UTILIZATION_FIELDS).map(([name, [flagField]]) => [
      name,
      details[flagField] !== "yes",
    ]),
  );
}

export function createSavedSnapshot(data, details, notApplicableUtilizations) {
  return JSON.stringify({
    partialAccount: Boolean(data.partialAccount),
    periodStart: data.periodStart || "",
    periodEnd: data.periodEnd || "",
    patientName: data.patientName || "",
    requirementNumber: data.requirementNumber || "",
    beneficiaryCode: data.beneficiaryCode || "",
    admissionAt: data.admissionAt || "",
    dischargeAt: data.dischargeAt || "",
    patientAge: data.patientAge || "",
    procedures: (data.procedures || []).map((procedure) => ({
      originCode: String(procedure.originCode || ""),
      code: String(procedure.code || ""),
      description: procedure.description || "",
      performedAt: procedure.performedAt || "",
    })),
    details,
    notApplicableUtilizations,
  });
}
