// Name rules shared by sign-up and Profile's Change Name page. Also enforced by the database (profiles checks in
// migration 20261205120000_passwordless_signup.sql) and the Edge Function student-sign-in.
export const MAX_NAME_LENGTH = 30;

export function nameError(name: string, label: 'first name' | 'last name'): string | undefined {
  const trimmed = name.trim();
  if (!trimmed) return `Enter your ${label}.`;
  if (trimmed.length > MAX_NAME_LENGTH) return `Keep it under ${MAX_NAME_LENGTH} characters.`;
  return undefined;
}
