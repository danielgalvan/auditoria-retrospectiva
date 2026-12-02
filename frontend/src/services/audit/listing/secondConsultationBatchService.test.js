import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  getSecondConsultationBatch,
  previewSecondConsultationBatch,
  startSecondConsultationBatch,
} from "./secondConsultationBatchService";
import { getSessionConnection } from "../../common/apiConfig";
import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";

vi.mock("../../common/apiConfig", () => ({
  API_URL: "http://localhost:5174",
  getSessionConnection: vi.fn(),
}));

vi.mock("../../common/apiRequest.js", () => ({
  jsonRequestOptions: vi.fn((method, payload) => ({ method, payload })),
  requestJson: vi.fn(),
}));

describe("secondConsultationBatchService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getSessionConnection.mockReturnValue("OPS");
    requestJson.mockResolvedValue({ accepted: true });
  });

  it("envia a prévia sem alterar a quantidade confirmada", async () => {
    await previewSecondConsultationBatch({
      searchId: "search-1",
      scope: "selected",
      decision: "liberar",
    });

    expect(jsonRequestOptions).toHaveBeenCalledWith("POST", {
      search_id: "search-1",
      scope: "selected",
      decision: "liberar",
    });
    expect(requestJson).toHaveBeenCalledWith(
      "http://localhost:5174/audits/second-consultation/batch/preview?connection=OPS",
      { method: "POST", payload: expect.any(Object) },
      "Não foi possível calcular as guias pendentes da Segunda Consulta.",
    );
  });

  it("envia para execução a quantidade confirmada na prévia", async () => {
    await startSecondConsultationBatch({
      searchId: "search-2",
      scope: "unselected",
      decision: "glosar",
      expectedPendingGuideCount: 4,
    });

    expect(jsonRequestOptions).toHaveBeenCalledWith("POST", {
      search_id: "search-2",
      scope: "unselected",
      decision: "glosar",
      expected_pending_guide_count: 4,
    });
    expect(requestJson).toHaveBeenCalledWith(
      "http://localhost:5174/audits/second-consultation/batch?connection=OPS",
      { method: "POST", payload: expect.any(Object) },
      "Não foi possível iniciar o lote da Segunda Consulta.",
    );
  });

  it("consulta o andamento com o identificador codificado", async () => {
    await getSecondConsultationBatch("batch/id ?");

    expect(requestJson).toHaveBeenCalledWith(
      "http://localhost:5174/audits/second-consultation/batch/batch%2Fid%20%3F?connection=OPS",
      {},
      "Não foi possível consultar o progresso do lote da Segunda Consulta.",
    );
  });
});
