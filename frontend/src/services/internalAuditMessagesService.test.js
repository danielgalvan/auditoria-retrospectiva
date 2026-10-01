import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  cancelInternalAuditMessage,
  confirmInternalAuditMessageRead,
  createInternalAuditMessage,
  getInternalAuditMessages,
  getInternalAuditMessageRecipients,
  replaceInternalAuditMessage,
} from "./internalAuditMessagesService";

describe("internalAuditMessagesService", () => {
  beforeEach(() => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve([]) }),
    );
  });

  it("consulta mensagens somente pela análise", async () => {
    await expect(getInternalAuditMessages(9741)).resolves.toEqual([]);
    expect(fetch.mock.calls[0][0]).toContain(
      "/analyses/9741/internal-messages?connection=OPS_Projetos",
    );
    expect(fetch.mock.calls[0][0]).not.toContain("nr_seq_conta");
    expect(fetch.mock.calls[0][1]).toEqual({ credentials: "include" });
  });

  it("cria mensagem como rascunho", async () => {
    await createInternalAuditMessage(9741, "Mensagem interna");
    expect(fetch.mock.calls[0][1]).toMatchObject({ method: "POST", credentials: "include" });
    expect(fetch.mock.calls[0][1].body).toBe('{"message":"Mensagem interna"}');
  });

  it("cancela uma mensagem liberada na análise", async () => {
    await cancelInternalAuditMessage(9741, 81);
    expect(fetch.mock.calls[0][0]).toContain(
      "/analyses/9741/internal-messages/81/cancel?connection=OPS_Projetos",
    );
    expect(fetch.mock.calls[0][1]).toMatchObject({
      method: "POST",
      credentials: "include",
    });
  });

  it("substitui uma mensagem liberada por uma versão que ainda será rascunho", async () => {
    await replaceInternalAuditMessage(9741, 81, "Texto corrigido");
    expect(fetch.mock.calls[0][0]).toContain(
      "/analyses/9741/internal-messages/81/replace?connection=OPS_Projetos",
    );
    expect(fetch.mock.calls[0][1]).toMatchObject({ method: "POST" });
    expect(fetch.mock.calls[0][1].body).toBe('{"message":"Texto corrigido"}');
  });

  it("confirma a leitura individual de uma mensagem", async () => {
    await confirmInternalAuditMessageRead(9741, 81);
    expect(fetch.mock.calls[0][0]).toContain(
      "/analyses/9741/internal-messages/81/read?connection=OPS_Projetos",
    );
    expect(fetch.mock.calls[0][1]).toMatchObject({
      method: "POST",
      credentials: "include",
    });
  });

  it("consulta destinatários e respectivas confirmações de leitura", async () => {
    await getInternalAuditMessageRecipients(9741, 81);
    expect(fetch.mock.calls[0][0]).toContain(
      "/analyses/9741/internal-messages/81/recipients?connection=OPS_Projetos",
    );
    expect(fetch.mock.calls[0][1]).toEqual({ credentials: "include" });
  });
});
