// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createAuditPendingIssue,
  deleteAuditPendingIssue,
  getAuditPendingIssues,
  setAuditPendingIssueResolved,
  updateAuditPendingIssue,
} from "./auditPendingIssuesService";

vi.mock("../../common/apiConfig", () => ({
  API_URL: "http://api.test",
  getSessionConnection: () => "OPS_Projetos",
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

function response(status, body = {}) {
  return { ok: status < 400, status, json: vi.fn().mockResolvedValue(body) };
}

describe("auditPendingIssuesService", () => {
  it("consulta as pendências da análise com a conexão da sessão", async () => {
    const payload = { items: [], isFinalized: false };
    const fetchMock = vi.fn().mockResolvedValue(response(200, payload));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAuditPendingIssues("9885")).resolves.toEqual(payload);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/audits/9885/pending-issues?connection=OPS_Projetos",
      { credentials: "include" },
    );
  });

  it("envia identidade e formulário ao criar a pendência", async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(201, { id: 8 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      createAuditPendingIssue(
        "9885",
        "13470",
        { procedureAccountId: "62442", procedureParticipantId: "990" },
        { title: "Conferir quantidade", text: "Validar." },
      ),
    ).resolves.toEqual({ id: 8 });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/audits/9885/pending-issues?connection=OPS_Projetos&nr_seq_conta=13470",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        body: JSON.stringify({
          nr_seq_conta_proc: "62442",
          nr_seq_conta_mat: null,
          nr_seq_proc_partic: "990",
          titulo: "Conferir quantidade",
          texto: "Validar.",
        }),
      }),
    );
  });

  it("usa rotas separadas para editar, resolver, reabrir e excluir", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation((url, options = {}) => response(options.method === "DELETE" ? 204 : 200));
    vi.stubGlobal("fetch", fetchMock);

    await updateAuditPendingIssue("9885", "8", { title: "Novo título", text: "Novo texto" });
    await setAuditPendingIssueResolved("9885", "8", true);
    await setAuditPendingIssueResolved("9885", "8", false);
    await expect(deleteAuditPendingIssue("9885", "8")).resolves.toBeNull();

    expect(fetchMock.mock.calls.map(([, options]) => options.method)).toEqual([
      "PUT",
      "PATCH",
      "PATCH",
      "DELETE",
    ]);
    expect(fetchMock.mock.calls[1][0]).toContain("/8/resolution?");
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ resolvida: false });
  });

  it("retorna a mensagem da API ao falhar", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response(409, { detail: "Reabra antes." })));

    await expect(updateAuditPendingIssue("9885", "8", { title: "T", text: "D" })).rejects.toThrow(
      "Reabra antes.",
    );
  });
});
