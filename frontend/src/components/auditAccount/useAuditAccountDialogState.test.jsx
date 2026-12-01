import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import useAuditAccountDialogState from "./useAuditAccountDialogState";

afterEach(cleanup);

describe("useAuditAccountDialogState", () => {
  it("mantém diálogos independentes e fecha contextos ao trocar de aba", () => {
    const { result } = renderHook(() => useAuditAccountDialogState());
    const item = { id: "item-1" };

    act(() => {
      result.current.setOccurrenceDialogItem(item);
      result.current.handleOpenItemOpinions(item);
      result.current.handleOpenItemHistory(item);
      result.current.handleOpenPendingIssues(item);
      result.current.setPendingIssueTarget({ id: "issue-1" });
      result.current.handleTabChange("Guias");
    });

    expect(result.current.activeTab).toBe("Guias");
    expect(result.current.occurrenceDialogItem).toBeNull();
    expect(result.current.itemOpinionsDialogItem).toBeNull();
    expect(result.current.itemHistoryDialogItem).toBeNull();
    expect(result.current.pendingIssueTarget).toBeNull();
    expect(result.current.pendingIssueDialogItem).toBe(item);
  });

  it("abre cada diálogo com o item esperado e limpa diálogos incompatíveis", () => {
    const { result } = renderHook(() => useAuditAccountDialogState());
    const firstItem = { id: "item-1" };
    const secondItem = { id: "item-2" };

    act(() => {
      result.current.setOccurrenceDialogItem(firstItem);
      result.current.handleOpenItemOpinions(secondItem);
    });

    expect(result.current.occurrenceDialogItem).toBeNull();
    expect(result.current.itemOpinionsDialogItem).toBe(secondItem);

    act(() => {
      result.current.handleOpenItemHistory(firstItem);
    });

    expect(result.current.itemOpinionsDialogItem).toBeNull();
    expect(result.current.itemHistoryDialogItem).toBe(firstItem);
  });
});
