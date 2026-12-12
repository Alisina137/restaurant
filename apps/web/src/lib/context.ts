import type { Locale, Role, StaffRole } from "@dineflow/shared";
import { API_URL } from "./auth-client";
export type WorkspaceContext = {
  user: { id: string; name: string; email: string };
  role: Role;
  locale: Locale;
  tenantId: string | null;
  tenantName: string | null;
  memberships: { tenantId: string; tenantName: string; role: StaffRole }[];
  defaultRoute: string;
  needsActivation?: boolean;
};
export class ApiError extends Error {
  constructor(public readonly status: number, message: string,public readonly code?:string) { super(message); }
}
export async function api(path: string, init?: RequestInit): Promise<Response> {
  const result = await fetch(API_URL + path, { ...init, credentials: "include", cache: "no-store",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  if (!result.ok) {
    const payload=await result.json().catch(()=>null) as {code?:unknown}|null;
    throw new ApiError(result.status,"Request failed ("+result.status+")",typeof payload?.code==="string"?payload.code:undefined);
  }
  return result;
}
export async function getContext(): Promise<WorkspaceContext> {
  const response = await api("/api/context");
  return response.json() as Promise<WorkspaceContext>;
}

export async function getWebContext(signal?:AbortSignal):Promise<WorkspaceContext>{
 const response=await api("/api/web/context",{signal});return response.json() as Promise<WorkspaceContext>;
}
