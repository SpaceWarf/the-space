import { useContext } from "react";
import { Navigate } from "react-router";
import { Spinner } from "../../components/spinner/spinner";
import { AuthContext } from "../../contexts/AuthContext";
import { LoginForm } from "../../features/login";

/**
 * Login page component
 * Simple wrapper that handles authentication state and redirects
 */
export function Login() {
  const { user, loading } = useContext(AuthContext);

  // Redirect if already authenticated
  if (!loading && user) {
    return <Navigate to="/" replace />;
  }

  // Show loading spinner while checking auth state
  if (loading) {
    return (
      <div className="login-page">
        <Spinner size="large" text="Loading..." centered />
      </div>
    );
  }

  return <LoginForm />;
}
