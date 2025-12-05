import type { DbItem } from "./db";

export interface User extends DbItem {
  name: string;
  code: string;
}
