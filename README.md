# 3DOptix for AI coding agents

Design, simulate and analyse optical systems from your coding agent, using the
[3DOptix](https://www.3doptix.com) cloud platform.

This repository is a **plugin** — it bundles the 3DOptix MCP server together with skills that
teach the agent how to use it well. Install it once and your agent can build optical setups,
place lenses and detectors, run GPU ray-trace simulations and advanced optical analysis, and optimise lenses.

Skills here follow the [Agent Skills](https://agentskills.io) open standard, so they work in
Claude Code, Codex, Cursor and other compliant clients.

---

## Install

### Claude Code

```bash
claude plugin marketplace add 3doptix/skills
claude plugin install 3doptix@3doptix
```

### Codex

```bash
codex plugin marketplace add 3doptix/skills
codex plugin add 3doptix@3doptix
```

### Just the MCP server

If you only want the tools and not the workflow guidance, the server is listed in the
[MCP Registry](https://registry.modelcontextprotocol.io) as `com.3doptix/optical-design`, or add
it directly:

```bash
claude mcp add --transport http 3doptix https://mcp.3doptix.com
```

## Connect your account

You need a 3DOptix account. New sign-ups at [3doptix.com](https://www.3doptix.com) get a fully
functional trial; continued use needs a subscription.

Authentication is OAuth 2.0 with dynamic client registration. **There is no API key to paste.**

- **Claude Code** — run `/mcp`, select **3doptix**, sign in via the browser.
- **Codex** — run `codex mcp login 3doptix`.
- **Claude or ChatGPT, web or desktop app, without the plugin** — add `https://mcp.3doptix.com` as a custom server.
  The steps are in the [connect skill](skills/3doptix-connect/SKILL.md#connect).

Then confirm it worked by asking your agent to list your setups. Your agent can also walk you
through this itself — the bundled `3doptix-connect` skill activates on connection errors. Full
troubleshooting: [`skills/3doptix-connect/SKILL.md`](skills/3doptix-connect/SKILL.md).

---

## What's included

| Skill | What it covers |
|---|---|
| [`3doptix-catalog-and-mounts`](skills/3doptix-catalog-and-mounts/SKILL.md) | Core conventions and routing; catalog and optomechanics search; mounting optics; custom lenses, mirrors, gratings and apertures |
| [`3doptix-design`](skills/3doptix-design/SKILL.md) | Building a new setup from a spec: feasibility, layout approval, placement, sources, detectors, first ray trace. Optional guided mode for users who are new to optics |
| [`3doptix-edit-and-troubleshoot`](skills/3doptix-edit-and-troubleshoot/SKILL.md) | Inspecting, editing and debugging an existing setup; surface scattering; troubleshooting missing rays |
| [`3doptix-analysis`](skills/3doptix-analysis/SKILL.md) | Simulation, spot/irradiance, phase and spectral analyses; PSF, MTF, wavefront and distortion of imaging lenses; ray tables and CSV export |
| [`3doptix-optimize`](skills/3doptix-optimize/SKILL.md) | The built-in optimizer for imaging lenses; structured one-variable-at-a-time optimisation for every other layout |
| [`3doptix-import`](skills/3doptix-import/SKILL.md) | Zemax `.zmx` / CODE V `.seq` conversion, `.opt` import, STEP parts (mechanical or optical), published lens prescriptions, screen-source images, starter templates |
| [`3doptix-connect`](skills/3doptix-connect/SKILL.md) | Connecting and verifying the MCP server; activates on auth errors |

**Upgrading from 1.0.0:** `3doptix-setup` is now `3doptix-connect`, and `3doptix-workflow` is now
`3doptix-catalog-and-mounts`, with its design, analysis, optimisation and import parts moved to skills of their own.
The plugin replaces them for you. If you copied the skills by hand, delete those two old folders.

The `3doptix` MCP server provides tools for setups, parts, the optics and optomechanics catalogs,
simulation, analysis and rendering. For more example requests, see the
[prompting guide](https://www.3doptix.com/3doptix-mcp-prompting-guide-optical-design-instructions-examples/).

### Try it

```
Build a 2-lens beam expander for a 5 mm 632 nm beam, 3× magnification,
then run a spot diagram on the output.
```

```
Import my Zemax file into 3DOptix and tell me where the aberrations are worst.
```

---

## Repository layout

```
.claude-plugin/     Claude Code plugin + marketplace manifests, and the icon for its plugin directory
.codex-plugin/      Codex plugin manifest
.agents/plugins/    Codex marketplace manifest
plugin.json         Portable plugin manifest, for the ChatGPT plugin directory
mcp.json            The same MCP server in the portable format, with its sign-in addresses
.mcp.json           The 3DOptix remote MCP server
server.json         MCP Registry entry
skills/             Agent Skills — shared by every store
shared/             Reference files several skills need (conventions, placement checks, sources…)
evals/              Routing evals for `claude plugin eval`
assets/             Store icons (the spectral sphere from the 3DOptix mark)
scripts/            validate.js, set-version.js, sync-shared.js — plain Node, no dependencies
```

Skill content lives in exactly one place. Each store gets a small manifest pointing at the same
`skills/` tree — nothing is duplicated per client.

The one exception is `shared/`. The Agent Skills standard has no way for one skill to depend on
another, and some clients install skills individually, so rules every skill needs (pose and fold
conventions, ID traps, placement checks) are written once in `shared/` and committed as a copy
under each skill's `references/`. A skill gets a copy by mentioning `references/<file>` in its
`SKILL.md`. Edit `shared/`, never the copies — each carries a header saying so.

There is still no build step. The copies are committed, so what you see here is exactly what gets
installed.

---

## Contributing

### Adding a skill

Create `skills/<name>/SKILL.md` with the required frontmatter:

```markdown
---
name: your-skill-name
description: "When this skill should and should not trigger."
---
```

`name` must match the directory name — every store enforces this. Put anything lazily loaded in
`skills/<name>/references/` and point at it from `SKILL.md`. Skills are discovered by directory,
so there is no manifest to register a new one in.

Only skills under `skills/` ship. A skill still in development belongs in an `inactive-skills/`
directory instead — no store scans it there, so it can live in the repository without reaching
users.

### Shared references

After editing anything in `shared/`, or adding a `references/<file>` mention of a shared file to a
skill:

```bash
node scripts/sync-shared.js
```

It writes the copies, pulls in shared files that other shared files point at, and deletes copies a
skill no longer references.

### Checks

```bash
node scripts/validate.js
```

No install step; it has no dependencies. It checks skill frontmatter against the Agent Skills
spec, checks every `references/…` pointer in a skill resolves, checks the `shared/` copies are in
sync, confirms all manifests agree on a version and a description, keeps `plugin.json` and
`.codex-plugin/plugin.json` identical where they overlap, and refuses to pass if `.mcp.json` or `mcp.json` ever
grows a credential. CI runs the same script on every push and pull request.

### Routing evals

With seven skills, the risk is a request reaching the wrong one. `evals/` holds one case per
typical request: each checks that the expected skill loads and that its most easily confused
sibling does not. Run them before and after changing any skill's `description`:

```bash
claude plugin eval . --ablation none --runs 3
```

Needs Claude Code 2.1.269 or later. The MCP server is not started during evals (cases only check
routing), so no sign-in is needed. Add a case for any request you see routed wrongly in practice.

Before publishing a change, also confirm what a user will actually receive:

```bash
claude plugin details 3doptix
```

### Releasing

`.claude-plugin/plugin.json` holds the authoritative version. To cut a release:

```bash
node scripts/set-version.js X.Y.Z   # writes every manifest
node scripts/validate.js
git add -A && git commit -m "release: X.Y.Z" && git tag vX.Y.Z
git push && git push --tags
```

**Never edit a manifest's `version` by hand** — `validate.js` will fail, which is the point.

Directories that list this plugin track commits on `main` and pick up changes automatically, so
a push is a release whether or not you tag it. Tag anyway; it is how users pin a known-good
version.

---

## Support

- Product and accounts — [support@3doptix.com](mailto:support@3doptix.com)
- Bugs in these skills — open an issue on this repository
- Privacy — [privacy policy](https://www.3doptix.com/privacy-policy)

## Licence

MIT — see [LICENSE](LICENSE).

Zemax, OpticStudio, CODE V and other product names are trademarks of their respective owners.
