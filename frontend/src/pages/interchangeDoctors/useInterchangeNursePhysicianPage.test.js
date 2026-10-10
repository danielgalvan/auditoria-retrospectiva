import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getInterchangeNursePhysicianLinks,
  setInterchangeNursePhysicianLink,
} from "../../services/interchange/doctors/interchangeDoctorsService";
import { useInterchangeNursePhysicianPage } from "./useInterchangeNursePhysicianPage";

vi.mock("../../services/interchange/doctors/interchangeDoctorsService", () => ({
  getInterchangeNursePhysicianLinks: vi.fn(),
  setInterchangeNursePhysicianLink: vi.fn(),
}));

vi.mock("../../hooks/useCatalogFilterPreferences", async () => {
  const { useState } = await import("react");
  return {
    useCatalogFilterPreferences: ({ initialFilters }) => {
      const [filters, setFilters] = useState(initialFilters);
      return {
        filters,
        setFilters,
        loadError: "",
        saveError: "",
        isSaving: false,
        retryLoad: vi.fn(),
        retrySave: vi.fn(),
      };
    },
  };
});

const teamMembers = [
  { code: "10", name: "Ana Enfermeira", username: "ana", role: "Enfermagem" },
  { code: "11", name: "Bia Enfermeira", username: "bia", role: "Enfermagem" },
  { code: "20", name: "Dr. Carlos", username: "carlos", role: "Médica" },
  { code: "30", name: "Gestor", username: "gestor", role: "Gestão" },
];

afterEach(() => vi.clearAllMocks());

describe("useInterchangeNursePhysicianPage", () => {
  it("carrega pares, filtra por usuário vinculado e limpa os filtros", async () => {
    getInterchangeNursePhysicianLinks.mockResolvedValue([
      {
        nurseMemberSequence: "10",
        doctorMemberSequence: "20",
        doctorName: "Dr. Carlos",
        doctorUsername: "carlos",
        active: true,
      },
      {
        nurseMemberSequence: "11",
        doctorMemberSequence: "99",
        doctorName: "Dra. Antiga",
        doctorUsername: "antiga",
        active: false,
      },
    ]);
    const { result } = renderHook(() => useInterchangeNursePhysicianPage(teamMembers));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.visibleNurses).toHaveLength(2);
    expect(result.current.visibleNurses[0].doctor.name).toBe("Dr. Carlos");
    expect(result.current.visibleNurses[1].doctor).toBeUndefined();

    act(() => {
      result.current.setDoctorFilter("antiga");
      result.current.setActiveFilter("inactive");
    });
    expect(result.current.visibleNurses.map(({ nurse }) => nurse.name)).toEqual(["Bia Enfermeira"]);

    act(() => result.current.clearFilters());
    expect(result.current.visibleNurses).toHaveLength(2);
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it("atualiza o vínculo e habilita o médico selecionado", async () => {
    getInterchangeNursePhysicianLinks.mockResolvedValue([]);
    setInterchangeNursePhysicianLink.mockResolvedValue({ active: true });
    const { result } = renderHook(() => useInterchangeNursePhysicianPage(teamMembers));
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.updateLink(teamMembers[0], "20", true);
    });

    expect(setInterchangeNursePhysicianLink).toHaveBeenCalledWith("10", "20", true);
    expect(result.current.visibleNurses[0].link).toMatchObject({
      doctorMemberSequence: "20",
      doctorName: "Dr. Carlos",
      active: true,
    });
    expect(result.current.feedback).toBe("Vínculo de Ana Enfermeira atualizado.");
    expect(result.current.busyNurseSequences).toEqual([]);
  });

  it("reverte a alteração e exibe a falha retornada pela Oracle", async () => {
    getInterchangeNursePhysicianLinks.mockResolvedValue([
      {
        nurseMemberSequence: "10",
        doctorMemberSequence: "20",
        doctorName: "Dr. Carlos",
        doctorUsername: "carlos",
        active: false,
      },
    ]);
    setInterchangeNursePhysicianLink.mockRejectedValue(new Error("Vínculo inválido."));
    const { result } = renderHook(() => useInterchangeNursePhysicianPage(teamMembers));
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.updateLink(teamMembers[0], "20", true);
    });

    expect(result.current.visibleNurses[0].link.active).toBe(false);
    expect(result.current.error).toBe("Vínculo inválido.");
    expect(result.current.feedback).toBe("");
  });

  it("permite repetir a consulta depois de uma falha de carregamento", async () => {
    getInterchangeNursePhysicianLinks
      .mockRejectedValueOnce(new Error("Falha Oracle."))
      .mockResolvedValueOnce([]);
    const { result } = renderHook(() => useInterchangeNursePhysicianPage(teamMembers));

    await waitFor(() => expect(result.current.error).toBe("Falha Oracle."));
    await act(async () => result.current.loadLinks());

    expect(result.current.error).toBe("");
    expect(result.current.loading).toBe(false);
    expect(getInterchangeNursePhysicianLinks).toHaveBeenCalledTimes(2);
  });
});
