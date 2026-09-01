import { afterEach, describe, expect, it, vi } from "vitest";

import { getResponsibleGroups } from "./responsibleGroupsService";

describe("responsibleGroupsService", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("carrega os grupos de auditoria da conexão selecionada", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [{ id: 154, name: "Auditoria técnica" }],
    });

    await expect(getResponsibleGroups()).resolves.toEqual([
      { id: 154, name: "Auditoria técnica" },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/responsible-groups?connection=OPS_Projetos"),
      { credentials: "include" },
    );
  });
});
