import { createContext } from "react";
import type { User } from "../state/user";

/**
 * Data context props interface
 * Contains all loaded app data
 */
export interface DataContextProps {
  /** Current user data from Firestore */
  userData: User | null;
  /** Loading state for data fetching */
  loading: boolean;
  /** Error message if data fetching fails */
  error: string | null;
  /** Function to refresh user data */
  refreshUserData: () => Promise<void>;
}

export const DataContext = createContext<DataContextProps>({
  userData: null,
  loading: true,
  error: null,
  refreshUserData: () => Promise.resolve(undefined),
});

