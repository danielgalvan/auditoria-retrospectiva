import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { API_URL } from "../../common/apiConfig";
import {
  getOccurrenceAttachmentContent,
  getOccurrenceAttachmentContentUrl,
  getOccurrenceAttachmentDownloadUrl,
  getOccurrenceAttachments,
} from "./occurrenceAttachmentsService";

function response(data = {}) {
  return { ok: true, json: vi.fn().mockResolvedValue(data) };
}

beforeEach(() => {
  globalThis.applicationState.set("connection", "OPS_Projetos");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response([])));
});

afterEach(() => {
  globalThis.applicationState.clear();
  vi.unstubAllGlobals();
});

describe("occurrenceAttachmentsService", () => {
  it("consulta os anexos da ocorrência sem reutilizar cache", async () => {
    const attachments = [{ sequence: 51, fileName: "protocolo.pdf" }];
    fetch.mockResolvedValueOnce(response(attachments));

    await expect(getOccurrenceAttachments(119)).resolves.toEqual(attachments);
    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/occurrence-catalogs/119/attachments?connection=OPS_Projetos`,
      expect.objectContaining({ credentials: "include", cache: "no-store" }),
    );
  });

  it("monta links do endpoint de conteúdo e download da ocorrência", () => {
    expect(getOccurrenceAttachmentContentUrl(119, 51)).toBe(
      `${API_URL}/occurrence-catalogs/119/attachments/51/content?connection=OPS_Projetos`,
    );
    expect(getOccurrenceAttachmentDownloadUrl(119, 51)).toBe(
      `${API_URL}/occurrence-catalogs/119/attachments/51/download?connection=OPS_Projetos`,
    );
  });

  it("obtém o conteúdo do anexo para a prévia inline", async () => {
    const blob = new Blob(["arquivo"], { type: "application/pdf" });
    fetch.mockResolvedValueOnce({ ok: true, blob: vi.fn().mockResolvedValue(blob) });

    await expect(getOccurrenceAttachmentContent(119, 51)).resolves.toBe(blob);
    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/occurrence-catalogs/119/attachments/51/content?connection=OPS_Projetos`,
      expect.objectContaining({ credentials: "include", cache: "no-store" }),
    );
  });

  it("rejeita respostas de erro do backend com a mensagem retornada", async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      status: 422,
      json: vi.fn().mockResolvedValue({ detail: "Acesso negado" }),
    });

    await expect(getOccurrenceAttachments(119)).rejects.toThrow("Acesso negado");
  });

  it("usa uma mensagem genérica quando uma resposta de erro não inclui detalhe", async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: vi.fn().mockResolvedValue({}),
    });

    await expect(getOccurrenceAttachments(119)).rejects.toThrow(
      "Não foi possível concluir a operação.",
    );
  });
});
