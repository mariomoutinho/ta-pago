/** A senha é preservada exatamente como digitada, inclusive espaços e Unicode. */
export const PASSWORD_MINIMUM_MESSAGE = 'Use pelo menos 6 caracteres na senha.';
export const INITIAL_PASSWORD_PREFIX = 'initial-pin:';
export const loginPasswordAllowed = (value: string) => /^\d{4}$/.test(value) || passwordHasMinimum(value);
export function passwordHasMinimum(value:string):boolean {
  return Array.from(value).length >= 6;
}
