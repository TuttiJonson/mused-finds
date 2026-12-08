# Mused Finds — Product Requirements Document

Status: Draft v1 · Related: [PROPOSAL.md](PROPOSAL.md), [DESIGN.md](DESIGN.md)

## 1. Summary

Mused Finds is a Pinterest-style web app for saving and organizing products found across the web. A user pastes a product URL; the app reads the page (best effort), stores the image, name, price and source, and uses AI to assign a category and descriptive tags. Users browse their finds as visual boards, search them in plain language, and can share a collection through a public read-only link.

It is built for the founder of MUSED 852 (a curated-fashion startup) to collect pieces for her collections, and for other users who want a private place to keep what they find. It ships first as a standalone app and is designed so it can later be linked or embedded in the Mused website.

## 2. Problem

People who shop across many marketplaces (Depop, Etsy, Vinted, Vestiaire Collective, 1stDibs, Instagram, Zara) end up with dozens of open tabs and scattered notes. Unique pieces are hard to remember and re-find. There is no single place to save, sort and search them.

## 3. Users

| User | Goal |
|---|---|
| **Curator** (the founder) | Collect pieces for Mused collections, organize them, share a collection with others. |
| **Shopper** | Keep a private board of pieces they like, from any site. |

There are no roles. Everyone has the same abilities; the curator is simply a user who shares collections.

## 4. Goals and non-goals

**Goals (v1)**
- Save a product from a pasted URL in under 10 seconds when extraction works.
- Make a failed extraction painless: manual entry is a normal path, not an error.
- Find a saved item again with a plain-language description.
- Keep every user's finds private unless they explicitly share a collection.

**Non-goals (v1)**
- Buying, checkout, price tracking or price-drop alerts.
- A browser extension or mobile app (the web app is responsive only).
- Embedding in the Mused site (phase 2).
- Admin screens, roles, comments, likes or following other users.
- Scraping sites that actively block it (see section 7).

## 5. Terminology

- **Find:** one saved product.
- **Category:** one of five fixed values, assigned by AI and editable: Clothing, Shoes, Bags, Accessories, Furniture. Every find has exactly one.
- **Subcategory:** a user-made label inside one of the five categories (for example Top, Pants or Sweater inside Clothing). A find has at most one, and only within its own category.
- **Collection:** a user-made group of finds (for example "Spring drop"). A find can belong to zero or more collections. Collections can be shared.
- **Board:** the page that displays finds as a grid, filtered by category, collection or source.
- **Source:** the website a find came from, derived from the URL (Depop, Etsy, Vinted, and so on).
- **Tags:** short AI-generated descriptors (color, style, item type) used for search.

## 6. Functional requirements

### 6.1 Accounts and auth
- FR-1 Create account with name, email and password (at least 8 characters).
- FR-2 Sign in with email and password; "Keep me signed in" extends the session.
- FR-3 "Forgot password?" sends a reset email and shows a "Check your inbox" message.
- FR-4 Sign out returns to `/sign-in`.
- FR-5 `/boards` and all pages after it require a session; otherwise redirect to `/sign-in`.
- FR-6 Show Supabase error text (wrong password, email already used) in the field error style.

### 6.2 Save a find
- FR-7 The user pastes a URL into the paste bar and presses "Fetch details".
- FR-8 Invalid input shows "That doesn't look like a link…" and saves nothing.
- FR-9 A backend function fetches the page and tries to read title, price and main image (Open Graph and structured data first). A "Reading the page…" skeleton shows while it runs.
- FR-10 Results appear in a review step: photo, name, price, AI-suggested category and tags. The user can edit all of them before saving.
- FR-11 **Manual path:** if extraction fails or returns partial data, an amber notice appears and the user can upload a photo and enter name and price by hand. This path is also reachable from "Or add one by hand" at any time. Missing fields never block saving, except that a name is required.
- FR-12 The image is stored in Supabase Storage, never hot-linked. The app never generates or substitutes an AI-made image for a product. If no image exists, a placeholder with the source name is shown.
- FR-13 **Duplicate detection:** if the user already saved the same normalized URL, show "You already saved this" and open the existing card instead of creating a second.
- FR-14 On a network or server error the app shows an amber notice with "Try again" and keeps everything the user typed.

### 6.3 AI categorization and tagging
- FR-15 On save, a Claude call (vision plus text) assigns one category and 3–8 tags (color, style, item type) from the image, name and page text.
- FR-16 If the AI call fails, the find still saves with category "Uncategorized" and no tags, and the user is told they can set it by hand. A save never fails because of AI.
- FR-17 The user can change the category at review time and later from the detail panel.

