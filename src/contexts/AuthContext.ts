import { createContext } from "react";
import type { AuthContextProps } from "../state/auth";

export const AuthContext = createContext<AuthContextProps>({
  user: null,
  loading: true,
  login: () => Promise.resolve(undefined),
  logout: () => Promise.resolve(undefined),
  updatePassword: () => Promise.resolve(undefined),
});
