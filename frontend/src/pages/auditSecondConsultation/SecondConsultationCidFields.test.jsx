import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import SecondConsultationCidFields from "./SecondConsultationCidFields";

const mocks = vi.hoisted(() => ({
  getEditability: vi.fn(),
  useAuditedCid: vi.fn(),
}));

vi.mock("../../components/auditAccount/data/useAuditedCid", () => ({
  useAuditedCid: mocks.useAuditedCid,
}));

vi.mock("../../services/audit/account/auditedCidService", () => ({
  getSecondConsultationCidEditability: mocks.getEditability,
  updateSecondConsultationAuditedCid: vi.fn(),
}));

vi.mock("../../components/dialog/AppDialog", () => ({
  default: ({ title, children, footer }) => (
    <div role="dialog" aria-label={title}>
      {children}
      {footer}
    </div>
  ),
}));

function createCidState(overrides = {}) {
  const auditedCids = [{ position: 1, code: "A01", display: "A01 — CID principal" }];
  return {
    auditedCids,
    getCid: vi.fn((position) => auditedCids.find((item) => item.position === position)),
    open: vi.fn(),
    close: vi.fn(),
    save: vi.fn().mockResolvedValue(undefined),
    clear: vi.fn().mockResolvedValue(undefined),
    position: 2,
    isSaving: false,
    isDialogOpen: false,
    cid: "",
    setCid: vi.fn(),
    cidSuggestions: [],
    isSearchingCid: false,
    cidError: "",
    validateCid: vi.fn(),
    selectCid: vi.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  mocks.getEditability.mockResolvedValue({ canEdit: true });
  mocks.useAuditedCid.mockReturnValue(createCidState());
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("mostra CID por conta, habilita edição e protege o CID principal com secundários", async () => {
  const cidState = createCidState({
    auditedCids: [
      { position: 1, code: "A01", display: "A01 — CID principal" },
      { position: 3, code: "C03", display: "C03 — CID secundário" },
    ],
    getCid: vi.fn((position) =>
      [
        { position: 1, code: "A01", display: "A01 — CID principal" },
        { position: 3, code: "C03", display: "C03 — CID secundário" },
      ].find((item) => item.position === position),
    ),
  });
  mocks.useAuditedCid.mockReturnValue(cidState);
  const accountCids = [
    { accountNumber: "28740", display: "CID da primeira conta", auditedCids: [] },
    {
      accountNumber: "28741",
      display: "CID da segunda conta",
      auditedCids: cidState.auditedCids,
    },
  ];

  render(
    <SecondConsultationCidFields auditNumber={5848} accountCids={accountCids} isLoading={false} />,
  );

  expect(await screen.findByText("CID da primeira conta")).toBeVisible();
  expect(screen.getByText("Conta 28741")).toBeVisible();
  expect(screen.getByText("A01 — CID principal")).toBeVisible();
  expect(screen.getByText("C03 — CID secundário")).toBeVisible();
  expect(mocks.useAuditedCid).toHaveBeenCalledWith(
    { nrSeqAnalise: 5848, auditedCids: cidState.auditedCids },
    expect.objectContaining({ updateCid: expect.any(Function) }),
  );

  expect(screen.getByRole("button", { name: "Excluir CID principal (audit.)" })).toBeDisabled();
  fireEvent.click(screen.getAllByRole("button", { name: "Alterar" })[0]);
  expect(cidState.open).toHaveBeenCalledWith(1);
  fireEvent.click(screen.getByRole("button", { name: "+ Inserir CID" }));
  expect(cidState.open).toHaveBeenCalledWith(2);
  fireEvent.click(screen.getByRole("button", { name: "Excluir CID secundário 2 (audit.)" }));
  await waitFor(() => expect(cidState.clear).toHaveBeenCalledWith(3));
});

it("permite pesquisar e selecionar uma sugestão de CID e salvar", async () => {
  const suggestion = { code: "M54.5", description: "Dor lombar baixa" };
  const cidState = createCidState({
    isDialogOpen: true,
    cid: "M5",
    cidSuggestions: [suggestion],
    isSearchingCid: true,
    cidError: "Código incompleto",
  });
  mocks.useAuditedCid.mockReturnValue(cidState);

  render(<SecondConsultationCidFields auditNumber={5848} accountCids={[]} isLoading={false} />);

  const dialog = screen.getByRole("dialog", { name: "CID secundário 1 (audit.)" });
  const input = within(dialog).getByLabelText("Código ou descrição do CID");
  fireEvent.change(input, { target: { value: "M54" } });
  expect(cidState.setCid).toHaveBeenCalledWith("M54");
  fireEvent.blur(input);
  await waitFor(() => expect(cidState.validateCid).toHaveBeenCalled());
  expect(within(dialog).getByText("Buscando CIDs...")).toBeVisible();
  expect(within(dialog).getByText("Código incompleto")).toBeVisible();
  fireEvent.mouseDown(within(dialog).getByRole("button", { name: /M54\.5/ }));
  expect(cidState.selectCid).toHaveBeenCalledWith(suggestion);
  fireEvent.click(within(dialog).getByRole("button", { name: "Salvar" }));
  await waitFor(() => expect(cidState.save).toHaveBeenCalledOnce());
});

it("mostra falha ao salvar ou remover e mantém o erro visível", async () => {
  const cidState = createCidState({
    auditedCids: [{ position: 1, code: "A01", display: "A01 — CID principal" }],
    save: vi.fn().mockRejectedValue(new Error("Falha ao persistir CID")),
    clear: vi.fn().mockRejectedValue(new Error("Falha ao excluir CID")),
  });
  mocks.useAuditedCid.mockReturnValue(cidState);

  const { rerender } = render(
    <SecondConsultationCidFields auditNumber={5848} accountCids={[]} isLoading={false} />,
  );
  await screen.findByText("CID principal (audit.)");
  fireEvent.click(screen.getByRole("button", { name: "Excluir CID principal (audit.)" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Falha ao excluir CID");

  const dialogState = createCidState({
    isDialogOpen: true,
    cid: "A01",
    save: vi.fn().mockRejectedValue(new Error("Falha ao persistir CID")),
  });
  mocks.useAuditedCid.mockReturnValue(dialogState);
  rerender(<SecondConsultationCidFields auditNumber={5848} accountCids={[]} isLoading={false} />);
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Falha ao persistir CID");
});

it("bloqueia a edição quando o auditor não tem acesso ou a validação falha", async () => {
  mocks.getEditability.mockRejectedValue(new Error("Acesso indisponível"));

  render(
    <SecondConsultationCidFields
      auditNumber={5848}
      accountCids={[{ accountNumber: "28740", display: "CID informado" }]}
      isLoading={false}
    />,
  );

  expect(await screen.findByRole("status")).toHaveTextContent("Acesso indisponível");
  expect(screen.getByRole("button", { name: "+ Inserir CID" })).toBeDisabled();
});
