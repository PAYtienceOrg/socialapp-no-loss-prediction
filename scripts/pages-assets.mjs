// Cloudflare Pages never uploads folders named node_modules, but `expo export` puts the font files
// (and expo-router's icons) under dist/assets/node_modules. Move them to dist/assets/nm and point
// the built files at the new place. Run after `expo export -p web`.
import { existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2] ?? 'dist';
const from = join(dist, 'assets', 'node_modules');
const to = join(dist, 'assets', 'nm');
if (!existsSync(from)) {
  console.log('pages-assets: nothing under assets/node_modules');
  process.exit(0);
}
renameSync(from, to);

let files = 0;
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|html|css|json)$/.test(name)) {
      const s = readFileSync(p, 'utf8');
      if (s.includes('assets/node_modules/')) {
        writeFileSync(p, s.split('assets/node_modules/').join('assets/nm/'));
        files++;
      }
    }
  }
};
walk(dist);
console.log(`pages-assets: moved assets/node_modules to assets/nm, updated ${files} files`);
