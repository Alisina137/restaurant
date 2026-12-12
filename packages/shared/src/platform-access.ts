export type AccessSurface="web"|"mobile";
export type WorkspaceAudience="customer"|"staff";
export function allowsWorkspace(role:unknown,surface:AccessSurface,audience:WorkspaceAudience):boolean{
 if(audience==="customer")return role==="customer";
 if(surface==="mobile")return role==="waiter";
 return role==="owner"||role==="manager"||role==="cashier"||role==="kitchen"||role==="platform_admin";
}
export function verifiedWorkspaceKey(identity:{user:{id:string};tenantId:string|null;role:string}):string{
 return JSON.stringify([identity.user.id,identity.tenantId,identity.role]);
}
