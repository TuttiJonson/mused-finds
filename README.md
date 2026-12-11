# Mused Finds

Live app: https://mused-finds.vercel.app/

A Pinterest-style web app for saving products from any website, organized by AI into categories and collections. See [PROPOSAL.md](PROPOSAL.md), [PRD.md](PRD.md) and [DESIGN.md](DESIGN.md).

## Tests

Run after every code change. Mark each one Pass or Fail.

Last run: not run yet · Commit tested: none yet

- [ ] Logged out: opening `/boards` sends you to the sign-in page.
- [ ] New account: the board is empty and offers to add a product.
- [ ] Real product link: the correct image, name and price appear.
- [ ] Paste a product link and the app gets the name, price and photo from the website by itself. I never have to take or upload the photo. (Failing: automatic reading isn't built yet. Pasting a link currently only opens a form to fill in by hand.)
- [ ] Save a link: pasting a product link and saving works. Fixed: the `extract-product` function wasn't deployed, and signed-in users had no table permissions. Commits: add `extract-product` function, add `0002_grants.sql`, log the real save error (_commits pending_).
- [ ] Bad link: an error message appears and nothing is saved.
- [ ] Page can't be read: you can add the photo, name and price by hand.
- [ ] AI categories: at least 8 of 10 test products land in the right category.
- [ ] AI search: "brown vintage boots" finds the boots you saved.
- [ ] AI down: the product still saves, as Uncategorized.
- [ ] Same link twice: the existing product opens, no copy is made.
- [ ] Move a product to another collection, and remove one after confirming.
- [ ] Sign out and back in, and open on a second device: everything is still there.
- [ ] Forgot password: the email arrives and the new password works.
- [ ] Privacy: one user can't see or change another user's products.
- [ ] Sharing: a shared collection opens without login, and stops working when turned off.

## Test history

What was tested through the build, taken from the commits and the README as they were at the time. Only results that were written down are marked Pass or Fail. Anything else says "no result recorded", so nothing here is guessed. Test numbers are from the PRD (section 11).

| Date | Commit | Test | What we did | Result |
|---|---|---|---|---|
| 2026-12-05 | 91f8884 | T1 Logged out | Added sign-in, password reset and the login guard on `/boards`. | No result recorded. |
| 2026-12-05 | 30960a7 | Paste a link and the app reads name, price and photo itself | Tried pasting a link on the live app. It only opened a form to fill in by hand. | **Fail.** Automatic reading wasn't built yet. |
| 2026-12-05 | 30960a7 | Save a link (T3) | Tried saving a pasted product link. Saving failed because the `extract-product` function wasn't deployed and signed-in users had no table permissions. | **Fail, then fixed.** Added the `extract-product` function and `0002_grants.sql`, and logged the real save error. Re-test result not recorded. |
| 2026-12-05 | 30960a7 | T5 Page can't be read | Built the manual path (photo, name, price by hand) as part of the saving fix. | No result recorded. |
| 2026-12-05 | [30960a7](https://github.com/TuttiJonson/mused-finds/commit/30960a7) | T3 Valid URL, small brand sites | Tested pasting product links from a small brand's sites. Images couldn't be extracted from some of them. Fixed the extraction so the image is read. | **Fail, then fixed. Pass** on the re-test. |
| 2026-12-07 | [f302cf2](https://github.com/TuttiJonson/mused-finds/commit/f302cf2) | Added a new AI feature | Added `tag-product` and `search-finds`, the AI tagging and AI search. | **Pass.** |
| 2026-12-07 | 7bd0eef | T13 Privacy, T16 Subcategories (RLS) | Wrote `supabase/tests/0003_subcategories_rls.sql`. It makes two throwaway users, checks that A and B can't see or use each other's subcategories, and rolls back. Each check prints PASS or FAIL. | Script written. The PASS/FAIL output was not saved. |
| 2026-12-07 | 4feca87 | T16 Subcategories | Added subcategories to the board, detail panel, AI tagging and search. | No result recorded. |
| 2026-12-11 | a5537d1, 4898d63, 5fd8614 | T15 User testing | Eva, founder of MUSED 852, tested the live app twice. Three of her requests were built (see the User test table below). | **Pass.** Three changes made from her feedback, each linked to a commit. |

Not tested, or not written down: T2, T4, T9, T10, T11, T12 and T14. T14 (sharing) is not built yet, so it can't pass.

## User test

The founder of MUSED 852 tests the live app. Each change made from her feedback is linked to the commit that made it.

- Date: 2026-12-11
- Tester: Eva, founder of MUSED 852
- Live app: https://mused-finds.vercel.app/

| What she said or did | Change made | Commit |
|---|---|---|
| Eva (MUSED founder) asked that tapping the person icon next to her name opens a simple page of hers showing just her name and the email she signed up with. | The icon (sidebar circle on desktop, Me tab on phone) opens a "Welcome to Mused" dialog with her name and account email, plus a Sign out button. | a5537d1, 4898d63 |
| Eva (MUSED founder), second test: the MUSED 852 logo in the sidebar column doesn't look centered. She finds it a bit off and wants it moved. | The logo is now centered in the sidebar. | 5fd8614 |
| Eva (MUSED founder), second test: when you click on a piece, she wants to be able to edit its name and price and add a note about the piece. | The detail panel can edit the name and price and add a note, and the Save a find dialog has a Note field. Needs migration `0004_find_notes.sql`. | 5fd8614 |
| _Add feedback here_ | _What changed_ | _link to commit_ |

At least one row must be filled in and linked to a real commit for T15 to pass.

## Required Question

