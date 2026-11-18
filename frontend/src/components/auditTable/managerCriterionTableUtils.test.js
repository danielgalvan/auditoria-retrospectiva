// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  getCriterionColumns,
  renderCriterionCell,
  sortCriterionAudits,
} from "./managerCriterionTableUtils";

describe("managerCriterionTableUtils", () => {
  it("monta colunas específicas para critérios de procedimento e de valor", () => {
    const procedureColumns = getCriterionColumns("P", "C");
    const calculatedColumns = getCriterionColumns("V", "C");
    const releasedColumns = getCriterionColumns("V", "L");
    const audit = {
      status: "Pendente",
      auditNumber: 12,
      receivedDate: "01/11/2026",
      startDate: "02/11/2026",
      releaseDate: "03/11/2026",
      analysisDeadline: "04/11/2026",
      matchedProcedure: "10101012",
      calculatedValue: "R$ 100,00",
      discountedValue: "R$ 5,00",
      releasedValue: "R$ 95,00",
    };

    expect(procedureColumns.map(({ id }) => id)).toContain("matchedProcedure");
    expect(calculatedColumns.find(({ id }) => id === "calculatedValue")).toMatchObject({
      label: "Valor calculado (critério)",
      isCriterionValue: true,
    });
    expect(calculatedColumns.find(({ id }) => id === "releasedValue").isCriterionValue).toBe(false);
    expect(releasedColumns.find(({ id }) => id === "releasedValue")).toMatchObject({
      label: "Valor liberado (critério)",
      isCriterionValue: true,
    });
    expect(procedureColumns.map((column) => column.getValue(audit))).toEqual(
      procedureColumns.map(({ id }) => audit[id]),
    );
  });

  it("renderiza procedimento ausente, único, múltiplos e valores vazios", () => {
    const procedureColumn = getCriterionColumns("P", "C").find(
      ({ id }) => id === "matchedProcedure",
    );

    expect(renderCriterionCell({ matchedProcedure: null }, procedureColumn)).toBe("—");
    expect(
      renderCriterionCell(
        { matchedProcedure: "10101012", matchedProcedureCount: 1 },
        procedureColumn,
      ),
    ).toBe("10101012");
    expect(
      renderCriterionCell(
        { matchedProcedure: "10101012", matchedProcedureCount: 2 },
        procedureColumn,
      ),
    ).toBe("10101012 (+ 1 outro)");
    expect(
      renderCriterionCell(
        { matchedProcedure: "10101012", matchedProcedureCount: 3 },
        procedureColumn,
      ),
    ).toBe("10101012 (+ 2 outros)");
    expect(renderCriterionCell({ calculatedValue: null }, { id: "calculatedValue" })).toBe("—");
    expect(renderCriterionCell({ auditNumber: 12 }, { id: "auditNumber" })).toBe(12);
  });

  it("ordena por texto, número, data e moeda e mantém valores vazios ao final", () => {
    const audits = [
      {
        auditNumber: 10,
        status: "Em análise",
        receivedDate: "10/11/2026",
        calculatedValue: "R$ 1.200,00",
      },
      {
        auditNumber: 2,
        status: "Pendente",
        receivedDate: "02/11/2026",
        calculatedValue: "R$ 20,00",
      },
      {
        auditNumber: 3,
        status: "Finalizada",
        receivedDate: "—",
        calculatedValue: "—",
      },
    ];
    const columns = getCriterionColumns("V", "C");

    expect(sortCriterionAudits(audits, columns, [])).toBe(audits);
    expect(
      sortCriterionAudits(audits, columns, [{ columnId: "auditNumber", direction: "asc" }]).map(
        ({ auditNumber }) => auditNumber,
      ),
    ).toEqual([2, 3, 10]);
    expect(
      sortCriterionAudits(audits, columns, [{ columnId: "status", direction: "asc" }]).map(
        ({ status }) => status,
      ),
    ).toEqual(["Em análise", "Finalizada", "Pendente"]);
    expect(
      sortCriterionAudits(audits, columns, [{ columnId: "receivedDate", direction: "asc" }]).map(
        ({ auditNumber }) => auditNumber,
      ),
    ).toEqual([2, 10, 3]);
    expect(
      sortCriterionAudits(audits, columns, [{ columnId: "calculatedValue", direction: "asc" }]).map(
        ({ auditNumber }) => auditNumber,
      ),
    ).toEqual([2, 10, 3]);
    expect(
      sortCriterionAudits(audits, columns, [
        { columnId: "calculatedValue", direction: "desc" },
      ]).map(({ auditNumber }) => auditNumber),
    ).toEqual([10, 2, 3]);
  });

  it("ignora campos inexistentes e preserva a ordem quando as chaves empatam", () => {
    const audits = [
      { auditNumber: 2, status: "Pendente" },
      { auditNumber: 1, status: "Pendente" },
    ];
    const columns = getCriterionColumns("V", "C");

    expect(
      sortCriterionAudits(audits, columns, [
        { columnId: "inexistente", direction: "asc" },
        { columnId: "status", direction: "asc" },
      ]),
    ).toEqual(audits);
  });
});
