import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import PendingIssues from "./PendingIssues";
import { getAuditOccurrences } from "../../../services/auditOccurrencesService";

vi.mock("../../../services/auditOccurrencesService", () => ({
  getAuditOccurrences: vi.fn(),
}));

describe("PendingIssues", () => {
  afterEach(() => vi.clearAllMocks());

  it("apresenta as ocorrências e as legendas de status", async () => {
    getAuditOccurrences.mockResolvedValue({
      occurrences: [{ status: "Analisada e Ativa", description: "Guia inválida" }],
    });

    render(<PendingIssues auditNumber={1726} accountNumber={1992} />);

    await waitFor(() => expect(screen.getByText("Guia inválida")).toBeInTheDocument());
    expect(screen.getByRole("heading", { name: /Pendências.*1/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mostrar legendas" }));
    expect(screen.getByText("Pendente de análise")).toBeInTheDocument();
  });
});
