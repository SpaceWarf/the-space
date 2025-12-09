import { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import logoImage from "../../../assets/logo.webp";
import { Spinner } from "../../../components/spinner/spinner";
import { AuthContext } from "../../../contexts/AuthContext";
import { DataContext } from "../../../contexts/DataContext";
import { FirestoreService } from "../../../services/firestore";
import "../styles/signup.scss";

/**
 * Signup form component
 * Allows users to enter their username and displays their unique friend code
 */
export function SignupForm() {
  const authContext = useContext(AuthContext);
  const { user: firebaseUser } = authContext;
  const dataContext = useContext(DataContext);
  const { refreshUserData } = dataContext;
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [friendCode, setFriendCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeneratingCode, setIsGeneratingCode] = useState(true);

  /**
   * Generates a new friend code
   */
  const generateCode = async () => {
    if (!firebaseUser) {
      return;
    }

    try {
      setIsGeneratingCode(true);
      setError(null);
      const code = await FirestoreService.generateUniqueFollowCode();
      setFriendCode(code);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to generate friend code";
      setError(errorMessage);
    } finally {
      setIsGeneratingCode(false);
    }
  };

  /**
   * Generates and displays a friend code when component mounts
   */
  useEffect(() => {
    generateCode();
  }, [firebaseUser]);

  /**
   * Handles form submission
   */
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!firebaseUser || !friendCode) {
      setError("Unable to create account. Please try again.");
      return;
    }

    if (!username.trim()) {
      setError("Please enter a username");
      return;
    }

    setIsSubmitting(true);

    try {
      await FirestoreService.createUser(
        firebaseUser.uid,
        username.trim(),
        friendCode
      );
      await refreshUserData();
      navigate("/", { replace: true });
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to create account. Please try again.";
      setError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="signup-form">
      <div className="signup-form__container">
        <div className="signup-form__card">
          <h2 className="signup-form__title">
            <img
              src={logoImage}
              alt="The Space"
              className="signup-form__title-logo"
            />
            <span>et Up</span>
          </h2>

          {error && (
            <div className="signup-form__error" role="alert">
              <span className="signup-form__error-icon">⚠</span>
              <span className="signup-form__error-text">{error}</span>
            </div>
          )}

          <form className="signup-form__form" onSubmit={handleSubmit}>
            <div className="signup-form__field">
              <label htmlFor="username" className="signup-form__label">
                Username
              </label>
              <input
                id="username"
                type="text"
                className="signup-form__input input-primary"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                required
                autoComplete="username"
                disabled={isSubmitting || isGeneratingCode}
                minLength={1}
                maxLength={50}
                autoFocus
                aria-required="true"
                aria-describedby="username-description"
              />
              <span id="username-description" className="sr-only">
                Username must be between 1 and 50 characters
              </span>
            </div>

            <div className="signup-form__field">
              <label className="signup-form__label">Your Friend Code</label>
              <div className="signup-form__code-display">
                {isGeneratingCode ? (
                  <div className="signup-form__code-loading">
                    <Spinner size="small" variant="dots" />
                    <span>Generating code...</span>
                  </div>
                ) : (
                  <>
                    <div className="signup-form__code-value">{friendCode}</div>
                    {friendCode && (
                      <button
                        type="button"
                        className="signup-form__regenerate"
                        onClick={generateCode}
                        disabled={isSubmitting}
                        aria-label="Generate new friend code"
                        title="Generate new friend code"
                      >
                        <i className="fas fa-sync-alt" aria-hidden="true" />
                      </button>
                    )}
                  </>
                )}
              </div>
              <p className="signup-form__code-description">
                Share this code with others so they can add you as a friend
              </p>
            </div>

            <button
              type="submit"
              className="signup-form__submit btn-primary"
              disabled={
                isSubmitting ||
                isGeneratingCode ||
                !username.trim() ||
                !friendCode
              }
              aria-label="Complete sign up and create account"
            >
              {isSubmitting ? (
                <span className="signup-form__submit-content">
                  <Spinner
                    size="small"
                    variant="dots"
                    className="signup-form__spinner"
                  />
                  <span>Creating account...</span>
                </span>
              ) : (
                "Complete Sign Up"
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
