import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AuditMessagesGrid from "./AuditMessagesGrid";
import { createAuditMessageReceivedResponse } from "../../../services/messages/audit/auditMessageReceivedResponseService";
import { getAuditMessageLogs } from "../../../services/messages/audit/auditMessageLogsService";
import {
  deleteAuditMessageSend,
  sendAuditMessage,
} from "../../../services/messages/audit/auditMessageSendService";

vi.mock("../../../services/messages/audit/auditMessageLogsService", () => ({
  getAuditMessageLogs: vi.fn(),
}));
vi.mock("../../../services/messages/audit/auditMessageSendService", () => ({
  deleteAuditMessageSend: vi.fn(),
  sendAuditMessage: vi.fn(),
}));
vi.mock("../../../services/messages/audit/auditMessageReceivedResponseService", () => ({
  createAuditMessageReceivedResponse: vi.fn(),
}));
vi.mock("../../../services/messages/audit/auditMessageAuditorTypesService", () => ({
  getAuditMessageAuditorTypes: vi.fn().mockResolvedValue([]),
}));
vi.mock("../../../services/messages/audit/auditMessageCouncilUfsService", () => ({
  getAuditMessageCouncilUfs: vi.fn().mockResolvedValue([]),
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

function renderGrid(overrides = {}) {
  const callbacks = {
    onOpenDetail: vi.fn(),
    onCloseDetail: vi.fn(),
    onSentSaved: vi.fn(),
    onSentDeleted: vi.fn(),
    ...overrides,
  };
  const view = render(
    <AuditMessagesGrid
      messages={messages}
      isLoading={false}
      details={{ sent: null, received: null }}
      auditNumber={9741}
      accountNumber={12530}
      {...callbacks}
    />,
  );
  return { ...view, callbacks };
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
    expect(await screen.findByDisplayValue("Erro: rota inativa")).toBeInTheDocument();
    expect(getAuditMessageLogs).toHaveBeenCalledWith(9741, 1103, "sent");
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(
      screen.queryByRole("dialog", { name: "Logs do envio — sequência nº 1103" }),
    ).not.toBeInTheDocument();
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

  it("confirma o envio da mensagem pendente e atualiza a listagem", async () => {
    sendAuditMessage.mockResolvedValue({ sent: true });
    const { callbacks } = renderGrid();

    fireEvent.click(screen.getByText("Mensagem pendente").closest("tr"));
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    const dialog = screen.getByRole("dialog", { name: "Enviar mensagem" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Enviar" }));

    await waitFor(() => expect(sendAuditMessage).toHaveBeenCalledWith(9741, 1102));
    expect(callbacks.onSentSaved).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog", { name: "Enviar mensagem" })).not.toBeInTheDocument();
  });

  it("mantém a confirmação aberta e mostra erro quando o envio falha", async () => {
    sendAuditMessage.mockRejectedValue(new Error("Falha ao enviar para a operadora"));
    renderGrid();

    fireEvent.click(screen.getByText("Mensagem pendente").closest("tr"));
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    const dialog = screen.getByRole("dialog", { name: "Enviar mensagem" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Enviar" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Falha ao enviar para a operadora",
    );
    expect(screen.getByRole("dialog", { name: "Enviar mensagem" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Enviar" })).toBeEnabled();
  });

  it("confirma a exclusão e remove a sequência selecionada", async () => {
    deleteAuditMessageSend.mockResolvedValue({ deleted: true });
    const { callbacks } = renderGrid();

    fireEvent.click(screen.getByText("Mensagem pendente").closest("tr"));
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    const dialog = screen.getByRole("dialog", { name: "Excluir mensagem" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Excluir" }));

    await waitFor(() => expect(deleteAuditMessageSend).toHaveBeenCalledWith(9741, 1102));
    expect(callbacks.onSentDeleted).toHaveBeenCalledWith(1102);
    expect(screen.queryByRole("dialog", { name: "Excluir mensagem" })).not.toBeInTheDocument();
  });

  it("confirma a criação de resposta para a mensagem recebida", async () => {
    createAuditMessageReceivedResponse.mockResolvedValue({ sequence: 1201 });
    const { callbacks } = renderGrid();

    fireEvent.click(screen.getByText("Mensagem recebida").closest("tr"));
    fireEvent.click(screen.getByRole("button", { name: "Responder" }));
    const dialog = screen.getByRole("dialog", { name: "Responder mensagem" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Responder" }));

    await waitFor(() =>
      expect(createAuditMessageReceivedResponse).toHaveBeenCalledWith(9741, 1365),
    );
    expect(callbacks.onSentSaved).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog", { name: "Responder mensagem" })).not.toBeInTheDocument();
  });

  it("mantém o diálogo de exclusão aberto e informa falha ao excluir", async () => {
    deleteAuditMessageSend.mockRejectedValue(new Error("Falha ao excluir envio"));
    renderGrid();

    fireEvent.click(screen.getByText("Mensagem pendente").closest("tr"));
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    const dialog = screen.getByRole("dialog", { name: "Excluir mensagem" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Excluir" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Falha ao excluir envio");
    expect(screen.getByRole("dialog", { name: "Excluir mensagem" })).toBeInTheDocument();
  });

  it("mantém o diálogo de resposta aberto e informa falha ao responder", async () => {
    createAuditMessageReceivedResponse.mockRejectedValue(
      new Error("Falha ao criar resposta para o recebimento"),
    );
    renderGrid();

    fireEvent.click(screen.getByText("Mensagem recebida").closest("tr"));
    fireEvent.click(screen.getByRole("button", { name: "Responder" }));
    const dialog = screen.getByRole("dialog", { name: "Responder mensagem" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Responder" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Falha ao criar resposta para o recebimento",
    );
    expect(screen.getByRole("dialog", { name: "Responder mensagem" })).toBeInTheDocument();
  });

  it("fecha o detalhe de uma mensagem recebida e mantém seus campos somente leitura", () => {
    const { callbacks } = renderGrid({
      details: { sent: null, received: messages.received[0] },
    });

    expect(screen.getByRole("heading", { name: "Detalhe de recebimento" })).toBeInTheDocument();
    expect(screen.getByDisplayValue("Mensagem recebida")).toHaveAttribute("readonly");
    expect(screen.queryByRole("button", { name: "Salvar" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));

    expect(callbacks.onCloseDetail).toHaveBeenCalledWith("received");
  });

  it("cancela o envio sem chamar o serviço", () => {
    renderGrid();

    fireEvent.click(screen.getByText("Mensagem pendente").closest("tr"));
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    const dialog = screen.getByRole("dialog", { name: "Enviar mensagem" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog", { name: "Enviar mensagem" })).not.toBeInTheDocument();
    expect(sendAuditMessage).not.toHaveBeenCalled();
  });

  it("cancela exclusão e resposta sem executar as operações", () => {
    renderGrid();

    fireEvent.click(screen.getByText("Mensagem pendente").closest("tr"));
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    let dialog = screen.getByRole("dialog", { name: "Excluir mensagem" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));

    fireEvent.click(screen.getByText("Mensagem recebida").closest("tr"));
    fireEvent.click(screen.getByRole("button", { name: "Responder" }));
    dialog = screen.getByRole("dialog", { name: "Responder mensagem" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog", { name: "Excluir mensagem" })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Responder mensagem" })).not.toBeInTheDocument();
    expect(deleteAuditMessageSend).not.toHaveBeenCalled();
    expect(createAuditMessageReceivedResponse).not.toHaveBeenCalled();
  });
});
