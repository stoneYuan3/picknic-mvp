// Account field rules shared by sign-up, Profile's change forms and the forgotten-password reset.
// The nickname limit is also enforced by the database (migration 20261130120000_nickname_length.sql).
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_NICKNAME_LENGTH = 30;

export function nicknameError(nickname: string): string | undefined {
  const trimmed = nickname.trim();
  if (!trimmed) return 'Enter a nickname.';
  if (trimmed.length > MAX_NICKNAME_LENGTH) return `Keep it under ${MAX_NICKNAME_LENGTH} characters.`;
  return undefined;
}

export function passwordError(password: string): string | undefined {
  return password.length < MIN_PASSWORD_LENGTH ? `Use at least ${MIN_PASSWORD_LENGTH} characters.` : undefined;
}
