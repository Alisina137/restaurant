import { createAuthClient } from "better-auth/react";
import { usernameClient } from "better-auth/client/plugins";
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
export const authClient = createAuthClient({ baseURL: API_URL, plugins: [usernameClient({displayUsername:false})],fetchOptions: { credentials: "include" } });
