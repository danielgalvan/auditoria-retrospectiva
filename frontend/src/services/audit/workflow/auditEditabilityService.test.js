// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { API_URL } from "../../common/apiConfig";
import {
  clearStartAnalysisDecision,
  finalizeAuditAnalysis,
  forwardAuditToAnotherGroup,
  getAuditEditability,
  releaseAuditAssumption,
  saveStartAnalysisDecision,
  undoFinalizeAuditAnalysis,
} from "./auditEditabilityService";

function successfulResponse(data = {}) {
  return { ok: true, json: vi.fn().mockResolvedValue(data) };
}

function failedResponse(detail) {
  return {
    ok: false,
    json: vi.fn().mockResolvedValue(detail ? { detail } : {}),
  };
}

function invalidJsonResponse() {
  return { ok: false, json: vi.fn().mockRejectedValue(new Error("Resposta inválida")) };
}

beforeEach(() => {
  globalThis.applicationState.set("connection", "OPS_Projetos");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(successfulResponse()));
});

afterEach(() => {
  globalThis.applicationState.clear();
  vi.unstubAllGlobals();
});

describe("auditEditabilityService", () => {
  it("consulta a editabilidade usando a conexão da sessão", async () => {
    const result = { isReadOnly: true };
    fetch.mockResolvedValueOnce(successfulResponse(result));

    await expect(getAuditEditability(9741)).resolves.toEqual(result);
    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/audits/9741/editability?connection=OPS_Projetos`,
      { credentials: "include" },
    );
  });

  it("registra e limpa a decisão de início com POST e DELETE", async () => {
    const decision = { started: true };
    fetch.mockResolvedValueOnce(successfulResponse(decision));
    fetch.mockResolvedValueOnce(successfulResponse());

    await expect(saveStartAnalysisDecision(9741, "S")).resolves.toEqual(decision);
    await expect(clearStartAnalysisDecision(9741)).resolves.toBeUndefined();

    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `${API_URL}/audits/9741/start-analysis-decision?connection=OPS_Projetos&decision=S`,
      { method: "POST", credentials: "include" },
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      `${API_URL}/audits/9741/start-analysis-decision?connection=OPS_Projetos`,
      { method: "DELETE", credentials: "include" },
    );
  });

  it("libera a assunção e propaga o detalhe ou a mensagem alternativa do erro", async () => {
    const result = { released: true };
    fetch.mockResolvedValueOnce(successfulResponse(result));

    await expect(releaseAuditAssumption(9741)).resolves.toEqual(result);
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `${API_URL}/audits/9741/assumption?connection=OPS_Projetos`,
      { method: "DELETE", credentials: "include" },
    );

    fetch.mockResolvedValueOnce(failedResponse("Auditoria não está assumida pelo usuário."));
    await expect(releaseAuditAssumption(9741)).rejects.toThrow(
      "Auditoria não está assumida pelo usuário.",
    );

    fetch.mockResolvedValueOnce(invalidJsonResponse());
    await expect(releaseAuditAssumption(9741)).rejects.toThrow(
      "Não foi possível desvincular-se da auditoria.",
    );
  });

  it.each([
    [
      "finaliza",
      finalizeAuditAnalysis,
      "finalize-analysis",
      "Não foi possível finalizar a análise.",
    ],
    [
      "desfaz a finalização",
      undoFinalizeAuditAnalysis,
      "undo-finalize-analysis",
      "Não foi possível desfazer a finalização.",
    ],
  ])("%s chama o endpoint esperado", async (_action, request, path, fallback) => {
    const result = { completed: true };
    fetch.mockResolvedValueOnce(successfulResponse(result));

    await expect(request(9741)).resolves.toEqual(result);
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `${API_URL}/audits/9741/${path}?connection=OPS_Projetos`,
      { method: "POST", credentials: "include" },
    );

    fetch.mockResolvedValueOnce(failedResponse("Transição não permitida."));
    await expect(request(9741)).rejects.toThrow("Transição não permitida.");

    fetch.mockResolvedValueOnce(invalidJsonResponse());
    await expect(request(9741)).rejects.toThrow(fallback);
  });

  it("encaminha a auditoria com grupo e observação e trata falhas HTTP", async () => {
    const result = { forwarded: true };
    fetch.mockResolvedValueOnce(successfulResponse(result));

    await expect(forwardAuditToAnotherGroup(9741, 21, "Revisar caso")).resolves.toEqual(result);
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `${API_URL}/audits/9741/forwarding?connection=OPS_Projetos&destination_group=21`,
      {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ observation: "Revisar caso" }),
      },
    );

    fetch.mockResolvedValueOnce(failedResponse("Grupo de destino inválido."));
    await expect(forwardAuditToAnotherGroup(9741, 21, "Revisar caso")).rejects.toThrow(
      "Grupo de destino inválido.",
    );

    fetch.mockResolvedValueOnce(invalidJsonResponse());
    await expect(forwardAuditToAnotherGroup(9741, 21, "Revisar caso")).rejects.toThrow(
      "Não foi possível encaminhar a auditoria.",
    );
  });

  it.each([
    ["consultar", () => getAuditEditability(9741)],
    ["registrar início", () => saveStartAnalysisDecision(9741, "S")],
    ["limpar início", () => clearStartAnalysisDecision(9741)],
    ["liberar assunção", () => releaseAuditAssumption(9741)],
    ["finalizar", () => finalizeAuditAnalysis(9741)],
    ["desfazer finalização", () => undoFinalizeAuditAnalysis(9741)],
    ["encaminhar", () => forwardAuditToAnotherGroup(9741, 21, "Revisar caso")],
  ])("não tenta %s sem conexão selecionada", async (_action, request) => {
    globalThis.applicationState.delete("connection");

    await expect(request()).rejects.toThrow("Nenhuma conexão selecionada");
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    [
      "consulta",
      () => getAuditEditability(9741),
      "Não foi possível verificar o status da auditoria.",
    ],
    [
      "gravação do início",
      () => saveStartAnalysisDecision(9741, "S"),
      "Não foi possível registrar o início da análise.",
    ],
    [
      "limpeza do início",
      () => clearStartAnalysisDecision(9741),
      "Não foi possível preparar o início da análise.",
    ],
  ])("apresenta o erro esperado quando falha a %s", async (_action, request, message) => {
    fetch.mockResolvedValueOnce(failedResponse(""));

    await expect(request()).rejects.toThrow(message);
  });
});
