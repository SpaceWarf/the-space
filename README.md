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
- **Backend**: Firebase (Authentication, Firestore, Cloud Functions)
- **API**: The Movie Database (TMDB) API
- **Media Services**: Radarr, Sonarr, Jellyfin integration
- **HTTP Client**: Axios
- **Icons**: FontAwesome

## Prerequisites

- Node.js (v18 or higher)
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
   - Set your access token in the environment or configuration file

5. **Run the development server**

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
├── services/           # API services (Firestore, TMDB, Radarr, Sonarr, Jellyfin)
├── state/              # TypeScript type definitions
├── styles/             # Global styles and theme
└── utils/              # Utility functions
functions/              # Firebase Cloud Functions
└── index.js            # Server-side functions (getMediaData, importItem, deleteItem)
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
- Download functionality (Radarr/Sonarr integration)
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

Create a `.env` file in the root directory:

```env
# Firebase Configuration
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id

# TMDB API
VITE_TMDB_ACCESS_TOKEN=your_tmdb_token

# Radarr Configuration
VITE_ENV_RADARR_BASE_URL=http://localhost:7878
VITE_ENV_RADARR_API_KEY=your_radarr_api_key
VITE_ENV_RADARR_FOLDER_PATH=/path/to/movies

# Sonarr Configuration
VITE_ENV_SONARR_BASE_URL=http://localhost:8989
VITE_ENV_SONARR_API_KEY=your_sonarr_api_key
VITE_ENV_SONARR_FOLDER_PATH=/path/to/tv

# Public Jellyfin Web entry point (no API credentials)
VITE_ENV_JELLYFIN_WEB_URL=https://watch.the-space.tv/web/index.html
```

## Server Functions

The application uses Firebase Cloud Functions for server-side operations to avoid CORS issues. Jellyfin credentials are backend-only; the existing Radarr/Sonarr configuration still uses browser-provided credentials. The following functions are available:

### `getMediaDataV2`

Queries all three media services (Jellyfin, Radarr, Sonarr) in parallel and returns their data in a single response. This is the recommended way to fetch media data for better performance.

**Usage:**

```typescript
import { getMediaData } from "./services/functions";

const response = await getMediaData();
// response.data.jellyfin - { items: JellyfinLibraryItem[], error: string | null }
// response.data.radarr - Radarr movies array (RadarrMovie[])
// response.data.sonarr - Sonarr series array (SonarrSeries[])
```

**Example:**

```typescript
const { data } = await getMediaData();
const jellyfinItems = data.jellyfin.items;
const movies = data.radarr;
const series = data.sonarr;
```

### Jellyfin backend configuration

For local development, populate the gitignored `functions/.env`:

```dotenv
JELLYFIN_API_URL=
JELLYFIN_API_KEY=
JELLYFIN_MOVIES_LIBRARY_ID=
```

The movie-library item UUID is optional. Never prefix the API key with `VITE_` or pass it from the browser. Production binds `JELLYFIN_API_KEY` from Firebase Secret Manager; configure the API URL and optional library ID as non-secret Functions environment variables. Keep the local key in `functions/.env.local` or `functions/.secret.local` for emulator use when deploying, rather than deploying an environment variable that conflicts with the Secret Manager binding. Both local override files must stay gitignored.

`getMediaDataV2` and `getJellyfinRecentlyAdded` require Firebase authentication. Catalog failures are explicit and disable Play until recovery. Recent additions return up to 50 date-ordered movies. Play opens Jellyfin Web details; users sign in to Jellyfin Web separately.

Both Jellyfin callables use second-generation Cloud Functions, matching this project's existing deployments. Secret access is granted to their runtime service account, rather than the first-generation App Engine default account.

Deploy the new endpoints before Hosting; the legacy aggregate remains temporarily for existing clients. Retire it after the stale-client window. Do not configure a server API key in a playback URL.

```sh
firebase functions:secrets:set JELLYFIN_API_KEY
firebase deploy --only functions:getMediaDataV2,functions:getJellyfinRecentlyAdded
npm run build
firebase deploy --only hosting
```

Verification: `npm test`, `npm --prefix functions test`, `npm run build`, `npm run lint`.

## Deployment

The project is configured for deployment to Firebase Hosting and Cloud Functions:

1. **Deploy Cloud Functions:**

   ```bash
   cd functions
   npm install
   firebase deploy --only functions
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

## License

This project is private and proprietary.
