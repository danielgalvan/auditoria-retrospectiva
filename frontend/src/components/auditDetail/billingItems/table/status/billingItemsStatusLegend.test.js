// @vitest-environment node
import { describe, expect, it } from "vitest";

import { getBillingItemsStatusLegend } from "./billingItemsStatusLegend";

describe("legenda dos itens faturados", () => {
  it.each([
    ["V", "Liberado", "#7BCC00"],
    ["E", "Impeditivo", "#E63535"],
    ["A", "Pendente", "#F2BE00"],
    ["C", "Cancelado", "#000000"],
    ["I", "Indeferido", "#0080FF"],
  ])("mapeia %s conforme o cadastro Tasy", (code, label, color) => {
    expect(getBillingItemsStatusLegend(code)).toMatchObject({ label, color });
  });

  it("não cria indicador para um código fora do cadastro", () => {
    expect(getBillingItemsStatusLegend("L")).toBeNull();
  });
});
