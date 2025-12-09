import { lazy, Suspense, useContext } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router";
import { Spinner } from "./components/spinner/spinner";
import { AuthContext } from "./contexts/AuthContext";
import { AuthProvider } from "./contexts/AuthProvider";
import { DataContext } from "./contexts/DataContext";
import { DataProvider } from "./contexts/DataProvider";
import "./main.scss";

// Lazy load pages for better performance
const Home = lazy(() =>
  import("./pages/home/home").then((module) => ({ default: module.Home }))
);
const Login = lazy(() =>
  import("./pages/login/login").then((module) => ({ default: module.Login }))
);
const Signup = lazy(() =>
  import("./pages/signup/signup").then((module) => ({ default: module.Signup }))
);
const Profile = lazy(() =>
  import("./pages/profile/profile").then((module) => ({
    default: module.Profile,
  }))
);
const Library = lazy(() =>
  import("./pages/library/library").then((module) => ({
    default: module.Library,
  }))
);
const Lists = lazy(() =>
  import("./pages/lists/lists").then((module) => ({ default: module.Lists }))
);
const ListDetail = lazy(() =>
  import("./pages/list-detail/list-detail").then((module) => ({
    default: module.ListDetail,
  }))
);
const Rankings = lazy(() =>
  import("./pages/rankings/rankings").then((module) => ({
    default: module.Rankings,
  }))
);
const RankingDetail = lazy(() =>
  import("./pages/ranking-detail/ranking-detail").then((module) => ({
    default: module.RankingDetail,
  }))
);
const ItemDetail = lazy(() =>
  import("./pages/item-detail/item-detail").then((module) => ({
    default: module.ItemDetail,
  }))
);
const NotFound = lazy(() =>
  import("./pages/not-found/not-found").then((module) => ({
    default: module.NotFound,
  }))
);

/**
 * Protected route component that requires authentication and user profile
 */
export function ProtectedRoute() {
  const { user, loading: authLoading } = useContext(AuthContext);
  const { userData, loading: dataLoading } = useContext(DataContext);
  const location = useLocation();

  // Show loading state while checking authentication or user data
  // This prevents redirects during initial load
  if (authLoading || dataLoading) {
    return <Spinner size="large" text="Loading..." centered />;
  }

  // Redirect to login if not authenticated
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  // Redirect to signup if authenticated but no user profile exists
  // Preserve the current location so we can redirect back after signup
  if (!userData) {
    return (
      <Navigate to="/signup" replace state={{ from: location.pathname }} />
    );
  }

  return (
    <Suspense fallback={<Spinner size="large" text="Loading..." centered />}>
      <Outlet />
    </Suspense>
  );
}

/**
 * Main app component with routing
 */
function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/" element={<ProtectedRoute />}>
          <Route index element={<Home />} />
          <Route path="profile" element={<Profile />} />
          <Route path="library" element={<Library />} />
          <Route path="library/:tmdbId" element={<ItemDetail />} />
          <Route path="collections" element={<Lists />} />
          <Route path="collections/:listId" element={<ListDetail />} />
          <Route path="rankings" element={<Rankings />} />
          <Route path="rankings/:rankingId" element={<RankingDetail />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

/**
 * App with data provider wrapper
 * Provides Firestore data based on authentication state
 */
function AppWithData() {
  const { user } = useContext(AuthContext);

  return (
    <DataProvider firebaseUser={user}>
      <App />
    </DataProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <AuthProvider>
    <AppWithData />
  </AuthProvider>
);
