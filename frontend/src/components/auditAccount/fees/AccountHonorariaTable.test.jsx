import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { InterfaceConfigurationContext } from "../../../contexts/interfaceConfiguration";
import AccountHonorariaTable from "./AccountHonorariaTable";

vi.mock("../actions/discounts/item/ItemDiscountActions", () => ({
  default: ({ item, onDiscountItem, isReadOnly }) => (
    <>
      <button disabled={isReadOnly} onClick={() => onDiscountItem(item)}>
        Glosar Item
      </button>
      <button
        disabled={isReadOnly}
        onClick={() => onDiscountItem({ ...item, revertDiscount: true })}
      >
        Desfazer glosa
      </button>
    </>
  ),
}));

vi.mock("../shared/BillingItemAlerts", () => ({
  default: ({ item, onOpenOccurrences }) => (
    <button onClick={() => onOpenOccurrences(item)}>Alertas {item.occurrenceCount}</button>
  ),
}));

vi.mock("./ChangeHonorariaAccessRouteDialog", () => ({
  default: ({ item, onClose, onSaved }) => (
    <div role="dialog" aria-label="Alterar via de acesso">
      <span>{item.procedureCode}</span>
      <button onClick={() => onSaved({ code: "M", description: "Múltipla" })}>Salvar via</button>
      <button onClick={onClose}>Cancelar</button>
    </div>
  ),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const honorarium = {
  id: "43",
  guideNumber: "4501",
  startDateTime: "15/09/2026 09:11",
  procedureStartDateTime: "15/09/2026 10:00",
  procedureEndDateTime: "15/09/2026 11:00",
  accessRoute: "Única",
  techniqueUsed: "Convencional",
  procedureCode: "30306027",
  procedureDescription: "Facectomia",
  billedQuantity: 2,
  currentValue: 2400,
  discountedItemQuantity: 1,
  auditedValue: 600,
  finalQuantity: 1,
  isAnalyzed: false,
  finalValue: 1800,
  occurrenceCount: 1,
  participants: [
    {
      id: "1",
      status: "L",
      hasActiveGlosa: false,
      name: "Dra. Marina Costa",
      participationDegree: "Anestesista (30%)",
      operatorCodeCpf: "987.654.321-00",
      council: "CRM",
      councilNumber: "12345",
      councilState: "PR",
      specialty: "Anestesiologia",
      specialtyCode: "225151",
    },
  ],
};

function renderTable(props = {}, configuration = { showAuditValues: true }) {
  return render(
    <InterfaceConfigurationContext.Provider value={configuration}>
      <AccountHonorariaTable
        auditNumber="3702"
        transactionId="801"
        accountNumber="5546"
        items={[honorarium]}
        onSelect={vi.fn()}
        onSelectOccurrenceItem={vi.fn()}
        onOpenOccurrences={vi.fn()}
        onDiscountItem={vi.fn()}
        onAccessRouteChange={vi.fn()}
        {...props}
      />
    </InterfaceConfigurationContext.Provider>,
  );
}

describe("AccountHonorariaTable", () => {
  it("mostra execução e participantes e encaminha ações do procedimento", () => {
    const onSelect = vi.fn();
    const onSelectOccurrenceItem = vi.fn();
    const onOpenOccurrences = vi.fn();
    const onDiscountItem = vi.fn();
    const onAccessRouteChange = vi.fn();
    renderTable({
      onSelect,
      onSelectOccurrenceItem,
      onOpenOccurrences,
      onDiscountItem,
      onAccessRouteChange,
    });

    expect(screen.getByRole("columnheader", { name: "Data/hora inicial" })).toBeInTheDocument();
    expect(screen.getByText("15/09/2026 10:00")).toBeInTheDocument();
    expect(screen.getByText("15/09/2026 11:00")).toBeInTheDocument();
    const participants = screen.getByRole("region", {
      name: "Participantes do procedimento 30306027",
    });
    expect(within(participants).getByText("Dra. Marina Costa")).toBeInTheDocument();
    expect(within(participants).getByText("Anestesiologia (225151)")).toBeInTheDocument();
    expect(within(participants).getByRole("img", { name: "Status: Liberado" })).toBeInTheDocument();

    fireEvent.click(screen.getByText("Facectomia").closest("tr"));
    expect(onSelect).toHaveBeenCalledWith("5546-43");
    expect(onSelectOccurrenceItem).toHaveBeenCalledWith(honorarium);
    fireEvent.click(screen.getByRole("button", { name: "Alertas 1" }));
    expect(onOpenOccurrences).toHaveBeenCalledWith(honorarium);
    fireEvent.click(screen.getByRole("button", { name: "Glosar Item" }));
    expect(onDiscountItem).toHaveBeenCalledWith(expect.objectContaining({ accountNumber: "5546" }));

    fireEvent.click(screen.getByRole("button", { name: "Alterar Via de Acesso" }));
    expect(screen.getByRole("dialog", { name: "Alterar via de acesso" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Salvar via" }));
    expect(onAccessRouteChange).toHaveBeenCalledWith(honorarium, {
      code: "M",
      description: "Múltipla",
    });
  });

  it("prioriza glosa ativa sobre IE_STATUS desatualizado e mostra o status do domínio", () => {
    renderTable({
      items: [
        {
          ...honorarium,
          participants: [
            { ...honorarium.participants[0], status: "L", hasActiveGlosa: true },
            { ...honorarium.participants[0], id: "2", status: "P", hasActiveGlosa: false },
            { ...honorarium.participants[0], id: "3", status: "U", hasActiveGlosa: false },
            { ...honorarium.participants[0], id: "4", status: "C", hasActiveGlosa: false },
          ],
        },
      ],
    });

    expect(screen.getByRole("columnheader", { name: "Status" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Status: Glosa" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Status: Parcialmente liberado" })).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Status: Aguardando ação do usuário" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Status: Cancelado" })).toBeInTheDocument();
  });

  it("oculta valores e ações em itens glosados e desabilita ações para consulta", () => {
    renderTable({ isTotalDiscounted: true, isReadOnly: true }, { showAuditValues: false });

    expect(screen.getByRole("columnheader", { name: "Qtd. glosas" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Valor total" })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Ações" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Glosar Item" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Alterar Via de Acesso" })).not.toBeInTheDocument();
  });
});
