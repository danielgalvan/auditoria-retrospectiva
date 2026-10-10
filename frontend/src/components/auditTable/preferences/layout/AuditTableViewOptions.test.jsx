import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuditTableViewOptions from "./AuditTableViewOptions";

const nextLayout = {
  columnOrder: ["status", "auditNumber", "provider"],
  visibleColumnIds: ["status", "auditNumber"],
  columnWidths: {},
};
vi.mock("./AuditColumnLayoutDialog", () => ({
  default: ({ onApply, onPreferenceActivated, onClose }) => (
    <section aria-label="Editor de colunas">
      <button onClick={() => onApply(nextLayout)}>Aplicar layout</button>
      <button onClick={() => onPreferenceActivated(nextLayout, { source: "user", found: true })}>
        Ativar layout salvo
      </button>
      <button onClick={onClose}>Fechar editor</button>
    </section>
  ),
}));
vi.mock("../multiSort/AuditMultiSortDialog", () => ({
  default: ({ onPreferenceActivated, onApply, onClose }) => (
    <section aria-label="Editor de ordenação">
      <button onClick={() => onPreferenceActivated({ criteria: [] }, { source: "user" })}>
        Ativar ordenação salva
      </button>
      <button onClick={() => onApply({ criteria: [] })}>Aplicar ordenação</button>
      <button onClick={onClose}>Fechar ordenação</button>
    </section>
  ),
}));

let props;
beforeEach(() => {
  props = {
    columnLayout: { ...nextLayout, visibleColumnIds: ["status", "auditNumber", "provider"] },
    onColumnLayoutChange: vi.fn(),
    activateColumnPreference: vi.fn(),
    multiSortCriteria: [
      { columnId: "provider", direction: "asc" },
      { columnId: "auditNumber", direction: "desc" },
    ],
    onMultiSortCriteriaChange: vi.fn(),
    activateMultiSortPreference: vi.fn(),
  };
});
afterEach(() => cleanup());

describe("AuditTableViewOptions", () => {
  it("exige confirmação antes de ocultar uma coluna usada na ordenação e permite cancelar", () => {
    render(<AuditTableViewOptions {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Organizar colunas" }));
    fireEvent.click(screen.getByRole("button", { name: "Aplicar layout" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("Prestador");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(props.onColumnLayoutChange).not.toHaveBeenCalled();
    expect(props.onMultiSortCriteriaChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Fechar editor" }));
    expect(screen.queryByLabelText("Editor de colunas")).not.toBeInTheDocument();
  });

  it("remove somente os critérios ocultados ao confirmar uma preferência salva", () => {
    render(<AuditTableViewOptions {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Organizar colunas" }));
    fireEvent.click(screen.getByRole("button", { name: "Ativar layout salvo" }));
    fireEvent.click(screen.getByRole("button", { name: "Ocultar e remover critérios" }));
    const transform = props.onMultiSortCriteriaChange.mock.calls[0][0];
    expect(transform(props.multiSortCriteria)).toEqual([
      { columnId: "auditNumber", direction: "desc" },
    ]);
    expect(props.onColumnLayoutChange).toHaveBeenCalledWith(nextLayout);
    expect(props.activateColumnPreference).toHaveBeenCalledWith({
      source: "user",
      found: true,
      preference: nextLayout,
    });
  });

  it("aplica layout sem confirmação quando não oculta critérios e ativa ordenação salva", () => {
    render(<AuditTableViewOptions {...props} multiSortCriteria={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Organizar colunas" }));
    fireEvent.click(screen.getByRole("button", { name: "Ativar layout salvo" }));
    expect(props.activateColumnPreference).toHaveBeenCalledWith(
      expect.objectContaining({ preference: nextLayout }),
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar editor" }));
    fireEvent.click(screen.getByRole("button", { name: "Ordenação múltipla" }));
    fireEvent.click(screen.getByRole("button", { name: "Ativar ordenação salva" }));
    expect(props.activateMultiSortPreference).toHaveBeenCalledWith({
      source: "user",
      preference: { criteria: [] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar ordenação" }));
    expect(props.onMultiSortCriteriaChange).toHaveBeenCalledWith([]);
    expect(screen.queryByLabelText("Editor de ordenação")).not.toBeInTheDocument();
  });
});
