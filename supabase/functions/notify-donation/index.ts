// Sends "An Item is Donated" to every opted-in device except the donor's. Called by the donations insert
// trigger (migration 20261126120000_push_notifications.sql) through pg_net, never by the app.
//
// Secrets (npx supabase secrets set ...): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto: address),
// PUSH_WEBHOOK_SECRET (same value as the push_webhook_secret Vault entry). SUPABASE_URL and
// SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const WEBHOOK_SECRET = Deno.env.get('PUSH_WEBHOOK_SECRET');
const PAGE_SIZE = 500;

const PAYLOAD = JSON.stringify({
  title: 'An Item is Donated',
  body: 'Open PickNic to see what’s in the fridge.',
  url: '/feed',
});

webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT')!,
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
);

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type Subscription = { id: string; endpoint: string; p256dh: string | null; auth: string | null };

Deno.serve(async (req) => {
  if (req.method !== 'POST' || !WEBHOOK_SECRET || req.headers.get('x-webhook-secret') !== WEBHOOK_SECRET) {
    return new Response('Forbidden', { status: 403 });
  }

  const { donor_id: donorId } = (await req.json().catch(() => ({}))) as { donor_id?: string | null };

  let sent = 0;
  const stale: string[] = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    let query = supabase
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('platform', 'web')
      .order('id')
      .range(from, from + PAGE_SIZE - 1);
    if (donorId) query = query.neq('user_id', donorId); // the donor doesn't need to hear about their own item

    const { data, error } = await query;
    if (error) {
      console.error('Loading subscriptions failed', error);
      return new Response('Database error', { status: 500 });
    }
    const page = (data ?? []) as Subscription[];
    const targets = page.filter((s) => s.p256dh && s.auth);

    const results = await Promise.allSettled(
      targets.map((s) =>
        webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh!, auth: s.auth! } }, PAYLOAD, {
          TTL: 6 * 60 * 60, // an alert older than a few hours isn't useful
          urgency: 'normal',
        }),
      ),
    );

    results.forEach((result, i) => {
      if (result.status === 'fulfilled') {
        sent++;
        return;
      }
      const status = (result.reason as { statusCode?: number })?.statusCode;
      // 404/410: the browser dropped this subscription (uninstalled, permission revoked)
      if (status === 404 || status === 410) stale.push(targets[i].id);
      else console.warn('Push failed', status, (result.reason as Error)?.message);
    });

    if (page.length < PAGE_SIZE) break;
  }

  if (stale.length) await supabase.from('push_subscriptions').delete().in('id', stale);

  return Response.json({ sent, removed: stale.length });
});
