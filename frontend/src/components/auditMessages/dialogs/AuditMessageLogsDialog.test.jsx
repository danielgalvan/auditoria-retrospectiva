import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditMessageLogs } from "../../../services/messages/audit/auditMessageLogsService";
import AuditMessageLogsDialog from "./AuditMessageLogsDialog";

vi.mock("../../../services/messages/audit/auditMessageLogsService", () => ({
  getAuditMessageLogs: vi.fn(),
}));

const message = { sequence: 82 };

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AuditMessageLogsDialog", () => {
  it("mostra carregamento, transmissões e o conteúdo da transmissão escolhida", async () => {
    let resolveLogs;
    getAuditMessageLogs.mockReturnValue(
      new Promise((resolve) => {
        resolveLogs = resolve;
      }),
    );
    render(
      <AuditMessageLogsDialog
        auditNumber="9741"
        message={message}
        direction="sent"
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("Carregando logs...")).toBeVisible();
    await waitFor(() => expect(resolveLogs).toBeDefined());
    resolveLogs([
      {
        sequence: 1,
        status: "success",
        sent_at: "2026-10-01T10:00:00Z",
        username: "ana",
        logs: [{ content: '{"resultado":"ok"}' }],
      },
      {
        sequence: 2,
        status: "failed",
        sent_at: "2026-10-02T10:00:00Z",
        username: null,
        logs: [],
      },
    ]);

    expect(await screen.findByText("2")).toBeVisible();
    expect(screen.getByLabelText("JSON / retorno da integração")).toHaveValue('{"resultado":"ok"}');
    fireEvent.click(screen.getByText("2"));
    expect(screen.getByLabelText("JSON / retorno da integração")).toHaveValue(
      "Nenhum log disponível para esta transmissão.",
    );
    expect(getAuditMessageLogs).toHaveBeenCalledWith("9741", 82, "sent");
  });

  it("apresenta retorno vazio e erro de consulta", async () => {
    getAuditMessageLogs.mockResolvedValueOnce([]);
    const { unmount } = render(
      <AuditMessageLogsDialog
        auditNumber="9741"
        message={message}
        direction="received"
        onClose={vi.fn()}
      />,
    );
    expect(
      await screen.findByText("Nenhuma transmissão encontrada para este envio."),
    ).toBeVisible();
    unmount();

    getAuditMessageLogs.mockRejectedValueOnce(new Error("Oracle indisponível."));
    render(
      <AuditMessageLogsDialog
        auditNumber="9741"
        message={message}
        direction="received"
        onClose={vi.fn()}
      />,
    );
    expect(await screen.findByText("Não foi possível carregar os logs deste envio.")).toBeVisible();
  });

  it("permite selecionar uma transmissão pelo teclado e fechar o diálogo", async () => {
    const onClose = vi.fn();
    getAuditMessageLogs.mockResolvedValue([
      { sequence: 3, status: "sent", sent_at: null, username: null, logs: [{ content: "log" }] },
    ]);
    render(
      <AuditMessageLogsDialog
        auditNumber="9741"
        message={message}
        direction="sent"
        onClose={onClose}
      />,
    );

    const row = (await screen.findByText("3")).closest("tr");
    fireEvent.keyDown(row, { key: "Enter" });
    fireEvent.keyDown(row, { key: " " });
    expect(screen.getByTitle("sent")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
