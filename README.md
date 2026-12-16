# The Space

A personal media library management application for tracking movies and TV series. Built with React, TypeScript, and Firebase.

## Features

### Core Features

- **Library Management**: Organize your movies and TV series in a personal library
- **Status Tracking**: Track items as "To Watch", "Watching", or "Watched"
- **Collections**: Create and manage collections of items with completion tracking
- **Rankings**: Create ranked lists of items with drag-and-drop ordering
- **Pinned Items**: Pin collections and rankings for quick access on the homepage
- **Search & Filter**: Advanced search and filtering by name, media type, length, status, rating, year, director, production company, and genre
- **Item Details**: View comprehensive details for each item including metadata from TMDB
- **Statistics**: View library statistics on the homepage
- **TV Show Seasons**: Support for ranking and tracking individual TV show seasons

### Social Features

- **User Profiles**: Manage your profile with a unique friend code
- **Friend System**: Add friends using friend codes, send and receive friend requests
- **Sharing**: Share collections and rankings with friends
- **Share Requests**: Send and manage share requests for collections and rankings
- **Recipient Rankings**: View rankings shared with you by friends

### User Experience

- **Responsive Design**: Fully optimized for desktop, tablet, and mobile devices
- **Mobile Navigation**: Icon-only navigation on mobile for better space utilization
- **Collapsible Filters**: Filters collapse by default on mobile to save screen space
- **Touch-Friendly**: Optimized touch targets and interactions for mobile devices
- **Drag & Drop**: Intuitive drag-and-drop interface for ranking items
- **Real-time Updates**: Live updates when items are added, removed, or modified

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite
- **Styling**: SASS/SCSS with responsive design patterns
- **Routing**: React Router v7
- **Drag & Drop**: @dnd-kit/core and @dnd-kit/sortable
- **Backend**: Firebase (Authentication, Firestore) + self-hosted Fastify API
- **API**: The Movie Database (TMDB) API
- **Media Services**: Seerr and Jellyfin integration
- **HTTP Client**: Axios
- **Icons**: FontAwesome

## Prerequisites

- Node.js (v20.19 or higher, or v22.12 or higher)
- npm or yarn
- Firebase project with Authentication and Firestore enabled
- TMDB API access token

## Setup

1. **Clone the repository**

   ```bash
   git clone <repository-url>
   cd the-space
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Configure Firebase**
   - Create a Firebase project at [Firebase Console](https://console.firebase.google.com/)
   - Enable Authentication (Email/Password)
   - Create a Firestore database
   - Copy your Firebase configuration
   - Update `src/config/firebase.ts` with your Firebase config

4. **Configure TMDB API**
   - Get your TMDB access token from [TMDB](https://www.themoviedb.org/settings/api)
   - Set it as `TMDB_ACCESS_TOKEN` in the root `.env` (server-side only; the API proxies all TMDB calls, so the token never reaches the browser)

5. **Run the API** (separate terminal)

   ```bash
   cd api
   npm install
   npm run dev
   ```

   The API listens on `http://localhost:3000`; the Vite dev proxy forwards its route groups (`/seerr`, `/sonarr`, `/letterboxd`, `/tmdb`) to it, so leave `VITE_API_URL` empty for local development.

6. **Run the development server**

   ```bash
   npm run dev
   ```

   The app will open at `http://localhost:5173`

## Available Scripts

- `npm run dev` - Start development server with auto-open
- `npm run build` - Build for production (TypeScript check + Vite build)
- `npm run preview` - Preview production build locally
- `npm run lint` - Run ESLint to check code quality
- `npm run deploy` - Build and deploy to Firebase Hosting

## Project Structure

```
src/
├── components/          # Reusable components (Header, Poster, Spinner, etc.)
│   ├── pinned-items/  # Pinned items component (shared across features)
│   └── ...
├── config/             # Configuration files (Firebase)
├── contexts/           # React contexts (Auth, Data)
├── features/           # Feature-based modules (no cross-feature imports)
│   ├── home/          # Homepage feature
│   ├── library/       # Library feature
│   ├── lists/         # Collections feature
│   ├── rankings/      # Rankings feature
│   ├── login/         # Login feature
│   ├── profile/       # Profile feature
│   └── signup/        # Signup feature
├── pages/              # Page components (can import from features)
├── services/           # API services (Firestore, TMDB, Seerr, Jellyfin)
├── state/              # TypeScript type definitions
├── styles/             # Global styles and theme
└── utils/              # Utility functions
api/                    # Self-hosted Fastify API (replaces Firebase Cloud Functions)
├── src/                # TypeScript API source (routes, Seerr/Sonarr clients, auth)
└── test/               # API tests (Node --test)
```

