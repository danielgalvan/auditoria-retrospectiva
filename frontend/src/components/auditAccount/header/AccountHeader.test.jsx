import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AccountHeader from "./AccountHeader";

afterEach(cleanup);

const audit = {
  batch: "1091",
  releasedValue: "R$ 641,82",
  periodStart: "25/08/2026",
  periodEnd: "26/08/2026",
  cardNumber: "0032000051987210",
  beneficiary: "Aglai Santos Bortoleto",
};

function renderHeader(isDetailsExpanded) {
  return render(
    <AccountHeader
      auditNumber="9885"
      accountNumber="13470"
      audit={audit}
      onBack={vi.fn()}
      isDetailsExpanded={isDetailsExpanded}
      onToggleDetails={vi.fn()}
    />,
  );
}

describe("AccountHeader", () => {
  it("mostra a auditoria sem incluir a conta selecionada no título", () => {
    renderHeader(false);

    const summary = within(screen.getByRole("group", { name: "Resumo da conta" }));
    expect(screen.getByRole("heading", { name: "Auditoria nº 9885" })).toBeInTheDocument();
    expect(screen.queryByText(/Conta nº 13470/)).not.toBeInTheDocument();
    expect(summary.getByText("Nº lote")).toBeInTheDocument();
    expect(summary.getByText("1091")).toBeInTheDocument();
    expect(summary.getByText("R$ 641,82")).toBeInTheDocument();
    expect(summary.getByText("25/08/2026–26/08/2026")).toBeInTheDocument();
    expect(summary.getByText("0032000051987210")).toBeInTheDocument();
    expect(summary.getByText("Aglai Santos Bortoleto")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Expandir detalhes" })).toBeInTheDocument();
  });

  it("oculta o resumo quando os detalhes estão expandidos", () => {
    renderHeader(true);

    expect(screen.queryByRole("group", { name: "Resumo da conta" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ocultar detalhes" })).toBeInTheDocument();
  });
});
