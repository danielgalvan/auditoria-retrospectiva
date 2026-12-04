import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getSecondConsultationBatch,
  previewSecondConsultationBatch,
  startSecondConsultationBatch,
} from "../../services/audit/listing/secondConsultationBatchService";
import { getAuthenticatedSession } from "../../utils/authenticatedSession";
import useSecondConsultationBatch from "./useSecondConsultationBatch";

vi.mock("../../services/audit/listing/secondConsultationBatchService", () => ({
  getSecondConsultationBatch: vi.fn(),
  previewSecondConsultationBatch: vi.fn(),
  startSecondConsultationBatch: vi.fn(),
}));

vi.mock("../../utils/authenticatedSession", () => ({
  getAuthenticatedSession: vi.fn(),
}));

const storageKey = "secondConsultationBatchIds:OPS:T3590";

describe("useSecondConsultationBatch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    getAuthenticatedSession.mockReturnValue({ connection: "OPS", username: "t3590" });
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it("restaura lotes, oculta resultados antigos e remove IDs concluídos ou expirados", async () => {
    window.localStorage.setItem(storageKey, JSON.stringify(["completed", "expired"]));
    getSecondConsultationBatch
      .mockResolvedValueOnce({ status: "completed", succeededCount: 1 })
      .mockRejectedValueOnce(Object.assign(new Error("Expirado"), { status: 404 }));
    const onCompleted = vi.fn();

    const { result } = renderHook(() => useSecondConsultationBatch({ onCompleted }));

    await waitFor(() => expect(result.current.jobs).toHaveLength(1));
    await waitFor(() => expect(onCompleted).toHaveBeenCalledTimes(1));
    expect(result.current.jobs[0]).toMatchObject({
      batchId: "completed",
      jobKey: "completed",
      status: "completed",
    });
    expect(result.current.activeJobs).toEqual([]);
    expect(result.current.jobs[0].suppressResult).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(storageKey))).toEqual([]);

    act(() => window.dispatchEvent(new Event("focus")));
    await waitFor(() => expect(getSecondConsultationBatch).toHaveBeenCalledTimes(2));
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it("faz a prévia, apresenta erro de prévia e limpa o erro na próxima tentativa", async () => {
    previewSecondConsultationBatch
      .mockResolvedValueOnce({ pendingGuideCount: 2 })
      .mockRejectedValueOnce(new Error("Falha ao calcular pendências."))
      .mockRejectedValueOnce(new Error(""));
    const { result } = renderHook(() => useSecondConsultationBatch());

    await act(async () => {
      await expect(
        result.current.previewBatch({
          searchId: "search-1",
          scope: "selected",
          decision: "liberar",
        }),
      ).resolves.toEqual({ pendingGuideCount: 2 });
    });
    expect(result.current.isPreviewing).toBe(false);
    expect(result.current.error).toBe("");

    await act(async () => {
      await expect(
        result.current.previewBatch({
          searchId: "search-1",
          scope: "selected",
          decision: "liberar",
        }),
      ).resolves.toBeNull();
    });
    expect(result.current.error).toBe("Falha ao calcular pendências.");

    await act(async () => {
      await result.current.previewBatch({
        searchId: "search-1",
        scope: "selected",
        decision: "liberar",
      });
    });
    expect(result.current.error).toBe(
      "Não foi possível calcular as guias pendentes da Segunda Consulta.",
    );
  });

  it("persiste um lote iniciado e permite dispensar o resultado", async () => {
    startSecondConsultationBatch.mockResolvedValueOnce({
      batchId: "batch-1",
      status: "running",
      totalAnalyses: 2,
    });
    getSecondConsultationBatch.mockResolvedValue({ status: "running", totalAnalyses: 2 });
    const { result } = renderHook(() => useSecondConsultationBatch());

    let started;
    await act(async () => {
      started = await result.current.startBatch({
        searchId: "search-1",
        scope: "unselected",
        decision: "glosar",
        expectedPendingGuideCount: 3,
      });
    });

    expect(started.batchId).toBe("batch-1");
    expect(startSecondConsultationBatch).toHaveBeenCalledWith({
      searchId: "search-1",
      scope: "unselected",
      decision: "glosar",
      expectedPendingGuideCount: 3,
    });
    await waitFor(() => expect(result.current.jobs[0]?.status).toBe("running"));
    expect(JSON.parse(window.localStorage.getItem(storageKey))).toEqual(["batch-1"]);

    act(() => result.current.dismissJob("batch-1"));
    expect(result.current.jobs).toEqual([]);
    expect(JSON.parse(window.localStorage.getItem(storageKey))).toEqual([]);
  });

  it("mantém o resultado vazio local e informa falha ao iniciar", async () => {
    startSecondConsultationBatch
      .mockResolvedValueOnce({ batchId: null, status: "completed", results: [] })
      .mockRejectedValueOnce(new Error("Falha ao iniciar."))
      .mockRejectedValueOnce(new Error(""));
    const { result } = renderHook(() => useSecondConsultationBatch());

    await act(async () => {
      await result.current.startBatch({
        searchId: "search-1",
        scope: "selected",
        decision: "liberar",
        expectedPendingGuideCount: 0,
      });
    });
    expect(result.current.jobs[0]).toMatchObject({
      jobKey: expect.stringMatching(/^empty-/),
      temporary: true,
      status: "completed",
    });
    expect(window.localStorage.getItem(storageKey)).toBe("[]");

    await act(async () => {
      await expect(
        result.current.startBatch({
          searchId: "search-1",
          scope: "selected",
          decision: "liberar",
        }),
      ).resolves.toBeNull();
    });
    expect(result.current.error).toBe("Falha ao iniciar.");

    await act(async () => {
      await result.current.startBatch({
        searchId: "search-1",
        scope: "selected",
        decision: "liberar",
      });
    });
    expect(result.current.error).toBe("Não foi possível iniciar o lote da Segunda Consulta.");
    expect(result.current.isStarting).toBe(false);
  });
});
