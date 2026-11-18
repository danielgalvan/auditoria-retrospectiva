// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  cancelInternalAuditMessage,
  confirmInternalAuditMessageRead,
  createInternalAuditMessage,
  getInternalAuditMessageNotificationCounts,
  getInternalAuditMessageGroups,
  getInternalAuditMessages,
  getInternalAuditMessageRecipients,
  getInternalAuditMessageUsers,
  releaseInternalAuditMessage,
  replaceInternalAuditMessage,
} from "./internalAuditMessagesService";

describe("internalAuditMessagesService", () => {
  beforeEach(() => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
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

  it("consulta pendências da análise sem depender de conta selecionada", async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ pendingCount: 2, receivedCount: 4 }),
    });

    await expect(getInternalAuditMessageNotificationCounts(9741)).resolves.toEqual({
      pendingCount: 2,
      receivedCount: 4,
    });
    expect(fetch.mock.calls[0][0]).toContain(
      "/analyses/9741/internal-messages/pending-count?connection=OPS_Projetos",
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

  it("consulta grupos elegíveis da análise", async () => {
    await getInternalAuditMessageGroups(9741);
    expect(fetch.mock.calls[0][0]).toContain(
      "/analyses/9741/internal-messages/recipient-groups?connection=OPS_Projetos",
    );
    expect(fetch.mock.calls[0][1]).toEqual({ credentials: "include" });
  });

  it("consulta usuários elegíveis dos grupos vinculados à análise", async () => {
    await getInternalAuditMessageUsers(9741);
    expect(fetch.mock.calls[0][0]).toContain(
      "/analyses/9741/internal-messages/recipient-users?connection=OPS_Projetos",
    );
    expect(fetch.mock.calls[0][1]).toEqual({ credentials: "include" });
  });

  it("libera a mensagem somente para os usuários do grupo selecionado", async () => {
    await releaseInternalAuditMessage(9741, 81, {
      recipientType: "group",
      groupId: 61,
    });

    expect(fetch.mock.calls[0][0]).toContain(
      "/analyses/9741/internal-messages/81/release?connection=OPS_Projetos",
    );
    expect(fetch.mock.calls[0][1]).toMatchObject({
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    });
    expect(fetch.mock.calls[0][1].body).toBe(
      '{"recipient_type":"group","group_id":61,"username":null}',
    );
  });

  it("libera a mensagem somente para o usuário selecionado", async () => {
    await releaseInternalAuditMessage(9741, 81, {
      recipientType: "user",
      username: "T2222",
    });

    expect(fetch.mock.calls[0][1].body).toBe(
      '{"recipient_type":"user","group_id":null,"username":"T2222"}',
    );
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
