# AGENTS.md

Claude and any other AI agent: read and follow this file before doing anything in this repo.

Build from [PRD.md](PRD.md) and [DESIGN.md](DESIGN.md). If they are unclear or disagree, stop and ask.

## Stack
- Next.js on Vercel, Supabase (Postgres, Auth, Storage), Supabase Edge Functions. Claude API only inside Edge Functions.
- No other framework, database, host or paid API. If a task needs one, stop, tell me, and add it to the Later list in PRD.md.
- Ask before adding an npm package.
- Never put secrets in code, commits, chat or browser code.

## API keys and endpoints
- API keys are private: server-side only (Supabase secrets, Vercel env vars). No `NEXT_PUBLIC_` prefix on anything secret. The only key the browser may hold is the Supabase publishable key (formerly "anon"), and only because RLS protects the data.
- The browser never calls Claude or any third-party API directly. It calls our Edge Functions, which call the API.
- Every Edge Function checks the user's login (JWT) first and rejects anonymous calls. The one exception is the shared-collection function, which accepts only a valid share token.
- `.env` files stay in `.gitignore`. If a key is ever exposed, tell me so I can rotate it.

## Scope
- Pages: `/sign-in`, `/boards`, `/s/[token]` only. Ask before adding a page, section or feature.
- Ideas not in PRD.md go on its Later list first, not into code.

## Design
- Use only the colors, fonts, sizes and components in DESIGN.md. Need something else? Stop and tell me.
- Use the logo files in `public/brand/`. No blue, gradients or emoji.

## Data and safety
- RLS (`user_id = auth.uid()`) on every table and the image bucket. A table isn't done without tested policies.
- Never show a generated image as a product photo.
- A save never fails because the AI failed.
- Ask before deleting data or changing RLS.

## Naming
- Files and folders: lowercase, hyphens, no spaces (Next.js reserved names excepted).
- Database: `snake_case`. Use the PRD terms: find, category, collection, board.

## Working
- One piece at a time. Say what changed; I review before we keep it.
- One task per chat.
- Test against the PRD acceptance tests and report real results, including failures.
- Small commits. Never commit `.env` or secrets.

## Keeping this file useful
- If the agent makes the same mistake twice, add a specific, checkable rule here and commit it.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
