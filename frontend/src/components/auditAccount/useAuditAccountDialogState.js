import { useState } from "react";

function useAuditAccountDialogState() {
  const [activeTab, setActiveTab] = useState("Conta geral");
  const [occurrenceDialogItem, setOccurrenceDialogItem] = useState(null);
  const [itemOpinionsDialogItem, setItemOpinionsDialogItem] = useState(null);
  const [itemHistoryDialogItem, setItemHistoryDialogItem] = useState(null);
  const [pendingIssueDialogItem, setPendingIssueDialogItem] = useState(null);
  const [pendingIssueTarget, setPendingIssueTarget] = useState(null);

  function handleTabChange(tab) {
    setActiveTab(tab);
    setOccurrenceDialogItem(null);
    setItemOpinionsDialogItem(null);
    setItemHistoryDialogItem(null);
    setPendingIssueTarget(null);
  }

  function handleOpenPendingIssues(item) {
    setOccurrenceDialogItem(null);
    setPendingIssueDialogItem(item);
  }

  function handleOpenItemOpinions(item) {
    setOccurrenceDialogItem(null);
    setItemOpinionsDialogItem(item);
  }

  function handleOpenItemHistory(item) {
    setOccurrenceDialogItem(null);
    setItemOpinionsDialogItem(null);
    setItemHistoryDialogItem(item);
  }

  return {
    activeTab,
    setActiveTab,
    handleTabChange,
    handleOpenPendingIssues,
    handleOpenItemOpinions,
    handleOpenItemHistory,
    occurrenceDialogItem,
    setOccurrenceDialogItem,
    itemOpinionsDialogItem,
    setItemOpinionsDialogItem,
    itemHistoryDialogItem,
    setItemHistoryDialogItem,
    pendingIssueDialogItem,
    setPendingIssueDialogItem,
    pendingIssueTarget,
    setPendingIssueTarget,
  };
}

export default useAuditAccountDialogState;
