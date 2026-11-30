// Voting (migration 20261129180000_voting.sql): one vote per campus day through the cast_vote RPC. Today's pick
// is read from the user's own profile, which keeps it even after a donation clears the vote rows.
import type { FoodType } from '@/hooks/use-food-catalog';
import { campusToday } from '@/lib/campus-date';
import { isNetworkError, type ErrorLike } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export type TodayVote = { date: string; foodTypeId: string | null }; // date: the campus day the pick belongs to

export class VoteError extends Error {}

// undefined = couldn't load (offline/error); null = hasn't voted today
export async function fetchTodayVote(userId: string): Promise<TodayVote | null | undefined> {
  const { data, error } = await supabase
    .from('profiles')
    .select('last_voted_on, last_voted_food_type_id')
    .eq('id', userId)
    .maybeSingle();
  if (error || !data) return undefined;
  const today = campusToday();
  return data.last_voted_on === today ? { date: today, foodTypeId: data.last_voted_food_type_id } : null;
}

// Throws VoteError with a message the screen can show
export async function castVote(foodTypeId: string): Promise<void> {
  const { error } = await supabase.rpc('cast_vote', { p_food_type_id: foodTypeId });
  if (!error) return;
  const err = error as ErrorLike;
  if (isNetworkError(err)) throw new VoteError('You’re offline. Connect to the internet to vote.');
  if (err.hint === 'already_voted') throw new VoteError('You’ve already voted today. Come back tomorrow!');
  if (err.hint === 'food_type_missing') throw new VoteError('This food type was removed. Please pick another.');
  throw new VoteError('Couldn’t save your vote. Please try again.');
}

// Current vote count per food type (votes since its last donation), for the Donation tab. null = couldn't load.
export async function fetchVoteCounts(): Promise<Record<string, number> | null> {
  const { data, error } = await supabase.rpc('food_type_vote_counts');
  if (error || !data) return null;
  return Object.fromEntries((data as { food_type_id: string; votes: number }[]).map((r) => [r.food_type_id, r.votes]));
}

// Food types with votes, most voted first (ties A–Z): the Donation tab's Student Picks and its "View more" page
export function byVotes(foodTypes: FoodType[], votes: Record<string, number>): FoodType[] {
  return foodTypes
    .filter((t) => (votes[t.id] ?? 0) > 0)
    .sort((a, b) => (votes[b.id] ?? 0) - (votes[a.id] ?? 0) || a.name.localeCompare(b.name));
}
