import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import useSecondConsultationBatch from "./useSecondConsultationBatch";
import SecondConsultationBatchProgress from "./SecondConsultationBatchProgress";

vi.mock("./useSecondConsultationBatch", () => ({
  default: vi.fn(),
}));

describe("SecondConsultationBatchProgress", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    vi.clearAllMocks();
    useSecondConsultationBatch.mockReturnValue({
      jobs: [
        {
          jobKey: "batch-1",
          decision: "liberar",
          scope: "selected",
          status: "partial",
          totalAnalyses: 2,
          finishedAnalysisCount: 2,
          targetGuideCount: 3,
          attemptedGuideCount: 3,
          pendingGuideCount: 0,
          succeededCount: 1,
          failedCount: 1,
          skippedFinalizedCount: 0,
          guideFailureCount: 1,
          results: [
            {
              analysisNumber: 5891,
              status: "failed",
              targetGuideCount: 2,
              processedGuides: 1,
              reason: "Uma ou mais guias não puderam ser processadas; o grupo não foi finalizado.",
              failures: [
                {
                  guideNumber: 482,
                  reason: "Falha simulada na autorização da guia.",
                },
              ],
            },
          ],
        },
      ],
      isPreviewing: false,
      isStarting: false,
      error: null,
      previewBatch: vi.fn(),
      startBatch: vi.fn(),
      dismissJob: vi.fn(),
    });
  });

  it("exibe análises concluídas, falhas por guia e o motivo da falha parcial", () => {
    render(<SecondConsultationBatchProgress searchId="search-1" guideCounts={{ selected: 2 }} />);

    expect(
      screen.getByText("Liberação das guias não auditadas concluída parcialmente, com falhas"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/1 análises concluídas · 1 análises com falha · 1 falhas em guias/),
    ).toBeInTheDocument();
    expect(screen.getByText("Análise 5891:")).toBeInTheDocument();
    expect(screen.getByText(/1\/2 guias concluídas/)).toBeInTheDocument();
    expect(
      screen.getByText(
        "Uma ou mais guias não puderam ser processadas; o grupo não foi finalizado.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Guia 482: Falha simulada na autorização da guia."),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Dispensar Liberação das guias não auditadas" }),
    );
    expect(useSecondConsultationBatch.mock.results[0].value.dismissJob).toHaveBeenCalledWith(
      "batch-1",
    );
  });

  it("pede prévia e só inicia o lote após confirmar a quantidade", async () => {
    const previewBatch = vi.fn().mockResolvedValue({
      pendingGuideCount: 3,
      pendingAnalysisCount: 2,
      excludedAnalysisCount: 1,
    });
    const startBatch = vi.fn().mockResolvedValue({ batchId: "batch-2" });
    useSecondConsultationBatch.mockReturnValue({
      jobs: [],
      isPreviewing: false,
      isStarting: false,
      error: "",
      previewBatch,
      startBatch,
      dismissJob: vi.fn(),
    });
    render(<SecondConsultationBatchProgress searchId="search-2" guideCounts={{ selected: 1 }} />);

    fireEvent.click(screen.getByRole("button", { name: "Glosar não auditadas" }));
    await waitFor(() =>
      expect(previewBatch).toHaveBeenCalledWith({
        searchId: "search-2",
        label: "Glosar não auditadas",
        scope: "selected",
        decision: "glosar",
      }),
    );
    expect(screen.getByRole("dialog", { name: "Confirmar decisão em lote" })).toHaveTextContent(
      "3 guias pendentes em 2 análises",
    );
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "1 análise não será processada porque já foi finalizada ou não está disponível para este auditor.",
    );

    fireEvent.click(screen.getByRole("button", { name: "Confirmar glosa (3 guias)" }));
    await waitFor(() =>
      expect(startBatch).toHaveBeenCalledWith({
        searchId: "search-2",
        label: "Glosar não auditadas",
        scope: "selected",
        decision: "glosar",
        expectedPendingGuideCount: 3,
      }),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("informa quando a prévia não encontra guias pendentes", async () => {
    useSecondConsultationBatch.mockReturnValue({
      jobs: [],
      isPreviewing: false,
      isStarting: false,
      error: "",
      previewBatch: vi.fn().mockResolvedValue({
        pendingGuideCount: 0,
        pendingAnalysisCount: 0,
        excludedAnalysisCount: 0,
      }),
      startBatch: vi.fn(),
      dismissJob: vi.fn(),
    });
    render(<SecondConsultationBatchProgress searchId="search-3" guideCounts={{ selected: 1 }} />);

    fireEvent.click(screen.getByRole("button", { name: "Liberar não auditadas" }));
    expect(
      await screen.findByText(
        "Nenhuma guia pendente foi encontrada para esta ação. Nenhum item será alterado.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirmar liberação (0 guias)" })).toBeDisabled();
  });
});
