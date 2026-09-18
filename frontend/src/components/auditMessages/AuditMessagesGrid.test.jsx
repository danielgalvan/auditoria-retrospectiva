import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AuditMessagesGrid from "./AuditMessagesGrid";
import { getAuditMessageLogs } from "../../services/auditMessageLogsService";

vi.mock("../../services/auditMessageLogsService", () => ({ getAuditMessageLogs: vi.fn() }));
vi.mock("../../services/auditMessageSendService", () => ({ sendAuditMessage: vi.fn() }));
vi.mock("../../services/auditMessageSendDeleteService", () => ({
  deleteAuditMessageSend: vi.fn(),
}));
vi.mock("../../services/auditMessageReceivedResponseService", () => ({
  createAuditMessageReceivedResponse: vi.fn(),
}));

const messages = {
  sent: [
    {
      sequence: 1102,
      status: "P",
      account_number: 12530,
      generated_at: "2026-09-09T10:30:00",
      origin_auditor: "Origem",
      destination_auditor: "Destino",
      message: "Mensagem pendente",
    },
    {
      sequence: 1103,
      status: "E",
      account_number: 12530,
      generated_at: "2026-09-09T10:31:00",
      origin_auditor: "Origem",
      destination_auditor: "Destino",
      message: "Mensagem com erro",
    },
  ],
  received: [
    {
      sequence: 1365,
      status: "S",
      account_number: 12530,
      generated_at: "2026-09-09T10:32:00",
      origin_auditor: "Origem externa",
      destination_auditor: "Destino",
      message: "Mensagem recebida",
    },
  ],
};

function renderGrid() {
  return render(
    <AuditMessagesGrid
      messages={messages}
      isLoading={false}
      details={{ sent: null, received: null }}
      auditNumber={9741}
      accountNumber={12530}
      onOpenDetail={vi.fn()}
      onCloseDetail={vi.fn()}
      onSentSaved={vi.fn()}
      onSentDeleted={vi.fn()}
    />,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AuditMessagesGrid", () => {
  it("habilita Enviar somente para a mensagem pendente selecionada", () => {
    renderGrid();
    const sendButton = screen.getByRole("button", { name: "Enviar" });

    expect(sendButton).toBeDisabled();
    fireEvent.click(screen.getByText("Mensagem pendente").closest("tr"));
    expect(sendButton).toBeEnabled();

    fireEvent.click(screen.getByText("Mensagem com erro").closest("tr"));
    expect(sendButton).toBeDisabled();
  });

  it("habilita Responder para um recebimento selecionado", () => {
    renderGrid();
    const respondButton = screen.getByRole("button", { name: "Responder" });

    expect(respondButton).toBeDisabled();
    fireEvent.click(screen.getByText("Mensagem recebida").closest("tr"));
    expect(respondButton).toBeEnabled();
  });

  it("abre os logs do envio selecionado", async () => {
    getAuditMessageLogs.mockResolvedValue([
      {
        sequence: 104,
        status: "E",
        sent_at: "2026-09-09T10:57:00",
        username: "t3590",
        logs: [{ sequence: 201, content: "Erro: rota inativa" }],
      },
    ]);
    renderGrid();

    fireEvent.click(screen.getByText("Mensagem com erro").closest("tr"));
    fireEvent.click(screen.getAllByRole("button", { name: "Logs" })[0]);

    await waitFor(() =>
      expect(screen.getByText("Logs do envio — sequência nº 1103")).toBeInTheDocument(),
    );
    expect(screen.getByDisplayValue("Erro: rota inativa")).toBeInTheDocument();
    expect(getAuditMessageLogs).toHaveBeenCalledWith(9741, 1103, "sent");
  });

  it("abre os logs do recebimento selecionado", async () => {
    getAuditMessageLogs.mockResolvedValue([
      {
        sequence: 77,
        status: "S",
        sent_at: "2026-09-09T10:57:00",
        username: "t3590",
        logs: [{ sequence: 301, content: "JSON recebido" }],
      },
    ]);
    renderGrid();

    fireEvent.click(screen.getByText("Mensagem recebida").closest("tr"));
    fireEvent.click(screen.getAllByRole("button", { name: "Logs" })[1]);

    await waitFor(() =>
      expect(screen.getByText("Logs do recebimento — sequência nº 1365")).toBeInTheDocument(),
    );
    expect(screen.getByDisplayValue("JSON recebido")).toBeInTheDocument();
    expect(getAuditMessageLogs).toHaveBeenCalledWith(9741, 1365, "received");
  });
});
