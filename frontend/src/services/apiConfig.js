export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5174";

export function getSessionConnection() {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");
  return connection;
}
