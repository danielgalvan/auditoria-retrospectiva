const AUTHENTICATED_SESSION_KEY = "authenticatedSession";
export const AUTHENTICATED_PROFILE_CHANGED_EVENT = "authenticated-profile-changed";
const PROFILE_ROLE_NAMES = { G: "Gestão", E: "Enfermagem", M: "Médica" };

const SESSION_KEYS = [
  "connection",
  "username",
  "loggedUser",
  "database",
  "tasyVersion",
  "establishment",
  "establishmentName",
  "profileName",
  "profileRole",
  "profileRoleName",
  "profileCode",
];

export function hasAuthenticatedSession() {
  return sessionStorage.getItem(AUTHENTICATED_SESSION_KEY) === "true";
}

export function saveAuthenticatedSession(session) {
  sessionStorage.setItem("connection", session.connection);
  sessionStorage.setItem("username", session.username);
  sessionStorage.setItem("loggedUser", session.display_name);
  sessionStorage.setItem("database", session.database);
  sessionStorage.setItem("tasyVersion", session.tasy_version);
  sessionStorage.setItem("establishment", String(session.establishment));
  sessionStorage.setItem("establishmentName", session.establishment_name);
  sessionStorage.setItem("profileName", session.profile_name);
  sessionStorage.setItem(
    "profileRole",
    String(session.profile_role || "")
      .trim()
      .toUpperCase(),
  );
  sessionStorage.setItem(
    "profileRoleName",
    session.profile_role_name ||
      PROFILE_ROLE_NAMES[
        String(session.profile_role || "")
          .trim()
          .toUpperCase()
      ] ||
      "",
  );
  sessionStorage.setItem("profileCode", String(session.profile_code ?? ""));
  sessionStorage.setItem(AUTHENTICATED_SESSION_KEY, "true");
}

export function updateAuthenticatedProfile(profile) {
  sessionStorage.setItem("profileCode", String(profile.profileCode));
  sessionStorage.setItem("profileName", profile.profileName);
  sessionStorage.setItem(
    "profileRole",
    String(profile.role || "")
      .trim()
      .toUpperCase(),
  );
  sessionStorage.setItem("profileRoleName", profile.roleName || "");
  window.dispatchEvent(new Event(AUTHENTICATED_PROFILE_CHANGED_EVENT));
}

export function clearAuthenticatedSession() {
  SESSION_KEYS.forEach((key) => sessionStorage.removeItem(key));
  sessionStorage.removeItem(AUTHENTICATED_SESSION_KEY);
}
