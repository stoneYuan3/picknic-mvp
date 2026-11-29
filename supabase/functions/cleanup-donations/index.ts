// Deletes the photos of donations that have expired or were donated more than 2 months ago: Storage files first,
// then their donation_photos rows (the donation row stays). Called nightly by pg_cron through pg_net
// (migration 20261129120000_donation_cleanup.sql), never by the app.
//
// Secrets (npx supabase secrets set ...): CLEANUP_WEBHOOK_SECRET (same value as the cleanup_webhook_secret Vault
// entry). SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';

const WEBHOOK_SECRET = Deno.env.get('CLEANUP_WEBHOOK_SECRET');
const BUCKET = 'donation-photos';
const BATCH_SIZE = 500;
const MAX_BATCHES = 20; // safety cap per run; anything left over goes the next night

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve(async (req) => {
  if (req.method !== 'POST' || !WEBHOOK_SECRET || req.headers.get('x-webhook-secret') !== WEBHOOK_SECRET) {
    return new Response('Forbidden', { status: 403 });
  }

  let deleted = 0;
  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    const { data, error } = await supabase.rpc('purgeable_donation_photos', { p_limit: BATCH_SIZE });
    if (error) return failure('list', error.message, deleted);
    const paths = ((data ?? []) as { path: string }[]).map((row) => row.path);
    if (paths.length === 0) break;

    // Files before rows: if this stops halfway, the rows are still there and the next run retries them.
    // Paths that are already gone don't fail the request.
    const removed = await supabase.storage.from(BUCKET).remove(paths);
    if (removed.error) return failure('remove files', removed.error.message, deleted);

    const rows = await supabase.from('donation_photos').delete().in('path', paths);
    if (rows.error) return failure('delete rows', rows.error.message, deleted);

    deleted += paths.length;
    if (paths.length < BATCH_SIZE) break;
  }

  console.log(`cleanup-donations: deleted ${deleted} photos`);
  return Response.json({ deleted });
});

function failure(step: string, message: string, deleted: number): Response {
  console.error(`cleanup-donations: ${step} failed after ${deleted} photos: ${message}`);
  return Response.json({ deleted, error: `${step}: ${message}` }, { status: 500 });
}