### 6.4 Board and collections
- FR-18 The board shows finds in a masonry grid; each card has photo, source tag, name, price and category.
- FR-19 The sidebar lists All finds, the five categories with counts, and the user's custom collections with counts. Selecting one filters the grid.
- FR-20 "+ New collection" creates a named collection. Users can rename and delete collections (deleting a collection never deletes its finds).
- FR-21 "Move to collection" adds or removes a find from collections.
- FR-22 Source chips (All sites, Depop, Etsy, Vinted, Vestiaire, More) filter by source and combine with the sidebar filter. "More" lists any other sources present.
- FR-23 The detail panel shows photo, price, source, category, collections and tags. "Open on [site]" opens the original URL in a new tab with `rel="noopener noreferrer"`.
- FR-24 "Remove" asks "Remove this find?" and deletes the find and its stored image only after confirmation.
- FR-25 An empty board shows the empty state with a paste bar and "Save first find".

### 6.5 AI search
- FR-26 The user types a description (for example "the brown vintage boots I saved"). The backend matches it against the user's own finds using tags, name and category.
- FR-27 Results show a count ("3 finds match"), a "Best match" badge on the top result, and the tags that matched.
- FR-28 No match shows "Nothing saved matches that yet" with a prompt to paste a new link.
- FR-29 Search only ever looks at the signed-in user's finds.

### 6.6 Sharing
- FR-30 The owner can switch a collection to "Shared", which creates a read-only link with an unguessable token. Switching it off immediately disables the link.
- FR-31 Anyone with the link can view that collection's finds (photo, name, price, source, "Open on [site]") without signing in. They cannot see the owner's other finds, tags search, or edit anything.
- FR-32 Sharing is per collection and off by default.

### 6.7 Responsive layout
- FR-33 Desktop uses the wine sidebar and masonry grid. Phone (390px) uses the logo header, paste bar, chips, 2-column grid and bottom tab bar (Finds, Ask, + Save, Boards, Me). The same account and data work on both.

### 6.8 Subcategories
- FR-34 In a category's view, "Add subcategory" creates a subcategory inside that category (name up to 40 characters; the same name cannot be used twice in one category). Subcategories are private to the user.
- FR-35 The sidebar nests each subcategory, with its count, under its category. Selecting one shows only those finds. The category's own count still includes them.
- FR-36 The detail panel and the review step can set a find's subcategory from the subcategories of the find's current category. Changing a find's category clears its subcategory.
- FR-37 The AI chooses a subcategory on save only from the user's own list for the find's category, and never invents one. A category the user chose by hand is never changed by the AI.
- FR-38 Deleting a subcategory asks for confirmation and never deletes finds; they stay in their category.
- FR-39 Search also matches subcategory names.

## 7. Extraction reality and fallback

Extraction is best effort. Marketplaces such as Depop, Etsy and Vinted may block automated requests, and Instagram and Zara generally cannot be read.

- Each target site is tested with real listings during development, and the results are recorded in a table (site, works / partial / blocked).
- Sites that work get automatic extraction. All others, including Instagram and Zara, go through the manual path (FR-11) with the URL and source still saved.
- The first technical test returned a generated picture instead of the real listing image. This must not ship: a find shows the real stored image or a placeholder, never a generated one.
- If blocking proves too widespread, a third-party fetching service is the fallback option, decided after testing (open question Q1).

## 8. Data model

All tables have Row Level Security on.

| Table | Key fields |
|---|---|
| `profiles` | `id` (= auth user id), `name` |
| `finds` | `id`, `user_id`, `url`, `url_normalized`, `source`, `name`, `price`, `currency`, `category`, `subcategory_id` (optional), `tags` (text[]), `image_path`, `created_at`. Unique on (`user_id`, `url_normalized`). |
| `subcategories` | `id`, `user_id`, `category` (one of the five), `name`, `created_at`. Unique on (`user_id`, `category`, lowercase `name`). |
| `collections` | `id`, `user_id`, `name`, `is_shared`, `share_token`, `created_at` |
| `collection_finds` | `collection_id`, `find_id` (primary key on both) |

Storage: one private bucket for product images, with objects stored under `<user_id>/…`. Shared collections serve images through signed URLs generated by a backend function, so the bucket itself never becomes public.

## 9. Security and privacy

