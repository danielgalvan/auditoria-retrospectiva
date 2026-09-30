import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import CatalogFilterPreferenceFeedback from "./CatalogFilterPreferenceFeedback";

describe("CatalogFilterPreferenceFeedback", () => {
  it("apresenta falhas de restauração e autosave com suas ações de recuperação", () => {
    const onRetryLoad = vi.fn();
    const onRetrySave = vi.fn();

    render(
      <CatalogFilterPreferenceFeedback
        className="catalog-message"
        loadError="conexão indisponível"
        saveError="timeout"
        isSaving
        onRetryLoad={onRetryLoad}
        onRetrySave={onRetrySave}
      />,
    );

    const alerts = screen.getAllByRole("alert");
    expect(alerts[0]).toHaveTextContent(
      "Não foi possível restaurar os filtros salvos: conexão indisponível",
    );
    expect(alerts[1]).toHaveTextContent("Não foi possível salvar os filtros: timeout");
    expect(screen.getByRole("status")).toHaveTextContent("Salvando filtros…");

    fireEvent.click(screen.getByRole("button", { name: "Tentar restaurar" }));
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(onRetryLoad).toHaveBeenCalledOnce();
    expect(onRetrySave).toHaveBeenCalledOnce();
  });
});
