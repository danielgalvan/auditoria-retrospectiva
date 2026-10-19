import { API_URL, getSessionConnection } from "../../common/apiConfig";

const CATALOG_FILTER_CONTEXTS = new Set([
  "classifications",
  "groups",
  "profiles",
  "discount_reasons",
  "tiss_glosa_reasons",
  "release_reasons",
  "interchange_doctors",
  "interchange_nurse_physician",
  "user_auditors",
  "occurrences",
]);
const MAX_CLASSIFICATION_SEQUENCE = 9_999_999_999;

function preferencePath(context, classificationSequence) {
  if (!CATALOG_FILTER_CONTEXTS.has(context)) {
    throw new Error("Contexto de filtros inválido.");
  }

  const query = new URLSearchParams({ connection: getSessionConnection() });
  if (context === "groups") {
    const sequence = Number(classificationSequence);
    if (
      !Number.isSafeInteger(sequence) ||
      sequence <= 0 ||
      sequence > MAX_CLASSIFICATION_SEQUENCE
    ) {
      throw new Error("Informe uma classificação válida para os filtros de grupos.");
    }
    query.set("classification_sequence", String(sequence));
  } else if (classificationSequence != null && Number(classificationSequence) !== 0) {
    throw new Error("Este contexto não aceita uma classificação.");
  }

  return `/catalog-filter-preferences/${context}?${query.toString()}`;
}

async function request(path, options) {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    ...options,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Não foi possível salvar os filtros do cadastro.");
  }

  return response.json();
}

export async function getCatalogFilterPreference(context, classificationSequence = null) {
  return request(preferencePath(context, classificationSequence));
}

export async function saveCatalogFilterPreference(context, filters, classificationSequence = null) {
  return request(preferencePath(context, classificationSequence), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filters }),
  });
}
