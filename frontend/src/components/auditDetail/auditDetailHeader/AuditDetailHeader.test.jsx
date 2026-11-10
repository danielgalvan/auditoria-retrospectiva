import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

import AuditDetailHeader from "./AuditDetailHeader";

afterEach(cleanup);

describe("AuditDetailHeader", () => {
  it("mantém a ação de dados de acesso fora do cabeçalho", () => {
    render(
      <MemoryRouter>
        <AuditDetailHeader auditNumber="9885" canViewAccessData />
      </MemoryRouter>,
    );

    expect(screen.queryByRole("button", { name: "Visualizar Dados de Acesso" })).toBeNull();
  });

  it("exibe e aciona a solicitação de ajuste à Enfermagem quando permitido", () => {
    const onReturnToNursing = vi.fn();
    render(
      <MemoryRouter>
        <AuditDetailHeader
          auditNumber="9885"
          canReturnToNursing
          onReturnToNursing={onReturnToNursing}
        />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Solicitar ajuste à Enfermagem" }));

    expect(onReturnToNursing).toHaveBeenCalledOnce();
  });

  it("oculta a solicitação de ajuste à Enfermagem quando não permitida", () => {
    render(
      <MemoryRouter>
        <AuditDetailHeader auditNumber="9885" canReturnToNursing={false} />
      </MemoryRouter>,
    );

    expect(
      screen.queryByRole("button", { name: "Solicitar ajuste à Enfermagem" }),
    ).not.toBeInTheDocument();
  });
});
