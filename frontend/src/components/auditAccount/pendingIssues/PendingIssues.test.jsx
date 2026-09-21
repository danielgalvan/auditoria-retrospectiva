import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import PendingIssues from "./PendingIssues";
import {
  getAuditOccurrences,
  glossAuditOccurrence,
  updateAuditOccurrenceStatus,
} from "../../../services/auditOccurrencesService";

vi.mock("../../../services/auditOccurrencesService", () => ({
  getAuditOccurrences: vi.fn(),
  glossAuditOccurrence: vi.fn(),
  updateAuditOccurrenceStatus: vi.fn(),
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

  it("abre a confirmação de liberação para ocorrência ativa", async () => {
    getAuditOccurrences.mockResolvedValue({
      occurrences: [{ id: "81", active: true, status: "Pendente", description: "Ocorrência" }],
    });
    render(<PendingIssues auditNumber={1726} accountNumber={1992} />);

    await waitFor(() => expect(screen.getByRole("button", { name: "Inativar" })).toBeVisible());
    fireEvent.click(screen.getByRole("button", { name: "Inativar" }));
    expect(screen.getByRole("dialog", { name: "Liberar Item" })).toBeInTheDocument();
    expect(updateAuditOccurrenceStatus).not.toHaveBeenCalled();
  });

  it("abre a confirmação de ativação para ocorrência inativa", async () => {
    getAuditOccurrences.mockResolvedValue({
      occurrences: [{ id: "81", active: false, status: "Pendente", description: "Ocorrência" }],
    });

    render(<PendingIssues auditNumber={1726} accountNumber={1992} />);

    await waitFor(() => expect(screen.getByRole("button", { name: "Ativar" })).toBeVisible());
    fireEvent.click(screen.getByRole("button", { name: "Ativar" }));

    expect(screen.getByRole("dialog", { name: "Glosar" })).toBeInTheDocument();
    expect(updateAuditOccurrenceStatus).not.toHaveBeenCalled();
  });
});
