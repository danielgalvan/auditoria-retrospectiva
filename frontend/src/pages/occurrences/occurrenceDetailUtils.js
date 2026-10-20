export function displayValue(value) {
  if (value === null || value === undefined || value === "") return "—";
  return value;
}

function formatCodeAndDescription(code, description) {
  const displayedCode = displayValue(code);
  const displayedDescription = displayValue(description);

  if (displayedCode === "—") return displayedDescription;
  if (displayedDescription === "—") return displayedCode;
  return `${displayedCode} - ${displayedDescription}`;
}

function formatMaterialCodeAndSequence(code, sequence, description) {
  const identifier = [code, sequence]
    .map(displayValue)
    .filter((value) => value !== "—")
    .join("/");
  const displayedDescription = displayValue(description);

  if (!identifier) return displayedDescription;
  if (displayedDescription === "—") return identifier;
  return `${identifier} - ${displayedDescription}`;
}

function formatCurrency(value) {
  if (value === null || value === undefined || value === "") return "—";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value);
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(amount);
}

export function getFilterItemDetailRows(item) {
  if (item.type === "P") {
    return [
      [
        ["Procedimento", formatCodeAndDescription(item.procedureCode, item.procedureDescription)],
        [
          "Grupo procedimento",
          formatCodeAndDescription(item.procedureGroupCode, item.procedureGroup),
        ],
        ["Especialidade", formatCodeAndDescription(item.specialtyCode, item.specialty)],
        ["Área procedimento", formatCodeAndDescription(item.areaCode, item.area)],
        ["Estrutura", formatCodeAndDescription(item.structureCode, item.structure)],
      ],
      [
        ["Tipo despesa procedimento", item.expenseTypeDescription],
        ["Grupo de receita", item.revenueGroup],
        ["Grupo de serviço", item.serviceGroup],
        ["Técnica utilizada", item.techniqueDescription],
        ["Acréscimo urgência/emergência", item.emergencyAdditionDescription],
      ],
      [
        ["Tipo de valor", item.valueTypeDescription],
        ["Valor mínimo item", formatCurrency(item.minimumValue)],
        ["Valor máximo item", formatCurrency(item.maximumValue)],
        ["Dia semana", item.weekdayDescription],
        ["Feriado", item.holidayDescription],
        ["Tipo feriado", item.holidayTypeDescription],
        ["Hora inicial", item.startTime],
        ["Hora final", item.endTime],
      ],
      [
        ["Via acesso", item.accessRouteDescription],
        ["Prestador de alto custo", item.highCostProviderDescription],
        ["Tipo de rede", item.networkTypeDescription],
      ],
      [
        ["Dente", item.toothDescription],
        ["Face do dente", item.toothFaceDescription],
        ["Região boca", item.mouthRegionDescription],
      ],
    ];
  }

  return [
    [
      ["Tipo despesa material", item.expenseTypeDescription],
      ["Estrutura", formatCodeAndDescription(item.structureCode, item.structure)],
      ["Grupo material", item.materialGroup],
      [
        "Material",
        formatMaterialCodeAndSequence(
          item.materialCode,
          item.materialSequence,
          item.materialDescription,
        ),
      ],
    ],
    [
      ["Tipo prestador fornecedor", item.providerTypeDescription],
      ["Tipo relação prestador fornecedor", item.providerRelationshipTypeDescription],
      ["Dia semana", item.weekdayDescription],
      ["Feriado", item.holidayDescription],
      ["Tipo feriado", item.holidayTypeDescription],
      ["Hora inicial", item.startTime],
      ["Hora final", item.endTime],
    ],
    [
      ["Consistência de valor", item.valueTypeDescription],
      ["Valor mínimo item", formatCurrency(item.minimumValue)],
      ["Valor máximo item", formatCurrency(item.maximumValue)],
      ["Valor unitário", item.unitValueDescription],
    ],
    [
      ["Prestador de alto custo", item.highCostProviderDescription],
      ["Material TUSS", item.materialTussDescription],
      ["Pacote PTU", item.ptuPackageDescription],
      ["Acréscimo urgência/emergência", item.emergencyAdditionDescription],
    ],
  ];
}

export function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("pt-BR").format(date);
}
