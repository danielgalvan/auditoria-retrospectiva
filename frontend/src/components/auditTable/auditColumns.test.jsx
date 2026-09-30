import { describe, expect, it } from "vitest";

import {
  AUDIT_COLUMN_DEFINITIONS,
  getAuditColumnOptions,
  getMultiSortColumnOptions,
  getVisibleAuditColumns,
  MIN_AUDIT_COLUMN_WIDTH,
  normalizeAuditColumnLayout,
  REQUIRED_AUDIT_COLUMN_ID,
} from "./auditColumns";

describe("audit column definitions", () => {
  it("keeps status mandatory and first while exposing one option per column", () => {
    const options = getAuditColumnOptions();
    const status = options.find(({ id }) => id === REQUIRED_AUDIT_COLUMN_ID);

    expect(new Set(options.map(({ id }) => id)).size).toBe(AUDIT_COLUMN_DEFINITIONS.length);
    expect(options[0].id).toBe(REQUIRED_AUDIT_COLUMN_ID);
    expect(status).toMatchObject({ required: true, defaultVisible: true, sortable: true });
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
});
