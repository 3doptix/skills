#!/usr/bin/env node
/**
 * validate.js — Check this repository is safe to publish and install.
 *
 * Zero dependencies; run it with `node scripts/validate.js`.
 *
 * Every store clones this repo directly, and the Claude plugin directory mirrors pushes to
 * main automatically, so a broken manifest reaches users without anyone reviewing it. These are
 * the checks that catch that.
 *
 * `.claude-plugin/plugin.json` holds the authoritative version; the other manifests must agree.
 */

const fs = require('fs');
const path = require('path');
const { sync: syncShared } = require('./sync-shared');

const ROOT = path.join(__dirname, '..');
const SKILLS_DIR = path.join(ROOT, 'skills');
const PLUGIN_NAME = '3doptix';
const PORTABLE_SCHEMAS = {
  plugin: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json',
  mcp: 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json',
};

const errors = [];
const notes = [];

const fail = msg => errors.push(msg);
const note = msg => notes.push(msg);

function readJson(rel) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) {
    fail(`${rel} is missing`);
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(abs, 'utf8'));
  } catch (err) {
    fail(`${rel} is not valid JSON: ${err.message}`);
    return null;
  }
}

/** Minimal frontmatter reader — enough for `key: value` and quoted values. */
function readFrontmatter(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;

  const fields = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    fields[kv[1]] = kv[2].trim().replace(/^["'](.*)["']$/, '$1');
  }
  return fields;
}

// ---------------------------------------------------------------- skills

/**
 * Limits come from the Agent Skills specification (agentskills.io), which every store
 * implements. Breaking them can mean a skill silently fails to load rather than erroring.
 */
function validateSkills() {
  if (!fs.existsSync(SKILLS_DIR)) {
    fail('skills/ directory is missing');
    return [];
  }

  const dirs = fs.readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => d.name)
    .sort();

  if (dirs.length === 0) fail('skills/ contains no skills');

  for (const dir of dirs) {
    const skillMd = path.join(SKILLS_DIR, dir, 'SKILL.md');

    if (!fs.existsSync(skillMd)) {
      fail(`skills/${dir}/ has no SKILL.md`);
      continue;
    }

    const fm = readFrontmatter(skillMd);
    if (!fm) {
      fail(`skills/${dir}/SKILL.md has no YAML frontmatter`);
      continue;
    }

    if (!fm.name) {
      fail(`skills/${dir}/SKILL.md frontmatter has no "name"`);
    } else {
      if (fm.name !== dir) {
        fail(`skills/${dir}/SKILL.md declares name "${fm.name}" but must match its directory`);
      }
      if (fm.name.length > 64) {
        fail(`skills/${dir}: name is ${fm.name.length} chars, limit is 64`);
      }
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fm.name)) {
        fail(`skills/${dir}: name must be lowercase alphanumeric with single hyphens`);
      }
    }

    if (!fm.description) {
      fail(`skills/${dir}/SKILL.md frontmatter has no "description"`);
    } else if (fm.description.length > 1024) {
      fail(`skills/${dir}: description is ${fm.description.length} chars, limit is 1024`);
    } else {
      note(`skills/${dir}  description ${fm.description.length}/1024 chars`);
    }

    validateReferenceLinks(dir);
  }

  return dirs;
}

/**
 * A skill tells the agent to "read references/x.md". If that file is missing the agent carries on
 * without the guidance and nothing reports it, so check every such pointer resolves.
 */
function validateReferenceLinks(dir) {
  const skillDir = path.join(SKILLS_DIR, dir);
  const refDir = path.join(skillDir, 'references');
  const files = [path.join(skillDir, 'SKILL.md')];
  if (fs.existsSync(refDir)) {
    files.push(...fs.readdirSync(refDir).filter(f => f.endsWith('.md')).map(f => path.join(refDir, f)));
  }

  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    for (const [, ref] of text.matchAll(/references\/([A-Za-z0-9_.-]+\.md)/g)) {
      if (!fs.existsSync(path.join(refDir, ref))) {
        fail(`skills/${dir}/${path.relative(skillDir, file).replace(/\\/g, '/')} points at references/${ref}, which does not exist`);
      }
    }
  }
}

/** Copies of shared/ files must match their source, or skills drift apart on the same rule. */
function validateSharedCopies() {
  for (const problem of syncShared({ write: false })) fail(problem);
}

// ---------------------------------------------------------------- mcp server

