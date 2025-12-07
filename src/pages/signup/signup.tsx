import { useContext } from "react";
import { Navigate, useLocation } from "react-router";
import { Spinner } from "../../components/spinner/spinner";
import { AuthContext } from "../../contexts/AuthContext";
import { DataContext } from "../../contexts/DataContext";
import { SignupForm } from "../../features/signup";

/**
 * Signup page component
 * Handles authentication state and redirects appropriately
 */
export function Signup() {
  const { user: firebaseUser, loading: authLoading } = useContext(AuthContext);
  const { userData, loading: dataLoading } = useContext(DataContext);
  const location = useLocation();

  // Redirect to login if not authenticated
  if (!authLoading && !firebaseUser) {
    return <Navigate to="/login" replace />;
  }

  // Redirect back to the original location (or home) if user already has a profile
  // This preserves the route the user was on before the redirect
  if (!authLoading && !dataLoading && firebaseUser && userData) {
    const from = (location.state as { from?: string })?.from || "/";
    return <Navigate to={from} replace />;
  }

  // Show loading spinner while checking auth and data state
  if (authLoading || dataLoading) {
    return (
      <div className="signup-page">
        <Spinner size="large" text="Loading..." centered />
      </div>
    );
  }

  // Only show signup form if authenticated but no user data exists
  if (firebaseUser && !userData) {
    return <SignupForm />;
  }

  // Fallback: redirect to login
  return <Navigate to="/login" replace />;
}

