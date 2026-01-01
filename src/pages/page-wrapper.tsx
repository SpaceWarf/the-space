import { AnnouncementBanner } from "../components/announcement-banner";
import { Header } from "../components/header";
import { SkipLink } from "../components/skip-link";

type OwnProps = {
  children?: React.ReactNode;
};

export function PageWrapper({ children }: OwnProps) {
  return (
    <div className="page-wrapper">
      <SkipLink />
      <Header />
      <AnnouncementBanner />
      <main id="main-content" className="page-wrapper__content" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
