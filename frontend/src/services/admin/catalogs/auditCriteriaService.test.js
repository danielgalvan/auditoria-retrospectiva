// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { API_URL } from "../../common/apiConfig";
import {
  executeCriterionFinalization,
  getAuditCriteria,
  getAvailableAuditCriteria,
  previewCriterionFinalization,
  saveAuditCriterion,
  searchAuditCriterionProcedures,
  setAuditCriterionActive,
  updateAuditCriterion,
} from "./auditCriteriaService";

function response(data = {}) {
  return { ok: true, status: 200, json: vi.fn().mockResolvedValue(data) };
}

beforeEach(() => {
  globalThis.applicationState.set("connection", "OPS_Projetos");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response({ saved: true })));
});

afterEach(() => {
  globalThis.applicationState.clear();
  vi.unstubAllGlobals();
});

describe("auditCriteriaService", () => {
  it("consulta critérios cadastrados e os disponíveis para filtro", async () => {
    fetch
      .mockResolvedValueOnce(response([{ sequence: 1 }]))
      .mockResolvedValueOnce(response([{ sequence: 2 }]));

    await expect(getAuditCriteria()).resolves.toEqual([{ sequence: 1 }]);
    await expect(getAvailableAuditCriteria()).resolves.toEqual([{ sequence: 2 }]);

    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `${API_URL}/audit-criteria?connection=OPS_Projetos`,
      expect.objectContaining({ credentials: "include" }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      `${API_URL}/audit-criteria/available?connection=OPS_Projetos`,
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("pesquisa procedimentos com termo codificado e conexão da sessão", async () => {
    fetch.mockResolvedValueOnce(response([{ code: "10101012" }]));

    await expect(searchAuditCriterionProcedures("Raio X tórax")).resolves.toEqual([
      { code: "10101012" },
    ]);
    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/audit-criteria/procedures?connection=OPS_Projetos&term=Raio+X+t%C3%B3rax`,
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("cria e atualiza critérios com os métodos e dados corretos", async () => {
    const criterion = { name: "Regra", rule_type: "V" };

    await saveAuditCriterion(criterion);
    await updateAuditCriterion(7, criterion);

    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `${API_URL}/audit-criteria?connection=OPS_Projetos`,
      expect.objectContaining({ method: "POST", body: JSON.stringify(criterion) }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      `${API_URL}/audit-criteria/7?connection=OPS_Projetos`,
      expect.objectContaining({ method: "PUT", body: JSON.stringify(criterion) }),
    );
  });

  it("altera a situação e executa prévia e finalização selecionada", async () => {
    await setAuditCriterionActive(7, false);
    await previewCriterionFinalization(7);
    await executeCriterionFinalization(7, [9885, 14853]);

    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `${API_URL}/audit-criteria/7/status?connection=OPS_Projetos`,
      expect.objectContaining({ method: "PUT", body: JSON.stringify({ active: false }) }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      `${API_URL}/audits/criteria-finalization/7/preview?connection=OPS_Projetos`,
      expect.objectContaining({ credentials: "include" }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      3,
      `${API_URL}/audits/criteria-finalization/7?connection=OPS_Projetos`,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ audit_numbers: [9885, 14853] }),
      }),
    );
  });
});
