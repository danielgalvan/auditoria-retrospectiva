// @vitest-environment node
import { describe, expect, it } from "vitest";

import { formatDateTime } from "./dateTime";

describe("formatDateTime", () => {
  it("formata a data e hora em português do Brasil", () => {
    expect(formatDateTime("2026-09-18T15:30:00")).toMatch(/^18\/09\/2026, 15:30$/);
  });

  it("mantém o texto alternativo para datas não informadas", () => {
    expect(formatDateTime(null)).toBe("—");
    expect(formatDateTime(undefined, "N/A")).toBe("N/A");
  });
});
