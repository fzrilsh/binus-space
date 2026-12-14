# BinusSpace

BinusSpace is a campus room discovery and booking web application built with React, TypeScript, and Vite. Students and campus staff can search and filter rooms, inspect weekly recurring class schedules alongside their own reservations, book open 30-minute time slots, reschedule bookings by drag-and-drop or keyboard, and manage upcoming or past reservations stored locally in the browser.

## Features

- **User Dashboard (`/`)**: Landing summary powered strictly by live data from `db.json` and browser `localStorage`, displaying real upcoming/past counts, currently available room count, a spotlight card for the nearest upcoming reservation, and quick access to open rooms.
- **Persistent Collapsible Sidebar & Mobile Navigation**: Left full-height sidebar on desktop and tablet with `Dashboard`, `Rooms`, and `My Bookings` (including a live upcoming booking count badge), minimize/expand toggle persisted in `localStorage`, and hover/focus tooltips when collapsed. Locked viewport shell (`overflow: hidden` and `overscroll-behavior: none`) with an independent scrollable `#main-content` pane and a docked top bar plus 3-item bottom navigation on mobile screens (`< 768px`).
- **Room Directory (`/rooms`)**:
  - 300ms debounced search across room name, room code, and building.
  - Combined AND filters for building, minimum seating capacity, and multi-select facilities (`Projector`, `Whiteboard`, `AC`, `PCs`, `Sound system`).
  - Sorting by name (A–Z, Z–A) and capacity (high–low, low–high).
  - Bidirectional URL query synchronization (for example `/rooms?building=A&minCapacity=30&facilities=projector,ac`) so filtered views can be bookmarked or shared.
  - Clear room cards with real-time today availability status, class/open-hour summary, capacity, hours, and facilities.
- **Room Detail & Interactive Timeline (`/rooms/:id`)**:
  - Scroll resets to the top when navigating between routes (`ScrollToTop`).
  - Sticky desktop room header (breadcrumb, room name, and room type badge), sticky `Room info` card on the left, and sticky Date Navigator, Date Selector, and `"Available windows"` strip above the full-day timeline (`openTime` to `closeTime` in 30-minute slots).
  - Date picker and previous/next day navigation bounded strictly to today through 14 days ahead, with an explicit `"Closed"` view for Sundays.
  - Hourly `:00` slots display `+ Book HH:00` at rest while half-hour `:30` slots reveal `+ Book HH:30` on hover or keyboard focus. Clicking any free slot or available window pill opens the booking modal with `Start time` pre-filled; clicking `"Book this room"` opens the modal with empty start and end times.
  - Smart booking dropdowns filter `Start time` strictly to available slots and dynamically constrain `End time` from `start + 30 min` up to 3 hours max (stopping before the next class or existing booking).
  - Pointer-based drag-and-drop rescheduling (30-minute snap, preserved duration, real-time valid/conflict preview, automatic snapback with error toast on invalid drop) plus an `"Edit time"` modal for keyboard and touch users.
- **Complete 8-Rule Booking Validation**:
  - Closed on Sundays and bounded to each room's `openTime` and `closeTime`.
  - 30-minute increments with duration between 30 minutes and 3 hours.
  - End time strictly after start time.
  - Date within today to 14 days ahead, and start time strictly after the current clock time when booking today.
  - Attendee count between 1 and the room's capacity.
  - Prevents overlap with weekly class schedules and existing bookings in the same room while allowing adjacent back-to-back bookings (e.g., `10:00–11:00` and `11:00–12:00`).
  - Prevents double-booking the user across different rooms at the same time.
  - Purpose required between 3 and 100 trimmed characters.
  - Errors appear near the offending field only after blur/change or submit attempt (never mid-typing), and `Confirm` remains disabled while any rule fails.
- **My Bookings (`/my-bookings`)**:
  - Segmented `Upcoming` and `Past` tabs with dedicated empty states and clickable room links jumping directly to `/rooms/:id?date=YYYY-MM-DD`.
  - Upcoming reservations sorted chronologically from nearest first, with a confirmation dialog (`"Cancel this booking? This can't be undone."`) before deletion. Past reservations are read-only.
