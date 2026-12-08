# Mused Finds — Design Guide

Design reference for building the Mused Finds web app. The visual sketch is saved at [docs/design-sketch.png](docs/design-sketch.png). It matches the MUSED 852 brand (wine red + cream, elegant italic headings, spaced capital-letter buttons). Visual reference: the "Mused Finds — App Design" canvas (screens 0–5).

## Logo

The logo is an image file. Do not recreate it with text or a font.

| File | Use on |
|---|---|
| `public/brand/mused-logo-cream.png` | Wine backgrounds (sidebar, sign-in panel) |
| `public/brand/mused-logo-wine.png` | Cream backgrounds (phone header) |

- Both are transparent PNGs (756×332). Always set `alt="MUSED 852"`.
- Sizes: sidebar 148px wide, sign-in panel 220px wide, phone header 96px wide. Keep `height: auto`.
- If the original SVG/PNG from the brand owner becomes available, replace these files with it (same names).

## Colors

```css
:root {
  --wine: #5D1232;        /* primary: buttons, sidebar, highlights, links */
  --wine-dark: #3E0B21;   /* link hover */
  --cream: #FBF5E3;       /* page background, text on wine */
  --field: #FFFDF7;       /* input background */
  --ink: #2B0A17;         /* main text */
  --muted: #6E5560;       /* secondary text, labels */
  --surface: #F3E9D6;     /* search bar, tab track, soft panels */
  --line: #E6D8C0;        /* dividers */
  --border: #D9C6AA;      /* input and outline-button borders */
  --tint: #F2E1E4;        /* AI suggestion box, success message */
  --text-on-wine-soft: #E8D3DA; /* small labels on wine */
  --error: #B42318;
  --warning-bg: #FFF4E5;
  --warning-text: #7A4100;
}
```

No blue, no gradients. Wine is the only accent.

## Typography

```html
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,500;1,400;1,500&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,400;1,500&family=Oswald:wght@400;500&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
```

| Role | Font | Style |
|---|---|---|
| Page headings ("All finds", "Welcome back.") | Playfair Display | italic, 400, 46–60px (32–36px on phone), line-height 1.05 |
| Product names | Cormorant Garamond | 600, 20px (17px on phone) |
| Taglines, sublines ("12 pieces saved from 7 sites") | Cormorant Garamond | italic, 18–22px, `--muted` |
| Buttons, tabs, small section labels | Oswald | 500, 13–14px, UPPERCASE, letter-spacing 0.16–0.2em |
| Everything else (inputs, meta, form labels) | Inter | 400–600, 12–15px |

These are close matches chosen by eye. If the brand owner has her exact fonts, swap them here.

Fallback stacks (so text never jumps or disappears while fonts load): Playfair → `Georgia, serif`; Cormorant → `Georgia, serif`; Oswald → `Impact, sans-serif`; Inter → `system-ui, sans-serif`. Use `font-display: swap`.

## Components

- **Primary button:** pill (`border-radius: 999px`), height 48–52px, `--wine` background, `--cream` text, Oswald uppercase.
- **Secondary button:** same shape, `--cream` background, 1px `--border`, `--ink` text.
- **Destructive button:** secondary style with `--error` text ("Remove").
- **Disabled / loading button:** 50% opacity, no hover change, label swaps to "Saving…". Never remove the button's width, so the layout doesn't jump.
- **Inputs:** pill, height 48px, `--field` background, 1.5px `--border`; error state = `--error` border + a 13px `--error` message under the field.
- **Link/paste bar:** pill, 1.5px `--wine` border, link icon on the left, "Save find" primary button inside on the right.
- **AI search bar:** pill, `--surface` background, sparkle icon in `--wine`.
- **Filter chips:** pill, height 36px; active = `--wine` fill + cream text, inactive = cream + `--border`.
- **Product card:** photo with 2px corners (square, catalogue feel); source tag (pill, cream at 94% opacity) top-left of the photo; name in Cormorant; price on the left and the AI category (sparkle icon + name, `--wine`) on the right.
- **Divider:** short 1px line, 40–64px wide, under big headings (taken from the waitlist poster).
- **Framed panel:** wine panel with a 1px cream line (55% opacity) inset ~16–20px from the edge, like the poster border. Used on the sidebar and the sign-in panel.
- **Icons:** thin stroke line icons (1.6–1.8px). No emoji.
- **Focus ring:** 2px `--wine` outline with 2px offset on every interactive element (on wine backgrounds use `--cream`). Never remove outlines without replacing them.
- **Toast / inline messages:** success = `--tint` background with `--wine` text; warning = `--warning-bg` / `--warning-text`; error = `--error` text. Never rely on color alone, so pair each with an icon or a clear word.

## Layout

