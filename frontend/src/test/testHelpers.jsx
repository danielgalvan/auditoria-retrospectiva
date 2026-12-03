import { render } from "@testing-library/react";

import { InterfaceConfigurationContext } from "../contexts/interfaceConfiguration";

export function renderInGlosaMode(ui, configuration = {}) {
  return render(
    <InterfaceConfigurationContext.Provider
      value={{
        showAuditValues: true,
        loading: false,
        discountQuantityInput: "discounted",
        ...configuration,
      }}
    >
      {ui}
    </InterfaceConfigurationContext.Provider>,
  );
}

export function createDataTransfer() {
  const values = {};
  return {
    effectAllowed: "",
    dropEffect: "",
    setData: (type, value) => {
      values[type] = value;
    },
    getData: (type) => values[type] ?? "",
  };
}
