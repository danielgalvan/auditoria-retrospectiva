// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  addAuditAttachment,
  deleteAuditAttachment,
  getAccountAttachmentContent,
  getAccountAttachmentContentUrl,
  getAccountAttachmentDownloadUrl,
  getAccountAttachments,
  getAuditAttachmentContent,
  getAuditAttachmentContentUrl,
  getAuditAttachmentDownloadUrl,
  getAuditAttachments,
} from "./auditAttachmentsService";

afterEach(() => {
  globalThis.applicationState.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function jsonResponse(body, ok = true) {
  return {
    ok,
    json: vi.fn().mockResolvedValue(body),
    blob: vi.fn().mockResolvedValue(new Blob(["preview"])),
  };
}

describe("auditAttachmentsService", () => {
  it("builds attachment content and download URLs from the current connection", () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    expect(getAuditAttachmentContentUrl(9885, 44)).toContain(
      "/audits/9885/attachments/44/content?",
    );
    expect(getAuditAttachmentContentUrl(9885, 44)).toContain("connection=OPS_Projetos");
    expect(getAuditAttachmentDownloadUrl(9885, 44)).toContain(
      "/audits/9885/attachments/44/download?",
    );
    expect(getAccountAttachmentContentUrl(9885, 45)).toContain(
      "/audits/9885/account-attachments/45/content?",
    );
    expect(getAccountAttachmentDownloadUrl(9885, 45)).toContain(
      "/audits/9885/account-attachments/45/download?",
    );
  });

  it("requires a selected connection before making attachment requests", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(() => getAuditAttachments(9885)).toThrow("Nenhuma conexão selecionada");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("loads attachments and preview bytes with credentials", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse([{ sequence: 44 }]));
    vi.stubGlobal("fetch", fetchMock);

    expect(await getAuditAttachments(9885)).toEqual([{ sequence: 44 }]);
    const previewResponse = jsonResponse({});
    previewResponse.blob.mockResolvedValueOnce(new Blob(["preview"]));
    fetchMock.mockResolvedValueOnce(previewResponse);
    expect(await getAuditAttachmentContent(9885, 44)).toBeInstanceOf(Blob);
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("connection=OPS_Projetos"), {
      credentials: "include",
    });
  });

  it("loads account attachments and preview bytes through the account endpoints", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse([{ sequence: 45, accountNumber: 13470 }]))
      .mockResolvedValueOnce(jsonResponse({}));

    expect(await getAccountAttachments(9885)).toEqual([{ sequence: 45, accountNumber: 13470 }]);
    expect(await getAccountAttachmentContent(9885, 45)).toBeInstanceOf(Blob);
    expect(fetchMock.mock.calls[0][0]).toContain("/audits/9885/account-attachments?");
    expect(fetchMock.mock.calls[1][0]).toContain("/audits/9885/account-attachments/45/content?");
    expect(fetchMock.mock.calls.map(([, options]) => options.credentials)).toEqual([
      "include",
      "include",
    ]);
  });

  it("uses account-specific fallback messages when account requests fail", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({ ok: false, json: vi.fn().mockRejectedValue(new Error("invalid")) })
      .mockResolvedValueOnce({ ok: false, json: vi.fn().mockRejectedValue(new Error("invalid")) });

    await expect(getAccountAttachments(9885)).rejects.toThrow(
      "Não foi possível consultar os anexos das contas",
    );
    await expect(getAccountAttachmentContent(9885, 45)).rejects.toThrow(
      "Não foi possível visualizar o anexo da conta",
    );
  });

  it("uploads a single file and deletes an attachment", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const file = new File(["image"], "image.png", { type: "image/png" });
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ sequence: 51 }))
      .mockResolvedValueOnce(jsonResponse({ deleted: true }));

    expect(await addAuditAttachment(9885, file)).toEqual({ sequence: 51 });
    const [uploadUrl, uploadOptions] = fetchMock.mock.calls[0];
    expect(uploadUrl).toContain("/audits/9885/attachments?");
    expect(uploadOptions.method).toBe("POST");
    expect(uploadOptions.body.get("file")).toBe(file);
    expect(await deleteAuditAttachment(9885, 44)).toEqual({ deleted: true });
    expect(fetchMock.mock.calls[1][1].method).toBe("DELETE");
  });

  it("uses server messages and falls back when an error body cannot be read", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ detail: "Falha no servidor" }, false))
      .mockResolvedValueOnce({ ok: false, json: vi.fn().mockRejectedValue(new Error("invalid")) });

    await expect(getAuditAttachments(9885)).rejects.toThrow("Falha no servidor");
    await expect(getAuditAttachmentContent(9885, 44)).rejects.toThrow(
      "Não foi possível visualizar o anexo",
    );
  });
});
