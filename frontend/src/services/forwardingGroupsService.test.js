import { afterEach, describe, expect, it, vi } from "vitest";

import { getForwardingGroups } from "./forwardingGroupsService";

describe("forwardingGroupsService", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("carrega grupos habilitados para encaminhamento", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [{ id: 61, name: "Auditoria técnica" }],
    });

    await expect(getForwardingGroups(9885)).resolves.toEqual([
      { id: 61, name: "Auditoria técnica" },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/audits/forwarding-groups?connection=OPS_Projetos&audit_number=9885",
      ),
      { credentials: "include" },
    );
  });
});
