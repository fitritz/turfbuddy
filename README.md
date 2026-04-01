# Turf Buddy - Smart Booking System Frontend

This project is a frontend implementation for the TurfBuddie internship assignment, focused on simplicity, booking speed, and mobile-first usability.

## Internship Requirement Mapping

| Internship ask                        | Implementation in this project                                                                      |
| ------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Design booking interface              | Three-panel booking flow with venue selection, slot selection, and live summary                     |
| Create responsive pages               | Mobile-first CSS with progressive breakpoints at 780px and 1100px                                   |
| Build user-friendly slot selection UI | Demand labels, availability percentages, recommendation engine, quick date picks, waitlist fallback |
| Bonus: Mobile-first design            | Default single-column mobile layout with touch-friendly controls and progressive enhancement        |
| Bonus: Clean UI components            | Reusable card/chip/panel patterns, consistent tokens, and accessible states                         |

## Deliverables

- GitHub repository: Add your repo URL here
- Demo video (2-3 min): [WhatsApp Video 2026-04-02 at 12.26.21 AM.mp4](WhatsApp%20Video%202026-04-02%20at%2012.26.21%20AM.mp4)
- Features list: See FEATURES.md
- Submission form: https://forms.gle/o3RcsfNgWhpu4mfj6

## Product Goal

Build a clean and responsive booking experience where a user can:

- discover venues quickly,
- evaluate slot quality (price + demand + availability),
- complete booking with confidence in minimal steps.

## Key Features

- Smart venue discovery with search + sport filters.
- Decision support with Best Value venue tagging.
- Smart slot intelligence:
  - demand labels (Low/Medium/High),
  - availability percentages,
  - sold-out handling,
  - past-time slot blocking for current day.
- Recommendation engine that proposes the best available slot.
- Team Availability Match panel with top 3 ranked slots and reasons.
- Slot hold timer with expiry and quick extension controls.
- Simulated real-time slot locking with failure fallback suggestions.
- Waitlist flow for sold-out slots with notification capture.
- Compare mode for side-by-side venue evaluation.
- Shareable booking state via URL and copy link action.
- Mini analytics module for trend and completion insights.
- Keyboard shortcuts for speed (`/` focus search, arrows for slot navigation).
- Skeleton loading states for venue and slot transitions.
- Dynamic pricing based on slot demand multiplier.
- Live booking summary with fee breakdown.
- Confirmation view (receipt-style) after booking.
- Booking preferences persisted in local storage.
- Mobile-first responsive layout with tablet and desktop refinements.

## Design Decisions

1. Card-based venue browsing:
   - Helps users compare options quickly without context switching.

2. Date + slot grouping by day-part:
   - Reduces cognitive load versus one long time list.

3. Recommendation module:
   - Converts a passive UI into a decision-assist product experience.

4. Sticky summary on desktop:
   - Keeps pricing and selection context always visible.

5. Confirmation page instead of alert:
   - Feels production-ready and increases trust.

## Accessibility and UX Quality

- Keyboard focus states are visible across interactive elements.
- Controls use semantic HTML (`button`, `input`, `label`).
- Status areas use `aria-live` where booking feedback updates.
- Disabled slot states communicate non-selectable conditions clearly.

## Tech Stack

- React + Vite (frontend)
- Express (backend API)
- MongoDB Atlas (database)
- HTML, CSS, JavaScript

## Screenshots

Booking interface (slot selection + live summary):

![Booking interface](image/README/1775060875543.png)

Booking confirmation screen:

![Booking confirmation](image/README/1775060892662.png)

## Mobile-First Proof

- Base layout starts with single-column flow for phones.
- Controls use touch-friendly heights and spacing for mobile usability.
- Progressive enhancements are applied at 780px (tablet) and 1100px (desktop).
- Desktop view adds a sticky summary while preserving mobile interaction patterns.

## Reviewer Quick Flow

1. Open app and search venue by text or sport filter.
2. Pick date and slot, then use recommendation.
3. Verify dynamic pricing and demand-aware summary.
4. Confirm booking and view receipt-style confirmation screen.
5. Resize to mobile/tablet/desktop to verify responsive behavior.

## Run Locally

1. Install dependencies:

```bash
npm install
```

2. Copy environment template and set DB URL:

```bash
copy .env.example .env
```

3. In `.env`, set `MONGODB_URI` with your actual password:

```txt
MONGODB_URI=mongodb+srv://riteshbhogekar1234_db_user:<your_password>@cluster0.z0duktz.mongodb.net/
```

4. Seed MongoDB data:

```bash
npm run db:init
```

5. Start backend API:

```bash
npm run server
```

6. Start frontend dev server (new terminal):

```bash
npm run dev
```

7. Create production build:

```bash
npm run build
```

8. Run logic tests:

```bash
npm test
```

Backend health check:

```bash
curl http://localhost:4000/api/health
```

## Project Structure

- `src/App.jsx`: booking flows, recommendation logic, and confirmation state.
- `src/App.css`: component styling and responsive breakpoints.
- `src/index.css`: theme tokens, typography, and global styles.
- `src/bookingUtils.js`: reusable booking domain logic and helpers.
- `src/bookingUtils.test.js`: deterministic tests for pricing and recommendation logic.
- Includes tests for top-slot ranking and time-window filtering behavior.
- `server/index.js`: Express API for venues, slots, lock, bookings, and waitlist.
- `server/models/index.js`: MongoDB models.
- `server/seedData.js`: Mongo seed payload.
- `server/scripts/seedMongo.js`: Mongo seed runner.
- `public/sw.js`: offline fallback and lightweight caching strategy.
- `public/manifest.webmanifest`: install metadata for PWA experience.
- `public/offline.html`: offline fallback screen.
- `FEATURES.md`: feature-to-outcome mapping.
- `DEMO_SCRIPT.md`: 2-3 minute demo narration sequence.
- `SUBMISSION_CHECKLIST.md`: quality and submission gating list.

## Future Improvements

- Payment gateway integration.
- Real-time inventory lock per slot.
- Multi-user concurrency simulation.
- Venue media gallery and map integration.
- Authenticated bookings with booking history.

## Notes

- If `npm install` fails with `ENOSPC`, free disk space and retry.
