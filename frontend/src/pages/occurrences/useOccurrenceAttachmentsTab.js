import useOccurrenceAttachmentManagement from "./useOccurrenceAttachmentManagement";
import useOccurrenceAttachmentPreview from "./useOccurrenceAttachmentPreview";
import useOccurrenceAttachmentsData from "./useOccurrenceAttachmentsData";

function useOccurrenceAttachmentsTab({ occurrenceSequence, isActive }) {
  const data = useOccurrenceAttachmentsData({ occurrenceSequence, isActive });
  const preview = useOccurrenceAttachmentPreview({
    occurrenceSequence,
    isActive,
    attachments: data.attachments,
  });
  const management = useOccurrenceAttachmentManagement({
    occurrenceSequence,
    selectedSequence: preview.selectedSequence,
    selectedAttachment: preview.selectedAttachment,
    setSelectedSequence: preview.setSelectedSequence,
    loadAttachments: data.loadAttachments,
    clearPreview: preview.clearPreview,
    clearSelectedAttachment: preview.clearSelectedAttachment,
  });

  return {
    ...data,
    ...preview,
    ...management,
  };
}

export default useOccurrenceAttachmentsTab;
