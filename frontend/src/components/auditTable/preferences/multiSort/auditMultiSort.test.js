// @vitest-environment node
import { describe, expect, it } from "vitest";

import { normalizeAuditMultiSort, sortAuditsByCriteria } from "./auditMultiSort";

describe("auditMultiSort", () => {
  it("mantém apenas critérios únicos de colunas visíveis e direção válida", () => {
    expect(
      normalizeAuditMultiSort(
        {
          criteria: [
            { columnId: "provider", direction: "desc" },
            { columnId: "auditNumber", direction: "invalid" },
            { columnId: "provider", direction: "asc" },
            { columnId: "unknown", direction: "asc" },
          ],
        },
        ["status", "auditNumber"],
      ),
    ).toEqual([{ columnId: "auditNumber", direction: "asc" }]);
  });

  it("ordena por prioridade, trata números e mantém vazios por último", () => {
    const audits = [
      { nrSeqAnalise: 1, provider: "Hospital A", batch: "20" },
      { nrSeqAnalise: 2, provider: "Hospital A", batch: "3" },
      { nrSeqAnalise: 3, provider: "Hospital B", batch: "—" },
    ];

    const sorted = sortAuditsByCriteria(audits, [
      { columnId: "provider", direction: "asc" },
      { columnId: "batch", direction: "desc" },
    ]);

    expect(sorted.map(({ nrSeqAnalise }) => nrSeqAnalise)).toEqual([1, 2, 3]);
  });

  it("ordena datas e valores monetários com semântica local", () => {
    const audits = [
      { nrSeqAnalise: 1, receivedDate: "02/09/2026", calculatedValue: "R$ 10,00" },
      { nrSeqAnalise: 2, receivedDate: "01/09/2026", calculatedValue: "R$ 2,50" },
    ];

    expect(
      sortAuditsByCriteria(audits, [{ columnId: "receivedDate", direction: "asc" }]).map(
        ({ nrSeqAnalise }) => nrSeqAnalise,
      ),
    ).toEqual([2, 1]);
    expect(
      sortAuditsByCriteria(audits, [{ columnId: "calculatedValue", direction: "desc" }]).map(
        ({ nrSeqAnalise }) => nrSeqAnalise,
      ),
    ).toEqual([1, 2]);
  });

  it("preserva a ordem original sem critérios e em empates", () => {
    const audits = [
      { nrSeqAnalise: 2, provider: "Hospital" },
      { nrSeqAnalise: 1, provider: "Hospital" },
    ];

    expect(sortAuditsByCriteria(audits, [])).toBe(audits);
    expect(sortAuditsByCriteria(audits, [{ columnId: "provider", direction: "asc" }])).toEqual(
      audits,
    );
  });
});
