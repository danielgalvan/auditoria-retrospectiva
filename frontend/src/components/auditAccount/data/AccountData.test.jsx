import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { searchCids } from "../../../services/audit/account/accountCidService";
import { updateAuditedCid } from "../../../services/audit/account/auditedCidService";
import AccountData from "./AccountData";

vi.mock("../../../services/audit/account/accountCidService", () => ({ searchCids: vi.fn() }));
vi.mock("../../../services/audit/account/auditedCidService", () => ({ updateAuditedCid: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(cleanup);

describe("AccountData audited CIDs", () => {
  it("renderiza sem quebrar enquanto os dados da conta ainda estão carregando", () => {
    render(<AccountData audit={null} />);

    expect(screen.getByText("Dados da conta")).toBeInTheDocument();
    expect(screen.getByText("CID principal (audit.)")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "+ Inserir CID" })).toHaveLength(1);
    expect(screen.queryByText("CID secundário 1 (audit.)")).not.toBeInTheDocument();
  });

  it("exibe o CID principal e a próxima posição disponível", () => {
    render(
      <AccountData
        audit={{
          nrSeqAnalise: 9885,
          auditedCids: [
            {
              position: 1,
              code: "M17",
              description: "Gonartrose",
              display: "M17 – Gonartrose",
            },
          ],
        }}
      />,
    );

    expect(screen.getByText("CID principal (audit.)")).toBeInTheDocument();
    expect(screen.getByText("M17 – Gonartrose")).toBeInTheDocument();
    expect(screen.getByText("CID secundário 1 (audit.)")).toBeInTheDocument();
    expect(screen.queryByText("CID secundário 2 (audit.)")).not.toBeInTheDocument();

    const secondSlot = screen.getByText("CID secundário 1 (audit.)").closest(".account-data-row");
    fireEvent.click(within(secondSlot).getByRole("button", { name: "+ Inserir CID" }));

    expect(
      screen.getByRole("dialog", { name: "Informar CID secundário 1 auditado" }),
    ).toBeInTheDocument();
  });

  it("revela o segundo secundário quando o primeiro já está preenchido", () => {
    render(
      <AccountData
        audit={{
          nrSeqAnalise: 9885,
          auditedCids: [
            { position: 1, code: "M17", description: "Gonartrose", display: "M17 – Gonartrose" },
            { position: 2, code: "M16", description: "Coxartrose", display: "M16 – Coxartrose" },
          ],
        }}
      />,
    );

    expect(screen.getByText("CID secundário 1 (audit.)")).toBeInTheDocument();
    expect(screen.getByText("CID secundário 2 (audit.)")).toBeInTheDocument();
  });

  it("bloqueia a exclusão do CID principal enquanto houver secundário", () => {
    render(
      <AccountData
        audit={{
          nrSeqAnalise: 9885,
          auditedCids: [
            { position: 1, code: "M17", description: "Gonartrose", display: "M17 – Gonartrose" },
            { position: 2, code: "M16", description: "Coxartrose", display: "M16 – Coxartrose" },
          ],
        }}
      />,
    );

    const deletePrimary = screen.getByRole("button", {
      name: "Excluir CID principal (audit.)",
    });
    expect(deletePrimary).toBeDisabled();
    expect(deletePrimary).toHaveAttribute(
      "title",
      "Remova os CIDs secundários antes do CID principal",
    );
  });

  it("abre o CID já cadastrado para substituição", async () => {
    render(
      <AccountData
        audit={{
          nrSeqAnalise: 9885,
          auditedCids: [
            {
              position: 3,
              code: "M16",
              description: "Coxartrose",
              display: "M16 – Coxartrose",
            },
          ],
        }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Alterar CID secundário 2 (audit.)" }));

    await waitFor(() =>
      expect(screen.getByLabelText("Código ou descrição do CID")).toHaveValue("M16 – Coxartrose"),
    );
  });

  it("remove um CID pela ação da linha e libera novamente a posição", async () => {
    updateAuditedCid.mockResolvedValue({ auditedCids: [] });
    render(
      <AccountData
        audit={{
          nrSeqAnalise: 9885,
          auditedCids: [
            { position: 1, code: "M17", description: "Gonartrose", display: "M17 – Gonartrose" },
          ],
        }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Excluir CID principal (audit.)" }));

    await waitFor(() => expect(updateAuditedCid).toHaveBeenCalledWith(9885, "", 1));
    expect(await screen.findByRole("button", { name: "+ Inserir CID" })).toBeInTheDocument();
  });

  it("valida o código digitado ao sair do campo", async () => {
    searchCids.mockResolvedValue([{ code: "A00", description: "Cólera" }]);
    render(<AccountData audit={{ nrSeqAnalise: 9885, auditedCids: [] }} />);
    fireEvent.click(screen.getByRole("button", { name: "+ Inserir CID" }));
    const input = screen.getByLabelText("Código ou descrição do CID");
    fireEvent.change(input, { target: { value: "A00" } });
    fireEvent.blur(input);

    await waitFor(() => expect(input).toHaveValue("A00 – Cólera"));
    expect(searchCids).toHaveBeenCalledWith("A00");
  });

  it("seleciona uma sugestão e salva o CID escolhido", async () => {
    searchCids.mockResolvedValue([{ code: "A00", description: "Cólera" }]);
    updateAuditedCid.mockResolvedValue({
      auditedCids: [{ position: 1, code: "A00", description: "Cólera", display: "A00 – Cólera" }],
    });
    render(<AccountData audit={{ nrSeqAnalise: 9885, auditedCids: [] }} />);
    fireEvent.click(screen.getByRole("button", { name: "+ Inserir CID" }));
    fireEvent.change(screen.getByLabelText("Código ou descrição do CID"), {
      target: { value: "A00" },
    });
    const suggestion = await screen.findByRole("option", { name: /A00 – Cólera/ });
    fireEvent.mouseDown(within(suggestion).getByRole("button"));

    expect(screen.getByLabelText("Código ou descrição do CID")).toHaveValue("A00 – Cólera");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(updateAuditedCid).toHaveBeenCalledWith(9885, "A00", 1));
    expect(await screen.findByText("A00 – Cólera")).toBeInTheDocument();
  });
});