- **Animated Toast Notifications & Error Views**:
  - Top-right stackable toasts with smooth slide-in and slide-out CSS animations (respecting `prefers-reduced-motion`), 6.5-second auto-dismiss for important booking/move/cancel/error confirmations (pausing on hover/focus), and manual `✕` dismiss.
  - Dedicated `"Room not found"` view for invalid room IDs (`/rooms/999`) and `404` page for unknown routes (`/abc`).

## Installation & Running Locally

### Prerequisites

- Node.js 20+ (tested on Node.js 22 and 26)
- npm 10+

### Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Vite development server with HMR. |
| `npm run build` | Runs TypeScript project build (`tsc -b`) and bundles the production app (`vite build`). |
| `npm run typecheck` | Runs strict TypeScript type checking (`tsc -b --noEmit`). |
| `npm run lint` | Runs `oxlint` across `src/` with strict React and TypeScript rules (forbidding `any` and `@ts-ignore`). |
| `npm run test` | Executes all Vitest unit tests once. |
| `npm run test:watch` | Runs Vitest in interactive watch mode. |
| `npm run preview` | Serves the production bundle from `dist/` locally. |

## Libraries & Dependencies

Every package installed in `package.json` and its exact purpose:

| Package | Role | Purpose |
| --- | --- | --- |
| `react` | Runtime | Core UI library using function components and hooks only. |
| `react-dom` | Runtime | Browser DOM renderer for React 19. |
| `react-router` | Runtime | Client-side routing (`/rooms`, `/rooms/:id`, `/my-bookings`, `404` fallback) and URL query parameter sync (`useSearchParams`). |
| `@tanstack/react-query` | Runtime | Fetches `/data/db.json` over HTTP via `fetch()`, managing caching, loading states, and retryable error states without importing JSON directly. |
| `tailwindcss` | Dev / Styling | Utility-first CSS framework configured via `@theme` design tokens in `src/index.css`. |
| `@tailwindcss/vite` | Dev / Build | Official Vite plugin for Tailwind CSS v4 compilation. |
| `vite` | Dev / Build | Fast development server and production bundler. |
| `@vitejs/plugin-react` | Dev / Build | Official React Fast Refresh and JSX transform plugin for Vite. |
| `typescript` | Dev / Types | Strict static typing (`strict`, `noUncheckedIndexedAccess`, zero `any` or `@ts-ignore`). |
| `@types/node` | Dev / Types | TypeScript type definitions for Node.js configuration files (`vite.config.ts`). |
| `@types/react` | Dev / Types | TypeScript type definitions for React 19 components, hooks, and JSX. |
| `@types/react-dom` | Dev / Types | TypeScript type definitions for React DOM APIs. |
| `oxlint` | Dev / Lint | Fast static linter enforcing React Hooks rules, `no-explicit-any`, and `ban-ts-comment`. |
| `vitest` | Dev / Test | Unit testing runner for booking validation rules and room filter/URL helpers. |
| `@testing-library/react`, `@testing-library/jest-dom`, `jsdom` | Dev / Test | DOM testing utilities and jsdom environment for Vitest. |

## Technical & UX Decisions

1. **Visual System (`src/index.css`)**: Styled with a blue-and-orange academic palette (`#0090D1` primary navigation, `#00527A` active highlight, `#F3921F`/`#C96E05` primary action CTAs and spotlight gradient, `#FFFFFF` cards over `#F5F6F8` subtle page canvas, `#E0E0E0` dividers, `#333333`/`#666666`/`#FFFFFF` typography, `#7CB342` success, and `#D93025` alert/error).
2. **UX Heuristics & Accessibility (WCAG 2.2 AA)**:
   - *Visibility of System Status*: Live availability pills on room cards, current-time indicator line on today's timeline, live duration summary inside the booking modal, `:30` hover/focus labels on half-hour slots, and slide-in/slide-out toast feedback.
   - *Error Prevention & Recovery*: Proactive `Start time` and `End time` dropdown filtering paired with full 8-rule validation in `src/utils/bookingValidation.ts` (verified by Vitest unit tests and timeline drag-and-drop), inline rule hints (`30 min to 3 hours`, room capacity), blur/submit-only validation synced with `aria-invalid` and `aria-describedby`, disabled `Confirm` when invalid, and destructive confirmation modal focusing `"Keep booking"` first.
   - *User Control & Freedom*: Both drag-and-drop and keyboard-accessible `"Edit time"` rescheduling, `Esc` modal dismissal, and one-click `"Clear filters"`.
