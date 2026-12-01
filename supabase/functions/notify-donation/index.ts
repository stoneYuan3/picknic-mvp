// Tells every opted-in device about a new donation, except the donor's: voters of the donated food type get "Your
// pick was donated!", everyone else "An Item is Donated". Called through pg_net by clear_votes_on_donation (the
// donations insert trigger, migration 20261202120000_voter_notifications.sql), never by the app. The voters arrive
// in the request because their votes are deleted in the same transaction.
//
// Secrets (npx supabase secrets set ...): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto: address),
// PUSH_WEBHOOK_SECRET (same value as the push_webhook_secret Vault entry). SUPABASE_URL and
// SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const WEBHOOK_SECRET = Deno.env.get('PUSH_WEBHOOK_SECRET');
const PAGE_SIZE = 500;

// B: everyone else. The tag lets the service worker collapse several of these into one notification.
const GENERAL_PAYLOAD = JSON.stringify({
  title: 'An Item is Donated',
  body: 'Open PickNic to see what’s in the fridge.',
  url: '/feed',
  tag: 'new-donation',
});

// A: users who voted for the donated food type; its own tag, so a later B doesn't replace it
function voterPayload(foodTypeName: string, donationId: string | null): string {
  return JSON.stringify({
    title: 'Your pick was donated!',
    body: `${foodTypeName} you voted for is in the fridge now.`,
    url: donationId ? `/donation/${donationId}` : '/feed',
    tag: 'voted-donation',
  });
}

webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT')!,
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
);

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type Subscription = { id: string; user_id: string; endpoint: string; p256dh: string | null; auth: string | null };

type RequestBody = {
  donation_id?: string | null;
  donor_id?: string | null;
  food_type_name?: string | null;
  voter_ids?: unknown;
};

Deno.serve(async (req) => {
  if (req.method !== 'POST' || !WEBHOOK_SECRET || req.headers.get('x-webhook-secret') !== WEBHOOK_SECRET) {
    return new Response('Forbidden', { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as RequestBody;
  const donorId = body.donor_id ?? null;
  // Missing on requests from the old trigger: then everyone gets the general message
  const voters = new Set(Array.isArray(body.voter_ids) ? body.voter_ids.filter((id) => typeof id === 'string') : []);
  const forVoters = voterPayload(body.food_type_name?.trim() || 'An item', body.donation_id ?? null);

  let sentVoters = 0;
  let sentOthers = 0;
  const stale: string[] = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    let query = supabase
      .from('push_subscriptions')
      .select('id, user_id, endpoint, p256dh, auth')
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
      // One message per device: A for the donated type's voters, B for everyone else
      targets.map((s) =>
        webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh!, auth: s.auth! } },
          voters.has(s.user_id) ? forVoters : GENERAL_PAYLOAD,
          {
            TTL: 6 * 60 * 60, // an alert older than a few hours isn't useful
            urgency: 'normal',
          },
        ),
      ),
    );

    results.forEach((result, i) => {
      if (result.status === 'fulfilled') {
        if (voters.has(targets[i].user_id)) sentVoters++;
        else sentOthers++;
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

  return Response.json({ sent_voters: sentVoters, sent_others: sentOthers, removed: stale.length });
});
