import { useCallback, useState } from "react";

export function useAuditAccountDetails() {
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(false);

  const toggleDetails = useCallback(() => {
    setIsDetailsExpanded((expanded) => !expanded);
  }, []);

  const collapseDetails = useCallback(() => setIsDetailsExpanded(false), []);

  return { isDetailsExpanded, toggleDetails, collapseDetails };
}
