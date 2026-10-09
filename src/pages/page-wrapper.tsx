import { AnnouncementBanner } from "../components/announcement-banner";
import { Header } from "../components/header";
import { SkipLink } from "../components/skip-link";
import { useContext } from "react";
import { DataContext } from "../contexts/DataContext";

type OwnProps = {
  children?: React.ReactNode;
};

export function PageWrapper({ children }: OwnProps) {
  const { jellyfinError, seerrError, refreshMedia } = useContext(DataContext);
  return (
    <div className="page-wrapper">
      <SkipLink />
      <Header />
      <AnnouncementBanner />
      <main id="main-content" className="page-wrapper__content" tabIndex={-1}>
        {jellyfinError && <div role="status">{jellyfinError} Playback availability cannot be checked. <button type="button" onClick={(): void => { void refreshMedia(); }}>Retry</button></div>}
        {seerrError && <div role="status">{seerrError} <button type="button" onClick={(): void => { void refreshMedia(); }}>Retry</button></div>}
        {children}
      </main>
    </div>
  );
}
