---
name: 3doptix-connect
description: "Use when the 3DOptix MCP server is not connected, returns an authentication error, or the user is installing the 3DOptix plugin for the first time. Guides sign-in and verifies the connection."
---

# Connecting 3DOptix

The plugin bundles one remote MCP server, `3doptix`, at `https://mcp.3doptix.com`. It requires a
3DOptix account. Authentication is OAuth 2.0 with dynamic client registration, so there is no API
key to paste and nothing to add to a config file.

## Connect

The server is declared by the plugin, so it appears automatically after install. To sign in:

- **Claude Code** — run `/mcp`, select **3doptix**, and complete the browser sign-in.
- **Codex** — run `codex mcp login 3doptix`.
- **Claude on the web or desktop, with the plugin** — Customize → Plugins, open the 3DOptix plugin and connect 3DOptix
  under *Connectors*.
- **Claude on the web or desktop, without the plugin** — Customize → Connectors → *Add custom connector*, enter
  `https://mcp.3doptix.com`, then choose *Connect*. On a team plan an organisation owner adds it first.
- **ChatGPT on the web, without the plugin** — open https://chatgpt.com/plugins, select the plus button, then
  *Add custom MCP server*. Enter `https://mcp.3doptix.com`, accept the notice and select *Create as a plugin*. Then
  install it and sign in. In a workspace, an administrator may have to allow it.
- **ChatGPT desktop app, without the plugin** — Settings → *MCP servers* → *Add server*. Choose *Streamable HTTP*,
  enter `https://mcp.3doptix.com`, save, select *Restart* and sign in.

A browser window opens on the 3DOptix sign-in page. Approve access and return to the client. The client stores
the sign-in. If it later shows the connection as stopped or signed out, sign in again the same way.

## Verify

Confirm the connection before starting real work. If the 3DOptix tools appear twice, for example from the plugin and
from a separate connector, use the same group for all three steps:

1. Run `3doptix_api_healthcheck`. It should succeed without an auth error.
2. Run `3doptix_client_status` to confirm that the sign-in is valid. It does not show the account name.
3. Run `3doptix_setup_list` to see the setups on that account (50 by default; `limit: 200` for more). This is how
   to tell which account is connected.

If step 3 returns an empty list on an account that should have setups, the wrong account is
connected — sign out and repeat the connect step.

## If sign-in fails

| Symptom | Cause and fix |
|---|---|
| `Needs authentication` persists after sign-in | The client did not store the token. Re-run the connect step and watch for a browser error. |
| Browser never opens | Copy the URL the client prints and open it manually. |
| Sign-in succeeds, tools still fail | The account may have no active subscription, or an expired trial. Check at https://simulation.3doptix.com |
| *You need a 3DOptix account to connect* | The sign-in worked, but no 3DOptix account uses that email. Create one with the same email, then connect again |
| *Your 3DOptix plan does not include MCP access* | The trial has ended or the plan has no API access. Signing in again does not help; see the plans at https://www.3doptix.com |
| *This connection is no longer registered* | Remove the 3DOptix connection in the client and add it again |
| Codex reports a client-registration error | Update Codex and run `codex mcp login 3doptix` again. If your organisation allows only pre-registered clients, contact support@3doptix.com |

## Do not do this

Do not ask the user for an API key, and never let one be pasted into the chat or a config file. Connections to
the hosted server sign in through the browser.

## Getting an account

Create the account first at https://www.3doptix.com, then connect with the same email: the sign-in page cannot
create one. New accounts get a fully functional trial, enough to create
setups and run simulations. Support: support@3doptix.com
