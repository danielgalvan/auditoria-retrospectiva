export function getCurrentItemGlosas(occurrences, item) {
  const itemContext = [
    ["procedureAccountId", "procedureAccountId"],
    ["materialAccountId", "materialAccountId"],
    ["procedureParticipantId", "procedureParticipantId"],
  ];
  const matchingGlosas = occurrences.filter(
    (occurrence) =>
      String(occurrence.type || "")
        .trim()
        .toLowerCase() === "glosa" &&
      itemContext.every(
        ([occurrenceKey, itemKey]) =>
          String(occurrence[occurrenceKey] || "") === String(item[itemKey] || ""),
      ),
  );

  const uniqueGlosas = new Map();
  matchingGlosas.forEach((occurrence, index) => {
    const code = String(occurrence.code || "")
      .trim()
      .toUpperCase();
    const key = code ? `code:${code}` : `id:${occurrence.id || index}`;
    const current = uniqueGlosas.get(key);
    if (!current || (!current.active && occurrence.active)) {
      uniqueGlosas.set(key, occurrence);
    }
  });

  return [...uniqueGlosas.values()];
}

export function mergeAdvanceAuditGlosas(currentGlosas, advanceGlosas) {
  const imported = advanceGlosas.map((glosa) => ({
    ...glosa,
    id: `advance-${glosa.sequence}`,
    type: "glosa",
    active: true,
    origin: "Auditoria antecipada",
    isAdvanceAudit: true,
  }));
  return [...currentGlosas, ...imported];
}
