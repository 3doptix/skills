---
name: 3doptix-setup
description: "Use when the 3DOptix MCP server is not connected, returns an authentication error, or the user is installing the 3DOptix plugin for the first time. Guides sign-in and verifies the connection. Not for creating, opening or changing an optical setup (use 3doptix-design or 3doptix-edit-and-troubleshoot)."
---

# Connecting 3DOptix

This skill is about the connection and sign-in only. To build or change an optical setup, use `3doptix-design` or
`3doptix-edit-and-troubleshoot`.

This plugin brings its own remote server, `3doptix`. It requires a 3DOptix account. Sign-in happens in the browser, so
there is no key to paste and nothing to add to a config file.

## Connect

The server appears automatically after install. To sign in:

- **Claude Code** — run `/mcp`, select **3doptix**, and complete the browser sign-in.
- **Claude on the web or desktop** — Customize → Plugins, open the 3DOptix plugin and connect 3DOptix under *Connectors*.
  On a team plan an organisation owner adds the connector first.

A browser window opens on the 3DOptix sign-in page. Approve access and return to Claude, which stores the sign-in. If it
later shows the connection as stopped or signed out, sign in again the same way.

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
| *Needs authentication* persists after sign-in | The sign-in was not stored. Repeat the connect step and watch for a browser error. |
| Browser never opens | Copy the address that Claude Code prints and open it manually. |
| Sign-in succeeds, tools still fail | The account may have no active subscription, or an expired trial. Check this in the 3DOptix web app. |
| *You need a 3DOptix account to connect* | The sign-in worked, but no 3DOptix account uses that email. Create one with the same email, then connect again |
| *Your 3DOptix plan does not include MCP access* | The trial has ended or the plan has no API access. Signing in again does not help; the plans are on the 3DOptix website |
| *This connection is no longer registered* | Remove the 3DOptix connection and add it again |

## Do not do this

Do not ask the user for a key or password, and never let one be pasted into the chat or a config file. The connection is
made through the browser.

## Getting an account

Create the account on the 3DOptix website first, then connect with the same email: the sign-in page cannot create one. New
accounts get a fully functional trial, enough to create setups and run simulations. For help, use the contact page of the
3DOptix website.
