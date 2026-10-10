import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { getAuditMessages } from "../../services/messages/audit/auditMessagesService";
import { createAuditMessageSend } from "../../services/messages/audit/auditMessageSendService";
import AuditMessagesPage from "./AuditMessagesPage";

const mocks = vi.hoisted(() => ({
  isReadOnly: false,
  getAuditMessages: vi.fn(),
  createAuditMessageSend: vi.fn(),
}));

vi.mock("../../hooks/useAuditEditability", () => ({
  useAuditEditability: () => ({ isReadOnly: mocks.isReadOnly }),
}));
vi.mock("../../services/messages/audit/auditMessagesService", () => ({
  getAuditMessages: mocks.getAuditMessages,
}));
vi.mock("../../services/messages/audit/auditMessageSendService", () => ({
  createAuditMessageSend: mocks.createAuditMessageSend,
  deleteAuditMessageSend: vi.fn(),
  updateAuditMessageSend: vi.fn(),
  sendAuditMessage: vi.fn(),
}));
vi.mock("../../services/messages/audit/auditMessageReceivedResponseService", () => ({
  createAuditMessageReceivedResponse: vi.fn(),
}));
vi.mock("../../services/messages/audit/auditMessageLogsService", () => ({
  getAuditMessageLogs: vi.fn(),
}));
vi.mock("../../components/auditMessages/hooks/useAuditMessageCatalogs", () => ({
  useAuditMessageCatalogs: () => ({ auditorTypes: [], councilUfs: [] }),
}));

const sentMessage = {
  sequence: 1102,
  status: "P",
  account_number: 12530,
  generated_at: "2026-09-09T10:30:00",
  origin_auditor: "Origem",
  destination_auditor: "Destino",
  message: "Mensagem pendente",
};

const receivedMessage = {
  sequence: 1365,
  status: "S",
  account_number: 12530,
  generated_at: "2026-09-09T10:32:00",
  origin_auditor: "Origem externa",
  destination_auditor: "Destino",
  message: "Mensagem recebida",
};

function renderPage(entry = "/audits/9741/messages?nr_seq_conta=12530") {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/audits/:auditNumber/messages" element={<AuditMessagesPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mocks.isReadOnly = false;
  mocks.getAuditMessages.mockImplementation((_audit, _account, _onlySelected, direction) =>
    Promise.resolve(direction === "sent" ? [sentMessage] : [receivedMessage]),
  );
  mocks.createAuditMessageSend.mockResolvedValue({ sequence: 1200 });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AuditMessagesPage", () => {
  it("consulta envios e recebimentos no escopo da conta e refaz a busca ao trocar o filtro", async () => {
    renderPage();

    expect(await screen.findByText("Mensagem pendente")).toBeInTheDocument();
    expect(screen.getByText("Mensagem recebida")).toBeInTheDocument();
    expect(getAuditMessages).toHaveBeenCalledWith("9741", 12530, true, "sent");
    expect(getAuditMessages).toHaveBeenCalledWith("9741", 12530, true, "received");

    fireEvent.click(screen.getByRole("checkbox", { name: "Apenas conta selecionada" }));

    await waitFor(() => {
      expect(getAuditMessages).toHaveBeenCalledWith("9741", 12530, false, "sent");
      expect(getAuditMessages).toHaveBeenCalledWith("9741", 12530, false, "received");
    });
  });

  it("não consulta mensagens sem uma conta válida selecionada", () => {
    renderPage("/audits/9741/messages");

    expect(
      screen.getByText("Nenhuma conta foi selecionada para consultar as mensagens."),
    ).toBeInTheDocument();
    expect(getAuditMessages).not.toHaveBeenCalled();
  });

  it("mostra erro quando falha a consulta de uma das direções", async () => {
    mocks.getAuditMessages.mockImplementation((_audit, _account, _scope, direction) =>
      direction === "sent"
        ? Promise.resolve([sentMessage])
        : Promise.reject(new Error("Falha na consulta")),
    );
    renderPage();

    expect(
      await screen.findByText("Não foi possível carregar as mensagens da auditoria."),
    ).toBeInTheDocument();
    expect(getAuditMessages).toHaveBeenCalledTimes(2);
  });

  it("cria um rascunho enviado no contexto da conta e recarrega as listas", async () => {
    renderPage();

    await screen.findByText("Mensagem pendente");
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
    fireEvent.change(screen.getByLabelText("Mensagem auditoria"), {
      target: { value: "Nova mensagem da conta" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(createAuditMessageSend).toHaveBeenCalledWith(
        "9741",
        expect.objectContaining({
          account_number: 12530,
          message: "Nova mensagem da conta",
        }),
      ),
    );
    expect(await screen.findByText("Mensagem pendente")).toBeInTheDocument();
    await waitFor(() => expect(getAuditMessages).toHaveBeenCalledTimes(4));
  });
});
