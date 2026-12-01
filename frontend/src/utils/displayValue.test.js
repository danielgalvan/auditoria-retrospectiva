// @vitest-environment node
import { describe, expect, it } from "vitest";

import { displayValue, EMPTY_VALUE } from "./displayValue";

describe("displayValue", () => {
  it.each([null, undefined, "", "   ", "N/A", "Informar Valor"])(
    "usa o traço para campos vazios (%s)",
    (value) => {
      expect(displayValue(value)).toBe(EMPTY_VALUE);
    },
  );

  it("preserva valores preenchidos", () => {
    expect(displayValue("Hospital Vita")).toBe("Hospital Vita");
    expect(displayValue(0)).toBe(0);
  });
});
