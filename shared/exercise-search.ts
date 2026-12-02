/** Compara termos sem alterar os nomes exibidos ou armazenados. */
export function normalizeExerciseSearch(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}
