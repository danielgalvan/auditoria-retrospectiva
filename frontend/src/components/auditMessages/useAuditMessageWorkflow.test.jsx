import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { deleteAuditMessageSend } from "../../services/auditMessageSendDeleteService";
import { createAuditMessageReceivedResponse } from "../../services/auditMessageReceivedResponseService";
import { sendAuditMessage } from "../../services/auditMessageSendService";
import { useAuditMessageWorkflow } from "./useAuditMessageWorkflow";

vi.mock("../../services/auditMessageSendDeleteService", () => ({
  deleteAuditMessageSend: vi.fn(),
}));
vi.mock("../../services/auditMessageReceivedResponseService", () => ({
  createAuditMessageReceivedResponse: vi.fn(),
}));
vi.mock("../../services/auditMessageSendService", () => ({ sendAuditMessage: vi.fn() }));

const messages = {
  sent: [{ sequence: 10, status: "P" }],
  received: [{ sequence: 20, status: "R" }],
};

function renderWorkflow(overrides = {}) {
  const callbacks = { onSentSaved: vi.fn(), onSentDeleted: vi.fn(), ...overrides };
  return {
    callbacks,
    ...renderHook(() => useAuditMessageWorkflow({ auditNumber: 1, messages, ...callbacks })),
  };
}

describe("useAuditMessageWorkflow", () => {
  it("seleciona mensagens enviadas e recebidas", () => {
    const { result } = renderWorkflow();

    act(() => {
      result.current.selectSent(messages.sent[0]);
      result.current.selectReceived(messages.received[0]);
    });

    expect(result.current.selectedSentMessage).toEqual(messages.sent[0]);
    expect(result.current.selectedReceivedMessage).toEqual(messages.received[0]);
  });

  it("envia uma mensagem pendente e atualiza a listagem", async () => {
    sendAuditMessage.mockResolvedValue();
    const { callbacks, result } = renderWorkflow();

    act(() => result.current.setMessageToSend(messages.sent[0]));
    await act(async () => result.current.sendSelectedMessage());

    expect(sendAuditMessage).toHaveBeenCalledWith(1, 10);
    expect(callbacks.onSentSaved).toHaveBeenCalledOnce();
    expect(result.current.messageToSend).toBeNull();
    expect(result.current.isSending).toBe(false);
  });

  it("responde uma mensagem recebida e limpa o comando", async () => {
    createAuditMessageReceivedResponse.mockResolvedValue();
    const { callbacks, result } = renderWorkflow();

    act(() => result.current.setMessageToRespond(messages.received[0]));
    await act(async () => result.current.respondToReceivedMessage());

    expect(createAuditMessageReceivedResponse).toHaveBeenCalledWith(1, 20);
    expect(callbacks.onSentSaved).toHaveBeenCalledOnce();
    expect(result.current.messageToRespond).toBeNull();
    expect(result.current.isResponding).toBe(false);
  });

  it("exclui a mensagem selecionada e informa a sequência removida", async () => {
    deleteAuditMessageSend.mockResolvedValue();
    const { callbacks, result } = renderWorkflow();

    act(() => result.current.setMessageToDelete(messages.sent[0]));
    await act(async () => result.current.deleteSelectedSentMessage());

    expect(deleteAuditMessageSend).toHaveBeenCalledWith(1, 10);
    expect(callbacks.onSentDeleted).toHaveBeenCalledWith(10);
    expect(result.current.messageToDelete).toBeNull();
  });
});