3. **Native Platform Primitives**:
   - Modals use native `<dialog>` with `showModal()` for built-in top-layer rendering, inert background, focus containment, `Esc` handling, and `overscroll-behavior: contain`.
   - Toast notifications use `popover="manual"` (with graceful fixed-position fallback) and a polite screen-reader live region (`aria-live="polite"` + `ariaNotify()` when available).
4. **Local-Timezone Calendar Math**: Calendar dates (`YYYY-MM-DD`) are parsed and formatted strictly in local time (`src/utils/dateTime.ts`) rather than `Date.prototype.toISOString()` to avoid UTC off-by-one-day bugs in UTC+7 / non-UTC timezones.
5. **Strict Runtime Data Validation**: Both `/data/db.json` responses and `localStorage` booking entries pass runtime TypeScript type guards (zero `any` casts) so malformed storage never crashes the UI.
6. **URL Query Compatibility**: Building filter query parsing accepts both full names (`?building=Building+A`) and shorthand letters (`?building=A`) while keeping serialized URLs concise and shareable.
7. **Locked Viewport Shell & Sticky Context**: Root scrolling is locked (`overflow: hidden`, `overscroll-behavior: none`) while `#main-content` scrolls cleanly, keeping the desktop sidebar full-height and docking the Room Detail header, `Room info` card, and schedule controls flush without overscroll blank gaps.

## Known Limitations

- **Client-Only Persistence**: User bookings and sidebar collapse preferences are stored in browser `localStorage` (`binusspace_bookings` and `binusspace_sidebar_collapsed`). Clearing browser site data removes reservations, and bookings do not sync across devices or browsers.
- **Static Schedule API Simulation**: Room metadata and recurring weekly class schedules are served statically from `public/data/db.json`. Real-time multi-user booking conflicts or server-side locking are out of scope.
- **Browser Clock Dependency**: Past vs. upcoming booking classification, today's 14-day booking window, and the current-time timeline indicator rely on the user's local device clock (refreshed automatically every 30 seconds).
- **Single-User Context**: Authentication and multi-user roles are not included; all browser bookings belong to the current local user.

## Project Structure

```text
binus-space/
├── .github/
│   ├── ISSUE_TEMPLATE/bug_report.md
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/ci.yml
├── public/
│   ├── data/db.json          # Unmodified source dataset fetched at runtime
│   └── favicon.svg
├── src/
│   ├── api/campusData.ts
│   ├── components/
│   │   ├── AppLayout.tsx
│   │   ├── BookingModal.tsx
│   │   ├── CancelBookingModal.tsx
│   │   ├── EditTimeModal.tsx
│   │   ├── Icons.tsx
│   │   ├── ModalDialog.tsx
│   │   ├── RoomCard.tsx
│   │   ├── RoomTimeline.tsx
│   │   ├── ScrollToTop.tsx
│   │   └── Sidebar.tsx
│   ├── context/
│   │   ├── BookingsProvider.tsx
│   │   ├── ToastProvider.tsx
│   │   ├── bookingsContext.ts
│   │   └── toastContext.ts
│   ├── pages/
│   │   ├── DashboardPage.tsx
│   │   ├── MyBookingsPage.tsx
│   │   ├── NotFoundPage.tsx
│   │   ├── RoomDetailPage.tsx
│   │   └── RoomsPage.tsx
│   ├── types/index.ts
│   ├── utils/
│   │   ├── bookingValidation.ts
│   │   ├── bookingValidation.test.ts
│   │   ├── dateTime.ts
│   │   ├── roomFilters.ts
│   │   └── roomFilters.test.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── index.html
├── package.json
└── vite.config.ts
```
