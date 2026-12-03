// Voting (migrations 20261129180000_voting.sql, 20261203120000_three_votes_per_day.sql): 3 votes per campus day,
// each for a different food type, through the cast_vote RPC. Today's picks are the user's own vote rows for today;
// a donation only marks rows cleared, so picks (and the daily limit) survive it.
import type { FoodType } from '@/hooks/use-food-catalog';
import { addDays, campusToday } from '@/lib/campus-date';
import { isNetworkError, type ErrorLike } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export const DAILY_VOTES = 3; // keep in step with v_daily_votes in cast_vote

export type TodayVote = { date: string; foodTypeIds: string[] }; // date: the campus day the picks belong to

export class VoteError extends Error {}

// Today's picks, oldest first. undefined = couldn't load (offline/error)
export async function fetchTodayVote(userId: string): Promise<TodayVote | undefined> {
  const today = campusToday();
  const { data, error } = await supabase
    .from('votes')
    .select('food_type_id')
    .eq('user_id', userId)
    .eq('voted_on', today)
    .order('created_at');
  if (error || !data) return undefined;
  return { date: today, foodTypeIds: data.map((row) => row.food_type_id as string) };
}

// Throws VoteError with a message the screen can show
export async function castVote(foodTypeId: string): Promise<void> {
  const { error } = await supabase.rpc('cast_vote', { p_food_type_id: foodTypeId });
  if (!error) return;
  const err = error as ErrorLike;
  if (isNetworkError(err)) throw new VoteError('You’re offline. Connect to the internet to vote.');
  if (err.hint === 'no_votes_left') throw new VoteError(`You’ve used all ${DAILY_VOTES} votes today. Come back tomorrow!`);
  if (err.hint === 'already_voted_for_type') throw new VoteError('You’ve already voted for this today.');
  if (err.hint === 'already_voted') throw new VoteError('You’ve already voted today. Come back tomorrow!'); // older server
  if (err.hint === 'food_type_missing') throw new VoteError('This food type was removed. Please pick another.');
  throw new VoteError('Couldn’t save your vote. Please try again.');
}

export const HISTORY_DAYS = 30; // My Picks shows this many campus days, today included

export type PickDay = { date: string; foodTypes: FoodType[] }; // one campus day of picks, in voting order

export const TOP_PICK_DAYS = 7; // My Picks' "Your Top Pick" looks at this many campus days, today included
export const TOP_PICK_MIN = 3; // ...and shows once one food type has this many votes in them ("3+ times")

// The food type the user voted for most over the last TOP_PICK_DAYS campus days, if it reached TOP_PICK_MIN votes.
// days is newest first (fetchMyPicks), so on a tie the type voted for most recently wins.
export function topPick(days: PickDay[]): FoodType | null {
  const since = addDays(campusToday(), -(TOP_PICK_DAYS - 1));
  const counts = new Map<string, { foodType: FoodType; votes: number }>();
  for (const day of days) {
    if (day.date < since) continue;
    for (const foodType of day.foodTypes) {
      const entry = counts.get(foodType.id) ?? { foodType, votes: 0 };
      entry.votes += 1;
      counts.set(foodType.id, entry);
    }
  }
  let best: { foodType: FoodType; votes: number } | null = null;
  for (const entry of counts.values()) if (!best || entry.votes > best.votes) best = entry; // first seen = most recent
  return best && best.votes >= TOP_PICK_MIN ? best.foodType : null;
}

type PickRow = { voted_on: string; food_type: FoodType | null };

// The user's picks for the last HISTORY_DAYS campus days, newest day first. Each food type comes from the join, not
// the catalog, so a pick whose type is hidden now still has its name and photo. undefined = couldn't load.
export async function fetchMyPicks(userId: string): Promise<PickDay[] | undefined> {
  const since = addDays(campusToday(), -(HISTORY_DAYS - 1));
  const { data, error } = await supabase
    .from('votes')
    .select('voted_on, food_type:food_type_id (id, name, photo_path, category_id, is_official)')
    .eq('user_id', userId)
    .gte('voted_on', since)
    .order('voted_on', { ascending: false })
    .order('created_at');
  if (error || !data) return undefined;

  const days: PickDay[] = [];
  for (const row of data as unknown as PickRow[]) {
    if (!row.food_type) continue; // type deleted outright: nothing to show
    const last = days[days.length - 1];
    if (last?.date === row.voted_on) last.foodTypes.push(row.food_type);
    else days.push({ date: row.voted_on, foodTypes: [row.food_type] });
  }
  return days;
}

// Current vote count per food type (votes since its last donation), for the Donation tab. null = couldn't load.
export async function fetchVoteCounts(): Promise<Record<string, number> | null> {
  const { data, error } = await supabase.rpc('food_type_vote_counts');
  if (error || !data) return null;
  return Object.fromEntries((data as { food_type_id: string; votes: number }[]).map((r) => [r.food_type_id, r.votes]));
}

// Every food type, most voted first, then A–Z (types with no votes included): the Donation tab's Student Picks
// and Students Also Voted For, and its "View more" page
export function rankByVotes(foodTypes: FoodType[], votes: Record<string, number>): FoodType[] {
  return [...foodTypes].sort((a, b) => (votes[b.id] ?? 0) - (votes[a.id] ?? 0) || a.name.localeCompare(b.name));
}
