# The Space

A personal media library management application for tracking movies and TV series. Built with React, TypeScript, and Firebase.

## Features

- **Library Management**: Organize your movies and TV series in a personal library
- **Status Tracking**: Track items as "To Watch", "Watching", or "Watched"
- **Search & Filter**: Search by name, filter by media type, length, and status
- **Item Details**: View comprehensive details for each item including metadata from TMDB
- **Statistics**: View library statistics on the homepage
- **User Profiles**: Manage your profile with a unique follow code
- **Responsive Design**: Works seamlessly on desktop and mobile devices

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite
- **Styling**: SASS/SCSS
- **Routing**: React Router
- **Backend**: Firebase (Authentication & Firestore)
- **API**: The Movie Database (TMDB) API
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
├── config/             # Configuration files (Firebase)
├── contexts/           # React contexts (Auth, Data)
├── features/           # Feature-based modules
│   ├── home/          # Homepage feature
│   ├── library/       # Library feature
│   ├── login/         # Login feature
│   ├── profile/       # Profile feature
│   └── signup/        # Signup feature
├── pages/              # Page components
├── services/           # API services (Firestore, TMDB)
├── state/              # TypeScript type definitions
├── styles/             # Global styles and theme
└── utils/              # Utility functions
```

## Features in Detail

### Library Page

- Filter by media type (Movies, TV Series, All)
- Filter by length (Less than 1h30, 1h30-2h, More than 2h)
- Filter by status (To Watch, Watching, Watched)
- Search by item name
- Sort by various criteria (title, release date, rating, added date)
- Collapsible sections for each status

### Homepage

- Library statistics dashboard
- Currently watching section
- Recently added items (last 7 days)

### Item Detail Page

- Full item metadata
- Status change actions
- Delete functionality

## Environment Variables

Create a `.env` file in the root directory:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_TMDB_ACCESS_TOKEN=your_tmdb_token
VITE_ENV_RADARR_BASE_URL=http://localhost:7878
VITE_ENV_RADARR_API_KEY=your_radarr_api_key
VITE_ENV_SONARR_BASE_URL=http://localhost:8989
VITE_ENV_SONARR_API_KEY=your_sonarr_api_key
VITE_ENV_PLEX_API_URL=http://localhost:32400
VITE_ENV_PLEX_TOKEN=your_plex_token
```

## Deployment

The project is configured for deployment to Firebase Hosting:

```bash
npm run deploy
```

## License

This project is private and proprietary.
