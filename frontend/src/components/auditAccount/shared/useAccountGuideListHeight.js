import { useEffect, useRef } from "react";

export function useAccountGuideListHeight() {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const updateAvailableHeight = () => {
      const { top } = container.getBoundingClientRect();
      const footer = container.querySelector(".account-footer");
      const footerTop = footer?.getBoundingClientRect().top ?? window.innerHeight - 90;
      const availableHeight = Math.max(160, footerTop - top - 8);
      container.style.setProperty("--account-guide-list-max-height", `${availableHeight}px`);
    };

    updateAvailableHeight();
    window.addEventListener("resize", updateAvailableHeight);
    window.addEventListener("scroll", updateAvailableHeight, true);

    return () => {
      window.removeEventListener("resize", updateAvailableHeight);
      window.removeEventListener("scroll", updateAvailableHeight, true);
    };
  }, []);

  return containerRef;
}
