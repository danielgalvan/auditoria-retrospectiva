import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import AccountAdvanceAudit from "./AccountAdvanceAudit";

describe("AccountAdvanceAudit", () => {
  it("explica que o fluxo ainda não está disponível em vez de renderizar uma seção vazia", () => {
    render(<AccountAdvanceAudit />);

    expect(screen.getByRole("region", { name: "Auditoria antecipada" })).toHaveTextContent(
      "A auditoria antecipada ainda não está disponível.",
    );
  });
});
