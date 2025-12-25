import { useContext, useMemo } from "react";
import { DataContext } from "../contexts/DataContext";
import type { UserRole } from "../state/user";
import {
  getUserRole,
  hasAnyRole,
  hasRole,
  isAdmin,
  isUser,
} from "../utils/roles";

/**
 * Hook to get and check user roles
 * Provides utilities for role-based access control
 */
export function useUserRole() {
  const { userData } = useContext(DataContext);

  /**
   * Gets the current user's role
   */
  const role = useMemo((): UserRole => {
    return getUserRole(userData);
  }, [userData]);

  /**
   * Checks if the current user has a specific role
   */
  const checkRole = useMemo(
    () =>
      (roleToCheck: UserRole): boolean => {
        return hasRole(userData, roleToCheck);
      },
    [userData]
  );

  /**
   * Checks if the current user has any of the specified roles
   */
  const checkAnyRole = useMemo(
    () =>
      (roles: UserRole[]): boolean => {
        return hasAnyRole(userData, roles);
      },
    [userData]
  );

  /**
   * Checks if the current user is an admin
   */
  const admin = useMemo((): boolean => {
    return isAdmin(userData);
  }, [userData]);

  /**
   * Checks if the current user is a regular user
   */
  const user = useMemo((): boolean => {
    return isUser(userData);
  }, [userData]);

  return {
    role,
    checkRole,
    checkAnyRole,
    admin,
    user,
  };
}
