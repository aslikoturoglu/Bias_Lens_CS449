# Custom domain plan

Right now the site is set up to deploy to
`https://<github-username>.github.io/Bias_Lens_CS449/`, with
`vite.config.ts`'s `base` defaulting to `/Bias_Lens_CS449/` (overridable
via `VITE_BASE_PATH`, which is exactly how a custom domain switches
over). This is not needed for the course deadline — only do this later,
and only on explicit instruction, since it touches DNS and the live
deploy.

## Steps, when that time comes

1. **Buy a domain** from any registrar (Namecheap, Google Domains
   successor, etc.). A subdomain of something already owned (e.g.
   `biaslens.yourdomain.com`) is simplest and skips the apex-domain DNS
   quirks below.
2. **DNS records**, depending on whether it's an apex domain or a
   subdomain:
   - **Subdomain** (recommended): one `CNAME` record pointing
     `biaslens.yourdomain.com` → `<github-username>.github.io`.
   - **Apex domain** (e.g. `yourdomain.com` with no subdomain): four `A`
     records pointing at GitHub Pages' IPs (`185.199.108.153`,
     `.109.153`, `.110.153`, `.111.153`), plus optionally an `AAAA` set
     for IPv6 — check GitHub's current published list before adding
     these, since IPs can change.
3. **`public/CNAME`** — add a file containing just the domain
   (`biaslens.yourdomain.com`), no trailing slash or protocol. Vite
   copies everything in `public/` to the build output root untouched, so
   this ships to `dist/CNAME` on every build and GitHub Pages picks it up
   automatically.
4. **Repo settings** — **Settings → Pages → Custom domain** → enter the
   same domain, save (GitHub verifies the DNS record), then tick
   **Enforce HTTPS** once the certificate GitHub provisions is ready
   (can take a few minutes to a few hours after the DNS change
   propagates). HTTPS is required for camera access, same as today.
5. **`VITE_BASE_PATH`** — set it to `/` (a custom domain serves the site
   at its root, not under `/Bias_Lens_CS449/`). This is already read by
   `vite.config.ts`; set it as a build-time env var (e.g. in
   `.github/workflows/deploy.yml`'s `env:` block) rather than editing the
   default in code, so the GitHub Pages fallback URL would still build
   correctly if ever needed again.
6. **Re-test** camera permission and QR scanning on the new URL on at
   least one Android and one iOS device — browsers sometimes treat a
   domain change as a fresh origin for permission prompts.

Nothing above should be done without being explicitly asked to — it's
documented here so it's a quick, low-risk change when that time comes,
not something to action proactively.
