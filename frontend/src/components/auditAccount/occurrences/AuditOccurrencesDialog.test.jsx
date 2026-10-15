import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AuditOccurrencesDialog from "./AuditOccurrencesDialog";
import { getAuditOccurrences } from "../../../services/audit/observations/auditOccurrencesService";

vi.mock("../../../services/audit/observations/auditOccurrencesService", () => ({
  getAuditOccurrences: vi.fn(),
  glossAuditOccurrence: vi.fn(),
  releaseAuditOccurrence: vi.fn(),
}));

describe("AuditOccurrencesDialog", () => {
  beforeEach(() => {
    getAuditOccurrences.mockResolvedValue({ occurrences: [] });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("mostra ocorrências do item no diálogo e respeita o modo somente leitura", async () => {
    const item = {
      accountNumber: 13470,
      procedureAccountId: "62442",
      type: "Cloreto de Sódio Baxter 0,9% Sol Inj Iv Bols Viaflex X 100 Ml",
    };
    getAuditOccurrences.mockResolvedValue({
      occurrences: [
        {
          id: "81",
          active: false,
          status: "Pendente",
          description: "Credenciado não habilitado a realizar o procedimento",
        },
      ],
    });

    render(
      <AuditOccurrencesDialog
        auditNumber={9885}
        accountNumber={99999}
        transactionId={3104}
        item={item}
        isReadOnly
        onClose={vi.fn()}
      />,
    );

    const dialog = await screen.findByRole("dialog", {
      name: "Ocorrências do item Cloreto de Sódio Baxter 0,9% Sol Inj Iv Bols Viaflex X 100 Ml",
    });
    expect(dialog).toBeVisible();
    expect(screen.getByText("Credenciado não habilitado a realizar o procedimento")).toBeVisible();
    expect(getAuditOccurrences).toHaveBeenCalledWith(9885, 13470, item);
    expect(screen.getByRole("button", { name: "Ativar" })).toBeDisabled();
  });

  it("consulta ocorrências da conta e exibe o título correspondente", async () => {
    render(
      <AuditOccurrencesDialog
        auditNumber={9885}
        accountNumber={13470}
        scope="account"
        item={{ procedureAccountId: "ignorado" }}
        onClose={vi.fn()}
      />,
    );

    expect(await screen.findByRole("dialog", { name: "Ocorrências da conta 13470" })).toBeVisible();
    expect(screen.getByText("Não há ocorrências para esta conta.")).toBeVisible();
    expect(getAuditOccurrences).toHaveBeenCalledWith(9885, 13470, {});
  });

  it("usa títulos sem identificador quando o detalhe não foi informado", () => {
    const onClose = vi.fn();
    const { rerender } = render(<AuditOccurrencesDialog auditNumber={9885} onClose={onClose} />);

    expect(screen.getByRole("dialog", { name: "Ocorrências do item" })).toBeVisible();
    expect(screen.getByText("Selecione um item para consultar as ocorrências.")).toBeVisible();

    rerender(<AuditOccurrencesDialog auditNumber={9885} scope="account" onClose={onClose} />);

    expect(screen.getByRole("dialog", { name: "Ocorrências da conta" })).toBeVisible();
  });

  it("abre e fecha as legendas no rodapé e chama o fechamento do diálogo", async () => {
    const onClose = vi.fn();
    render(
      <AuditOccurrencesDialog
        auditNumber={9885}
        accountNumber={13470}
        scope="account"
        onClose={onClose}
      />,
    );

    const legendButton = screen.getByRole("button", { name: "Mostrar legendas" });
    expect(legendButton).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(legendButton);
    expect(legendButton).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Status da ocorrência")).toBeVisible();
    expect(screen.getByText("Pendente de análise")).toBeVisible();
    fireEvent.click(legendButton);
    expect(screen.queryByText("Status da ocorrência")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Fechar", exact: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Fechar ocorrências" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
