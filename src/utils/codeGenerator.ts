/**
 * Generates a random alphanumeric character
 * @returns A random character from A-Z or 0-9
 */
function getRandomChar(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  return chars.charAt(Math.floor(Math.random() * chars.length));
}

/**
 * Generates a unique follow code in the format SP-XXXXX
 * where XXXXX is 5 random alphanumeric characters
 * @returns A follow code string (e.g., "SP-A3B7C")
 */
export function generateFollowCode(): string {
  const code = Array.from({ length: 5 }, () => getRandomChar()).join("");
  return `SP-${code}`;
}
