import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import PendingIssues from "./PendingIssues";
import { getAuditOccurrences } from "../../../services/auditOccurrencesService";

vi.mock("../../../services/auditOccurrencesService", () => ({
  getAuditOccurrences: vi.fn(),
}));

describe("PendingIssues", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("apresenta as ocorrências e as legendas de status", async () => {
    getAuditOccurrences.mockResolvedValue({
      occurrences: [{ status: "Analisada e Ativa", description: "Guia inválida" }],
    });

    render(<PendingIssues auditNumber={1726} accountNumber={1992} />);

    await waitFor(() => expect(screen.getByText("Guia inválida")).toBeInTheDocument());
    expect(screen.getByRole("heading", { name: /Pendências.*1/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mostrar legendas" }));
    expect(screen.getByText("Pendente de análise")).toBeInTheDocument();
  });

  it("mostra o carregamento sem exibir zero pendências antes da resposta", async () => {
    let resolveOccurrences;
    getAuditOccurrences.mockReturnValue(
      new Promise((resolve) => {
        resolveOccurrences = resolve;
      }),
    );

    render(<PendingIssues auditNumber={1726} accountNumber={1992} />);

    expect(screen.getByRole("status")).toHaveTextContent("Carregando pendências...");
    expect(screen.getByRole("heading", { name: /Pendências$/ })).toBeInTheDocument();
    expect(screen.queryByText("Não há pendências para esta conta.")).not.toBeInTheDocument();

    await act(async () => {
      resolveOccurrences({
        occurrences: [{ status: "Pendente", description: "Guia inválida" }],
      });
    });

    expect(screen.getByRole("heading", { name: /Pendências \(1\)$/ })).toBeInTheDocument();
    expect(screen.getByText("Guia inválida")).toBeInTheDocument();
  });

  it("recarrega as ocorrências no contexto do item selecionado", async () => {
    getAuditOccurrences.mockResolvedValue({ occurrences: [] });

    render(
      <PendingIssues
        auditNumber={1726}
        accountNumber={1992}
        itemContext={{ procedureAccountId: "62442", procedureParticipantId: "990" }}
      />,
    );

    await waitFor(() =>
      expect(getAuditOccurrences).toHaveBeenCalledWith(1726, 1992, {
        procedureAccountId: "62442",
        procedureParticipantId: "990",
      }),
    );
  });

  it("sinaliza a troca de item e não mantém ocorrências do contexto anterior", async () => {
    let resolveNextContext;
    getAuditOccurrences
      .mockResolvedValueOnce({
        occurrences: [{ status: "Pendente", description: "Ocorrência do item anterior" }],
      })
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveNextContext = resolve;
        }),
      );

    const { rerender } = render(
      <PendingIssues
        auditNumber={1726}
        accountNumber={1992}
        itemContext={{ procedureAccountId: "62442" }}
      />,
    );

    expect(await screen.findByText("Ocorrência do item anterior")).toBeInTheDocument();
    rerender(
      <PendingIssues
        auditNumber={1726}
        accountNumber={1992}
        itemContext={{ procedureAccountId: "62443" }}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Carregando pendências...");
    expect(screen.queryByText("Ocorrência do item anterior")).not.toBeInTheDocument();

    await act(async () => {
      resolveNextContext({
        occurrences: [{ status: "Pendente", description: "Ocorrência do novo item" }],
      });
    });

    expect(await screen.findByText("Ocorrência do novo item")).toBeInTheDocument();
  });

  it("abre a confirmação de liberação para ocorrência ativa", async () => {
    getAuditOccurrences.mockResolvedValue({
      occurrences: [{ id: "81", active: true, status: "Pendente", description: "Ocorrência" }],
    });
    render(<PendingIssues auditNumber={1726} accountNumber={1992} />);

    await waitFor(() => expect(screen.getByRole("button", { name: "Inativar" })).toBeVisible());
    fireEvent.click(screen.getByRole("button", { name: "Inativar" }));
    expect(screen.getByRole("dialog", { name: "Liberar Item" })).toBeInTheDocument();
  });

  it("abre a confirmação de ativação para ocorrência inativa", async () => {
    getAuditOccurrences.mockResolvedValue({
      occurrences: [{ id: "81", active: false, status: "Pendente", description: "Ocorrência" }],
    });

    render(<PendingIssues auditNumber={1726} accountNumber={1992} />);

    await waitFor(() => expect(screen.getByRole("button", { name: "Ativar" })).toBeVisible());
    fireEvent.click(screen.getByRole("button", { name: "Ativar" }));

    expect(screen.getByRole("dialog", { name: "Glosar" })).toBeInTheDocument();
  });
});
