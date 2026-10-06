import "@testing-library/jest-dom/vitest";
import { applicationState } from "../state/applicationState";

globalThis.applicationState = applicationState;

globalThis.ResizeObserver = class {
  observe() {}

  unobserve() {}

  disconnect() {}
};
