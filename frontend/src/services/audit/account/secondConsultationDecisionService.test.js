import { beforeEach, expect, it, vi } from "vitest";

import {
  getSecondConsultationDecision,
  saveSecondConsultationDecision,
} from "./secondConsultationDecisionService";

const mocks = vi.hoisted(() => ({
  getSessionConnection: vi.fn(() => "OPS"),
  jsonRequestOptions: vi.fn((method, body) => ({ method, body })),
  requestJson: vi.fn(),
}));

vi.mock("../../common/apiConfig", () => ({
  API_URL: "http://localhost:5174",
  getSessionConnection: mocks.getSessionConnection,
}));

vi.mock("../../common/apiRequest.js", () => ({
  jsonRequestOptions: mocks.jsonRequestOptions,
  requestJson: mocks.requestJson,
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSessionConnection.mockReturnValue("OPS");
  mocks.requestJson.mockResolvedValue({ decision: "sem_acao" });
});

it("consulta a decisão com a conexão e a guia na query", async () => {
  const result = await getSecondConsultationDecision(5848, 443);

  expect(result).toEqual({ decision: "sem_acao" });
  expect(mocks.requestJson).toHaveBeenCalledWith(
    "http://localhost:5174/audits/5848/second-consultation/decision?connection=OPS&nr_seq_guia=443",
    undefined,
    "Erro ao carregar a decisão da ficha de Segunda Consulta",
  );
});

it("salva decisão e complemento pelo endpoint da guia", async () => {
  await saveSecondConsultationDecision(5848, 443, "glosar", "Revisar o atendimento");

  expect(mocks.jsonRequestOptions).toHaveBeenCalledWith("PUT", {
    nr_seq_guia: 443,
    decision: "glosar",
    complement: "Revisar o atendimento",
  });
  expect(mocks.requestJson).toHaveBeenCalledWith(
    "http://localhost:5174/audits/5848/second-consultation/decision?connection=OPS&nr_seq_guia=443",
    {
      method: "PUT",
      body: {
        nr_seq_guia: 443,
        decision: "glosar",
        complement: "Revisar o atendimento",
      },
    },
    "Erro ao salvar a decisão da ficha de Segunda Consulta",
  );
});
