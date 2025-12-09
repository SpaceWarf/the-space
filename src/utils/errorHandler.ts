/**
 * Centralized error handling utility
 * Provides consistent error handling across the application
 */

/**
 * Error handler class
 * Handles errors consistently and provides user-friendly messages
 */
export class ErrorHandler {
  /**
   * Handles an error and returns a user-friendly message
   * @param error The error to handle
   * @param context Optional context for logging
   * @returns User-friendly error message
   */
  static handle(error: unknown, context?: string): string {
    let message = "An unexpected error occurred";

    if (error instanceof Error) {
      message = error.message;
    } else if (typeof error === "string") {
      message = error;
    } else if (error && typeof error === "object" && "message" in error) {
      message = String(error.message);
    }

    // Log error with context
    const logContext = context ? `[${context}]` : "[App]";
    console.error(`${logContext} Error:`, error);

    // Return user-friendly message
    return message;
  }

  /**
   * Gets a user-friendly error message for common error types
   * @param error The error to process
   * @returns User-friendly error message
   */
  static getUserMessage(error: unknown): string {
    const message = this.handle(error);

    // Map common error messages to user-friendly versions
    const errorMappings: Record<string, string> = {
      "Failed to fetch": "Unable to connect to the server. Please check your internet connection.",
      "Network request failed": "Network error. Please try again.",
      "Permission denied": "You don't have permission to perform this action.",
      "User not found": "User account not found.",
      "Invalid credentials": "Invalid email or password.",
    };

    // Check for exact matches first
    if (errorMappings[message]) {
      return errorMappings[message];
    }

    // Check for partial matches
    for (const [key, value] of Object.entries(errorMappings)) {
      if (message.toLowerCase().includes(key.toLowerCase())) {
        return value;
      }
    }

    // Return original message if no mapping found
    return message;
  }
}