- RLS policy on every table: `user_id = auth.uid()` for select, insert, update and delete. The bucket uses the same rule on the path prefix.
- The only exception is shared collections. A backend function reads a collection by `share_token`, checks `is_shared`, and returns only that collection's finds. Anonymous users have no direct table access.
- Claude and page-fetching keys live as Supabase secrets, used only in Edge Functions, never in the browser.
- The page-fetching function accepts only `http`/`https` URLs and refuses private or internal addresses (SSRF protection), with a timeout and size limit.
- Pasted pages and AI output are treated as untrusted: text is escaped on render, and AI category output is validated against the five allowed values, and AI subcategory output against the user's own list.
- Account passwords are handled only by Supabase Auth.

## 10. Technical approach

- **Frontend:** Next.js (React), deployed on Vercel. Routes: `/sign-in`, `/boards`, `/s/[token]` (shared view).
- **Backend:** Supabase Postgres, Auth and Storage; Supabase Edge Functions for `extract-product`, `tag-product` (Claude), `search-finds` and `shared-collection`.
- **AI:** Claude API with vision for tagging and categorization; a text call turns a search query into tag and keyword matches.
- **Design:** follows [DESIGN.md](DESIGN.md) (colors, fonts, components, screens and states).
- Built standalone, with auth, API and UI kept modular so it can be linked or embedded in the Mused site later.

## 11. Acceptance tests

| # | State | Pass condition |
|---|---|---|
| T1 | Not logged in | Visiting `/boards` redirects to `/sign-in`; no finds are visible. |
| T2 | Empty board | A new account sees the empty state with a paste bar. |
| T3 | Valid URL | For each site marked "works" in section 7, the real image, name and price appear and are stored. |
| T4 | Invalid URL | A bad link shows the error and saves nothing. |
| T5 | Extraction failure | On a blocked link, the manual path appears and a find can be saved with uploaded photo, name and price. |
| T6 | AI categorization | Across at least 10 varied products, the assigned category is correct for at least 8, and the user can change it. |
| T7 | AI tagging and search | Searching "brown vintage boots" returns the matching saved boots as Best match. |
| T8 | AI failure | With the AI call forced to fail, the find still saves as Uncategorized. |
| T9 | Duplicate | Pasting an already-saved link opens the existing card; no second record is created. |
| T10 | Remove and move | A find can be moved between collections and removed after confirmation; its image is deleted. |
| T11 | Saved data | After sign-out and sign-in, and on a second device, all finds and collections are present. |
| T12 | Password reset | "Forgot password?" sends an email and the reset link lets the user set a new password. |
| T13 | Privacy | User A cannot read, search or modify User B's finds, collections or images (checked directly against the API). |
| T14 | Sharing | A shared collection opens without login and shows only that collection; turning sharing off makes the link stop working. |
| T16 | Subcategories | A user can add Top and Pants inside Clothing, file a find into Top, and see it under Clothing > Top; deleting Top leaves the find in Clothing; User B cannot see or use User A's subcategories (checked directly against the API). |
| T15 | User testing | The founder uses the live app and at least one change is made from her feedback. |

## 12. Milestones

Dates to be filled in by the project owner.

1. **M1:** Auth, database with RLS, empty board, deployed.
2. **M2:** Paste, extraction, manual path, image storage, duplicate detection (includes the per-site extraction test).
3. **M3:** AI categorization and tagging, AI search.
4. **M4:** Custom collections, move and remove, source chips, password reset.
5. **M5:** Founder testing, one feedback-driven change, polish and responsive pass.
6. **Phase 2 (only if time allows):** public sharing links, then embedding in the Mused site.

Sharing (FR-30 to FR-32, T14) is in scope for v1 but is the first item to move to phase 2 if the schedule is short. Tests T1–T13 and T15 define the course deliverable.

## 13. Open questions

- Q1. Which sites does extraction actually work on, and is a paid fetching service worth it for the rest?
- Q2. Which currency handling is needed (single currency, or store the currency shown on each page)?
- Q3. Does the founder want her exact brand fonts and the original logo files swapped in (see [DESIGN.md](DESIGN.md))?
- Q4. How will this later connect to the Mused site (shared login, link-out, or embedded view)?
- Q5. Claude usage cost per find and per search: what monthly cap is acceptable?

## 14. Later list

Ideas that are not in v1. Add new ideas here before building anything.

- Embedding or linking Mused Finds inside the Mused website (phase 2).
- Browser extension or bookmarklet for saving a product from the page itself.
- Price-drop alerts.
- Native mobile app.
- Following other users or browsing public collections.
- Custom top-level categories next to the five. Not chosen for now: subcategories (section 6.8) cover the need. Would need a change to the `finds.category` check constraint.
