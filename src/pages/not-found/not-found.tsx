import { Button } from "../../components/button";
import "./not-found.scss";

/**
 * 404 Not Found page component
 */
export function NotFound() {
  return (
    <div className="not-found">
      <div className="not-found__content">
        <div className="not-found__icon">
          <i className="fas fa-exclamation-triangle" />
        </div>
        <h1 className="not-found__title">404</h1>
        <h2 className="not-found__subtitle">Page Not Found</h2>
        <p className="not-found__message">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <Button
          variant="primary"
          to="/"
          icon={<i className="fas fa-home" />}
          className="not-found__button"
        >
          Go to Home
        </Button>
      </div>
    </div>
  );
}
