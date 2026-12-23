# RupeeQ rebrand and realistic data

The product itself stays exactly as it is: same screens, same flows, same roles, same features. Only the brand layer and the sample data change.

## 1. RupeeQ logo

- Full logo (bird + RUPEEQ wordmark) in the places with room for it: the expanded sidebar, the landing page top bar and footer, and the sign-in screen. It replaces the current small icon plus "Smart LMS" text.
- Bird icon alone where space is tight: the collapsed sidebar and the browser tab icon.
- The white rounded box currently placed behind the old icon is removed where the full logo is used, so the logo sits cleanly on the page.

## 2. Brand name

- Every visible "Smart LMS" becomes "RupeeQ" (page title, link previews, sign-in heading, landing page text, footer, image descriptions).
- Sign-in emails move from `@smartlms.com` to `@rupeeq.com` (agent@, manager@, cluster@, admin@). The password stays the same, and the sign-in hint shows the new emails.
- Staff emails move from `@lms.com` to `@rupeeq.com`.

## 3. Brand colours and theme

| Colour | Used for |
|---|---|
| `#5528a9` deep purple | Main buttons, active sidebar item, links, focus outlines, primary chart colour |
| `#a45dff` bright purple | Highlights, gradients on the landing and sign-in screens, secondary chart colour, soft tinted backgrounds |
| `#1a2e35` dark teal-charcoal | Headings and body text, dark surfaces |

- The current indigo is replaced everywhere by the purples above, in both light and dark themes.
- The few places that still use a fixed indigo shade (mainly the EMI calculator and its trend graph on the lead page, plus dashboard charts) are switched to the brand colours so nothing indigo is left behind.
- Green for success, amber for warnings and red for errors stay as they are, so status pills keep their meaning. The logo's green is close to the existing success green, so it fits.
- Layout, spacing, the Inter typeface, white cards and soft pills are untouched.

## 4. Real-looking data

Same number of leads (about 130) and the same spread across stages, follow-up buckets, partner statuses and eligible profiles, so every feature can still be shown. What changes is how believable each record looks:

- Names: a wider, natural mix of Indian first and last names across regions, with no repeats.
- Mobile numbers: valid-looking 10-digit numbers with varied starting digits (6 to 9), not all beginning with 98.
- Emails: natural personal addresses (for example `rajesh.khanna84@gmail.com`) across Gmail, Yahoo, Outlook and Rediffmail, instead of `name1@email.com`.
- PAN: correct format with the fourth letter "P" and the fifth letter matching the surname initial; still masked on screen.
- Location: city with matching state and a PIN code in the right range for that city, across about 25 cities including tier-2 ones.
- Employer: a larger list of real Indian employers, matched to employment type (salaried get companies, self-employed get a business type such as "Sharma Traders" or "Proprietor, garments"), instead of "Self" and "Freelancer" picked at random.
- Income and loan amount: realistic rounded figures tied to employment type and employer, with the requested loan amount in proportion to income.
- Lead source and campaign names: realistic channels (Google Ads, Meta, website, partner referral, walk-in) with believable campaign names.
- Call notes, follow-up notes and timeline entries: varied, natural agent-style notes instead of repeated template lines.
- Staff: the ten agents, two managers and teams keep their structure, with RupeeQ emails, varied phone numbers and employee codes; teams get region-style names (for example "Delhi NCR Personal Loans") instead of "Alpha Squad" and "Beta Force".
- Lending partners and products: reviewed so names, interest ranges, tenures and eligibility rules read like real Indian banks and NBFCs.
- Notifications, upload batches and download history: names and file names that match the new data (for example `RupeeQ_PL_Leads_Dec2026_Batch07.csv`).

After this change the saved sample data in your browser is refreshed automatically once, so you see the new records without doing anything.

## 5. Checks before handing over

- Open the landing page, sign-in, and each role's main screens at phone and desktop widths to confirm the logo is crisp, nothing is still indigo, and text is readable on the new purple.
- Confirm sign-in works with the new `@rupeeq.com` emails for all four roles.
- Confirm leads, follow-ups, partner submissions, dashboards and MIS export still show full, varied data.

## Technical details

- Upload both logo files as assets; a square padded copy of the bird goes in `public/favicon.png`, `index.html` points to it, and the default `favicon.ico` and old `src/assets/logo.png` are removed.
- `src/index.css` tokens: `--primary`, `--ring`, `--sidebar-primary`, `--sidebar-ring` → `261 62% 41%`; add `--primary-glow: 266 100% 68%`; `--accent` / `--sidebar-accent` → light tint of hue 266 with `--accent-foreground` `261 62% 35%`; `--foreground`, `--card-foreground`, `--popover-foreground` → `196 34% 15%`. Dark theme: primary lifts to `266 100% 68%` for contrast; backgrounds derive from hue 196.
- Replace hard-coded indigo/violet classes and hex values (`src/pages/LeadDetailPage.tsx`, chart colour constants, `src/App.css`) with tokens.
- Brand strings: `index.html`, `AppSidebar.tsx`, `LoginPage.tsx`, `LandingPage.tsx`, `AuthContext.tsx`.
- Data: rewrite the generators in `src/data/mockData.ts` (names, cities with state/PIN, employers, emails, mobiles, PAN, notes), keeping the seeded deterministic approach, stage round-robin, follow-up plans and prime-eligible share; bump the storage key in `lmsStore.ts` to `v3`.
- Update the saved design note (indigo → RupeeQ purple palette) so later changes stay on brand.
