import { useState } from "react";

function useItemDiscountReasonSelection({ item, motiveType, defaultMotiveId, reasons }) {
  const [reasonSelection, setReasonSelection] = useState({
    motiveType: null,
    id: item.discountReason || "",
  });
  const savedReasonIsAvailable = reasons.some(
    (option) => option.id === reasonSelection.id || option.description === reasonSelection.id,
  );
  const selectedReason =
    reasonSelection.motiveType === motiveType ||
    (reasonSelection.motiveType === null && savedReasonIsAvailable)
      ? reasons.find(
          (option) => option.id === reasonSelection.id || option.description === reasonSelection.id,
        )
      : reasons.find((option) => option.id === defaultMotiveId);

  function handleReasonChange(nextReason) {
    setReasonSelection({ motiveType, id: nextReason });
  }

  return { selectedReason, handleReasonChange };
}

export default useItemDiscountReasonSelection;
