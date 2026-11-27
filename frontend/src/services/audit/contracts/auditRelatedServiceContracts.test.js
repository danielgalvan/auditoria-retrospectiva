// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getAuditMessageAuditorTypes } from "../../messages/audit/auditMessageAuditorTypesService";
import { getAuditMessageCouncilUfs } from "../../messages/audit/auditMessageCouncilUfsService";
import { getAuditMessageLogs } from "../../messages/audit/auditMessageLogsService";
import { createAuditMessageReceivedResponse } from "../../messages/audit/auditMessageReceivedResponseService";
import {
  createAuditMessageSend,
  deleteAuditMessageSend,
  sendAuditMessage,
  updateAuditMessageSend,
} from "../../messages/audit/auditMessageSendService";
import { getBeneficiaryData } from "../account/beneficiaryDataService";
import { getBillingBatchData } from "../account/billingBatchDataService";
import { getInterchangeProcedureOrigins } from "../../interchange/catalogs/interchangeProcedureOriginsService";
import { searchInterchangeProcedures } from "../../interchange/catalogs/interchangeProceduresService";
import { getScreenCode, recordScreenOpened } from "../../observability/accessEventsService";

const successfulServices = [
  [
    "tipos de auditor de mensagem",
    getAuditMessageAuditorTypes,
    "/audits/message-auditor-types",
    "Erro ao buscar tipos de auditor",
  ],
  [
    "UFs de conselho",
    getAuditMessageCouncilUfs,
    "/audits/message-council-ufs",
    "Erro ao buscar UFs de conselho",
  ],
  [
    "logs de mensagem",
    () => getAuditMessageLogs(9885, 42),
    "/audits/9885/messages/sent/42/logs",
    "Não foi possível carregar os logs do envio.",
  ],
  [
    "resposta recebida",
    () => createAuditMessageReceivedResponse(9885, 42),
    "/audits/9885/messages/received/42/response",
    "Não foi possível criar a resposta da mensagem.",
  ],
  [
    "exclusão de envio",
    () => deleteAuditMessageSend(9885, 42),
    "/audits/9885/messages/sent/42",
    "Erro ao excluir mensagem de envio",
  ],
  [
    "edição de envio",
    () => updateAuditMessageSend(9885, 42, { text: "ajuste" }),
    "/audits/9885/messages/sent/42",
    "Erro ao atualizar mensagem de envio",
  ],
  [
    "criação de envio",
    () => createAuditMessageSend(9885, { text: "novo" }),
    "/audits/9885/messages/sent",
    "Erro ao incluir mensagem de envio",
  ],
  [
    "envio de mensagem",
    () => sendAuditMessage(9885, 42),
    "/audits/9885/messages/sent/42/send",
    "Erro ao enviar mensagem",
  ],
  [
    "dados de lote",
    () => getBillingBatchData(9885, 4344),
    "/audits/9885/billing-batch-data",
    "Erro ao buscar dados do lote de faturamento",
  ],
  [
    "origens de procedimento",
    getInterchangeProcedureOrigins,
    "/audits/interchange-procedure-origins",
    "Erro ao buscar origens de procedimento",
  ],
];

beforeEach(() => {
  globalThis.applicationState.set("connection", "OPS & Projetos");
});

afterEach(() => {
  globalThis.applicationState.clear();
  vi.restoreAllMocks();
});

