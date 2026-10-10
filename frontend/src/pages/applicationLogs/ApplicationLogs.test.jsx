import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getApplicationLogs } from "../../services/observability/applicationLogsService";
import ApplicationLogs from "./ApplicationLogs";

vi.mock("../../services/observability/applicationLogsService", () => ({
  getApplicationLogs: vi.fn(),
}));

const event = {
  sequence: 42,
  occurredAt: "2026-10-05T10:00:00-03:00",
  operationId: "00000000-0000-4000-8000-000000000042",
  category: "ACCESS",
  action: "audit_search_performed",
  outcome: "SUCCEEDED",
  username: "t3590",
  profileCode: 10,
  establishment: 1,
  environment: "DEVELOPMENT",
  source: "BACKEND",
  resourceType: "ANALYSIS",
  resourceId: "9885",
  httpMethod: "GET",
  endpoint: "/audits",
  httpStatus: 200,
  durationMs: 18,
  resultCount: 3,
  errorCode: null,
  errorStage: null,
  errorSummary: null,
  details: { affected_count: 3 },
};

beforeEach(() => {
  vi.clearAllMocks();
  getApplicationLogs.mockResolvedValue({ items: [event], total: 1, offset: 0, limit: 50 });
});

afterEach(() => cleanup());

describe("ApplicationLogs", () => {
  it("carrega eventos Oracle e expande metadados sem exibir SQL ou parâmetros", async () => {
    render(<ApplicationLogs />);

    expect(await screen.findByText("audit_search_performed")).toBeInTheDocument();
    expect(getApplicationLogs).toHaveBeenCalledWith(
      expect.objectContaining({ dateFrom: expect.any(String), dateTo: expect.any(String) }),
      { offset: 0, limit: 50 },
    );

    fireEvent.click(screen.getByRole("button", { name: /audit_search_performed/ }));
    expect(screen.getByText("DEVELOPMENT")).toBeInTheDocument();
    expect(screen.getByText("00000000-0000-4000-8000-000000000042")).toBeInTheDocument();
    expect(screen.getByText((_, element) => element?.tagName === "PRE")).toHaveTextContent(
      /"affected_count":\s*3/,
    );
    expect(screen.queryByText(/Consulta SQL|Parâmetros/)).not.toBeInTheDocument();
  });

  it("aplica filtros e permite avançar na paginação", async () => {
    getApplicationLogs.mockResolvedValue({ items: [event], total: 51, offset: 0, limit: 50 });
    render(<ApplicationLogs />);
    await screen.findByText("audit_search_performed");

    fireEvent.change(screen.getByRole("textbox", { name: "Usuário" }), {
      target: { value: "t3590" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Filtrar" }));
    await waitFor(() =>
      expect(getApplicationLogs).toHaveBeenLastCalledWith(
        expect.objectContaining({ username: "t3590" }),
        { offset: 0, limit: 50 },
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    await waitFor(() =>
      expect(getApplicationLogs).toHaveBeenLastCalledWith(
        expect.objectContaining({ username: "t3590" }),
        { offset: 50, limit: 50 },
      ),
    );
  });
});
