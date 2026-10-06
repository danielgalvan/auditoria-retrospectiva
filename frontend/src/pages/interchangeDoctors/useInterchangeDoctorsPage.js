import { useCallback, useEffect, useMemo, useState } from "react";

import {
  getInterchangeDoctorCatalog,
  setInterchangeDoctorActive,
} from "../../services/interchangeDoctorsService";

export function useInterchangeDoctorsPage() {
  const [doctors, setDoctors] = useState([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const loadDoctors = useCallback(async () => {
    setError("");
    try {
      setDoctors(await getInterchangeDoctorCatalog());
    } catch (loadError) {
      setError(loadError.message || "Não foi possível carregar os médicos do Tasy.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(loadDoctors);
  }, [loadDoctors]);

  const visibleDoctors = useMemo(() => {
    const normalizedFilter = filter.trim().toLocaleLowerCase("pt-BR");
    if (!normalizedFilter) return doctors;
    return doctors.filter(
      (doctor) =>
        doctor.name.toLocaleLowerCase("pt-BR").includes(normalizedFilter) ||
        String(doctor.code).includes(normalizedFilter),
    );
  }, [doctors, filter]);

  const asyncSetDoctorActive = useCallback(async (doctor, active) => {
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      await setInterchangeDoctorActive(doctor.code, active);
      setDoctors((current) =>
        current.map((item) => (item.code === doctor.code ? { ...item, active } : item)),
      );
      setFeedback(
        `${doctor.name} ${active ? "habilitado no" : "desabilitado do"} relatório de intercâmbio.`,
      );
    } catch (saveError) {
      setError(saveError.message || "Não foi possível alterar a situação do médico.");
    } finally {
      setBusy(false);
    }
  }, []);

  return {
    busy,
    doctors,
    error,
    feedback,
    filter,
    loading,
    loadDoctors,
    setFilter,
    visibleDoctors,
    setDoctorActive: asyncSetDoctorActive,
  };
}
