// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  downloadOccurrenceProtocolAttachment,
  getAuditOccurrenceProtocols,
  getOccurrenceProtocolAttachmentContent,
  getOccurrenceProtocolDuplicates,
} from "./occurrenceProtocolsService";
import { API_URL } from "../common/apiConfig";

describe("occurrenceProtocolsService", () => {
  afterEach(() => {
    globalThis.applicationState.clear();
    vi.restoreAllMocks();
  });

  it("consulta protocolos e duplicidades com a conexão ativa e cache desativado", async () => {
    globalThis.applicationState.set("connection", "OPS Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ items: [] }),
    });

    await getAuditOccurrenceProtocols();
    await getOccurrenceProtocolDuplicates(93);

    expect(fetchMock.mock.calls[0][0]).toBe(
      `${API_URL}/audits/occurrence-protocol-items?connection=OPS+Projetos`,
    );
    expect(fetchMock.mock.calls[1][0]).toBe(
      `${API_URL}/audits/occurrence-protocol-items/93/duplicates?connection=OPS+Projetos`,
    );
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      credentials: "include",
      cache: "no-store",
    });
  });

  it("retorna o conteúdo dos anexos como Blob", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const blob = new Blob(["anexo"]);
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      blob: async () => blob,
    });

    await expect(getOccurrenceProtocolAttachmentContent(93, 10)).resolves.toBe(blob);
    await expect(downloadOccurrenceProtocolAttachment(93, 10)).resolves.toBe(blob);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `${API_URL}/audits/occurrence-protocol-items/93/attachments/10/content?connection=OPS_Projetos`,
      `${API_URL}/audits/occurrence-protocol-items/93/attachments/10/download?connection=OPS_Projetos`,
    ]);
  });

  it("preserva status e mensagem de falha e usa o texto padrão sem JSON", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ detail: "Protocolo inexistente." }),
    });
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error("corpo inválido");
      },
    });

    await expect(getAuditOccurrenceProtocols()).rejects.toMatchObject({
      message: "Protocolo inexistente.",
      status: 404,
    });
    await expect(getOccurrenceProtocolAttachmentContent(93, 10)).rejects.toMatchObject({
      message: "Não foi possível visualizar o anexo.",
      status: 500,
    });
  });
});
