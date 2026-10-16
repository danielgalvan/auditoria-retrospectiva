import { applicationState, useApplicationStateValue } from "../state/applicationState";

const AUTHENTICATED_SESSION_KEY = "authenticatedSession";
const AUTHENTICATED_SESSION_DATA_KEY = "authenticatedSessionData";
export const AUTHENTICATED_PROFILE_CHANGED_EVENT = "authenticated-profile-changed";
const PROFILE_ROLE_NAMES = {
  G: "Gestão",
  E: "Enfermagem",
  M: "Médica",
  V: "Visualização",
};

function normalizeRole(role) {
  return String(role || "")
    .trim()
    .toUpperCase();
}

export function hasAuthenticatedSession() {
  return applicationState.get(AUTHENTICATED_SESSION_KEY) === "true";
}

export function getAuthenticatedSession() {
  if (!hasAuthenticatedSession()) return null;
  try {
    return JSON.parse(applicationState.get(AUTHENTICATED_SESSION_DATA_KEY) || "null");
  } catch {
    return null;
  }
}

export function getAuthenticatedSessionValue(key) {
  return applicationState.get(key);
}

export function useAuthenticatedSessionValue(key, fallback = null) {
  return useApplicationStateValue(key, null) || fallback;
}

export function saveAuthenticatedSession(session) {
  const profileRole = normalizeRole(session.profile_role);
  const profileRoleName = session.profile_role_name || PROFILE_ROLE_NAMES[profileRole] || "";
  const authenticatedSession = {
    connection: session.connection || "",
    username: session.username || "",
    display_name: session.display_name || "",
    database: session.database || "",
    tasy_version: session.tasy_version || "",
    establishment: session.establishment ?? "",
    establishment_name: session.establishment_name || "",
    profile_name: session.profile_name || "",
    profile_role: profileRole,
    profile_role_name: profileRoleName,
    profile_code: String(session.profile_code ?? ""),
  };

  applicationState.setMany({
    connection: session.connection || "",
    username: session.username || "",
    loggedUser: session.display_name || "",
    database: session.database || "",
    tasyVersion: session.tasy_version || "",
    establishment: session.establishment ?? "",
    establishmentName: session.establishment_name || "",
    profileName: session.profile_name || "",
    profileRole,
    profileRoleName,
    profileCode: authenticatedSession.profile_code,
    [AUTHENTICATED_SESSION_DATA_KEY]: JSON.stringify(authenticatedSession),
    [AUTHENTICATED_SESSION_KEY]: "true",
  });
}

export function updateAuthenticatedProfile(profile) {
  const currentSession = getAuthenticatedSession();
  if (!currentSession) return;

  const profileRole = normalizeRole(profile.role);
  const profileRoleName = profile.roleName || PROFILE_ROLE_NAMES[profileRole] || "";
  const nextSession = {
    ...currentSession,
    profile_code: String(profile.profileCode ?? ""),
    profile_name: profile.profileName || "",
    profile_role: profileRole,
    profile_role_name: profileRoleName,
  };

  applicationState.setMany({
    profileCode: profile.profileCode ?? "",
    profileName: profile.profileName || "",
    profileRole,
    profileRoleName,
    [AUTHENTICATED_SESSION_DATA_KEY]: JSON.stringify(nextSession),
  });
  window.dispatchEvent(new Event(AUTHENTICATED_PROFILE_CHANGED_EVENT));
}

export function clearAuthenticatedSession() {
  applicationState.clear();
}
