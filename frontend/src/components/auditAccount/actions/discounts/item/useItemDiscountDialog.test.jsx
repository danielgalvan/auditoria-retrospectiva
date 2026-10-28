import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import useItemDiscountDialog from "./useItemDiscountDialog";

const mocks = vi.hoisted(() => ({
  getAuditOccurrences: vi.fn(),
  addTissGlosaToBillingItem: vi.fn(),
  useDiscountReasons: vi.fn(),
  useTissGlosaReasons: vi.fn(),
  useAuditValuesVisibility: vi.fn(),
  useInterfaceConfiguration: vi.fn(),
}));

vi.mock("../../../../../services/audit/observations/auditOccurrencesService", () => ({
  getAuditOccurrences: mocks.getAuditOccurrences,
}));
vi.mock("../../../../../services/audit/items/billingItemsService", () => ({
  addTissGlosaToBillingItem: mocks.addTissGlosaToBillingItem,
}));
vi.mock("./useDiscountReasons", () => ({ useDiscountReasons: mocks.useDiscountReasons }));
vi.mock("./useTissGlosaReasons", () => ({ useTissGlosaReasons: mocks.useTissGlosaReasons }));
vi.mock("../../../../../contexts/interfaceConfiguration", () => ({
  useAuditValuesVisibility: mocks.useAuditValuesVisibility,
  useInterfaceConfiguration: mocks.useInterfaceConfiguration,
}));

const item = {
  id: "material-1",
  accountNumber: 5546,
  materialAccountId: 36975,
  procedureAccountId: null,
  procedureParticipantId: null,
  billedQuantity: 10,
  discountedItemQuantity: 0,
  unitValue: 10,
  currentValue: 100,
  discountReason: "release-2",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getAuditOccurrences.mockResolvedValue({ occurrences: [] });
  mocks.useDiscountReasons.mockImplementation((type) => ({
    reasons: [{ id: type === "N" ? "glosa-1" : "release-2", description: "Motivo" }],
    loadError: "",
  }));
  mocks.useTissGlosaReasons.mockReturnValue({ reasons: [], loading: false, loadError: "" });
  mocks.useAuditValuesVisibility.mockReturnValue(true);
  mocks.useInterfaceConfiguration.mockReturnValue({
    discountQuantityInput: "released",
    defaultReleaseMotiveId: "release-2",
    defaultGlosaMotiveId: "glosa-1",
  });
});

afterEach(() => cleanup());

describe("useItemDiscountDialog", () => {
  it("calcula quantidades e valores a partir da quantidade liberada", async () => {
    mocks.getAuditOccurrences.mockResolvedValue({ occurrences: [] });
    const { result } = renderHook(() =>
      useItemDiscountDialog({ auditNumber: 3702, transactionId: 865, item }),
    );
    await waitFor(() => expect(result.current.currentGlosasLoading).toBe(false));

    expect(result.current.totalQuantity).toBe(10);
    expect(result.current.currentReleasedQuantity).toBe(10);
    expect(result.current.currentDiscountedQuantity).toBe(0);
    expect(result.current.canConfirm).toBe(true);

    act(() => result.current.handleQuantityChange({ target: { value: "3" } }));
    expect(result.current.currentReleasedQuantity).toBe(3);
    expect(result.current.currentDiscountedQuantity).toBe(7);
    expect(result.current.discountValue).toBe(70);
    expect(result.current.finalValue).toBe(30);
  });

  it("valida limites e aplica a opção de glosa total", async () => {
    const { result } = renderHook(() =>
      useItemDiscountDialog({ auditNumber: 3702, transactionId: 865, item }),
    );
    await waitFor(() => expect(result.current.currentGlosasLoading).toBe(false));

    act(() => result.current.handleQuantityChange({ target: { value: "11" } }));
    expect(result.current.quantityInputs.released).toBe("");
    expect(result.current.error).toMatch(/entre zero e a quantidade apresentada/i);
    expect(result.current.canConfirm).toBe(false);

    act(() => result.current.handleTotalItemDiscountChange({ target: { checked: true } }));
    expect(result.current.quantityInputs.released).toBe("0");
    expect(result.current.isTotalItemDiscount).toBe(true);
    expect(result.current.motiveType).toBe("N");
    expect(result.current.selectedReason.id).toBe("glosa-1");
  });

  it("adiciona glosa TISS e mantém apenas códigos do item corrente", async () => {
    const occurrences = [
      {
        id: 1,
        type: "Glosa",
        active: true,
        code: " 1602 ",
        materialAccountId: 36975,
        procedureAccountId: null,
        procedureParticipantId: null,
      },
      {
        id: 2,
        type: "Glosa",
        active: true,
        code: "9999",
        materialAccountId: 999,
        procedureAccountId: null,
        procedureParticipantId: null,
      },
    ];
    mocks.addTissGlosaToBillingItem.mockResolvedValue({ occurrences });
    const { result } = renderHook(() =>
      useItemDiscountDialog({ auditNumber: 3702, transactionId: 865, item }),
    );
    await waitFor(() => expect(result.current.currentGlosasLoading).toBe(false));

    await act(async () => {
      await result.current.handleAddTissReason({ sequence: 1707 });
    });

    expect(mocks.addTissGlosaToBillingItem).toHaveBeenCalledWith(3702, 865, item, 1707);
    expect(result.current.currentGlosas).toEqual([occurrences[0]]);
    expect(result.current.activeTissCodes).toEqual(["1602"]);
    expect(result.current.isAddingTissReason).toBe(false);
  });

  it("bloqueia a confirmação quando as glosas atuais não puderam ser carregadas", async () => {
    mocks.getAuditOccurrences.mockRejectedValue(new Error("Sem conexão"));
    const { result } = renderHook(() =>
      useItemDiscountDialog({ auditNumber: 3702, transactionId: 865, item }),
    );

    await waitFor(() => expect(result.current.currentGlosasLoading).toBe(false));
    expect(result.current.currentGlosasError).toBe("Sem conexão");
    expect(result.current.canConfirm).toBe(false);
  });

  it("trata participante de honorário como uma unidade e oculta valores", async () => {
    mocks.useAuditValuesVisibility.mockReturnValue(true);
    const participant = {
      ...item,
      isHonorariaParticipant: true,
      procedureParticipantId: 7652,
      billedQuantity: 8,
      currentValue: 300,
    };
    const { result } = renderHook(() =>
      useItemDiscountDialog({ auditNumber: 3702, transactionId: 865, item: participant }),
    );
    await waitFor(() => expect(result.current.currentGlosasLoading).toBe(false));

    expect(result.current.totalQuantity).toBe(1);
    expect(result.current.currentReleasedQuantity).toBe(1);
    expect(result.current.showAuditValues).toBe(false);
  });
});