/**
 * The single most damaging mistake this repo could make is publishing a credential, so check
 * for one explicitly rather than trusting review. The server uses OAuth with dynamic client
 * registration; it needs no headers at all.
 */
function validateMcp() {
  const mcp = readJson('.mcp.json');
  if (!mcp) return;

  const names = Object.keys(mcp);
  if (names.includes('mcpServers')) {
    fail('.mcp.json must not wrap servers in "mcpServers" — in a plugin the server name is top level');
  }

  for (const name of names) {
    const server = mcp[name];

    if (server.headers || server.env) {
      fail(`.mcp.json: server "${name}" declares headers/env — this repo is public, and the server uses OAuth`);
    }
    const serialised = JSON.stringify(server);
    if (/api[-_]?key|token|secret|bearer/i.test(serialised)) {
      fail(`.mcp.json: server "${name}" mentions a credential field`);
    }
    if (server.url && !server.url.startsWith('https://')) {
      fail(`.mcp.json: server "${name}" url must be https`);
    }
    if (server.url) note(`.mcp.json  ${name} -> ${server.url}`);
  }
}

/**
 * Root mcp.json: the same server for clients that read the portable plugin format (the public
 * ChatGPT directory requires it). It names public OAuth endpoints, so the credential check
 * above does not fit; an allowlist of fields does.
 */
function validatePortableMcp() {
  const portable = readJson('mcp.json');
  const mcp = readJson('.mcp.json');
  const server = readJson('server.json');
  if (!portable || !mcp || !server) return;

  if (portable.$schema !== PORTABLE_SCHEMAS.mcp) fail(`mcp.json $schema must be "${PORTABLE_SCHEMAS.mcp}"`);

  const servers = portable.mcpServers || {};
  if (Object.keys(servers).sort().join() !== Object.keys(mcp).sort().join()) {
    fail('mcp.json and .mcp.json do not name the same servers');
  }

  const only = (where, obj, allowed) => {
    for (const key of Object.keys(obj)) {
      if (!allowed.includes(key)) fail(`mcp.json: ${where} has the field "${key}", which must not be published here`);
    }
  };
  const registryUrls = (server.remotes || []).map(r => r.url);

  for (const [name, entry] of Object.entries(servers)) {
    only(`server "${name}"`, entry, ['type', 'url', 'extensions']);
    if (entry.type !== 'streamable-http') fail(`mcp.json: server "${name}" type must be "streamable-http"`);
    if (mcp[name] && entry.url !== mcp[name].url) fail(`mcp.json: server "${name}" url differs from .mcp.json`);
    if (!registryUrls.includes(entry.url)) fail(`mcp.json: server "${name}" url differs from server.json`);

    const auth = ((entry.extensions || {})['com.openai'] || {}).auth;
    if (!auth) {
      fail(`mcp.json: server "${name}" has no extensions["com.openai"].auth`);
      continue;
    }
    only(`server "${name}" auth`, auth, ['type', 'authorizationUrl', 'tokenUrl', 'registrationUrl', 'client']);
    only(`server "${name}" auth.client`, auth.client || {}, ['mode']);
    if (auth.type !== 'oauth') fail(`mcp.json: server "${name}" auth.type must be "oauth"`);
    if (!auth.client || auth.client.mode !== 'dcr') fail(`mcp.json: server "${name}" auth.client.mode must be "dcr"`);
    for (const key of ['authorizationUrl', 'tokenUrl', 'registrationUrl']) {
      if (!String(auth[key]).startsWith(`${entry.url}/`)) fail(`mcp.json: server "${name}" ${key} must be a page of ${entry.url}`);
    }
    note(`mcp.json   ${name} -> ${entry.url}`);
  }
}

// ---------------------------------------------------------------- manifests

/**
 * Root plugin.json: the portable manifest. When its OpenAI block is present, OpenAI ignores
 * .codex-plugin/plugin.json, while older Codex versions read only that one. So both must say the same.
 * Limits are those of OpenAI's plugin submission page.
 */
