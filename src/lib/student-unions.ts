import { supabase } from '@/lib/supabase';

// The Sign Up form's student unions (table student_unions, migration 20261205120000_passwordless_signup.sql).
// Each union lists its school's email domains; the Edge Function student-sign-in makes the final check.
export type StudentUnion = { id: string; name: string; domains: string[] };

// null = couldn't load (offline/error)
export async function fetchStudentUnions(): Promise<StudentUnion[] | null> {
  const { data, error } = await supabase.from('student_unions').select('id, name, domains').order('sort');
  return error || !data ? null : data;
}

// Exact domain match, like the server (subdomains aren't covered automatically)
export function emailMatchesUnion(email: string, union: StudentUnion): boolean {
  const domain = email.trim().toLowerCase().split('@')[1] ?? '';
  return union.domains.includes(domain);
}
