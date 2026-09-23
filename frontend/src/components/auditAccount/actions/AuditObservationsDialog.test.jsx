import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AuditObservationsDialog from "./AuditObservationsDialog";

const observationService = vi.hoisted(() => ({
  createAuditObservation: vi.fn(),
  deleteAuditObservation: vi.fn(),
  getAuditObservations: vi.fn(),
  updateAuditObservation: vi.fn(),
}));

vi.mock("../../../services/auditObservationsService", () => observationService);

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
});
