import { useCallback, useEffect, useState } from "react";

import { getOccurrenceAttachments } from "../../services/admin/catalogs/occurrenceAttachmentsService";

function useOccurrenceAttachmentsData({ occurrenceSequence, isActive }) {
  const [attachments, setAttachments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const loadAttachments = useCallback(
    async (isCurrent = () => true) => {
      if (isCurrent()) setLoading(true);
      setLoadError("");
      try {
        const result = await getOccurrenceAttachments(occurrenceSequence);
        if (isCurrent()) setAttachments(result);
        return result;
      } catch (error) {
        if (isCurrent()) setLoadError(error.message || "Não foi possível consultar os anexos.");
        return null;
      } finally {
        if (isCurrent()) setLoading(false);
      }
    },
    [occurrenceSequence],
  );

  useEffect(() => {
    if (!isActive) return undefined;

    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadAttachments(() => active);
    });
    return () => {
      active = false;
    };
  }, [isActive, loadAttachments]);

  return { attachments, loading, loadError, loadAttachments };
}

export default useOccurrenceAttachmentsData;
