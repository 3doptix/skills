# 3DOptix for AI coding agents

Design, simulate and analyse optical systems from your coding agent, using the
[3DOptix](https://www.3doptix.com) cloud platform.

This repository is a **plugin** — it bundles the 3DOptix MCP server together with skills that
teach the agent how to use it well. Install it once and your agent can build optical setups,
place lenses and detectors, run GPU ray-trace simulations and advanced optical analysis, and optimise lenses.

Skills here follow the [Agent Skills](https://agentskills.io) open standard, so they work in
Claude Code, Codex, Cursor and other compliant clients. Install the whole plugin: a single skill folder is not enough, because
the skills share reference files.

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

### Claude on the web and in the desktop app

1. Go to **Customize → Plugins**, select **Add → Add marketplace** and enter `3doptix/skills`.
2. Select the 3DOptix plugin, then **Add**.
3. Open the plugin and connect 3DOptix under **Connectors**. On Team and Enterprise plans, an owner adds the connector
   for the organization first.

### Updating

- **Claude Code**: run `claude plugin marketplace update 3doptix`, then `claude plugin update 3doptix@3doptix`, and
  restart. To get updates automatically, run `/plugin`, open **Marketplaces**, select **3doptix** and turn on
  auto-update.
- **Codex**: run `codex plugin marketplace upgrade 3doptix`, then start a new session.
- **Claude on the web and in the desktop app**: select **Check for updates** for the 3doptix marketplace, or turn on
  **Sync automatically**.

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
- **Claude on the web and in the desktop app** — open the plugin under **Customize → Plugins** and connect 3DOptix there.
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

**Copying by hand:** delete the old `3doptix-*` skill folders first, then copy the folders in `skills/` and the `shared` folder.
Keep the layout, with `shared` next to `skills`. For example, `~/.claude/skills/` needs `~/.claude/shared/`.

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

## Support

- Product and accounts — [support@3doptix.com](mailto:support@3doptix.com)
- Bugs in these skills — open an issue on this repository
- Privacy — [privacy policy](https://www.3doptix.com/privacy-policy)

## Licence

MIT — see [LICENSE](LICENSE).

Zemax, OpticStudio, CODE V and other product names are trademarks of their respective owners.
