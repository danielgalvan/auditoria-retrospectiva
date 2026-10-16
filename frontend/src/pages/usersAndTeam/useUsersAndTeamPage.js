import { useCallback, useEffect, useMemo, useState } from "react";

import {
  clearUserAuditorRoles,
  getUserAuditorCatalog,
  setUserAuditorRoles,
} from "../../services/admin/profiles/userAuditorsService";
import { getInterchangeDoctorCatalog } from "../../services/interchange/doctors/interchangeDoctorsService";
import { normalizeFilterText } from "../../utils/normalizeFilterText";
import { USER_AUDITOR_ROLE_OPTIONS } from "../profileAuditors/profileAuditorOptions";

function roleLabel(role, options) {
  return options.find(([value, label]) => value === role || label === role)?.[1] || "";
}

function roleValue(role, options) {
  return options.find(([value, label]) => value === role || label === role)?.[0] || role;
}

function makeUnifiedRows(userAuditors, teamMembers) {
  const rows = new Map();
  userAuditors.forEach((user) => {
    const username = String(user.username || "").trim();
    if (!username) return;
    rows.set(`user:${username.toLocaleLowerCase("pt-BR")}`, {
      key: `user:${username.toLocaleLowerCase("pt-BR")}`,
      username,
      name: user.name || username,
      interfaceUser: user,
    });
  });

  teamMembers.forEach((member) => {
    const username = String(member.username || "").trim();
    const key = username ? `user:${username.toLocaleLowerCase("pt-BR")}` : `member:${member.code}`;
    const existing = rows.get(key);
    if (existing) {
      if (!existing.name || existing.name === existing.username) existing.name = member.name;
      existing.interfaceUser.teamMember = Boolean(
        existing.interfaceUser.teamMember || member.tasyStatus === "A",
      );
      return;
    }
    rows.set(key, {
      key,
      username,
      name: member.name || username || `Membro ${member.code}`,
      interfaceUser: {
        username,
        name: member.name || username || `Membro ${member.code}`,
        role: null,
        eligible: false,
        teamMember: member.tasyStatus === "A",
        configured: false,
      },
    });
  });

  return [...rows.values()].sort((left, right) =>
    left.name.localeCompare(right.name, "pt-BR", { sensitivity: "base" }),
  );
}

export function useUsersAndTeamPage() {
  const [userAuditors, setUserAuditors] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [filter, setFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [tasyLinkFilter, setTasyLinkFilter] = useState("all");
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [bulkRole, setBulkRole] = useState("");

  const loadDirectory = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const [auditors, members] = await Promise.all([
        getUserAuditorCatalog(),
        getInterchangeDoctorCatalog(),
      ]);
      setUserAuditors(auditors);
      setTeamMembers(members);
    } catch (loadError) {
      setError(loadError.message || "Não foi possível carregar os usuários e a equipe.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(loadDirectory);
  }, [loadDirectory]);

  const rows = useMemo(
    () => makeUnifiedRows(userAuditors, teamMembers),
    [userAuditors, teamMembers],
  );
  const visibleRows = useMemo(() => {
    const normalizedFilter = normalizeFilterText(filter);
    return rows.filter(({ name, username, interfaceUser }) => {
      const matchesText =
        !normalizedFilter ||
        normalizeFilterText(name).includes(normalizedFilter) ||
        normalizeFilterText(username).includes(normalizedFilter);
      const role = roleValue(interfaceUser?.role || "", USER_AUDITOR_ROLE_OPTIONS);
      const matchesRole =
        roleFilter === "all" || (roleFilter === "none" ? !role : role === roleFilter);
      const functionEligible = Boolean(interfaceUser?.functionEligible ?? interfaceUser?.eligible);
      const teamMember = Boolean(interfaceUser?.teamMember);
      const matchesTasyLink =
        tasyLinkFilter === "all" ||
        (tasyLinkFilter === "both" && functionEligible && teamMember) ||
        (tasyLinkFilter === "function" && functionEligible && !teamMember) ||
        (tasyLinkFilter === "team" && !functionEligible && teamMember) ||
        (tasyLinkFilter === "none" && !functionEligible && !teamMember);
      return matchesText && matchesRole && matchesTasyLink;
    });
  }, [filter, roleFilter, rows, tasyLinkFilter]);

  const selectedRows = rows.filter((row) => selectedKeys.includes(row.key));
  const selectedInterfaceUsers = selectedRows
    .filter(
      (row) =>
        row.interfaceUser?.username && (row.interfaceUser.eligible || row.interfaceUser.teamMember),
    )
    .map((row) => row.interfaceUser);
  const selectedInterfaceUsersWithRole = selectedRows
    .map((row) => row.interfaceUser)
    .filter((user) => user?.username && user.role && user.configured);
  const allVisibleSelected =
    visibleRows.length > 0 && visibleRows.every((row) => selectedKeys.includes(row.key));
  const someVisibleSelected = visibleRows.some((row) => selectedKeys.includes(row.key));

  const toggleRow = useCallback((key) => {
    setSelectedKeys((current) =>
      current.includes(key) ? current.filter((selected) => selected !== key) : [...current, key],
    );
  }, []);

  const toggleVisibleRows = useCallback(
    (checked) => {
      const visibleKeys = visibleRows.map((row) => row.key);
      setSelectedKeys((current) =>
        checked
          ? [...new Set([...current, ...visibleKeys])]
          : current.filter((key) => !visibleKeys.includes(key)),
      );
    },
    [visibleRows],
  );

  const clearSelection = useCallback(() => setSelectedKeys([]), []);

  const applyRole = useCallback(async () => {
    if (!bulkRole || selectedInterfaceUsers.length === 0) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const usernames = selectedInterfaceUsers.map((user) => user.username);
      const result = await setUserAuditorRoles(usernames, bulkRole);
      const appliedRole = roleLabel(bulkRole, USER_AUDITOR_ROLE_OPTIONS);
      setFeedback(`Papel “${appliedRole}” aplicado a ${result.updatedCount} usuário(s).`);
      clearSelection();
      setBulkRole("");
      await loadDirectory();
    } catch (saveError) {
      setError(saveError.message || "Não foi possível alterar os papéis dos usuários.");
    } finally {
      setBusy(false);
    }
  }, [bulkRole, clearSelection, loadDirectory, selectedInterfaceUsers]);

  const removeInterfaceRole = useCallback(async () => {
    if (selectedInterfaceUsersWithRole.length === 0) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const usernames = selectedInterfaceUsersWithRole.map((user) => user.username);
      const result = await clearUserAuditorRoles(usernames);
      setFeedback(`Papel removido de ${result.deletedCount} usuário(s).`);
      clearSelection();
      await loadDirectory();
    } catch (saveError) {
      setError(saveError.message || "Não foi possível remover os papéis dos usuários.");
    } finally {
      setBusy(false);
    }
  }, [clearSelection, loadDirectory, selectedInterfaceUsersWithRole]);

  return {
    allVisibleSelected,
    applyRole,
    clearSelection,
    error,
    feedback,
    filter,
    loading,
    loadDirectory,
    removeInterfaceRole,
    rows,
    selectedInterfaceUsers,
    selectedInterfaceUsersWithRole,
    selectedKeys,
    selectedRows,
    setFilter,
    setRoleFilter,
    setTasyLinkFilter,
    bulkRole,
    roleFilter,
    tasyLinkFilter,
    setBulkRole,
    someVisibleSelected,
    teamMembers,
    toggleRow,
    toggleVisibleRows,
    visibleRows,
    busy,
  };
}
