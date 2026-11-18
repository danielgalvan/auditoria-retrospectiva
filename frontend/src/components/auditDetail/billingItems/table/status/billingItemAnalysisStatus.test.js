// @vitest-environment node
import { describe, expect, it } from "vitest";

import { getBillingItemAnalysisStatus } from "./billingItemAnalysisStatus";

describe("status de análise dos itens faturados", () => {
  it.each([
    ["E", "#d63939"],
    ["A", "#f2b700"],
    ["V", "#2d8a4a"],
  ])("mapeia %s para a cor do semáforo", (code, color) => {
    expect(getBillingItemAnalysisStatus(code)?.color).toBe(color);
  });

  it("não exibe indicador para status não mapeado", () => {
    expect(getBillingItemAnalysisStatus("L")).toBeNull();
  });
});
