import { useState } from "react";

import { parseCurrency } from "../../../../../utils/currency";

function useItemDiscountQuantities({
  item,
  isHonorariaParticipant,
  isReleasedQuantityInput,
  defaultReleaseMotiveId,
  defaultGlosaMotiveId,
}) {
  const totalQuantity = isHonorariaParticipant ? 1 : Number(item.billedQuantity) || 0;
  const initialDiscountedQuantity = Number(item.discountedItemQuantity) || 0;
  const [quantityInputs, setQuantityInputs] = useState(() => {
    if (isReleasedQuantityInput) {
      const initialReleasedQuantity = item.revertDiscount
        ? totalQuantity
        : Math.max(0, totalQuantity - initialDiscountedQuantity);
      return { released: String(initialReleasedQuantity) };
    }
    const initialGlosedQuantity = item.revertDiscount
      ? 0
      : initialDiscountedQuantity > 0
        ? initialDiscountedQuantity
        : totalQuantity;
    return { discounted: String(initialGlosedQuantity) };
  });
  const enteredQuantity = isHonorariaParticipant
    ? "1"
    : isReleasedQuantityInput
      ? quantityInputs.released
      : quantityInputs.discounted;
  const enteredNumber = Number(enteredQuantity) || 0;
  const isCounterDecision =
    !isHonorariaParticipant && enteredQuantity !== "" && enteredNumber === 0;
  const motiveType = isHonorariaParticipant
    ? isReleasedQuantityInput
      ? "S"
      : "N"
    : isReleasedQuantityInput
      ? isCounterDecision
        ? "N"
        : "S"
      : isCounterDecision
        ? "S"
        : "N";
  const defaultMotiveId = isCounterDecision
    ? isReleasedQuantityInput
      ? defaultGlosaMotiveId
      : defaultReleaseMotiveId
    : item.revertDiscount && motiveType === "S"
      ? defaultReleaseMotiveId
      : "";
  const [error, setError] = useState("");

  const unitValue = parseCurrency(item.unitValue);
  const totalValue = parseCurrency(item.currentValue);
  const currentDiscountedQuantity = isHonorariaParticipant
    ? isReleasedQuantityInput
      ? 0
      : 1
    : enteredQuantity === ""
      ? 0
      : isReleasedQuantityInput
        ? Math.max(0, totalQuantity - enteredNumber)
        : Math.min(totalQuantity, enteredNumber);
  const currentReleasedQuantity = isHonorariaParticipant
    ? isReleasedQuantityInput
      ? 1
      : 0
    : Math.max(0, totalQuantity - currentDiscountedQuantity);
  const isTotalItemDiscount =
    totalQuantity > 0 &&
    enteredQuantity !== "" &&
    (isReleasedQuantityInput ? enteredNumber === 0 : enteredNumber >= totalQuantity);
  const isValidItemDiscount = isHonorariaParticipant
    ? true
    : totalQuantity > 0 &&
      enteredQuantity !== "" &&
      enteredNumber >= 0 &&
      enteredNumber <= totalQuantity;
  const discountValue = isTotalItemDiscount ? totalValue : currentDiscountedQuantity * unitValue;
  const finalValue = totalValue - discountValue;

  function handleTotalItemDiscountChange(event) {
    const checked = event.target.checked;
    setError("");
    if (checked) {
      setQuantityInputs(
        isReleasedQuantityInput ? { released: "0" } : { discounted: String(totalQuantity) },
      );
    } else {
      setQuantityInputs(
        isReleasedQuantityInput ? { released: String(totalQuantity) } : { discounted: "" },
      );
    }
  }

  function handleQuantityChange(event) {
    const value = event.target.value;
    const quantity = Number(value);

    if (value && (quantity > totalQuantity || quantity < 0)) {
      setQuantityInputs({ [isReleasedQuantityInput ? "released" : "discounted"]: "" });
      setError(
        `A quantidade ${isReleasedQuantityInput ? "liberada" : "glosada"} deve estar entre zero e a quantidade apresentada.`,
      );
      return;
    }

    setError("");
    setQuantityInputs({ [isReleasedQuantityInput ? "released" : "discounted"]: value });
  }

  return {
    totalQuantity,
    quantityInputs,
    enteredQuantity,
    motiveType,
    defaultMotiveId,
    currentDiscountedQuantity,
    currentReleasedQuantity,
    isTotalItemDiscount,
    isValidItemDiscount,
    totalValue,
    discountValue,
    finalValue,
    error,
    setError,
    setQuantityInputs,
    handleTotalItemDiscountChange,
    handleQuantityChange,
  };
}

export default useItemDiscountQuantities;
