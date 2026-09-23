import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import AccountData from "./AccountData";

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

  it("impede excluir o CID principal enquanto houver CID secundário", () => {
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

    const deletePrimary = screen.getByRole("button", { name: "Excluir CID principal (audit.)" });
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
});
