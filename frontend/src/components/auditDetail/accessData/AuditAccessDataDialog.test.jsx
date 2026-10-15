import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AuditAccessDataDialog from "./AuditAccessDataDialog";
import { useAuditAccessData } from "./useAuditAccessData";

vi.mock("./useAuditAccessData", () => ({ useAuditAccessData: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AuditAccessDataDialog", () => {
  it("exibe log, datas sem segundos, resumo por grupo e totais", () => {
    useAuditAccessData.mockReturnValue({
      isLoading: false,
      error: "",
      data: {
        logByAuditor: [
          {
            person: "Daniel Galvan",
            accessType: "Análise",
            minutes: 8.5,
            startedAt: "2026-10-15T15:36:30",
            finishedAt: "2026-10-15T15:44:30",
            groupSequence: 8,
          },
          {
            person: "Aline Souza",
            accessType: "Visualização",
            minutes: 1.25,
            startedAt: "2026-10-15T15:30:00",
            finishedAt: null,
            groupSequence: null,
          },
        ],
        summaryByGroup: [
          {
            groupName: "Enfermagem D+31",
            viewingMinutes: 2,
            analysisMinutes: 8.5,
            groupSequence: 8,
            orderSequence: 1,
          },
        ],
        totalAnalysisMinutes: 8.5,
        totalViewingMinutes: 2,
      },
    });
    const onClose = vi.fn();

    render(<AuditAccessDataDialog auditNumber="9885" onClose={onClose} />);

    expect(
      screen.getByRole("dialog", { name: "Visualizar dados de acesso — análise nº 9885" }),
    ).toBeVisible();

    const accessLog = screen.getByRole("table", { name: "Log por auditor" });
    expect(within(accessLog).getByRole("columnheader", { name: "Data início" })).toBeVisible();
    expect(within(accessLog).getByRole("columnheader", { name: "Data fim" })).toBeVisible();
    expect(within(accessLog).getByText("15/10/2026 15:36")).toBeVisible();
    expect(within(accessLog).getByText("15/10/2026 15:44")).toBeVisible();
    expect(within(accessLog).queryByText("15/10/2026 15:44:30")).toBeNull();
    expect(within(accessLog).getAllByText("—")).toHaveLength(1);

    const groupSummary = screen.getByRole("table", { name: "Resumo por grupo" });
    expect(within(groupSummary).getByText("Enfermagem D+31")).toBeVisible();
    expect(screen.getByText("00:08:30")).toBeVisible();
    expect(screen.getByText("00:02:00")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("mostra estados de carregamento e erro", () => {
    useAuditAccessData.mockReturnValue({ data: null, isLoading: true, error: "" });
    const { rerender } = render(<AuditAccessDataDialog auditNumber="9885" onClose={vi.fn()} />);

    expect(screen.getByRole("status")).toHaveTextContent("Carregando dados de acesso...");

    useAuditAccessData.mockReturnValue({
      data: null,
      isLoading: false,
      error: "Falha ao carregar dados de acesso.",
    });
    rerender(<AuditAccessDataDialog auditNumber="9885" onClose={vi.fn()} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Falha ao carregar dados de acesso.");
  });

  it("informa quando não há acessos nem grupos", () => {
    useAuditAccessData.mockReturnValue({
      data: { logByAuditor: [], summaryByGroup: [] },
      isLoading: false,
      error: "",
    });

    render(<AuditAccessDataDialog auditNumber="9885" onClose={vi.fn()} />);

    expect(screen.getByText("Nenhum acesso registrado.")).toBeVisible();
    expect(screen.getByText("Nenhum resumo por grupo encontrado.")).toBeVisible();
  });
});