describe("contratos dos serviços de auditoria, mensagens e intercâmbio", () => {
  it.each(successfulServices)(
    "consulta %s e envia credenciais de sessão",
    async (_name, service, path) => {
      const payload = { ok: true };
      const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue(payload),
      });

      await expect(service()).resolves.toEqual(payload);

      const [url, options] = fetchMock.mock.calls[0];
      expect(url).toContain(path);
      expect(new URL(url).searchParams.get("connection")).toBe("OPS & Projetos");
      expect(options.credentials).toBe("include");
    },
  );

  it.each(successfulServices)(
    "propaga erro de resposta ao consultar %s",
    async (_name, service, _path, errorMessage) => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({}),
      });

      await expect(service()).rejects.toThrow(errorMessage);
    },
  );

  it("envia método e corpo JSON ao criar ou atualizar mensagem", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({}),
    });

    await updateAuditMessageSend(9885, 42, { text: "ajuste" });
    await createAuditMessageSend(9885, { text: "novo" });

    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "ajuste" }),
    });
    expect(fetchMock.mock.calls[1][1]).toMatchObject({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "novo" }),
    });
  });

  it("propaga erro tipado do beneficiário e encaminha o AbortSignal", async () => {
    const controller = new AbortController();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      status: 404,
      ok: false,
      json: async () => ({}),
    });

    await expect(
      getBeneficiaryData(9885, 4344, { signal: controller.signal }),
    ).rejects.toMatchObject({
      code: "BENEFICIARY_NOT_FOUND",
      message: "Beneficiário não encontrado na visão do Tasy",
    });
    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal);
    expect(fetchMock.mock.calls[0][1].headers).toMatchObject({
      "X-Client-Source": expect.any(String),
    });

    fetchMock.mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({}) });
    await expect(getBeneficiaryData(9885, 4344)).rejects.toThrow(
      "Erro ao buscar dados do beneficiário",
    );
  });

  it("rejeita chamadas sem conexão selecionada", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    globalThis.applicationState.clear();

    await expect(getBillingBatchData(9885, 4344)).rejects.toThrow("Nenhuma conexão selecionada");
    await expect(getInterchangeProcedureOrigins()).rejects.toThrow("Nenhuma conexão selecionada");
    await expect(searchInterchangeProcedures("H", "123")).rejects.toThrow(
      "Nenhuma conexão selecionada",
    );
    await expect(getBeneficiaryData(9885, 4344)).rejects.toThrow("Nenhuma conexão selecionada");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("codifica os parâmetros da busca de procedimentos do intercâmbio", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue([]),
    });

    await searchInterchangeProcedures("H & D", "abc 123");

    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.searchParams.get("connection")).toBe("OPS & Projetos");
    expect(url.searchParams.get("ie_origem_proced")).toBe("H & D");
    expect(url.searchParams.get("term")).toBe("abc 123");
  });
});

describe("registro de acessos", () => {
  it.each([
    ["/", "audit_list"],
    ["/auditorias/segunda-consulta/9885/ficha", "second_consultation_audits"],
    ["/audits/9885/interchange-report", "interchange_report"],
    ["/audits/9885/protocols", "audit_protocols"],
    ["/audits/9885/protocol-item", "audit_protocol_item"],
    ["/audits/9885/audit", "audit_account"],
    ["/audits/9885/history", "audit_history"],
    ["/audits/9885/messages", "audit_messages"],
    ["/analyses/9885/internal-messages", "internal_messages"],
    ["/audits/9885", "audit_detail"],
    ["/logs", "application_logs"],
    ["/trocar-perfil", "profile_switcher"],
    ["/cadastros", "catalogs"],
    ["/cadastros/grupos/22", "group_auditors"],
    ["/cadastros/grupos", "group_classifications"],
    ["/cadastros/perfis", "profile_auditors"],
    ["/cadastros/ocorrencias", "catalog_occurrences"],
    ["/cadastros/equipe-usuarios", "users_and_team"],
    ["/cadastros/usuarios", "users_and_team"],
    ["/cadastros/medicos-intercambio", "users_and_team"],
    ["/cadastros/motivos-glosa/3", "discount_reasons"],
    ["/cadastros/motivos-liberacao", "release_reasons"],
    ["/about", "about"],
    ["/unknown", null],
  ])("classifica a rota %s", (path, expected) => {
    expect(getScreenCode(path)).toBe(expected);
  });

  it("normaliza barra final e pathname vazio", () => {
    expect(getScreenCode("/logs/")).toBe("application_logs");
    expect(getScreenCode("")).toBe("audit_list");
  });

  it("registra a abertura da tela e trata falha HTTP", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({ ok: true });
    await expect(recordScreenOpened("application_logs")).resolves.toBeUndefined();
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ screen_code: "application_logs" }),
    });

    fetchMock.mockResolvedValueOnce({ ok: false, json: async () => ({}) });
    await expect(recordScreenOpened("application_logs")).rejects.toThrow(
      "Não foi possível registrar o acesso à tela.",
    );
  });
});
