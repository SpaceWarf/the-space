import type { User as FirebaseUser } from "firebase/auth";
import { useEffect, useState } from "react";
import { FirestoreService } from "../services/firestore";
import type { User } from "../state/user";
import { DataContext } from "./DataContext";

/**
 * Data provider props
 */
type DataProviderProps = {
  children: React.ReactNode;
  /** Firebase auth user to fetch data for */
  firebaseUser: FirebaseUser | null;
};

/**
 * Data provider component
 * Fetches and manages all app data from Firestore
 */
export function DataProvider({
  children,
  firebaseUser,
}: DataProviderProps) {
  const [userData, setUserData] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  /**
   * Fetches user data from Firestore
   */
  const fetchUserData = async (userId: string): Promise<void> => {
    try {
      setLoading(true);
      setError(null);

      const user = await FirestoreService.getUser(userId);

      if (user) {
        setUserData(user);
      } else {
        setError("User data not found");
        setUserData(null);
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to fetch user data";
      setError(errorMessage);
      setUserData(null);
      console.error("Error fetching user data:", err);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Refreshes user data from Firestore
   */
  const refreshUserData = async (): Promise<void> => {
    if (firebaseUser) {
      await fetchUserData(firebaseUser.uid);
    }
  };

  /**
   * Fetches user data when Firebase user changes
   */
  useEffect(() => {
    if (firebaseUser) {
      fetchUserData(firebaseUser.uid);
    } else {
      // Clear data when user logs out
      setUserData(null);
      setLoading(false);
      setError(null);
    }
  }, [firebaseUser]);

  return (
    <DataContext.Provider
      value={{
        userData,
        loading,
        error,
        refreshUserData,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

