import { lazy, Suspense, useEffect, useContext } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router";
import { ErrorBoundary } from "./components/error-boundary";
import { Spinner } from "./components/spinner/spinner";
import { ToastContainer } from "./components/toast";
import { ROUTES } from "./constants";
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
const Discover = lazy(() =>
  import("./pages/discover/discover").then((module) => ({
    default: module.Discover,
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
    return (
      <Navigate to={ROUTES.LOGIN} replace state={{ from: location.pathname }} />
    );
  }

  // Redirect to signup if authenticated but no user profile exists
  // Preserve the current location so we can redirect back after signup
  if (!userData) {
    return (
      <Navigate to={ROUTES.SIGNUP} replace state={{ from: location.pathname }} />
    );
  }

  return (
    <Suspense fallback={<Spinner size="large" text="Loading..." centered />}>
      <Outlet />
    </Suspense>
  );
}

/**
 * Scrolls the window to the top whenever the route changes
 */
function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

/**
 * Main app component with routing
 */
function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route path={ROUTES.LOGIN} element={<Login />} />
        <Route path={ROUTES.SIGNUP} element={<Signup />} />
        <Route path={ROUTES.HOME} element={<ProtectedRoute />}>
          <Route index element={<Home />} />
          <Route path="profile" element={<Profile />} />
          <Route path="discover" element={<Discover />} />
          <Route path="library" element={<Library />} />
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
      <ToastContainer />
    </DataProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <AuthProvider>
      <AppWithData />
    </AuthProvider>
  </ErrorBoundary>
);
