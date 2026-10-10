import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AuditGroupDetailsDialog from "./AuditGroupDetailsDialog";

const mocks = vi.hoisted(() => ({ getAuditGroupDetails: vi.fn() }));

vi.mock("../../../../services/audit/context/auditGroupDetailsService", () => ({
  getAuditGroupDetails: mocks.getAuditGroupDetails,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AuditGroupDetailsDialog", () => {
  it("mostra carregamento e os detalhes retornados", async () => {
    let resolveRequest;
    mocks.getAuditGroupDetails.mockReturnValue(
      new Promise((resolve) => {
        resolveRequest = resolve;
      }),
    );

    render(<AuditGroupDetailsDialog auditNumber={9885} onClose={vi.fn()} />);

    expect(screen.getByRole("status")).toHaveTextContent("Carregando detalhes dos grupos");
    expect(mocks.getAuditGroupDetails).toHaveBeenCalledWith(9885);

    await act(async () => {
      resolveRequest([
        {
          sequence: 45,
          groupName: "Grupo auditoria clínica",
          analysisTime: "12:30:00",
          orderSequence: 2,
          releaseDate: "2026-10-05T12:30:00Z",
          currentAuditor: "Daniel Galvan",
          observation: "Revisão concluída",
          auditorTime: "01:15:00",
          forwardedBy: "Maria Silva",
          forwardedToGroup: "Auditoria médica",
          forwardedAt: null,
          actionOrigin: "Externo",
        },
      ]);
      await Promise.resolve();
    });

    expect(
      screen.getByRole("heading", { name: "Detalhes dos grupos — análise nº 9885" }),
    ).toBeVisible();
    expect(screen.getAllByRole("columnheader").some((header) => header.title === "Grupo")).toBe(
      true,
    );
    expect(screen.getByRole("cell", { name: "Grupo auditoria clínica" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Daniel Galvan" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "—" })).toBeInTheDocument();
  });

  it("mostra o estado vazio quando a análise não possui grupos", async () => {
    mocks.getAuditGroupDetails.mockResolvedValue([]);

    render(<AuditGroupDetailsDialog auditNumber={9885} onClose={vi.fn()} />);

    expect(
      await screen.findByText("Nenhum registro de grupo encontrado para esta análise."),
    ).toBeInTheDocument();
  });

  it("apresenta o erro retornado pelo serviço", async () => {
    mocks.getAuditGroupDetails.mockRejectedValue(new Error("Acesso negado"));

    render(<AuditGroupDetailsDialog auditNumber={9885} onClose={vi.fn()} />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Acesso negado");
  });

  it("fecha pelo botão do rodapé", async () => {
    const onClose = vi.fn();
    mocks.getAuditGroupDetails.mockResolvedValue([]);

    render(<AuditGroupDetailsDialog auditNumber={9885} onClose={onClose} />);
    await screen.findByText("Nenhum registro de grupo encontrado para esta análise.");
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("descarta os dados anteriores e recarrega ao trocar a análise", async () => {
    let resolveNextRequest;
    mocks.getAuditGroupDetails
      .mockResolvedValueOnce([{ sequence: 1, groupName: "Grupo da análise anterior" }])
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveNextRequest = resolve;
        }),
      );
    const { rerender } = render(<AuditGroupDetailsDialog auditNumber={9885} onClose={vi.fn()} />);

    expect(
      await screen.findByRole("cell", { name: "Grupo da análise anterior" }),
    ).toBeInTheDocument();
    rerender(<AuditGroupDetailsDialog auditNumber={9886} onClose={vi.fn()} />);

    expect(screen.getByRole("status")).toHaveTextContent("Carregando detalhes dos grupos");
    expect(
      screen.queryByRole("cell", { name: "Grupo da análise anterior" }),
    ).not.toBeInTheDocument();
    expect(mocks.getAuditGroupDetails).toHaveBeenLastCalledWith(9886);

    await act(async () => {
      resolveNextRequest([{ sequence: 2, groupName: "Grupo da análise selecionada" }]);
      await Promise.resolve();
    });

    expect(screen.getByRole("cell", { name: "Grupo da análise selecionada" })).toBeInTheDocument();
  });
});
