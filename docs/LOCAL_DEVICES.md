# Local-only devices (no MyJDownloader account)

A JDownloader can be used with this app without ever creating or using a MyJDownloader account — nothing for that device ever
touches `api.jdownloader.org`. Instead, the app talks straight to JDownloader's own old "Deprecated API" over the LAN.

This is a separate thing from [direct connection](../README.md#direct-connection): direct connection still needs a MyJDownloader
account (it only skips the relay for the data calls, after logging in through it). This page is about skipping the account
entirely.

## How the three paths differ

```mermaid
flowchart TB
    U["Browser extension / Android app / web UI"] --> APP["This app (backend)"]

    subgraph acct["With a MyJDownloader account"]
        APP -- "login, then every data call:<br>AES-encrypted, through the relay" --> MYJD[("api.jdownloader.org")]
        MYJD -- relay --> JD1["JDownloader"]
        APP -. "direct connection (default):<br>data calls go straight here instead,<br>login still goes through MyJDownloader" .-> JD1
    end

    subgraph local["Local-only (LOCAL_DEVICES)"]
        APP -- "plain HTTP, unauthenticated,<br>no login, no relay, LAN only<br>(Deprecated API, port 3128)" --> JD2["JDownloader"]
    end
```

Direct connection only changes where the *data* goes; the account and its login are still there. A local-only device has no
account step at all — the app never talks to `api.jdownloader.org` for it, at the cost of that connection having no
authentication or encryption of its own.

## Why this exists, and its real limits

MyJDownloader is deliberately not involved for these devices: no email/password anywhere, no outside server in the loop.

The tradeoff is the path used to get there. JDownloader's "Deprecated API" is unauthenticated and unencrypted by design — there is
no login, no session, no TLS, just plain HTTP. "Deprecated" here means AppWork stopped building their own clients against it, not
that it is scheduled for removal, but there is no guarantee it stays available in a future JDownloader version either.

> [!WARNING]
> Only enable this on a trusted local network. Do not forward the port to the internet, do not expose it in any way beyond your
> own LAN. Anyone who can reach the port can control that JDownloader completely.

This app itself can still be exposed to the internet — that part is unaffected and works the same as always (`UI_PASSWORD`, a
reverse proxy with HTTPS; see the warning in [Quick start](../README.md#quick-start)). What must stay LAN-only is the connection
*from this app to JDownloader's Deprecated API*, not the connection from the internet to this app:

```mermaid
flowchart LR
    I(("Internet")) -- "HTTPS,<br>UI_PASSWORD" --> APP["This app"]
    APP -- "LAN only,<br>port 3128" --> JD["JDownloader"]
```

So this app and JDownloader need to be reachable from each other on a trusted network (the same LAN, or a VPN such as
Tailscale/WireGuard between them) — only then can the app itself also be reachable from anywhere.

This has been tested against one JDownloader build so far. It is expected to work the same on others (the API itself is old and
stable), but that is not yet confirmed widely.

## Setup

### 1. Enable the Deprecated API in JDownloader

In that JDownloader: **Settings → Advanced Settings**, search for `RemoteAPIConfig`, and set:

- `DeprecatedApiEnabled` → `true`
- `DeprecatedApiLocalhostOnly` → `false`, unless this app runs on the exact same machine as JDownloader (if both are in Docker,
  "same machine" still means "same network namespace" — two separate containers need this off even on one host)
- `DeprecatedApiPort` → leave at the default (`3128`) unless it collides with something else

**Restart JDownloader.** This is not optional: flipping the setting alone does not open (or close) the listener on a running
JDownloader — only a restart does. Do this before touching anything else below, and don't restart while a download is running.

### 2. Make sure the app can reach that address

The app needs plain network access to JDownloader's `host:port`. If JDownloader runs on another machine in your LAN, normal
routing is enough. If both run in Docker (even in separate Compose projects), join JDownloader's network the same way as for
[direct connection](../README.md#direct-connection), in a `compose.override.yaml`:

```yaml
services:
  app:
    networks:
      - default
      - jdownloader_default   # the network your JDownloader container runs in

networks:
  jdownloader_default:
    external: true
```

### 3. Configure the app

In `.env`:

```env
# Leave MYJD_EMAIL and MYJD_PASSWORD empty/unset if every device is local-only.
LOCAL_DEVICES=home@192.168.1.50:3128
```

Format: `name@host:port`, comma-separated for more than one device, e.g. `home@192.168.1.50:3128,Office@192.168.1.60:3128`. The
name is yours to pick; it does not have to match anything JDownloader itself reports.

A mixed setup — some devices via MyJDownloader, some local-only — works too: just set `MYJD_EMAIL`/`MYJD_PASSWORD` *and*
`LOCAL_DEVICES`. Both kinds of device then show up side by side, and `MYJD_DEVICE` still picks the default by name across both.

Restart the app (`docker compose up -d`).

### 4. Everything else is unchanged

`UI_PASSWORD`, the browser extension, the Android app, captcha solving (`JD_SOLVER_URL`), the MCP server — all of it works exactly
the same for a local-only device as for a MyJDownloader one. No extension or app update is needed for this.

`GET /api/health` reports how many calls went to the MyJDownloader relay/direct connection (`myjdCalls`/`directCalls`) and how
many went to local-only devices (`localCalls`), so it stays visible which path is actually used.

## Troubleshooting

- **Nothing in `LOCAL_DEVICES` shows up, or the app fails to start:** check the app's log for `LOCAL_DEVICES entry ignored` (wrong
  format) or a connection error. Confirm step 1 and 2 again, in order — the most common miss is forgetting the JDownloader
  restart.
- **Downloads and the link grabber work, but a Turnstile/hCaptcha/reCAPTCHA captcha never shows up:** that is `JD_SOLVER_URL`
  (external captcha solver registration), unrelated to the account question — set it the same way you would for a MyJDownloader
  device.
