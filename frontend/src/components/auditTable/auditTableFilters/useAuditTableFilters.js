import { useReducer, useRef, useState } from "react";

import { validateCompleteDateInputs } from "../../../utils/dateInputValidation";
import {
  DATE_OPTION_TITLES,
  DEFAULT_DATE_OPTIONS,
  VALUE_FILTERS,
  getActiveFilters,
  initialValues,
  reducer,
} from "./auditTableFilterModel";

export function useAuditTableFilters({
  onFilter,
  searchOnClear = true,
  dateOptions = DEFAULT_DATE_OPTIONS,
  noneDateValue = "",
  defaultDateValue = noneDateValue,
  defaultDateFrom = "",
  defaultDateTo = "",
  responsibleGroups = [],
  availableCriteria = [],
  initialFilters = null,
}) {
  const filtersRef = useRef(null);
  const [isOpen, setIsOpen] = useState(true);
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const [closeAutomatically, setCloseAutomatically] = useState(true);
  const [beneficiarySelected, setBeneficiarySelected] = useState(false);
  const [providerSelected, setProviderSelected] = useState(false);
  const [dateValidation, setDateValidation] = useState(null);
  const [values, dispatch] = useReducer(
    reducer,
    { initialFilters, defaultDateValue, defaultDateFrom, defaultDateTo },
    initialValues,
  );
  const activeFilters = getActiveFilters(
    values,
    responsibleGroups,
    dateOptions,
    noneDateValue,
    availableCriteria,
  );
  const setFilter = (field, value) => dispatch({ type: "set", field, value });

  async function clearFilters() {
    const next = initialValues({ defaultDateValue, defaultDateFrom, defaultDateTo });
    dispatch({ type: "reset", value: next });
    if (searchOnClear) await onFilter(next);
  }

  async function search() {
    if (!validateCompleteDateInputs(filtersRef.current, setDateValidation)) return;
    setDateValidation(null);
    const succeeded = await onFilter(values);
    if (succeeded && closeAutomatically) setIsOpen(false);
    return succeeded;
  }

  return {
    filtersRef,
    isOpen,
    setIsOpen,
    isSummaryOpen,
    setIsSummaryOpen,
    closeAutomatically,
    setCloseAutomatically,
    beneficiarySelected,
    setBeneficiarySelected,
    providerSelected,
    setProviderSelected,
    dateValidation,
    clearDateValidation: () => setDateValidation(null),
    values,
    setFilter,
    activeFilters,
    clearFilters,
    search,
  };
}

export { DATE_OPTION_TITLES, DEFAULT_DATE_OPTIONS, VALUE_FILTERS };
