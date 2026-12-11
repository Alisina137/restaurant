/** Customer identities are not restaurant memberships. Keep this policy separate
 * from StaffRole so public registration cannot grant employee privileges. */
export type CustomerPlatform = "web" | "mobile";
export function phase46RoleAllowed(role: unknown, platform: CustomerPlatform): boolean {
  if (role === "customer") return true;
  if (platform === "mobile") return role === "waiter";
  return role === "owner" || role === "manager" || role === "cashier" ||
    role === "kitchen" || role === "platform_admin";
}
export function validateCustomerRegistration(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const body = input as Record<string, unknown>;
  if (Object.keys(body).some(key => !["name", "email", "username", "password"].includes(key))) return null;
  if (typeof body.name !== "string" || typeof body.email !== "string" ||
      typeof body.username !== "string" || typeof body.password !== "string") return null;
  const name = body.name.trim(), email = body.email.trim().toLowerCase(), username = body.username.trim().toLowerCase();
  if (name.length < 2 || name.length > 80 || email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.endsWith(".invalid") ||
      !/^[a-z][a-z0-9_]{2,29}$/.test(username) || username.includes("__") ||
      body.password.length < 12 || body.password.length > 128) return null;
  return {name, email, username, password: body.password};
}
