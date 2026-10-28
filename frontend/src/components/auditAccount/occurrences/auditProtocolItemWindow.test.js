import { afterEach, describe, expect, it, vi } from "vitest";

import {
  consumeAuditProtocolItemContext,
  getAuditProtocolItemContextKey,
  openAuditProtocolItemWindow,
} from "./auditProtocolItemWindow";

let activePopup;

afterEach(() => {
  if (activePopup) activePopup.closed = true;
  activePopup = null;
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("audit protocol item popup", () => {
  it("opens the current item detail in a named popup with its context", () => {
    const popup = {
      closed: false,
      focus: vi.fn(),
      location: { href: "about:blank" },
      sessionStorage: window.sessionStorage,
    };
    const openWindow = vi.spyOn(window, "open").mockReturnValue(popup);
    activePopup = popup;
    const item = { number: "90537041", date: "15/09/2026" };
    const protocols = [{ sequence: 8, description: "Protocolo do item" }];

    expect(openAuditProtocolItemWindow("9885", item, protocols)).toBe(true);

    expect(openWindow).toHaveBeenCalledWith(
      "about:blank",
      "audit-protocol-item",
      "popup=yes,width=1200,height=900,resizable=yes,scrollbars=yes",
    );
    const url = new URL(popup.location.href, window.location.origin);
    expect(url.pathname).toBe("/audits/9885/protocol-item");
    const contextId = url.searchParams.get("context");
    const key = getAuditProtocolItemContextKey(contextId);
    expect(consumeAuditProtocolItemContext(contextId, popup.sessionStorage)).toEqual({
      auditNumber: "9885",
      item,
      protocols,
    });
    expect(popup.sessionStorage.getItem(key)).toBeNull();
    expect(popup.focus).toHaveBeenCalledOnce();
  });

  it("reuses the popup for another item and skips empty protocol matches", () => {
    const popup = {
      closed: false,
      focus: vi.fn(),
      location: { href: "https://app.test/audits/9885/protocol-item?context=old" },
      sessionStorage: window.sessionStorage,
    };
    const openWindow = vi.spyOn(window, "open").mockReturnValue(popup);
    activePopup = popup;

    expect(openAuditProtocolItemWindow("9885", { number: "A" }, [{ sequence: 1 }])).toBe(true);
    expect(openAuditProtocolItemWindow("9886", { number: "B" }, [{ sequence: 2 }])).toBe(true);

    expect(openWindow).toHaveBeenCalledOnce();
    expect(new URL(popup.location.href, window.location.origin).pathname).toBe(
      "/audits/9886/protocol-item",
    );
    expect(popup.focus).toHaveBeenCalledTimes(2);
    expect(openAuditProtocolItemWindow("9885", { number: "C" }, [])).toBe(false);
  });

  it("returns false when the popup is blocked or cannot receive its context", () => {
    const openWindow = vi.spyOn(window, "open").mockReturnValue(null);

    expect(openAuditProtocolItemWindow("9885", { number: "A" }, [{ sequence: 1 }])).toBe(false);
    expect(openWindow).toHaveBeenCalledOnce();

    const popup = {
      closed: false,
      close: vi.fn(),
      focus: vi.fn(),
      location: { href: "about:blank" },
      sessionStorage: {
        setItem: vi.fn(() => {
          throw new Error("Storage indisponível");
        }),
      },
    };
    openWindow.mockReturnValueOnce(popup);

    expect(openAuditProtocolItemWindow("9885", { number: "A" }, [{ sequence: 1 }])).toBe(false);
    expect(popup.close).toHaveBeenCalledOnce();
    expect(popup.focus).not.toHaveBeenCalled();
    popup.closed = true;
  });

  it("consumes only valid item and protocol payloads", () => {
    const key = getAuditProtocolItemContextKey("malformed-context");
    window.sessionStorage.setItem(key, "not-json");

    expect(consumeAuditProtocolItemContext("malformed-context")).toBeNull();
    expect(window.sessionStorage.getItem(key)).toBeNull();
    expect(consumeAuditProtocolItemContext("missing-context")).toBeNull();

    const emptyProtocolsKey = getAuditProtocolItemContextKey("empty-protocols");
    window.sessionStorage.setItem(
      emptyProtocolsKey,
      JSON.stringify({ auditNumber: "9885", item: { number: "A" }, protocols: [] }),
    );
    expect(consumeAuditProtocolItemContext("empty-protocols")).toBeNull();

    expect(
      consumeAuditProtocolItemContext("blocked-storage", {
        getItem: () => {
          throw new Error("Storage indisponível");
        },
        removeItem: vi.fn(),
      }),
    ).toBeNull();
  });
});
