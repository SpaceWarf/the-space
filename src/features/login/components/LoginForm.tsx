import { useContext, useState } from "react";
import { Spinner } from "../../../components/spinner/spinner";
import { AuthContext } from "../../../contexts/AuthContext";
import logoImage from "../../../assets/logo.webp";
import "../styles/login.scss";

/**
 * Login form component props
 */
type LoginFormProps = {
  /** Callback when login is successful */
  onSuccess?: () => void;
};

/**
 * Login form component
 * Handles user authentication with email and password
 */
export function LoginForm({ onSuccess }: LoginFormProps) {
  const authContext = useContext(AuthContext);
  const { login } = authContext;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  /**
   * Handles form submission
   */
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      await login(email, password);
      onSuccess?.();
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to sign in. Please check your credentials.";
      setError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-form">
      <div className="login-form__container">
        <div className="login-form__card">
          <h2 className="login-form__title">
            <img
              src={logoImage}
              alt="The Space"
              className="login-form__title-logo"
            />
            <span>ign In</span>
          </h2>

          {error && (
            <div className="login-form__error" role="alert">
              <span className="login-form__error-icon">⚠</span>
              <span className="login-form__error-text">{error}</span>
            </div>
          )}

          <form className="login-form__form" onSubmit={handleSubmit}>
            <div className="login-form__field">
              <label htmlFor="email" className="login-form__label">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                className="login-form__input input-primary"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                required
                autoComplete="email"
                disabled={isSubmitting}
                autoFocus
                aria-required="true"
                aria-invalid={error !== null}
              />
            </div>

            <div className="login-form__field">
              <label htmlFor="password" className="login-form__label">
                Password
              </label>
              <input
                id="password"
                type="password"
                className="login-form__input input-primary"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                autoComplete="current-password"
                disabled={isSubmitting}
                aria-required="true"
                aria-invalid={error !== null}
              />
            </div>

            <button
              type="submit"
              className="login-form__submit btn-primary"
              disabled={isSubmitting || !email || !password}
              aria-label="Sign in to your account"
            >
              {isSubmitting ? (
                <span className="login-form__submit-content">
                  <Spinner size="small" variant="dots" className="login-form__spinner" />
                  <span>Signing in...</span>
                </span>
              ) : (
                "Sign In"
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

