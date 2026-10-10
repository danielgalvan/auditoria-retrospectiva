import { useCallback, useState } from "react";

export function useAuditAccountDetails() {
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(false);

  const toggleDetails = useCallback(() => {
    setIsDetailsExpanded((expanded) => !expanded);
  }, []);

  return { isDetailsExpanded, toggleDetails };
}
