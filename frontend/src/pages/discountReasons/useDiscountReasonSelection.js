import { useState } from "react";

export function useDiscountReasonSelection(visibleCatalog, onBulkChange) {
  const [selectedSequences, setSelectedSequences] = useState([]);
  const [bulkActive, setBulkActive] = useState("");
  const [bulkRequiresOpinion, setBulkRequiresOpinion] = useState("");

  const visibleSequences = visibleCatalog.map((reason) => reason.sequence);
  const allVisibleSelected =
    visibleSequences.length > 0 &&
    visibleSequences.every((sequence) => selectedSequences.includes(sequence));
  const someVisibleSelected = visibleSequences.some((sequence) =>
    selectedSequences.includes(sequence),
  );

  function toggleReason(sequence) {
    setSelectedSequences((current) =>
      current.includes(sequence)
        ? current.filter((item) => item !== sequence)
        : [...current, sequence],
    );
  }

  function toggleVisible(checked) {
    setSelectedSequences((current) => {
      const next = new Set(current);
      visibleSequences.forEach((sequence) =>
        checked ? next.add(sequence) : next.delete(sequence),
      );
      return [...next];
    });
  }

  async function applyBulkChanges() {
    const changes = {};
    if (bulkActive !== "") changes.active = bulkActive === "active";
    if (bulkRequiresOpinion !== "") {
      changes.requires_opinion = bulkRequiresOpinion === "required";
    }
    if (!selectedSequences.length || !Object.keys(changes).length) return;

    const saved = await onBulkChange(selectedSequences, changes);
    if (saved) {
      setSelectedSequences([]);
      setBulkActive("");
      setBulkRequiresOpinion("");
    }
  }

  return {
    selectedSequences,
    bulkActive,
    setBulkActive,
    bulkRequiresOpinion,
    setBulkRequiresOpinion,
    allVisibleSelected,
    someVisibleSelected,
    toggleReason,
    toggleVisible,
    applyBulkChanges,
  };
}
