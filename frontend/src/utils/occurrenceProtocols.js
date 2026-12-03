function normalize(value) {
  return String(value ?? "")
    .trim()
    .toLocaleUpperCase("pt-BR");
}

export function toOccurrenceDay(value) {
  if (!value) return "";
  const text = String(value).trim();
  const brazilianDate = text.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (brazilianDate) return `${brazilianDate[3]}-${brazilianDate[2]}-${brazilianDate[1]}`;
  const isoDate = text.match(/^(\d{4}-\d{2}-\d{2})/);
  return isoDate?.[1] || "";
}

export function formatProtocolAttachmentDate(value) {
  const day = toOccurrenceDay(value);
  if (!day) return "—";
  const [year, month, date] = day.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR").format(new Date(year, month - 1, date));
}

export function getProtocolItemType(item) {
  if (normalize(item?.materialAccountId)) return "M";
  if (normalize(item?.procedureAccountId)) return "P";
  return normalize(item?.procedureType) === "M" ? "M" : "P";
}

function getChildCode(item) {
  return normalize(item.type === "P" ? item.procedureCode : item.materialCode);
}

export function getMatchingProtocolItems(item, occurrence) {
  const type = getProtocolItemType(item);
  const code = normalize(item?.number);
  if (!code) return [];

  return (occurrence?.rules || [])
    .flatMap((rule) => (rule.filters || []).flatMap((filter) => filter.items || []))
    .filter((child) => {
      if (normalize(child.type) !== type || getChildCode(child) !== code) return false;
      if (type !== "M") return true;
      const structureCode = normalize(item?.structureCode);
      const materialSequence = normalize(item?.materialSequence);
      return (
        (!structureCode ||
          !normalize(child.structureCode) ||
          structureCode === normalize(child.structureCode)) &&
        (!materialSequence ||
          !normalize(child.materialSequence) ||
          materialSequence === normalize(child.materialSequence))
      );
    });
}

export function getMatchingProtocolOccurrences(item, occurrences = []) {
  return occurrences.filter((occurrence) => getMatchingProtocolItems(item, occurrence).length > 0);
}

export function getApplicableProtocolRule(occurrence, serviceDate) {
  const serviceDay = toOccurrenceDay(serviceDate);
  if (!serviceDay) return { rule: null, outsideValidity: false };

  const applicableRules = (occurrence?.rules || [])
    .filter((rule) => {
      const validFrom = toOccurrenceDay(rule.validFrom);
      return !validFrom || validFrom <= serviceDay;
    })
    .sort((left, right) => {
      const startDifference = toOccurrenceDay(right.validFrom).localeCompare(
        toOccurrenceDay(left.validFrom),
      );
      return startDifference || Number(right.sequence || 0) - Number(left.sequence || 0);
    });
  const rule = applicableRules[0] || null;
  const validTo = toOccurrenceDay(rule?.validTo);
  return { rule, outsideValidity: Boolean(validTo && validTo < serviceDay) };
}

export function getProtocolAttachments(occurrence) {
  return [...(occurrence?.attachments || [])].sort((left, right) => {
    const dateDifference = toOccurrenceDay(right.attachedAt).localeCompare(
      toOccurrenceDay(left.attachedAt),
    );
    return dateDifference || Number(right.sequence || 0) - Number(left.sequence || 0);
  });
}

export function getProtocolAttachmentDisplayName(attachment) {
  const displayName = String(
    attachment?.displayName || attachment?.fileName || "Anexo sem nome",
  ).trim();
  const fileName = String(attachment?.fileName || "").trim();
  const extension = fileName.match(/(\.[^./\\]+)$/)?.[1];

  if (
    !extension ||
    displayName.toLocaleLowerCase("pt-BR").endsWith(extension.toLocaleLowerCase("pt-BR"))
  ) {
    return displayName;
  }

  return `${displayName}${extension}`;
}

export function getProtocolAttachmentsAfterServiceDate(occurrence, serviceDate) {
  const serviceDay = toOccurrenceDay(serviceDate);
  if (!serviceDay) return [];

  return getProtocolAttachments(occurrence).filter((attachment) => {
    const attachmentDay = toOccurrenceDay(attachment.attachedAt);
    return attachmentDay > serviceDay;
  });
}
