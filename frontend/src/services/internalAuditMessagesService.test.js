import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createInternalAuditMessage,
  getInternalAuditMessages,
} from "./internalAuditMessagesService";

describe("internalAuditMessagesService", () => {
  beforeEach(() => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve([]) }),
    );
  });

  it("consulta mensagens pela análise e conta selecionadas", async () => {
    await expect(getInternalAuditMessages(9741, 12530)).resolves.toEqual([]);
    expect(fetch.mock.calls[0][0]).toContain("/audits/9741/internal-messages?nr_seq_conta=12530");
    expect(fetch.mock.calls[0][1]).toEqual({ credentials: "include" });
  });

  it("cria mensagem como rascunho", async () => {
    await createInternalAuditMessage(9741, 12530, "Mensagem interna");
    expect(fetch.mock.calls[0][1]).toMatchObject({ method: "POST", credentials: "include" });
    expect(fetch.mock.calls[0][1].body).toBe('{"message":"Mensagem interna"}');
  });
});
