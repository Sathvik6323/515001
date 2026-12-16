# 515001 AI Chat - Cloudflare Worker

Free AI chat backend for 515001.com using Cloudflare Workers + Workers AI.
No API key is needed: the Worker talks to Workers AI through a binding, so
nothing secret ever reaches the browser.

## One-time setup (all free)

1. Create a free account: https://dash.cloudflare.com/sign-up
2. Install Node.js LTS if `node` is missing: https://nodejs.org
3. In PowerShell:

```powershell
cd D:\515001-repo\worker
npx wrangler login
npx wrangler deploy
```

`wrangler login` opens your browser once - authorize it, then `deploy` prints
your Worker URL, e.g. `https://chat-515001.YOUR-SUBDOMAIN.workers.dev`.

## After deploy

Paste the printed URL into `CHAT_ENDPOINT` at the top of `js/chat-widget.js`:

```powershell
cd D:\515001-repo
git add -A
git commit -m "Enable AI chat widget"
git push origin main
```

## Free tier limits

- Workers AI: 10,000 Neurons/day free - typically thousands of short chat replies.
- Workers: 100,000 requests/day free.

If usage ever grows past that, Cloudflare's paid tier or a different model in
`index.js` (`MODEL` constant) are one-line changes.
