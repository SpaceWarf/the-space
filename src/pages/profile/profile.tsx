import { PageWrapper } from "../page-wrapper";
import { ProfileForm } from "../../features/profile";

/**
 * Profile page component
 * Displays user profile information and allows editing
 */
export function Profile() {
  return (
    <PageWrapper>
      <ProfileForm />
    </PageWrapper>
  );
}

