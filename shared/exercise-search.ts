/** Compara termos sem alterar os nomes exibidos ou armazenados. */
export function normalizeExerciseSearch(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/** Cada trecho precisa aparecer no nome; a ordem e a distância entre eles são livres. */
export function matchesExerciseSearch(name: string, query: string): boolean {
  const normalized = normalizeExerciseSearch(name);
  return normalizeExerciseSearch(query).split(/\s+/).filter(Boolean).every(term => normalized.includes(term));
}