### Architecture Rules

- **No cross-feature imports**: Features cannot import from other features to maintain isolation
- **Pages can import from features**: Pages are allowed to import from any feature
- **Components are shared**: Components in `src/components/` can be used by any feature or page
- **Feature isolation**: Each feature is self-contained with its own components, hooks, and styles
- **Type safety**: Strict TypeScript with no `any` types or non-null assertions
- **Responsive design**: Mobile-first approach with breakpoints defined in theme

## Features in Detail

### Library Page

- Filter by media type (Movies, TV Series, All)
- Filter by length (Less than 1h30, 1h30-2h, More than 2h)
- Filter by status (To Watch, Watching, Watched)
- Filter by download status, rating, year, director, production company, and genre
- Search by item name
- Sort by various criteria (title, release date, rating, added date)
- Collapsible sections for each status
- Collapsible filters (collapsed by default on mobile)
- Quick add to collection action
- Grid view with responsive layout

### Collections

- Create, edit, and delete collections
- Add items to collections (automatically adds to library if not present)
- Remove items from collections
- View collection details with filters and sorting
- Link collections to rankings for automatic syncing
- Share collections with friends
- Pin collections for quick access
- Track completion percentage
- Search collections by name
- Mobile-optimized action buttons (icons-only on small screens)

### Rankings

- Create rankings with drag-and-drop ordering
- Link rankings to collections for automatic syncing
- Rank and unrank items
- Support for individual TV show seasons in rankings
- View ranking details with ranked and unranked sections
- Drag items between ranked and unranked sections
- Click unranked items to quickly add them to rankings
- Share rankings with friends
- View recipient rankings (rankings shared with you)
- Pin rankings for quick access
- Search rankings by name
- Mobile-optimized action buttons (icons-only on small screens)

### Homepage

- Library statistics dashboard
- Currently watching section
- Pinned items section (collections and rankings)
- Almost completed collections (2 or fewer unwatched items or >90% complete)
- Recently added items (last 7 days)
- Fixed-height scrollable sections
- Responsive grid layouts

### Item Detail Page

- Full item metadata from TMDB
- Status change actions
- Download requests (Seerr integration)
- Play functionality (Jellyfin integration)
- Delete functionality
- Add to collection action
- Responsive layout with backdrop images

### Profile Page

- Manage your profile with username and friend code
- Copy friend code to share with others
- Friends section: View friends and manage friend requests
- Add friends using friend codes
- Pending share requests: Manage share requests you've sent
- Mobile-optimized layout with responsive cards

## Environment Variables

## Environment Variables

All configuration lives in a single gitignored `.env` at the repo root — see `.env.example` for the full shape. Vite/vitest read the `VITE_*` values from it automatically; the `api/` scripts load the same file with Node's built-in `--env-file` flag (no dotenv, no loader scripts). On a server, copy the `.env` to the host and point your process manager at it (or commit nothing — keep it out of git and backups you share).

## API

The self-hosted Fastify API (`api/`) replaces the old Firebase Cloud Functions. Authenticated routes expose fixed operations; the browser never sends service URLs or credentials:

- `GET /seerr/media`: `{ seerr: { items, error } }`, including scan-backed Jellyfin playback IDs and added dates.
- `POST /seerr/media/:mediaType/:tmdbId/requests`: shared-account movie or all-season TV request with app-user notification attribution.
- `DELETE /seerr/media/:mediaType/:tmdbId/file`: fresh server-side ownership, active-library and admin-lock checks before whole-movie/series deletion.
- `GET /letterboxd/:username/rss`: bounded public RSS fetch at the fixed Letterboxd origin.
- `POST /seerr/webhook`: Seerr availability events; verified with a shared secret instead of a Firebase token.

### Backend configuration

The API reads `SEERR_API_URL`, `SEERR_API_KEY`, `SEERR_WEBHOOK_SECRET`, `SONARR_API_URL`, `SONARR_API_KEY` and optionally `FIREBASE_SERVICE_ACCOUNT` from the same root `.env` (see `.env.example`). `npm run dev` / `npm start` (in `api/`) load it via Node's `--env-file=../.env`; plain environment variables also work and take precedence, so a deployment can override anything via systemd/pm2/docker env config.

Seerr base URL must omit `/api/v1`. Seerr **3.5.0** is the tested contract. Configure default regular/non-4K download services, quality profiles, root folders and automatic approval in Seerr. The shared API account needs request and media-management permissions. Configure Jellyfin in Seerr and enable library scans to populate playback IDs and added dates. Seerr itself connects to media/download services; this application only queries Seerr.

