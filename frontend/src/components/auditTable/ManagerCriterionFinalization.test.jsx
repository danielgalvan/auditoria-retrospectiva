import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ManagerCriterionFinalization from "./ManagerCriterionFinalization";

beforeEach(() => {
  globalThis.applicationState.clear();
  globalThis.applicationState.set("profileRole", "G");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  globalThis.applicationState.clear();
});

describe("ManagerCriterionFinalization", () => {
  it("abre a janela de finalização e atualiza a listagem ao receber a conclusão", () => {
    const popup = { focus: vi.fn() };
    const onCompleted = vi.fn();
    vi.spyOn(window, "open").mockReturnValue(popup);

    render(<ManagerCriterionFinalization onCompleted={onCompleted} />);
    fireEvent.click(screen.getByRole("button", { name: "Finalizar por critério" }));

    expect(window.open).toHaveBeenCalledWith(
      "/audits/criteria-finalization",
      "audit-criteria-finalization",
      expect.stringContaining("popup=yes"),
    );
    expect(popup.focus).toHaveBeenCalledOnce();

    const sendMessage = (origin, source) => {
      const event = new Event("message");
      Object.defineProperties(event, {
        origin: { value: origin },
        source: { value: source },
        data: { value: { type: "audit-criteria-finalization-completed" } },
      });
      window.dispatchEvent(event);
    };

    sendMessage("https://malicious.example", popup);
    sendMessage(window.location.origin, {});
    expect(onCompleted).not.toHaveBeenCalled();

    sendMessage(window.location.origin, popup);
    expect(onCompleted).toHaveBeenCalledOnce();
  });

  it("informa quando o navegador bloqueia a janela", () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    render(<ManagerCriterionFinalization />);

    fireEvent.click(screen.getByRole("button", { name: "Finalizar por critério" }));

    expect(screen.getByRole("alert")).toHaveTextContent("A janela de finalização foi bloqueada");
  });
});
