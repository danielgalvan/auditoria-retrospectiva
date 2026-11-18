import { applicationState } from "../state/applicationState";

globalThis.applicationState = applicationState;

if (typeof document !== "undefined") {
  await import("@testing-library/jest-dom/vitest");

  globalThis.ResizeObserver = class {
    observe() {}

    unobserve() {}

    disconnect() {}
  };
}
