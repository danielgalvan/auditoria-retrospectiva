import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { API_URL } from "./apiConfig";
import {
  getInterchangeDoctorCatalog,
  setInterchangeDoctorActive,
} from "./interchangeDoctorsService";

function response(data = {}) {
  return { ok: true, json: vi.fn().mockResolvedValue(data) };
}

beforeEach(() => {
  globalThis.applicationState.set("connection", "OPS_Projetos");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response()));
});

afterEach(() => {
  globalThis.applicationState.clear();
  vi.unstubAllGlobals();
});

describe("interchangeDoctorsService", () => {
  it("carrega o catálogo com a conexão e as credenciais da sessão", async () => {
    const catalog = [{ code: "370", name: "Médico" }];
    fetch.mockResolvedValueOnce(response(catalog));

    await expect(getInterchangeDoctorCatalog()).resolves.toEqual(catalog);
    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/interchange-doctors?connection=OPS_Projetos`,
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("envia a nova situação por PUT", async () => {
    await setInterchangeDoctorActive("370", true);

    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/interchange-doctors/370?connection=OPS_Projetos`,
      expect.objectContaining({
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: true }),
      }),
    );
  });

  it("propaga o detalhe da API e usa mensagem padrão sem detalhe", async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      json: vi.fn().mockResolvedValue({ detail: "Médico não encontrado." }),
    });
    await expect(setInterchangeDoctorActive("999", false)).rejects.toThrow(
      "Médico não encontrado.",
    );

    fetch.mockResolvedValueOnce({ ok: false, json: vi.fn().mockRejectedValue(new Error("JSON")) });
    await expect(getInterchangeDoctorCatalog()).rejects.toThrow(
      "Não foi possível concluir a operação.",
    );
  });

  it("não envia requisição sem conexão autenticada", async () => {
    globalThis.applicationState.clear();

    expect(() => getInterchangeDoctorCatalog()).toThrow("Nenhuma conexão selecionada");
    expect(() => setInterchangeDoctorActive("370", true)).toThrow("Nenhuma conexão selecionada");
    expect(fetch).not.toHaveBeenCalled();
  });
});
