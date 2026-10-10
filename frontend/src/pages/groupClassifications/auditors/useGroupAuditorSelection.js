import { useState } from "react";

export function useGroupAuditorSelection(groups) {
  const [selectedGroupSequences, setSelectedGroupSequences] = useState([]);

  function clearSelection() {
    setSelectedGroupSequences([]);
  }

  function isSelectedGroup(sequence) {
    return selectedGroupSequences.includes(sequence);
  }

  function toggleGroupSelection(sequence) {
    setSelectedGroupSequences((current) =>
      current.includes(sequence)
        ? current.filter((selectedSequence) => selectedSequence !== sequence)
        : [...current, sequence],
    );
  }

  function toggleFilteredSelection(checked, filteredGroups) {
    const filteredSequences = filteredGroups.map((group) => group.sequence);
    setSelectedGroupSequences((current) => {
      if (checked) return [...new Set([...current, ...filteredSequences])];
      return current.filter((sequence) => !filteredSequences.includes(sequence));
    });
  }

  const selectedGroup =
    selectedGroupSequences.length === 1
      ? groups.find((group) => group.sequence === selectedGroupSequences[0])
      : null;

  return {
    clearSelection,
    isSelectedGroup,
    selectedGroup,
    selectedGroupSequences,
    toggleFilteredSelection,
    toggleGroupSelection,
  };
}
