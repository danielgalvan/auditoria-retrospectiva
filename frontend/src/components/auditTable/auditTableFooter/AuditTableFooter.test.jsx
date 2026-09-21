import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import AuditTableFooter from "./AuditTableFooter";

describe("AuditTableFooter", () => {
  it("exibe os tempos da análise quando informados", () => {
    render(
      <AuditTableFooter
        total={3}
        currentPage={1}
        itemsPerPage={10}
        onPageChange={vi.fn()}
        onItemsPerPageChange={vi.fn()}
        analysisTiming={{
          groupAnalysisTime: "00:43:06",
          auditorAnalysisTime: "00:43:06",
          totalAnalysisTime: "255:15:24",
        }}
      />,
    );

    expect(screen.getByLabelText("Tempos da análise")).toHaveTextContent(
      "Tempo do grupo: 00:43:06",
    );
    expect(screen.getByLabelText("Tempos da análise")).toHaveTextContent(
      "Tempo do auditor: 00:43:06",
    );
    expect(screen.getByLabelText("Tempos da análise")).toHaveTextContent(
      "Tempo total da análise: 255:15:24",
    );
  });
});
