// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditMessages } from "./auditMessagesService";

describe("auditMessagesService", () => {
  afterEach(() => {
    globalThis.applicationState.clear();
    vi.restoreAllMocks();
  });

  it("carrega mensagens enviadas somente para a conta selecionada", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [],
    });

    await expect(getAuditMessages(9183, 11157, true, "sent")).resolves.toEqual([]);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("nr_seq_conta=11157&only_selected_account=true&direction=sent"),
      { credentials: "include" },
    );
  });
});
