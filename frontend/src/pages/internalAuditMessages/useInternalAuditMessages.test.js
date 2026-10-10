import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  cancelInternalAuditMessage,
  confirmInternalAuditMessageRead,
  createInternalAuditMessage,
  getInternalAuditMessages,
  replaceInternalAuditMessage,
  updateInternalAuditMessage,
} from "../../services/messages/internal/internalAuditMessagesService";
import { useInternalAuditMessages } from "./useInternalAuditMessages";

vi.mock("../../services/messages/internal/internalAuditMessagesService", () => ({
  cancelInternalAuditMessage: vi.fn(),
  confirmInternalAuditMessageRead: vi.fn(),
  createInternalAuditMessage: vi.fn(),
  getInternalAuditMessages: vi.fn(),
  replaceInternalAuditMessage: vi.fn(),
  updateInternalAuditMessage: vi.fn(),
}));

vi.mock("./useInternalAuditMessageRecipients", () => ({
  useInternalAuditMessageRecipients: () => ({}),
}));

const draft = { sequence: 81, message: "Rascunho", released: false, canEdit: true };
const released = {
  sequence: 82,
  message: "Liberada",
  released: true,
  canEdit: true,
  canCancel: true,
  canConfirmRead: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  getInternalAuditMessages.mockResolvedValue([draft, released]);
  cancelInternalAuditMessage.mockResolvedValue({ cancelled: true });
  confirmInternalAuditMessageRead.mockResolvedValue({ read: true });
  createInternalAuditMessage.mockResolvedValue({ sequence: 83 });
  replaceInternalAuditMessage.mockResolvedValue({ sequence: 84 });
  updateInternalAuditMessage.mockResolvedValue({ updated: true });
});

afterEach(() => cleanup());

describe("useInternalAuditMessages", () => {
  it("carrega mensagens, seleciona, abre para leitura e fecha o detalhe", async () => {
    const { result } = renderHook(() => useInternalAuditMessages("9741"));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.messages).toEqual([draft, released]);
    act(() => result.current.selectMessage(released));
    expect(result.current.selectedMessage).toEqual(released);
    act(() => result.current.viewSelectedMessage());
    expect(result.current.detail).toMatchObject({ sequence: 82, viewOnly: true });
    act(() => result.current.closeDetail());
    expect(result.current.detail).toBeNull();
  });

  it("permite consultar no histórico mensagem já lida pelo grupo", async () => {
    const groupReadMessage = {
      ...released,
      isRecipient: true,
      canConfirmRead: false,
      groupRecipientCount: 2,
      groupReadCount: 2,
    };
    getInternalAuditMessages.mockResolvedValue([groupReadMessage]);
    const { result } = renderHook(() => useInternalAuditMessages("9741"));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.selectMessage(groupReadMessage));
    act(() => result.current.viewSelectedMessage());

    expect(result.current.detail).toMatchObject({
      sequence: 82,
      viewOnly: true,
      readConfirmed: true,
    });
  });

  it("cria, atualiza rascunho e substitui mensagem liberada", async () => {
    const replacement = { sequence: 84, message: "Versão nova", released: true };
    getInternalAuditMessages
      .mockResolvedValueOnce([draft, released])
      .mockResolvedValueOnce([draft, released, replacement])
      .mockResolvedValueOnce([draft, released, replacement])
      .mockResolvedValueOnce([draft, released, replacement]);
    const { result } = renderHook(() => useInternalAuditMessages("9741"));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.openNewMessage());
    await act(async () => result.current.saveDetail("  Nova mensagem  "));
    expect(createInternalAuditMessage).toHaveBeenCalledWith("9741", "Nova mensagem");

    await waitFor(() => expect(getInternalAuditMessages).toHaveBeenCalledTimes(2));
    act(() => result.current.selectMessage(draft));
    act(() => result.current.editSelectedMessage());
    await act(async () => result.current.saveDetail(" Texto alterado "));
    expect(updateInternalAuditMessage).toHaveBeenCalledWith("9741", 81, "Texto alterado");

    await waitFor(() => expect(getInternalAuditMessages).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(result.current.messages).toHaveLength(3));
    act(() => result.current.selectMessage(released));
    act(() => result.current.editSelectedMessage());
    await act(async () => result.current.saveDetail(" Versão nova "));

    expect(replaceInternalAuditMessage).toHaveBeenCalledWith("9741", 82, "Versão nova");
    await waitFor(() => expect(result.current.selectedMessage.sequence).toBe(84));
  });

  it("preserva erros de carregamento e gravação", async () => {
    getInternalAuditMessages.mockRejectedValueOnce(new Error("Falha ao carregar."));
    const { result } = renderHook(() => useInternalAuditMessages("9741"));
    await waitFor(() => expect(getInternalAuditMessages).toHaveBeenCalledOnce());
    await waitFor(() => expect(result.current.error).toBe("Falha ao carregar."));

    act(() => result.current.openNewMessage());
    createInternalAuditMessage.mockRejectedValueOnce(new Error("Falha ao salvar."));
    await act(async () => result.current.saveDetail("Nova mensagem"));
    expect(result.current.error).toBe("Falha ao salvar.");
    expect(result.current.detail).toMatchObject({ message: "" });
  });

  it("cancela e confirma leitura apenas para a mensagem selecionada", async () => {
    const { result } = renderHook(() => useInternalAuditMessages("9741"));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.requestCancelSelectedMessage());
    expect(result.current.messageToCancel).toBeNull();
    act(() => result.current.selectMessage(released));
    act(() => result.current.requestCancelSelectedMessage());
    expect(result.current.messageToCancel).toEqual(released);
    act(() => result.current.closeCancelConfirmation());
    expect(result.current.messageToCancel).toBeNull();
    act(() => result.current.requestCancelSelectedMessage());
    await act(async () => result.current.confirmCancelMessage());
    expect(cancelInternalAuditMessage).toHaveBeenCalledWith("9741", 82);

    await waitFor(() => expect(getInternalAuditMessages).toHaveBeenCalledTimes(2));
    await act(async () => result.current.confirmSelectedMessageRead());
    expect(confirmInternalAuditMessageRead).toHaveBeenCalledWith("9741", 82);
  });

  it("não confirma leitura sem permissão e exibe falhas de cancelamento e leitura", async () => {
    const { result } = renderHook(() => useInternalAuditMessages("9741"));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => result.current.confirmSelectedMessageRead());
    expect(confirmInternalAuditMessageRead).not.toHaveBeenCalled();

    act(() => result.current.selectMessage(released));
    act(() => result.current.requestCancelSelectedMessage());
    cancelInternalAuditMessage.mockRejectedValueOnce(new Error("Falha no cancelamento."));
    await act(async () => result.current.confirmCancelMessage());
    expect(result.current.error).toBe("Falha no cancelamento.");

    confirmInternalAuditMessageRead.mockRejectedValueOnce(new Error("Falha na leitura."));
    await act(async () => result.current.confirmSelectedMessageRead());
    expect(result.current.error).toBe("Falha na leitura.");
  });
});
