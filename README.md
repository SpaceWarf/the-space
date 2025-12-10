# The Space

A personal media library management application for tracking movies and TV series. Built with React, TypeScript, and Firebase.

## Features

- **Library Management**: Organize your movies and TV series in a personal library
- **Status Tracking**: Track items as "To Watch", "Watching", or "Watched"
- **Collections**: Create and manage collections of items with completion tracking
- **Rankings**: Create ranked lists of items with drag-and-drop ordering
- **Pinned Items**: Pin collections and rankings for quick access on the homepage
- **Search & Filter**: Search by name, filter by media type, length, status, and more
- **Item Details**: View comprehensive details for each item including metadata from TMDB
- **Statistics**: View library statistics on the homepage
- **User Profiles**: Manage your profile with a unique follow code
- **Responsive Design**: Works seamlessly on desktop and mobile devices

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite
- **Styling**: SASS/SCSS
- **Routing**: React Router
- **Backend**: Firebase (Authentication, Firestore, Cloud Functions)
- **API**: The Movie Database (TMDB) API
- **Media Services**: Radarr, Sonarr, Plex integration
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

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint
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
├── services/           # API services (Firestore, TMDB, Radarr, Sonarr, Plex)
├── state/              # TypeScript type definitions
├── styles/             # Global styles and theme
└── utils/              # Utility functions
functions/              # Firebase Cloud Functions
└── index.js            # Server-side functions (getMediaData, importItem, deleteItem)
```

### Architecture Rules

- **No cross-feature imports**: Features cannot import from other features
- **Pages can import from features**: Pages are allowed to import from any feature
- **Components are shared**: Components in `src/components/` can be used by any feature or page
- **Feature isolation**: Each feature is self-contained with its own components, hooks, and styles

## Features in Detail

### Library Page

- Filter by media type (Movies, TV Series, All)
- Filter by length (Less than 1h30, 1h30-2h, More than 2h)
- Filter by status (To Watch, Watching, Watched)
- Filter by download status, rating, and year
- Search by item name
- Sort by various criteria (title, release date, rating, added date)
- Collapsible sections for each status
- Quick add to collection action

### Collections

- Create, edit, and delete collections
- Add items to collections (automatically adds to library if not present)
- Remove items from collections
- View collection details with filters and sorting
- Pin collections for quick access
- Track completion percentage
- Search collections by name

### Rankings

- Create rankings with drag-and-drop ordering
- Link rankings to collections for automatic syncing
- Rank and unrank items
- View ranking details with ranked and unranked sections
- Pin rankings for quick access
- Search rankings by name

### Homepage

- Library statistics dashboard
- Currently watching section
- Pinned items section (collections and rankings)
- Almost completed collections (2 or fewer unwatched items or >90% complete)
- Recently added items (last 7 days)
- Fixed-height scrollable sections

### Item Detail Page

- Full item metadata
- Status change actions
- Delete functionality
- Add to collection action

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

# Plex Configuration
VITE_ENV_PLEX_API_URL=http://localhost:32400
VITE_ENV_PLEX_TOKEN=your_plex_token
VITE_ENV_PLEX_SERVER_ID=your_plex_server_id
```

## Server Functions

The application uses Firebase Cloud Functions for server-side operations to avoid CORS issues and keep API keys secure. The following function is available:

### `getMediaData`

Queries all three media services (Plex, Radarr, Sonarr) in parallel and returns their data in a single response. This is the recommended way to fetch media data for better performance.

**Usage:**

```typescript
import { getMediaData } from "./services/functions";

const response = await getMediaData();
// response.data.plex - Plex library metadata (PlexLibraryMetadata)
// response.data.radarr - Radarr movies array (RadarrMovie[])
// response.data.sonarr - Sonarr series array (SonarrSeries[])
```

**Example:**

```typescript
const { data } = await getMediaData();
const plexItems = data.plex.MediaContainer.Metadata;
const movies = data.radarr;
const series = data.sonarr;
```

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
