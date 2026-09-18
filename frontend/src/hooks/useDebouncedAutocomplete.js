import { useEffect, useRef, useState } from "react";

/** Centraliza debounce, descarte de respostas antigas e limpeza de sugestões. */
export function useDebouncedAutocomplete(searchFunction, { delay = 300, minLength = 3 } = {}) {
  const [suggestions, setSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const timeoutRef = useRef(null);
  const requestRef = useRef(0);

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  function clear() {
    clearTimeout(timeoutRef.current);
    requestRef.current += 1;
    setSuggestions([]);
    setIsSearching(false);
  }

  function search(value) {
    clearTimeout(timeoutRef.current);
    const requestId = ++requestRef.current;
    const term = value.trim();

    if (term.length < minLength) {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    timeoutRef.current = window.setTimeout(async () => {
      try {
        const nextSuggestions = await searchFunction(term);
        if (requestId === requestRef.current) setSuggestions(nextSuggestions);
      } catch (error) {
        console.error("Erro ao buscar sugestões:", error);
        if (requestId === requestRef.current) setSuggestions([]);
      } finally {
        if (requestId === requestRef.current) setIsSearching(false);
      }
    }, delay);
  }

  return { clear, isSearching, search, suggestions };
}