The Firebase service account key grants full Firestore admin access — store it outside the repo, restrict access to the API host, and rotate it on a schedule. Never use `VITE_` service keys. Public Jellyfin Web URL remains frontend configuration; users sign in to Jellyfin separately. The app no longer requires a Jellyfin API URL, key or library UUID.

### Seerr availability webhook

Configure Seerr's webhook agent to POST to the API's `/seerr/webhook` endpoint (routed through the Caddy proxy at `https://api.the-space.tv/seerr/webhook`). Enable `MEDIA_AVAILABLE`; test notifications are acknowledged without creating app notifications. Set the `X-Webhook-Secret` header to the configured `SEERR_WEBHOOK_SECRET` and use:

```json
{
  "notificationType": "{{notification_type}}",
  "mediaType": "{{media_type}}",
  "tmdbId": "{{media_tmdbid}}"
}
```

App-user subscriptions live in `import_requests`; `media_request_operations` coordinates concurrent/ambiguous requests server-side. Duplicate availability deliveries do not duplicate notifications. Existing historical download-source notification records remain readable.

### Cleanup and status semantics

Playback matches Seerr records by media type and TMDB ID. Available/partially available records with a `jellyfinMediaId` are playable; `jellyfinMediaId4k` is the fallback. Season cards open the series without checking episodes. Missing IDs hide Play without changing the availability tag. Seerr errors disable playback until a successful refresh.

Discover's Recently Added reuses the shared Seerr inventory: the latest 50 available/partially available movies with a playback ID and valid `mediaAddedAt`, newest first, enriched with TMDB. Inventory, playback IDs and dates reflect Seerr's latest Jellyfin scan. No direct Jellyfin queries are made, and media absent from Seerr is excluded.

Tags and filters show green (Available) when Seerr reports available/partially available. Unknown/absent/deleted/blocklisted have no tag, pending is red, and processing is yellow. Processing with a future or missing app release date is blue (Unreleased); otherwise an explicitly empty download array is red (Missing). Missing download-progress data retains yellow Processing. Seerr errors preserve stale tags but disable playback, physical deletion and requests until refresh. Existing filter URL values remain compatible: `missing` includes Pending and Missing, `queued` means Processing, and `downloaded` means Available.

### Coordinated cutover (requires explicit authorization)

1. Provision the API's environment variables and service account key; deploy the new API and compatible frontend together. The catalog response shape is unchanged, so old clients keep working during cutover.
2. Configure and test the Seerr webhook (shared-secret header); verify catalog/playback/Letterboxd reads.
3. Explicitly retire the deployed Cloud Functions (`firebase delete --only functions` or the Firebase console). Removing the local `functions/` directory does not delete deployed functions. After retirement, remove obsolete Jellyfin API settings and the app's unused Jellyfin secret with operator authorization; retain Seerr's own Jellyfin configuration.
4. Remove old downloader webhook registrations and browser credential configuration/previously built assets. Rotate previously exposed keys with operator authorization.
5. With explicit mutation authorization, smoke-test disposable movie/TV requests, duplicate requests, notifications, library-only removal and confirmed physical deletion.

Verification: `npm test`, `npm --prefix api test`, `npm run build`, `npm run lint`.

## Deployment

The project deploys to Firebase Hosting (frontend) and a self-hosted server (API):

1. **Deploy the API:**

   ```bash
   cd api
   npm install
   npm run build
   # Run behind the existing Caddy proxy; set the environment variables above.
   node dist/index.js
   ```

   Caddy routes the API's paths on `api.the-space.tv` to the API server. The API serves unprefixed routes (`/seerr/*`, `/letterboxd/*`), so no path rewriting is needed. If the frontend is served from a different origin, set `CORS_ORIGINS` to the frontend's origin(s). Caddyfile snippet:

   ```caddyfile
   api.the-space.tv {
       handle {
           reverse_proxy 127.0.0.1:3000
       }
   }
   ```

2. **Deploy Frontend:**

   ```bash
   npm run deploy
   ```

   Or manually:

   ```bash
   npm run build
   firebase deploy --only hosting
   ```

## Security posture

Firestore security rules are intentionally permissive (see the comment in `firestore.rules`): reads are open to anyone, and writes require only a signed-in user — any authenticated user can read or modify any document. This is an accepted decision for a trusted-circle personal app; effective access control lives in the client UI (ownership checks), not in the rules. Consequences to keep in mind: anyone with the project's Firebase web config can read all users' data, and a malicious authenticated user could modify other users' documents. Tightening the rules to ownership-scoped access is a deliberate future decision, not a bug to fix silently.

## License

This project is private and proprietary.
