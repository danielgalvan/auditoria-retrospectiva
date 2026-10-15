import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

import AuditDetailHeader from "./AuditDetailHeader";

afterEach(cleanup);

describe("AuditDetailHeader", () => {
  it("mostra e aciona Visualizar Dados de Acesso quando autorizado", () => {
    const onOpenAccessData = vi.fn();

    render(
      <MemoryRouter>
        <AuditDetailHeader
          auditNumber="9885"
          canViewAccessData
          onOpenAccessData={onOpenAccessData}
        />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Visualizar Dados de Acesso" }));
    expect(onOpenAccessData).toHaveBeenCalledTimes(1);
  });

  it("oculta Visualizar Dados de Acesso quando não autorizado", () => {
    render(
      <MemoryRouter>
        <AuditDetailHeader auditNumber="9885" />
      </MemoryRouter>,
    );

    expect(screen.queryByRole("button", { name: "Visualizar Dados de Acesso" })).toBeNull();
  });
});
