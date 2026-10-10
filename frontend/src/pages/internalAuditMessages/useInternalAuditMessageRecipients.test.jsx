import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getInternalAuditMessageGroups,
  getInternalAuditMessageRecipients,
  getInternalAuditMessageUsers,
  releaseInternalAuditMessage,
} from "../../services/messages/internal/internalAuditMessagesService";
import { useInternalAuditMessageRecipients } from "./useInternalAuditMessageRecipients";

vi.mock("../../services/messages/internal/internalAuditMessagesService", () => ({
  getInternalAuditMessageGroups: vi.fn(),
  getInternalAuditMessageRecipients: vi.fn(),
  getInternalAuditMessageUsers: vi.fn(),
  releaseInternalAuditMessage: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  getInternalAuditMessageGroups.mockResolvedValue([]);
  getInternalAuditMessageRecipients.mockResolvedValue([]);
  getInternalAuditMessageUsers.mockResolvedValue([]);
  releaseInternalAuditMessage.mockResolvedValue({ released: true });
});

function renderRecipients(selectedMessage) {
  const callbacks = { refresh: vi.fn(), onError: vi.fn() };
  const hook = renderHook(() =>
    useInternalAuditMessageRecipients(
      "9741",
      selectedMessage,
      callbacks.refresh,
      callbacks.onError,
    ),
  );
  return { ...hook, callbacks };
}

describe("useInternalAuditMessageRecipients", () => {
  it("loads eligible groups and users, preserving an independent catalog error", async () => {
    getInternalAuditMessageGroups.mockResolvedValueOnce([{ id: 61, name: "Grupo técnico" }]);
    getInternalAuditMessageUsers.mockRejectedValueOnce(new Error("Falha ao consultar usuários"));
    const { result } = renderRecipients({ sequence: 82, canRelease: true });

    await act(async () => result.current.requestReleaseSelectedMessage());

    expect(getInternalAuditMessageGroups).toHaveBeenCalledWith("9741");
    expect(getInternalAuditMessageUsers).toHaveBeenCalledWith("9741");
    expect(result.current.recipientGroups).toEqual([{ id: 61, name: "Grupo técnico" }]);
    expect(result.current.recipientGroupsError).toBe("");
    expect(result.current.recipientUsers).toEqual([]);
    expect(result.current.recipientUsersError).toBe("Falha ao consultar usuários");
    expect(result.current.isLoadingRecipientGroups).toBe(false);
    expect(result.current.isLoadingRecipientUsers).toBe(false);

    act(() => result.current.closeReleaseDialog());
    expect(result.current.messageToRelease).toBeNull();
    expect(result.current.recipientGroups).toEqual([]);
    expect(result.current.recipientUsersError).toBe("");
  });

  it("does not request release catalogs when the selected message cannot be released", async () => {
    const { result } = renderRecipients({ sequence: 82, canRelease: false });

    await act(async () => result.current.requestReleaseSelectedMessage());

    expect(getInternalAuditMessageGroups).not.toHaveBeenCalled();
    expect(getInternalAuditMessageUsers).not.toHaveBeenCalled();
    expect(result.current.messageToRelease).toBeNull();
  });

  it("releases to the selected group, refreshes, and reports release failures", async () => {
    releaseInternalAuditMessage
      .mockResolvedValueOnce({ released: true })
      .mockRejectedValueOnce(new Error("Falha ao liberar"));
    const message = { sequence: 82, canRelease: true };
    const { result, callbacks } = renderRecipients(message);

    await act(async () =>
      result.current.confirmReleaseMessage({ recipientType: "group", groupId: 61 }),
    );
    expect(releaseInternalAuditMessage).not.toHaveBeenCalled();

    await act(async () => result.current.requestReleaseSelectedMessage());
    await act(async () =>
      result.current.confirmReleaseMessage({ recipientType: "group", groupId: 61, username: null }),
    );

    expect(releaseInternalAuditMessage).toHaveBeenCalledWith("9741", 82, {
      recipientType: "group",
      groupId: 61,
      username: null,
    });
    expect(callbacks.refresh).toHaveBeenCalledOnce();
    expect(result.current.messageToRelease).toBeNull();

    await act(async () => result.current.requestReleaseSelectedMessage());
    await act(async () =>
      result.current.confirmReleaseMessage({ recipientType: "user", username: "T3590" }),
    );
    expect(callbacks.onError).toHaveBeenCalledWith("Falha ao liberar");
    expect(result.current.messageToRelease).toEqual(message);
  });

  it("loads and closes recipient details and exposes errors from the recipient lookup", async () => {
    getInternalAuditMessageRecipients
      .mockResolvedValueOnce([{ id: "T3590", readAt: null }])
      .mockRejectedValueOnce(new Error("Falha ao consultar destinatários"));
    const message = { sequence: 82, canViewRecipients: true };
    const { result } = renderRecipients(message);

    await act(async () => result.current.openSelectedMessageRecipients());
    expect(getInternalAuditMessageRecipients).toHaveBeenCalledWith("9741", 82);
    expect(result.current.recipientsDialogMessage).toEqual(message);
    expect(result.current.messageRecipients).toEqual([{ id: "T3590", readAt: null }]);
    expect(result.current.isLoadingRecipients).toBe(false);

    act(() => result.current.closeRecipientsDialog());
    expect(result.current.recipientsDialogMessage).toBeNull();
    expect(result.current.messageRecipients).toEqual([]);

    await act(async () => result.current.openSelectedMessageRecipients());
    expect(result.current.recipientsError).toBe("Falha ao consultar destinatários");
    expect(result.current.isLoadingRecipients).toBe(false);
  });

  it("does not load recipients when the selected message does not allow viewing them", async () => {
    const { result } = renderRecipients({ sequence: 82, canViewRecipients: false });

    await act(async () => result.current.openSelectedMessageRecipients());

    expect(getInternalAuditMessageRecipients).not.toHaveBeenCalled();
    expect(result.current.recipientsDialogMessage).toBeNull();
  });
});
