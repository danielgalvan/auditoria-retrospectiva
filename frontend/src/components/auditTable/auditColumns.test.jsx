import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  AUDIT_COLUMN_DEFINITIONS,
  DEFAULT_AUDIT_COLUMN_ORDER,
  getAuditColumnOptions,
  getMultiSortColumnOptions,
  getVisibleAuditColumns,
  MIN_AUDIT_COLUMN_WIDTH,
  normalizeAuditColumnLayout,
  REQUIRED_AUDIT_COLUMN_ID,
} from "./auditColumns";

afterEach(cleanup);

describe("audit column definitions", () => {
  it("keeps status mandatory and first while exposing one option per column", () => {
    const options = getAuditColumnOptions();
    const status = options.find(({ id }) => id === REQUIRED_AUDIT_COLUMN_ID);

    expect(new Set(options.map(({ id }) => id)).size).toBe(AUDIT_COLUMN_DEFINITIONS.length);
    expect(options[0].id).toBe(REQUIRED_AUDIT_COLUMN_ID);
    expect(status).toMatchObject({ required: true, defaultVisible: true, sortable: true });
  });

  it("shows Lote Prestador immediately after Lote by default", () => {
    const providerProtocol = AUDIT_COLUMN_DEFINITIONS.find(
      ({ id }) => id === "providerProtocolNumber",
    );

    expect(providerProtocol).toMatchObject({
      label: "Lote Prestador",
      defaultVisible: true,
      sortable: true,
    });
    expect(DEFAULT_AUDIT_COLUMN_ORDER.indexOf("providerProtocolNumber")).toBe(
      DEFAULT_AUDIT_COLUMN_ORDER.indexOf("batch") + 1,
    );
  });

  it("uses only visible columns for multi-sort options", () => {
    const visibleIds = ["analysisOrigin", "auditNumber"];
    const options = getMultiSortColumnOptions(visibleIds, visibleIds);

    expect(options.map(({ id }) => id)).toEqual([
      REQUIRED_AUDIT_COLUMN_ID,
      "analysisOrigin",
      "auditNumber",
    ]);
    expect(options).toEqual(
      expect.arrayContaining([
        { id: "analysisOrigin", label: "Origem da análise" },
        { id: "auditNumber", label: "Número" },
      ]),
    );
  });

  it("keeps status visible and first when resolving a customized layout", () => {
    const visible = getVisibleAuditColumns(["provider"], ["provider", "auditNumber"]);

    expect(visible.map(({ id }) => id)).toEqual([REQUIRED_AUDIT_COLUMN_ID, "provider"]);
  });

  it("normalizes persisted widths to known columns and supported boundaries", () => {
    const layout = normalizeAuditColumnLayout({
      columnOrder: ["provider", "auditNumber"],
      visibleColumnIds: ["status", "provider"],
      columnWidths: { provider: 40, auditNumber: 950, unknown: 240, beneficiary: "wide" },
    });

    expect(layout.columnWidths).toEqual({ provider: MIN_AUDIT_COLUMN_WIDTH, auditNumber: 800 });
  });

  it("preserves the old provider column order and visibility when migrating saved layouts", () => {
    const layout = normalizeAuditColumnLayout({
      columnOrder: ["group", "provider", "beneficiary"],
      visibleColumnIds: ["status", "group", "provider"],
    });

    expect(layout.columnOrder.indexOf("providerCode")).toBe(
      layout.columnOrder.indexOf("provider") - 1,
    );
    expect(layout.visibleColumnIds).toContain("providerCode");
    expect(layout.visibleColumnIds).toContain("provider");
  });

  it("adds Lote Prestador after Lote and makes it visible in saved layouts", () => {
    const layout = normalizeAuditColumnLayout({
      columnOrder: ["status", "batch", "batchProtocol"],
      visibleColumnIds: ["status", "batch", "batchProtocol"],
    });

    expect(layout.columnOrder.indexOf("providerProtocolNumber")).toBe(
      layout.columnOrder.indexOf("batch") + 1,
    );
    expect(layout.visibleColumnIds).toContain("providerProtocolNumber");
  });

  it("shows Dt. atendimento in layouts salvos antes da inclusão da coluna", () => {
    const attendanceDate = AUDIT_COLUMN_DEFINITIONS.find(({ id }) => id === "attendanceDate");
    const layout = normalizeAuditColumnLayout({
      columnOrder: ["status", "receivedDate", "startDate"],
      visibleColumnIds: ["status", "receivedDate", "startDate"],
    });

    expect(attendanceDate).toMatchObject({
      label: "Dt. atendimento",
      defaultVisible: true,
      sortable: true,
      sortType: "date",
    });
    expect(attendanceDate.getSortValue({ attendanceDate: "15/09/2026" })).toBe("15/09/2026");
    expect(attendanceDate.renderCell({ attendanceDate: null })).toBe("—");
    expect(layout.visibleColumnIds).toContain("attendanceDate");
  });

  it("shows access to previous attendances without sorting it in the database", () => {
    const interval = AUDIT_COLUMN_DEFINITIONS.find(({ id }) => id === "attendanceIntervalDays");

    expect(interval).toMatchObject({
      label: "Consultas anteriores",
      defaultVisible: false,
      sortable: false,
    });
    expect(interval.renderCell({ attendanceIntervalDays: 15 })).toHaveProperty(
      "props.audit.attendanceIntervalDays",
      15,
    );
    expect(interval.renderCell({ attendanceIntervalDays: null })).toHaveProperty(
      "props.audit.attendanceIntervalDays",
      null,
    );
  });

  it("exibe a autorização da conta ao lado de cada guia", () => {
    const column = AUDIT_COLUMN_DEFINITIONS.find(({ id }) => id === "guideAuthorizations");
    render(
      <>
        {column.renderCell({
          guideAuthorizations: [
            { guideNumber: "100", authorization: "A-1" },
            { guideNumber: "200", authorization: "" },
          ],
        })}
      </>,
    );

    expect(screen.getByText("Guia 100: A-1")).toBeInTheDocument();
    expect(screen.getByText("Guia 200: —")).toBeInTheDocument();
  });

  it("respects hiding Lote Prestador in an updated saved layout", () => {
    const layout = normalizeAuditColumnLayout({
      columnOrder: ["status", "batch", "providerProtocolNumber", "batchProtocol"],
      visibleColumnIds: ["status", "batch", "batchProtocol"],
    });

    expect(layout.columnOrder).toContain("providerProtocolNumber");
    expect(layout.visibleColumnIds).not.toContain("providerProtocolNumber");
  });

  it("uses a fixed minimum width for all columns except the compact status column", () => {
    const layout = normalizeAuditColumnLayout({
      columnWidths: { status: 20, group: 20, provider: 20, calculatedValue: 20 },
    });

    expect(layout.columnWidths).toMatchObject({
      status: 56,
      group: MIN_AUDIT_COLUMN_WIDTH,
      provider: MIN_AUDIT_COLUMN_WIDTH,
      calculatedValue: MIN_AUDIT_COLUMN_WIDTH,
    });
  });

  it("renders the status and formatted financial columns with their visual states", () => {
    const status = AUDIT_COLUMN_DEFINITIONS.find(({ id }) => id === "status");
    const calculated = AUDIT_COLUMN_DEFINITIONS.find(({ id }) => id === "calculatedValue");
    const discounted = AUDIT_COLUMN_DEFINITIONS.find(({ id }) => id === "discountedValue");
    const released = AUDIT_COLUMN_DEFINITIONS.find(({ id }) => id === "releasedValue");
    const audit = {
      status: "Em auditoria",
      calculatedValue: 1234.56,
      discountedValue: 12.34,
      releasedValue: 1222.22,
    };

    expect(status.getSortValue(audit)).toBe(audit.status);
    expect(calculated.getSortValue(audit)).toBe(audit.calculatedValue);
    expect(discounted.getSortValue(audit)).toBe(audit.discountedValue);
    expect(released.getSortValue(audit)).toBe(audit.releasedValue);

    const { container, getByLabelText } = render(
      <div>
        {status.renderCell(audit)}
        {status.renderCell({ status: "Status legado" })}
        {calculated.renderCell(audit)}
        {discounted.renderCell(audit)}
        {released.renderCell(audit)}
      </div>,
    );

    expect(getByLabelText("Em auditoria")).toHaveStyle({ "--status-color": "#ff8175" });
    expect(getByLabelText("Status legado")).toHaveStyle({ "--status-color": "#a4a4a4" });
    const currencyCells = container.querySelectorAll(".currency-value");
    expect(currencyCells).toHaveLength(3);
    expect(currencyCells[0]).toHaveTextContent("R$1.234,56");
    expect(currencyCells[1]).toHaveClass("discount");
    expect(currencyCells[1]).toHaveTextContent("R$12,34");
    expect(currencyCells[2]).toHaveClass("final");
    expect(currencyCells[2]).toHaveTextContent("R$1.222,22");
  });

  it("applies fallbacks to missing provider identifiers and optional cell titles", () => {
    const providerCode = AUDIT_COLUMN_DEFINITIONS.find(({ id }) => id === "providerCode");
    const cardNumber = AUDIT_COLUMN_DEFINITIONS.find(({ id }) => id === "cardNumber");
    const group = AUDIT_COLUMN_DEFINITIONS.find(({ id }) => id === "group");
    const provider = AUDIT_COLUMN_DEFINITIONS.find(({ id }) => id === "provider");

    expect(providerCode.renderCell({ providerCode: "" })).toBe("—");
    expect(cardNumber.renderCell({ cardNumber: null })).toBe("—");
    expect(group.getCellTitle({ group: "" })).toBeUndefined();
    expect(group.getCellTitle({ group: "Auditoria clínica" })).toBe("Auditoria clínica");
    expect(provider.getCellTitle({ provider: null })).toBeUndefined();
    expect(provider.getCellTitle({ provider: "Hospital Exemplo" })).toBe("Hospital Exemplo");
  });
});
