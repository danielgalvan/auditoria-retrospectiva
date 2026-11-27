import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AuditCriterionFinalizationPage from "./AuditCriterionFinalizationPage";

const mocks = vi.hoisted(() => ({ usePopupParentGuard: vi.fn() }));

vi.mock("../../hooks/usePopupParentGuard", () => ({
  usePopupParentGuard: mocks.usePopupParentGuard,
}));
vi.mock("../../components/auditTable/CriterionFinalizationWorkflow", () => ({
  default: () => <p>Fluxo de finalização por critério</p>,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AuditCriterionFinalizationPage", () => {
  it("protege a janela aberta e renderiza o fluxo de finalização", () => {
    render(<AuditCriterionFinalizationPage />);

    expect(mocks.usePopupParentGuard).toHaveBeenCalledOnce();
    expect(screen.getByText("Fluxo de finalização por critério")).toBeInTheDocument();
  });
});
