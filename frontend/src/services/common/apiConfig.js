import { getAuthenticatedSessionValue } from "../../utils/authenticatedSession";

function getDefaultApiUrl() {
  if (typeof window !== "undefined") {
    const { hostname } = window.location;
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return `http://${hostname}:5174`;
    }
  }
  return "http://localhost:5174";
}

export const API_URL = import.meta.env.VITE_API_URL || getDefaultApiUrl();

export function getSessionConnection() {
  const connection = getAuthenticatedSessionValue("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");
  return connection;
}

export function getSessionConnectionQuery() {
  return new URLSearchParams({ connection: getSessionConnection() }).toString();
}
