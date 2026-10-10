import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { useAuditAccountDetails } from "./useAuditAccountDetails";

afterEach(cleanup);

describe("useAuditAccountDetails", () => {
  it("inicia com detalhes ocultos e alterna a exibição apenas na tela atual", () => {
    const { result, unmount } = renderHook(useAuditAccountDetails);

    expect(result.current.isDetailsExpanded).toBe(false);

    act(() => result.current.toggleDetails());
    expect(result.current.isDetailsExpanded).toBe(true);

    unmount();
    const nextScreen = renderHook(useAuditAccountDetails);
    expect(nextScreen.result.current.isDetailsExpanded).toBe(false);
  });
});
