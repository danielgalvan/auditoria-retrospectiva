import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AuditObservationsDialog from "./AuditObservationsDialog";

const observationService = vi.hoisted(() => ({
  createAuditObservation: vi.fn(),
  deleteAuditObservation: vi.fn(),
  getAuditObservations: vi.fn(),
  updateAuditObservation: vi.fn(),
}));

vi.mock(
  "../../../../services/audit/observations/auditObservationsService",
  () => observationService,
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AuditObservationsDialog", () => {
  beforeEach(() => {
    observationService.getAuditObservations.mockResolvedValue({
      audit: [
        {
          sequence: 1,
          userDisplayName: "Auditor",
          registeredAt: "2026-09-23T10:00:00",
          observation: "Observação visível da auditoria",
          observationGrid: "Observação visível da auditoria",
        },
      ],
      account: [
        {
          sequence: 2,
          userDisplayName: "Auditor",
          updatedAt: "2026-09-23T10:05:00",
          observation: "Conteúdo exclusivo do painel A500",
          observationGrid: "Conteúdo exclusivo do painel A500",
        },
      ],
    });
  });

  it("mantém oculto o painel A500 mesmo quando a API retorna observações da conta", async () => {
    render(<AuditObservationsDialog auditNumber={9885} accountNumber={13470} onClose={vi.fn()} />);

    expect(await screen.findByText("Observação visível da auditoria")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Observações A500" })).toBeNull();
    expect(screen.queryByText("Conteúdo exclusivo do painel A500")).toBeNull();
  });

  it("cria uma observação e recarrega a listagem", async () => {
    observationService.getAuditObservations
      .mockResolvedValueOnce({ audit: [], account: [] })
      .mockResolvedValueOnce({
        audit: [
          {
            sequence: 3,
            userDisplayName: "Auditor",
            registeredAt: "2026-09-23T10:00:00",
            observation: "Nova observação",
            observationGrid: "Nova observação",
          },
        ],
        account: [],
      });
    observationService.createAuditObservation.mockResolvedValue({ sequence: 3 });
    render(<AuditObservationsDialog auditNumber={9885} accountNumber={13470} onClose={vi.fn()} />);

    fireEvent.click(await screen.findByRole("button", { name: "Adicionar" }));
    fireEvent.change(screen.getByLabelText("Observação"), {
      target: { value: "  Nova observação  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(observationService.createAuditObservation).toHaveBeenCalledWith(
        9885,
        null,
        "audit",
        "Nova observação",
      ),
    );
    expect(await screen.findByText("Nova observação")).toBeInTheDocument();
    expect(observationService.getAuditObservations).toHaveBeenCalledTimes(2);
  });

  it("edita a observação selecionada e salva o texto sem espaços externos", async () => {
    observationService.updateAuditObservation.mockResolvedValue({ updated: true });
    render(<AuditObservationsDialog auditNumber={9885} accountNumber={13470} onClose={vi.fn()} />);

    fireEvent.click(await screen.findByText("Observação visível da auditoria"));
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    fireEvent.change(screen.getByLabelText("Observação"), {
      target: { value: "  Texto revisado  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(observationService.updateAuditObservation).toHaveBeenCalledWith(
        9885,
        null,
        "audit",
        1,
        "Texto revisado",
      ),
    );
    expect(await screen.findByText("Observação visível da auditoria")).toBeInTheDocument();
  });

  it("exclui a observação após confirmação e atualiza a grade", async () => {
    observationService.deleteAuditObservation.mockResolvedValue({ deleted: true });
    observationService.getAuditObservations
      .mockResolvedValueOnce({
        audit: [
          {
            sequence: 1,
            userDisplayName: "Auditor",
            registeredAt: "2026-09-23T10:00:00",
            observation: "Observação visível da auditoria",
            observationGrid: "Observação visível da auditoria",
          },
        ],
        account: [],
      })
      .mockResolvedValueOnce({ audit: [], account: [] });
    render(<AuditObservationsDialog auditNumber={9885} accountNumber={13470} onClose={vi.fn()} />);

    fireEvent.click(await screen.findByText("Observação visível da auditoria"));
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    const confirmation = screen.getByRole("dialog", { name: "Excluir observação" });
    fireEvent.click(within(confirmation).getByRole("button", { name: "Excluir" }));

    await waitFor(() =>
      expect(observationService.deleteAuditObservation).toHaveBeenCalledWith(
        9885,
        null,
        "audit",
        1,
      ),
    );
    expect(await screen.findByText("Nenhuma observação encontrada.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Excluir observação" })).not.toBeInTheDocument();
  });

  it("mantém a edição aberta e informa a falha ao salvar", async () => {
    observationService.updateAuditObservation.mockRejectedValue(new Error("Falha ao atualizar"));
    render(<AuditObservationsDialog auditNumber={9885} accountNumber={13470} onClose={vi.fn()} />);

    fireEvent.click(await screen.findByText("Observação visível da auditoria"));
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    fireEvent.change(screen.getByLabelText("Observação"), {
      target: { value: "Texto revisado" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Falha ao atualizar")).toBeInTheDocument();
    expect(screen.getByLabelText("Observação")).toHaveValue("Texto revisado");
  });

  it("impede adicionar, editar e excluir observações em modo somente leitura", async () => {
    render(
      <AuditObservationsDialog
        auditNumber={9885}
        accountNumber={13470}
        isReadOnly
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(await screen.findByText("Observação visível da auditoria"));
    expect(screen.getByRole("button", { name: "Adicionar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Editar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Excluir" })).toBeDisabled();
  });
});
