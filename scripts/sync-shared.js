#!/usr/bin/env node
/**
 * sync-shared.js — Copy shared reference files into every skill that uses them.
 *
 * Zero dependencies. Usage:
 *   node scripts/sync-shared.js          # write the copies
 *   node scripts/sync-shared.js --check  # report drift, change nothing (validate.js runs this)
 *
 * The Agent Skills standard has no way for one skill to depend on another, and a client may load
 * a single skill on its own. So conventions every skill needs (pose rules, ID traps, placement
 * checks) are written once in shared/ and committed as a copy under each skill's references/.
 * A skill opts in simply by mentioning `references/<file>` in its SKILL.md; shared files that
 * mention other shared files pull those in too.
 *
 * The copies are committed, so there is still no build step: what is in skills/ is what installs.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SHARED_DIR = path.join(ROOT, 'shared');
const SKILLS_DIR = path.join(ROOT, 'skills');

const header = file =>
  `<!-- Generated from shared/${file} by scripts/sync-shared.js — edit the source, not this copy. -->\n\n`;

const REF_PATTERN = /references\/([A-Za-z0-9_.-]+\.md)/g;

// Git may check files out with CRLF on Windows; compare content, not line endings.
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

function sharedFiles() {
  if (!fs.existsSync(SHARED_DIR)) return new Set();
  return new Set(fs.readdirSync(SHARED_DIR).filter(f => f.endsWith('.md')));
}

function referencedNames(text) {
  return new Set([...text.matchAll(REF_PATTERN)].map(m => m[1]));
}

/** Shared files a skill needs: the ones its SKILL.md names, plus whatever those name in turn. */
function requiredShared(skillMdText, shared) {
  const needed = new Set();
  const queue = [...referencedNames(skillMdText)].filter(f => shared.has(f));
  while (queue.length) {
    const file = queue.pop();
    if (needed.has(file)) continue;
    needed.add(file);
    const text = read(path.join(SHARED_DIR, file));
    for (const ref of referencedNames(text)) {
      if (shared.has(ref) && !needed.has(ref)) queue.push(ref);
    }
  }
  return needed;
}

/**
 * Compare every skill against shared/. Returns a list of problems; with `write`, fixes them
 * instead (writes missing or stale copies, deletes copies no longer referenced).
 */
function sync({ write }) {
  const shared = sharedFiles();
  const problems = [];
  if (!fs.existsSync(SKILLS_DIR)) return problems;

  const skills = fs.readdirSync(SKILLS_DIR, { withFileTypes: true }).filter(d => d.isDirectory());
  for (const { name: skill } of skills) {
    const skillMd = path.join(SKILLS_DIR, skill, 'SKILL.md');
    if (!fs.existsSync(skillMd)) continue;

    const needed = requiredShared(read(skillMd), shared);
    const refDir = path.join(SKILLS_DIR, skill, 'references');

    for (const file of needed) {
      const want = header(file) + read(path.join(SHARED_DIR, file));
      const dest = path.join(refDir, file);
      const have = fs.existsSync(dest) ? read(dest) : null;
      if (have === want) continue;

      if (write) {
        fs.mkdirSync(refDir, { recursive: true });
        fs.writeFileSync(dest, want);
        console.log(`  wrote   skills/${skill}/references/${file}`);
      } else {
        problems.push(`skills/${skill}/references/${file} is ${have === null ? 'missing' : 'out of date'} — run: node scripts/sync-shared.js`);
      }
    }

    // A copy left behind after a skill stops referencing it would ship stale guidance.
    if (!fs.existsSync(refDir)) continue;
    for (const file of fs.readdirSync(refDir)) {
      if (!shared.has(file) || needed.has(file)) continue;
      const dest = path.join(refDir, file);
      if (!read(dest).startsWith(header(file))) {
        problems.push(`skills/${skill}/references/${file} shadows shared/${file} — rename one of them`);
      } else if (write) {
        fs.unlinkSync(dest);
        console.log(`  removed skills/${skill}/references/${file}`);
      } else {
        problems.push(`skills/${skill}/references/${file} is no longer referenced — run: node scripts/sync-shared.js`);
      }
    }
  }
  return problems;
}

module.exports = { sync };

if (require.main === module) {
  const check = process.argv.includes('--check');
  const problems = sync({ write: !check });
  if (check) {
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(problems.length ? 1 : 0);
  }
  for (const p of problems) console.error(`  - ${p}`);
  console.log(problems.length ? '\nSynced, with problems above.' : '\nShared references in sync.');
  process.exit(problems.length ? 1 : 0);
}
