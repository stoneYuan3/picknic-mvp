// Local development: uploads the official food type photos (#doc/assets/food-types/v2/*.jpg) to the LOCAL
// Supabase stack's public food-type-photos bucket under official/v2/, where the catalog migration expects them.
// Run after `npx supabase start` (and again after `npx supabase db reset`): `npm run db:photos`.
// `supabase storage cp` targets the local stack unless --remote is passed, so this never touches the hosted project.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const SOURCE = join('#doc', 'assets', 'food-types', 'v2');
const files = readdirSync(SOURCE).filter((name) => name.endsWith('.jpg'));

for (const name of files) {
  execFileSync(
    'npx',
    ['supabase', 'storage', 'cp', join(SOURCE, name), `ss:///food-type-photos/official/v2/${name}`, '--content-type', 'image/jpeg'],
    { stdio: 'inherit', shell: process.platform === 'win32' }, // npx is npx.cmd on Windows
  );
}
console.log(`Uploaded ${files.length} food type photos to the local food-type-photos bucket.`);
