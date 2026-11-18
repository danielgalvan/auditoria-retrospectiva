// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { API_URL } from "../../common/apiConfig";
import {
  createAuditObservation,
  deleteAuditObservation,
  getAuditObservations,
  updateAuditObservation,
} from "./auditObservationsService";

function successfulResponse(data = {}) {
  return { ok: true, json: vi.fn().mockResolvedValue(data) };
}

function failedResponse(detail) {
  return {
    ok: false,
    json: detail
      ? vi.fn().mockResolvedValue({ detail })
      : vi.fn().mockRejectedValue(new Error("Resposta inválida")),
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

describe("auditObservationsService", () => {
  it("consulta observações pelo número da auditoria e conexão ativa, sem conta", async () => {
    const observations = [{ sequence: 88, observation: "Atenção" }];
    fetch.mockResolvedValueOnce(successfulResponse(observations));

    await expect(getAuditObservations(9741)).resolves.toEqual(observations);
    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/audits/9741/observations?connection=OPS_Projetos`,
      { credentials: "include" },
    );
  });

  it("envia criação, alteração e exclusão com método, sequência e payload corretos", async () => {
    fetch
      .mockResolvedValueOnce(successfulResponse({ sequence: 89 }))
      .mockResolvedValueOnce(successfulResponse({ sequence: 88 }))
      .mockResolvedValueOnce(successfulResponse({ deleted: true }));

    await createAuditObservation(9741, 12530, "account", "Nova observação");
    await updateAuditObservation(9741, 12530, "account", 88, "Texto corrigido");
    await deleteAuditObservation(9741, 12530, "account", 88);

    const query = "connection=OPS_Projetos&nr_seq_conta=12530";
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `${API_URL}/audits/9741/observations/account?${query}`,
      {
        credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ observation: "Nova observação" }),
      },
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      `${API_URL}/audits/9741/observations/account/88?${query}`,
      {
        credentials: "include",
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ observation: "Texto corrigido" }),
      },
    );
    expect(fetch).toHaveBeenNthCalledWith(
      3,
      `${API_URL}/audits/9741/observations/account/88?${query}`,
      { credentials: "include", method: "DELETE" },
    );
  });

  it("usa a mensagem padrão quando falha a consulta", async () => {
    fetch.mockResolvedValueOnce({ ok: false, json: async () => ({}) });

    await expect(getAuditObservations(9741)).rejects.toThrow(
      "Não foi possível carregar as observações.",
    );
  });

  it.each([
    ["criação", () => createAuditObservation(9741, 12530, "account", "Observação")],
    ["alteração", () => updateAuditObservation(9741, 12530, "account", 88, "Observação")],
    ["exclusão", () => deleteAuditObservation(9741, 12530, "account", 88)],
  ])("propaga o erro HTTP ou usa fallback na %s de observação", async (_action, request) => {
    fetch.mockResolvedValueOnce(failedResponse("Operação não permitida."));
    await expect(request()).rejects.toThrow("Operação não permitida.");

    fetch.mockResolvedValueOnce(failedResponse(""));
    await expect(request()).rejects.toThrow("Não foi possível concluir a operação.");

    fetch.mockResolvedValueOnce(invalidJsonResponse());
    await expect(request()).rejects.toThrow("Não foi possível concluir a operação.");
  });

  it("não consulta a API sem conexão selecionada", async () => {
    globalThis.applicationState.delete("connection");

    await expect(getAuditObservations(9741)).rejects.toThrow("Nenhuma conexão selecionada");
    await expect(createAuditObservation(9741, 12530, "account", "Observação")).rejects.toThrow(
      "Nenhuma conexão selecionada",
    );
    expect(fetch).not.toHaveBeenCalled();
  });
});
