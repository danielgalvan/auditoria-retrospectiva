import { afterEach, describe, expect, it, vi } from "vitest";

import { validateCompleteDateInputs } from "./dateInputValidation";

afterEach(() => document.body.replaceChildren());

function createInput(container, type, validity) {
  const input = document.createElement("input");
  input.type = type;
  input.id = "date-filter";
  if (validity) {
    Object.defineProperty(input, "validity", { configurable: true, value: validity });
  }
  container.append(input);
  return input;
}

function createContainer() {
  const container = document.createElement("div");
  document.body.append(container);
  return container;
}

describe("validateCompleteDateInputs", () => {
  it("permite a pesquisa quando as datas são válidas", () => {
    const container = createContainer();
    const input = createInput(container, "date");
    input.value = "2026-09-25";

    expect(validateCompleteDateInputs(container)).toBe(true);
  });

  it("foca e informa quando a data está incompleta", () => {
    const container = createContainer();
    const input = createInput(container, "date", { badInput: true, valid: false });
    const focus = vi.spyOn(input, "focus");
    const onInvalid = vi.fn();

    expect(validateCompleteDateInputs(container, onInvalid)).toBe(false);
    expect(onInvalid).toHaveBeenCalledWith({
      fieldId: "date-filter",
      message: "Informe uma data válida.",
    });
    expect(focus).toHaveBeenCalledOnce();
  });

  it("usa uma mensagem específica para data e hora inválidas", () => {
    const container = createContainer();
    const input = createInput(container, "datetime-local", { badInput: false, valid: false });
    const onInvalid = vi.fn();

    expect(validateCompleteDateInputs(container, onInvalid)).toBe(false);
    expect(onInvalid).toHaveBeenCalledWith({
      fieldId: "date-filter",
      message: "Informe uma data e hora válidas.",
    });
    expect(input).toHaveFocus();
  });
});