function validatePortablePlugin(codex) {
  const root = readJson('plugin.json');
  if (!root) return null;

  if (root.$schema !== PORTABLE_SCHEMAS.plugin) fail(`plugin.json $schema must be "${PORTABLE_SCHEMAS.plugin}"`);

  const allowed = ['$schema', 'name', 'version', 'description', 'author', 'homepage', 'repository', 'license', 'keywords', 'extensions'];
  for (const key of Object.keys(root)) {
    if (!allowed.includes(key)) fail(`plugin.json has the field "${key}", which the portable format does not allow`);
  }
  for (const key of ['name', 'author', 'homepage', 'repository', 'license', 'keywords']) {
    if (JSON.stringify(root[key]) !== JSON.stringify(codex[key])) {
      fail(`plugin.json ${key} differs from .codex-plugin/plugin.json — keep them identical`);
    }
  }
  if ((root.keywords || []).length > 25) fail('plugin.json has more than 25 keywords');

  const iface = ((root.extensions || {})['com.openai'] || {}).interface;
  if (!iface) {
    fail('plugin.json has no extensions["com.openai"].interface');
    return root;
  }
  if (JSON.stringify(iface) !== JSON.stringify(codex.interface)) {
    fail('plugin.json interface differs from .codex-plugin/plugin.json — keep them identical');
  }
  const limits = { displayName: 30, shortDescription: 30, longDescription: 4000, developerName: 80 };
  for (const [key, max] of Object.entries(limits)) {
    if (!iface[key]) fail(`plugin.json interface has no ${key}`);
    else if (iface[key].length > max) fail(`plugin.json interface ${key} is ${iface[key].length} chars, limit is ${max}`);
  }
  for (const key of ['websiteURL', 'supportURL', 'privacyPolicyURL', 'termsOfServiceURL']) {
    if (!/^https:\/\//.test(iface[key] || '')) fail(`plugin.json interface ${key} must be an https address`);
  }
  for (const key of ['category', 'composerIcon', 'logo']) {
    if (!iface[key]) fail(`plugin.json interface has no ${key}`);
  }
  const prompts = [].concat(iface.defaultPrompt || []);
  if (prompts.length > 3) fail('plugin.json interface has more than 3 starter prompts');
  for (const prompt of prompts) {
    if (prompt.length > 128) fail(`plugin.json starter prompt is ${prompt.length} chars, limit is 128: "${prompt}"`);
  }
  return root;
}

function validateManifests(skillDirs) {
  const plugin = readJson('.claude-plugin/plugin.json');
  const marketplace = readJson('.claude-plugin/marketplace.json');
  const agents = readJson('.agents/plugins/marketplace.json');
  const codex = readJson('.codex-plugin/plugin.json');
  const server = readJson('server.json');

  if (!plugin || !marketplace || !agents || !codex || !server) return;

  const portable = validatePortablePlugin(codex);

  const version = plugin.version;
  if (!version) {
    fail('.claude-plugin/plugin.json has no version — it is the source of truth');
  } else if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
    fail(`.claude-plugin/plugin.json version "${version}" is not semver`);
  }

  const entry = (marketplace.plugins || []).find(p => p.name === PLUGIN_NAME);
  if (!entry) {
    fail(`.claude-plugin/marketplace.json has no "${PLUGIN_NAME}" entry`);
  }
  const agentsEntry = (agents.plugins || []).find(p => p.name === PLUGIN_NAME);
  if (!agentsEntry) {
    fail(`.agents/plugins/marketplace.json has no "${PLUGIN_NAME}" entry`);
  } else {
    // OpenAI's plugin documentation asks for these three on every marketplace entry.
    const policy = agentsEntry.policy || {};
    for (const [key, value] of [
      ['policy.installation', policy.installation],
      ['policy.authentication', policy.authentication],
      ['category', agentsEntry.category],
    ]) {
      if (!value) fail(`.agents/plugins/marketplace.json "${PLUGIN_NAME}" entry has no ${key}`);
    }
    const codexCategory = codex.interface && codex.interface.category;
    if (agentsEntry.category && codexCategory && agentsEntry.category !== codexCategory) {
      fail(`.agents/plugins/marketplace.json category "${agentsEntry.category}" differs from "${codexCategory}" in .codex-plugin/plugin.json`);
    }
  }
  if (!(agents.interface && agents.interface.displayName)) {
    fail('.agents/plugins/marketplace.json has no interface.displayName — it is the marketplace title');
  }

  if (plugin.name !== PLUGIN_NAME) {
    fail(`.claude-plugin/plugin.json name is "${plugin.name}", expected "${PLUGIN_NAME}"`);
  }
  if (codex.name !== PLUGIN_NAME) {
    fail(`.codex-plugin/plugin.json name is "${codex.name}", expected "${PLUGIN_NAME}"`);
  }

  // Versions must agree, or users see different numbers depending on the store they installed from.
  const versions = {
    '.claude-plugin/plugin.json': version,
    '.claude-plugin/marketplace.json': entry && entry.version,
    '.agents/plugins/marketplace.json': agentsEntry && agentsEntry.version,
    '.codex-plugin/plugin.json': codex.version,
    'plugin.json': portable && portable.version,
    'server.json': server.version,
  };
  for (const [file, v] of Object.entries(versions)) {
    if (v !== version) {
      fail(`${file} is at ${v ?? 'unset'}, expected ${version} — run: node scripts/set-version.js ${version}`);
    }
  }
  if (version) note(`version    ${version} across ${Object.keys(versions).length} manifests`);

  // The description is the marketplace listing text in every store. Letting the copies drift
  // means users are told different things about the same plugin depending on where they found it,
  // and a capability claim can outlive the skill that backed it.
  const descriptions = {
    '.claude-plugin/plugin.json': plugin.description,
    '.claude-plugin/marketplace.json': entry && entry.description,
    '.agents/plugins/marketplace.json': agentsEntry && agentsEntry.description,
    '.codex-plugin/plugin.json': codex.description,
    'plugin.json': portable && portable.description,
  };
  for (const [file, d] of Object.entries(descriptions)) {
    if (d !== plugin.description) {
      fail(`${file} description differs from .claude-plugin/plugin.json — keep them identical`);
    }
  }

  // Codex takes a directory pointer; a stale path silently ships zero skills.
  if (codex.skills && codex.skills !== './skills/') {
    fail(`.codex-plugin/plugin.json skills should be "./skills/", found "${codex.skills}"`);
  }

  if (!Array.isArray(server.remotes) || server.remotes.length === 0) {
    fail('server.json has no remotes[] entry');
  }

  // Asset paths in the Codex interface block are relative to the plugin root. A missing file
  // shows up as a broken image in the store listing rather than as an install error, so it is
  // easy to ship and hard to notice.
  const iface = codex.interface || {};
  for (const key of ['composerIcon', 'logo']) {
    const rel = iface[key];
    if (!rel) continue;
    const abs = path.join(ROOT, rel.replace(/^\.\//, ''));
    if (!fs.existsSync(abs)) {
      fail(`.codex-plugin/plugin.json ${key} points at "${rel}", which does not exist`);
    } else {
      note(`asset      ${key} -> ${rel}`);
    }
  }

  note(`skills     ${skillDirs.length} shipping: ${skillDirs.join(', ')}`);
}

// ---------------------------------------------------------------- required files

/** This repo is public. Fail loudly on anything that looks like a key, wherever it came from. */
function validateNoKeyMaterial() {
  const suspects = fs.readdirSync(ROOT, { withFileTypes: true })
    .filter(d => d.isFile())
    .map(d => d.name)
    .filter(n => /\.(pem|key|p12|pfx)$/i.test(n) || n === 'mcp-registry-auth');

  for (const name of suspects) {
    fail(`${name} looks like publishing key material — delete it or move it outside the repo`);
  }

  for (const file of ['.mcp.json', 'mcp.json', 'plugin.json', 'server.json']) {
    const abs = path.join(ROOT, file);
    if (!fs.existsSync(abs)) continue;
    if (/BEGIN [A-Z ]*PRIVATE KEY/.test(fs.readFileSync(abs, 'utf8'))) {
      fail(`${file} contains a private key block`);
    }
  }
}

function validateRequiredFiles() {
  for (const f of ['LICENSE', 'README.md']) {
    if (!fs.existsSync(path.join(ROOT, f))) fail(`${f} is missing`);
  }
  // The plugin directory rejects closed-source submissions, and an unlicensed public repo
  // is legally ambiguous no matter what the README claims.
  const license = path.join(ROOT, 'LICENSE');
  if (fs.existsSync(license) && !/MIT License/i.test(fs.readFileSync(license, 'utf8'))) {
    fail('LICENSE does not look like the MIT licence declared elsewhere');
  }
}

// ---------------------------------------------------------------- main

const skillDirs = validateSkills();
validateSharedCopies();
validateMcp();
validatePortableMcp();
validateManifests(skillDirs);
validateRequiredFiles();
validateNoKeyMaterial();

for (const n of notes) console.log(`  ${n}`);

if (errors.length) {
  console.error(`\n${errors.length} problem${errors.length === 1 ? '' : 's'}:`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log('\nOK — safe to publish.');
