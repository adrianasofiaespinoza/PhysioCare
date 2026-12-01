// Base URL of the PhysioCare API. Set VITE_API_URL at build time; an empty value means
// "same origin" (used when Flask serves the built frontend).
export const API_URL: string = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:5000";

export const getPatients = async () => {
  const res = await fetch(`${API_URL}/patients`);
  const data = await res.json();
  return data.patients;
};


/** Message of a caught error, or ``fallback`` if it has none. */
export const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;
