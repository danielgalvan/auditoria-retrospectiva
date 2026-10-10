import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getForwardingGroups } from "../../../../services/audit/workflow/forwardingGroupsService";
import SendToAnotherGroupDialog from "./SendToAnotherGroupDialog";

vi.mock("../../../../services/audit/workflow/forwardingGroupsService", () => ({
  getForwardingGroups: vi.fn(),
}));

afterEach(() => {
  vi.clearAllMocks();
});

describe("SendToAnotherGroupDialog", () => {
  it("filtra e seleciona grupos de destino", async () => {
    getForwardingGroups.mockResolvedValue([
      { id: 61, name: "ACM Enfermagem" },
      { id: 72, name: "Auditoria médica" },
    ]);
    const onConfirm = vi.fn();
    render(
      <SendToAnotherGroupDialog
        auditNumber={9885}
        isOpen
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    expect(await screen.findByRole("option", { name: "ACM Enfermagem" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Pesquisar grupo"), { target: { value: "médica" } });

    expect(screen.queryByRole("option", { name: "ACM Enfermagem" })).not.toBeInTheDocument();
    const group = screen.getByRole("option", { name: "Auditoria médica" });
    fireEvent.click(group);

    expect(group).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(screen.getByRole("button", { name: "Confirmar" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(onConfirm).toHaveBeenCalledWith(72, "");
  });
});
