// @vitest-environment node
import { describe, expect, it } from "vitest";

import { PRE_TECHNICAL_AUDIT_STATUS_CODE } from "../../../constants/auditStatuses";
import {
  DEFAULT_DATE_OPTIONS,
  getActiveFilters,
  initialValues,
  reducer,
} from "./auditTableFilterModel";

describe("audit table filter model", () => {
  it("shows only the audit number when it takes priority over the other filters", () => {
    const filters = getActiveFilters(
      {
        numeroAuditoria: "9885",
        auditorResponsibility: "1",
        lotePrestador: "001051834",
        dataPesquisa: "receivedDate",
        periodoPesquisa: "2026-09-01",
      },
      [],
      DEFAULT_DATE_OPTIONS,
      "",
    );

    expect(filters).toEqual([["Nº auditoria", "9885"]]);
  });

  it("restores saved filters, drops the retired status, and applies date defaults", () => {
    const values = initialValues({
      initialFilters: {
        numeroAuditoria: "9885",
        lotePrestador: "001051834",
        situacao: ["A", PRE_TECHNICAL_AUDIT_STATUS_CODE],
        dataPesquisa: "receivedDate",
      },
      defaultDateValue: "endDate",
      defaultDateFrom: "2026-09-01",
      defaultDateTo: "2026-09-30",
    });

    expect(values.numeroAuditoria).toBe("9885");
    expect(values.lotePrestador).toBe("001051834");
    expect(values.situacao).toEqual(["A"]);
    expect(values.dataPesquisa).toBe("receivedDate");
    expect(values.periodoPesquisa).toBe("2026-09-01");
    expect(values.periodoConta).toBe("2026-09-30");
  });

  it("reduces field updates, functional updates, and reset actions", () => {
    const state = { count: 1, term: "auditoria" };

    expect(reducer(state, { type: "set", field: "count", value: (value) => value + 1 })).toEqual({
      count: 2,
      term: "auditoria",
    });
    expect(reducer(state, { type: "set", field: "term", value: "conta" })).toEqual({
      count: 1,
      term: "conta",
    });
    expect(reducer(state, { type: "reset", value: { count: 0 } })).toEqual({ count: 0 });
    expect(reducer(state, { type: "unknown" })).toBe(state);
  });

  it("formats active filter labels, dates, status, and group values", () => {
    const filters = getActiveFilters(
      {
        numeroAuditoria: "",
        auditorResponsibility: "1",
        tipo: "",
        situacao: ["A"],
        numeroLote: "",
        valorOriginalDe: "",
        valorOriginalAte: "",
        tipoValor: "calculatedValue",
        protocoloLote: "",
        lotePrestador: "001051834",
        codPrestador: "",
        prestador: "",
        dataPesquisa: "receivedDate",
        periodoPesquisa: "2026-09-01",
        periodoConta: "2026-09-30",
        codBeneficiario: "",
        beneficiario: "",
        tipoBeneficiario: "interchange",
        papelGrupo: "E",
        grupoAuditor: "42",
        numeroGuiaOperadora: "",
      },
      [{ id: 42, name: "Auditoria médica" }],
      DEFAULT_DATE_OPTIONS,
      "",
    );

    expect(filters).toContainEqual(["Lote Prestador", "001051834"]);
    expect(filters).toContainEqual(["Situação de análise", "Pendentes"]);
    expect(filters).toContainEqual(["Situação", "Em auditoria"]);
    expect(filters).toContainEqual(["Valor para pesquisa", "Valor calculado"]);
    expect(filters).toContainEqual(["Data para pesquisa", "Dt. recebimento protocolo"]);
    expect(filters).toContainEqual(["Período de pesquisa de", "01/09/2026"]);
    expect(filters).toContainEqual(["Até", "30/09/2026"]);
    expect(filters).toContainEqual(["Tipo beneficiário", "Intercâmbio"]);
    expect(filters).toContainEqual(["Papel do grupo", "Enfermagem"]);
    expect(filters).toContainEqual(["Grupo auditor", "Auditoria médica"]);
  });
});
