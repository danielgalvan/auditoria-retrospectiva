import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clearApplicationLogs, getApplicationLogs } from "../../services/applicationLogsService";
import ApplicationLogs from "./ApplicationLogs";

vi.mock("../../services/applicationLogsService", () => ({
  clearApplicationLogs: vi.fn(),
  getApplicationLogs: vi.fn(),
}));

const log = {
  timestamp: "2026-09-25T10:00:00Z",
  category: "error",
  message: "Falha ao consultar auditoria",
  event: "audit_query_failed",
  details: {
    auditNumber: 123,
    connection: "OPS_Projetos",
    parameters: { auditNumber: 123 },
    queryTemplate: "SELECT * FROM auditoria WHERE nr_sequencia = :auditNumber",
    queryWithParameters: "SELECT * FROM auditoria WHERE nr_sequencia = 123",
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  getApplicationLogs.mockResolvedValue([log]);
  clearApplicationLogs.mockResolvedValue({ cleared: true });
});

afterEach(() => cleanup());

describe("ApplicationLogs", () => {
  it("carrega os erros e expande detalhes com os parâmetros destacados no SQL", async () => {
    render(<ApplicationLogs />);

    expect(await screen.findByText("Falha ao consultar auditoria")).toBeInTheDocument();
    expect(getApplicationLogs).toHaveBeenCalledWith("error");

    fireEvent.click(screen.getByRole("button", { name: /Falha ao consultar auditoria/ }));

    expect(screen.getByText("OPS_Projetos")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Consulta SQL" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Consulta SQL gerada" })).toBeInTheDocument();
    expect(screen.getByText("123", { selector: "strong" })).toBeInTheDocument();
  });

  it("recarrega pela categoria selecionada e limpa somente essa categoria", async () => {
    render(<ApplicationLogs />);
    await screen.findByText("Falha ao consultar auditoria");

    fireEvent.change(screen.getByRole("combobox", { name: "Categoria" }), {
      target: { value: "query" },
    });

    await waitFor(() => expect(getApplicationLogs).toHaveBeenLastCalledWith("query"));
    fireEvent.click(screen.getByRole("button", { name: "Limpar logs" }));

    await waitFor(() => expect(clearApplicationLogs).toHaveBeenCalledWith("query"));
    expect(await screen.findByText("Nenhum log encontrado")).toBeInTheDocument();
  });
});
