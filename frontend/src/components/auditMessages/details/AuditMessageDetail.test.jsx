import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { searchAuditMessageAuditors } from "../../../services/messages/audit/auditMessageAuditorsService";
import AuditMessageDetail from "./AuditMessageDetail";

vi.mock("../hooks/useAuditMessageCatalogs", () => ({
  useAuditMessageCatalogs: () => ({
    auditorTypes: [{ value: "1", label: "Médico" }],
    councilUfs: [{ value: "PR", label: "Paraná" }],
  }),
}));
vi.mock("../../../services/messages/audit/auditMessageAuditorsService", () => ({
  searchAuditMessageAuditors: vi.fn(),
}));

const message = {
  account_number: 13470,
  message: "Texto original",
  origin_auditor_type: "99",
  origin_council_uf: "SC",
};
beforeEach(() => {
  vi.clearAllMocks();
  searchAuditMessageAuditors.mockResolvedValue([]);
});
afterEach(() => cleanup());

describe("AuditMessageDetail", () => {
  it.each([
    { direction: "received" },
    { direction: "sent", isReadOnly: true },
    { direction: "sent", message: { ...message, status: "S" } },
  ])("protege o detalhe somente leitura: %j", (overrides) => {
    const onClose = vi.fn();
    render(
      <AuditMessageDetail direction="sent" message={message} onClose={onClose} {...overrides} />,
    );
    expect(screen.queryByRole("button", { name: "Salvar" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Mensagem auditoria")).toHaveAttribute("readonly");
    screen.getAllByRole("combobox").forEach((select) => expect(select).toBeDisabled());
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("mantém valores antigos de catálogo e salva o formulário editado", async () => {
    const onSave = vi.fn().mockResolvedValue({});
    render(<AuditMessageDetail direction="sent" message={message} onSave={onSave} />);
    expect(screen.getAllByLabelText("Tipo de auditor")[0]).toHaveValue("99");
    expect(screen.getAllByLabelText("UF conselho")[0]).toHaveValue("SC");
    fireEvent.change(screen.getByLabelText("Guia TISS prestador"), { target: { value: "777" } });
    fireEvent.change(screen.getAllByLabelText("Tipo de auditor")[0], { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          provider_guide: "777",
          origin_auditor_type: "1",
          message: "Texto original",
        }),
      ),
    );
  });

  it("preenche auditor, conselho e UF a partir da sugestão selecionada", async () => {
    searchAuditMessageAuditors.mockResolvedValue([
      { value: 45, label: "Auditor Maria", councilNumber: "1234", councilUf: "PR" },
    ]);
    const onSave = vi.fn().mockResolvedValue({});
    render(<AuditMessageDetail direction="sent" message={message} onSave={onSave} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Nome auditor origem" }), {
      target: { value: "Maria" },
    });
    fireEvent.mouseDown(await screen.findByRole("option", { name: "45 – Auditor Maria" }));
    expect(screen.getAllByLabelText("Número conselho")[0]).toHaveValue("1234");
    expect(screen.getAllByLabelText("UF conselho")[0]).toHaveValue("PR");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          origin_auditor_code: 45,
          origin_auditor: "Auditor Maria",
          origin_council_number: "1234",
          origin_council_uf: "PR",
        }),
      ),
    );
  });

  it("bloqueia confirmação durante gravação e permite corrigir após erro", async () => {
    let reject;
    const onSave = vi
      .fn()
      .mockReturnValueOnce(
        new Promise((_, no) => {
          reject = no;
        }),
      )
      .mockResolvedValue({});
    render(<AuditMessageDetail direction="sent" message={message} onSave={onSave} />);
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByRole("button", { name: "Salvando..." })).toBeDisabled();
    reject(new Error("Falha de gravação"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Falha de gravação");
    fireEvent.change(screen.getByLabelText("Mensagem auditoria"), {
      target: { value: "Corrigida" },
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled());
    expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ message: "Corrigida" }));
  });
});
