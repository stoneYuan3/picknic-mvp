// Passwordless sign-up and sign-in in one (#doc/claude-plans/passwordless-signup.md). The Sign Up form sends first
// name, last name, student union and student email; if the email's domain belongs to the union, this creates the
// user (or finds the existing one, which then gets the new names) and returns a one-time magic-link token hash. No
// email is sent: the app exchanges the hash for a session with verifyOtp({ token_hash, type: 'magiclink' }), on the
// device, so Supabase's per-IP limit on token checks applies to each phone rather than to this function.
//
// Called by the app before sign-in, so verify_jwt = false (supabase/config.toml). SUPABASE_URL and
// SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';

const MAX_NAME_LENGTH = 30; // same as src/lib/account-rules.ts and the profiles checks
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type RequestBody = { firstName?: unknown; lastName?: unknown; unionId?: unknown; email?: unknown };

// error codes are mapped to friendly text by src/lib/auth-errors.ts
function reply(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

// Unexpected failures: the cause goes to Edge Functions → student-sign-in → Logs; the app shows a generic message
function fail(step: string, error: { message?: string; code?: string } | null): Response {
  console.error(`student-sign-in: ${step} failed`, error?.code ?? '', error?.message ?? '');
  return reply(500, { error: 'server_error' });
}

function cleanName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length >= 1 && trimmed.length <= MAX_NAME_LENGTH ? trimmed : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  const body = (await req.json().catch(() => ({}))) as RequestBody;
  const firstName = cleanName(body.firstName);
  const lastName = cleanName(body.lastName);
  const unionId = typeof body.unionId === 'string' ? body.unionId : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!firstName || !lastName || !unionId || !EMAIL_PATTERN.test(email)) return reply(400, { error: 'invalid_input' });

  const { data: union, error: unionError } = await supabase
    .from('student_unions')
    .select('id, domains')
    .eq('id', unionId)
    .maybeSingle();
  if (unionError) return fail('union lookup', unionError);
  if (!union) return reply(400, { error: 'invalid_input' });
  if (!(union.domains as string[]).includes(email.split('@')[1])) return reply(400, { error: 'email_union_mismatch' });

  const metadata = { first_name: firstName, last_name: lastName, student_union_id: unionId };
  const { error: createError } = await supabase.auth.admin.createUser({ email, email_confirm: true, user_metadata: metadata });
  const returning = createError?.code === 'email_exists';
  if (createError && !returning) return fail('createUser', createError);

  // Sends nothing: returns the user and the token the app verifies
  const { data: link, error: linkError } = await supabase.auth.admin.generateLink({ type: 'magiclink', email });
  if (linkError || !link.properties?.hashed_token) return fail('generateLink', linkError);

  if (returning) {
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ first_name: firstName, last_name: lastName, student_union_id: unionId })
      .eq('id', link.user.id);
    if (profileError) return fail('profile update', profileError);
  }

  return reply(200, { token_hash: link.properties.hashed_token });
});
