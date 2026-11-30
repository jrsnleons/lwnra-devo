# uptime-monitor

A Cloudflare Worker that checks https://devo.livingwordnra.com every 5 minutes and posts
to the site's Discord webhook when it goes down (after two failed checks in a row), once
an hour while it stays down, and when it comes back. It runs on Cloudflare, so it still
alerts when Hostinger is down. Free: well inside Workers' and KV's free limits.

Checks: the home page (must contain "LWNRA") and `/archive`. With
`DB_CHECK_EVERY_MINUTES` above 0 it also calls `/api/health?db=1` (one tiny database
query). Leave it at 0 while the site is on Neon; set it to 5 after the move to MySQL.

## Deploy (once)

From this folder:

```bash
npm install
npx wrangler login
npx wrangler kv namespace create STATE
```

Paste the printed `id` into `wrangler.toml` (`[[kv_namespaces]]`), then:

```bash
npx wrangler secret put DISCORD_WEBHOOK_URL
npx wrangler deploy
```

`wrangler secret put` asks for the webhook URL: use the same one as the site's alerts.

Open the printed `https://uptime-monitor.<subdomain>.workers.dev` to see the last known
state, and `npx wrangler tail` to watch checks run.

## Test

```bash
npx vitest run --config /dev/null cloudflare/uptime-monitor/src/index.test.ts
```

(from the repository root)
