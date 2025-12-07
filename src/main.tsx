import { lazy, Suspense, useContext } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router";
import { Spinner } from "./components/spinner/spinner";
import { AuthContext } from "./contexts/AuthContext";
import { AuthProvider } from "./contexts/AuthProvider";
import { DataContext } from "./contexts/DataContext";
import { DataProvider } from "./contexts/DataProvider";
import "./main.scss";

// Lazy load pages for better performance
const Home = lazy(() =>
  import("./pages/home").then((module) => ({ default: module.Home }))
);
const Login = lazy(() =>
  import("./pages/login").then((module) => ({ default: module.Login }))
);
const Signup = lazy(() =>
  import("./pages/signup").then((module) => ({ default: module.Signup }))
);
const Profile = lazy(() =>
  import("./pages/profile").then((module) => ({ default: module.Profile }))
);
const Library = lazy(() =>
  import("./pages/library").then((module) => ({ default: module.Library }))
);
const Lists = lazy(() =>
  import("./pages/lists").then((module) => ({ default: module.Lists }))
);
const Rankings = lazy(() =>
  import("./pages/rankings").then((module) => ({ default: module.Rankings }))
);
const ItemDetail = lazy(() =>
  import("./pages/item-detail").then((module) => ({ default: module.ItemDetail }))
);
const NotFound = lazy(() =>
  import("./pages/not-found").then((module) => ({ default: module.NotFound }))
);

/**
 * Protected route component that requires authentication and user profile
 */
export function ProtectedRoute() {
  const { user, loading: authLoading } = useContext(AuthContext);
  const { userData, loading: dataLoading } = useContext(DataContext);

  // Show loading state while checking authentication
  if (authLoading) {
    return <Spinner size="large" text="Loading..." centered />;
  }

  // Redirect to login if not authenticated
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Show loading state while checking user data
  if (dataLoading) {
    return <Spinner size="large" text="Loading..." centered />;
  }

  // Redirect to signup if authenticated but no user profile exists
  if (!userData) {
    return <Navigate to="/signup" replace />;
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
        <Route path="*" element={<NotFound />} />

        <Route path="/" element={<ProtectedRoute />}>
          <Route index element={<Home />} />
          <Route path="profile" element={<Profile />} />
          <Route path="library" element={<Library />} />
          <Route path="library/:tmdbId" element={<ItemDetail />} />
          <Route path="lists" element={<Lists />} />
          <Route path="rankings" element={<Rankings />} />
        </Route>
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