- **Desktop board:** wine sidebar (240–280px, framed) + main area with padding 28–40px.
- **Product grid:** masonry, CSS `columns: 4 220px; column-gap: 20px`; cards `break-inside: avoid`.
- **Sign-in:** two halves side by side (wine brand panel | cream form, max-width 420px). They stack on phones.
- **Phone (390px wide):** logo header, paste bar, collection chips, 2-column grid, bottom tab bar (Finds, Ask, + Save, Boards, Me).
- Touch targets at least 44px. Text contrast at least 4.5:1 (the colors above pass).
- Respect `prefers-reduced-motion`: skeletons show as a static tint instead of shimmering.

## Images

- Every product image gets a fixed-ratio-free box (masonry keeps the natural ratio), `loading="lazy"`, and a descriptive `alt` (the product name).
- If the image fails to load or extraction found none, show a `--surface` placeholder with the source name in Oswald, not a broken-image icon.
- Store the image in Supabase Storage rather than hot-linking the shop's URL, because those links often expire or block other sites.

## Screens and states

- **Sign in:** tabs Sign in / Create account; name field only when creating an account (password ≥ 8 characters there); show/hide password; "Keep me signed in"; "Forgot password?" → reset form → "Check your inbox" message; field errors shown only after pressing the button. Success → `/boards`.
- **My Finds board:** sidebar collections with counts (All finds, Clothing, Shoes, Bags, Accessories, Furniture, + New collection); a user's own subcategories sit indented under their category, same pill buttons, smaller text; clicking one filters the grid; "Sign out" at the bottom of the sidebar.
- **Save a find:** paste link → "Reading the page…" skeleton → review (photo, name, price, AI-suggested collection the user can change) → save. Invalid link: red field + "That doesn't look like a link…". Page can't be read: amber notice, photo upload, name, price, save.
- **AI search + detail:** results with a "Best match" badge and tags showing why each piece matched; a detail panel with the photo, price, source, collection, "Open on [site]" (opens the original link in a new tab with `rel="noopener noreferrer"`), "Move to collection", "Remove" (asks "Remove this find?" before deleting).
- **AI search with no match:** "Nothing saved matches that yet" plus a prompt to paste a new link.
- **Empty board:** dashed box, "Your board is empty", paste bar with "Save first find", "Or add one by hand".
- **Duplicate link:** if the URL is already saved, say "You already saved this" and open the existing card instead of creating a second one.
- **Offline / server error:** amber notice with "Try again"; never lose what the user typed.
- **Phone:** same board, mobile layout.

## Auth (Supabase)

- Sign in: `supabase.auth.signInWithPassword({ email, password })`
- Create account: `supabase.auth.signUp({ email, password, options: { data: { name } } })`
- Forgot password: `supabase.auth.resetPasswordForEmail(email)`
- Sign out: `supabase.auth.signOut()`, then go to `/sign-in`
- `/boards` and every page after it require a session; without one, redirect to `/sign-in`.
- Show Supabase's error text (wrong password, email already used) in the input error style.
- Turn on Row Level Security for every table, with a policy of `user_id = auth.uid()`, so one user can never read another's finds. Apply the same rule to the image storage bucket.

## Details taken from the sketch

- **Sign-in panel:** headline "My Finds." (Playfair italic) with the line "Every piece you spot on Depop, Etsy, Vinted and beyond — saved, sorted and easy to find again." Welcome side says "Welcome back." with the subline "Sign in to open your boards."
- **Board top bar:** two bars side by side, the paste bar (left, wine border, "Save find") and the AI ask bar (right, surface fill, e.g. "Ask: the brown vintage boots I saved").
- **Board filters:** besides the sidebar collections, a row of **source chips** on the right of the heading (All sites, Depop, Etsy, Vinted, Vestiaire, More). On the phone the chips show collections instead (All, Clothing, Shoes, Bags).
- **Sidebar footer:** a small user chip (initial in a circle, name, "Signed in on all devices") above "Sign out".
- **Save a find** has three labelled steps: "1 · Paste the link", "2 · Check what we found", "3 · If the page can't be read". Buttons: "Fetch details", "Save to Shoes", "Cancel".
- **AI search results:** heading "3 finds match" in Playfair italic, subline "Searched names, colors and categories across all N saved pieces." Each result card shows keyword tags (e.g. brown, vintage, boots). The first card has the wine outline and "Best match" badge; the detail panel opens on the right with a close (×) button.
- **Empty board:** a dashed box with three soft pastel blocks as an illustration, "Your board is empty", paste bar with "Save first find", and "Or add one by hand" underneath.
- **Not in the guide, so decide before building:** the "Signed in on all devices" line implies the same account syncs between phone and laptop; the sketch's "Forgot password?" sits next to "Keep me signed in".
