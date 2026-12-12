import "dotenv/config";
import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import { eq, and, sql, count, min, isNull } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { isLocale, allowsWorkspace } from "@dineflow/shared";
import { auth } from "./auth";
import { customerAuthRouter } from "./customer-auth";
import {publicMenuRouter} from "./public-menu";
import {publicReputationRouter,customerReputationRouter,platformReputationRouter} from "./reputation";
import {publicReservationsRouter,customerReservationsRouter,staffReservationsRouter} from "./reservations";
import {customerOrdersRouter,staffOnlineOrdersRouter} from "./online-orders";
import {publicDirectoryRouter,ownerDirectoryRouter,featuredDirectoryRouter} from "./restaurant-directory";
import { db, pool } from "./db";
import { auditEvent, tenantMembership, userPreference, orderOutbox, provisionedAccount } from "./schema";
import { contextFor, type IdentityContext } from "./context";
import {legacyFixtureMode} from "./restaurant-provisioning-policy";
import {enforceRestaurantSession,platformProvisioningRouter,staffProvisioningRouter,restaurantAccessRouter}
 from "./provisioned-access";
import { canAccessTenant } from "./tenant-access";
import { onboardingRouter, staffRouter, publicInvitationRouter, platformRestaurantRouter } from "./phase2";
import { categoryRouter } from "./menu-categories";
import { groupRouter } from "./menu-groups";
import { itemRouter } from "./menu-items";
import { imageRouter } from "./menu-images";
import { catalogRouter } from "./menu-catalog";
import { sectionRouter } from "./floor-sections";
import { tableRouter } from "./floor-tables";
import { visitRouter } from "./floor-visits";
import { floorLiveRouter } from "./floor-live";
import { orderRouter } from "./order-routes";
import { serviceRouter } from "./phase6-service";
import {guestPublicRouter} from "./guest-public";
import {guestOrdersRouter} from "./guest-orders";
import {guestStaffRouter} from "./guest-staff";
import {financeRouter} from "./finance-routes";
import {financeHistoryRouter,guestFinanceRouter} from "./finance-history";
import {guestAssistanceRouter,staffAssistanceRouter} from "./phase8-requests";
import {adjustmentsRouter} from "./phase10-adjustments";
import {waiterCorrectionRouter} from "./phase10-waiter";
import {reportingRouter} from "./phase11-reporting";
import {dashboardRouter} from "./phase19-dashboard";
import {tenantSaasRouter,platformSaasRouter} from "./phase12-platform";
import {tenantPilotRouter,platformPilotRouter} from "./phase14-pilot";
import {validateProductionEnvironment,hardenedHeadersAndLogs,createIpRateLimiter} from "./production-hardening";
import {startOutboxReconciliation} from "./outbox-reconciler";
import {evaluateOperations,outboxRuntimeMonitor} from "./phase35-operations";
import {assessAvailability,httpPerformanceMonitor} from "./phase36-performance";

validateProductionEnvironment();
// A draining API must not tell load balancers it can accept new work.
let draining=false;
const app = express();
if(process.env.TRUST_PROXY_HOPS)app.set("trust proxy",Number(process.env.TRUST_PROXY_HOPS));
app.use(hardenedHeadersAndLogs);
app.disable("x-powered-by");
const origins = (process.env.TRUSTED_ORIGINS ?? "http://localhost:3000").split(",").map((x) => x.trim()).filter(Boolean);
// The validated public web origin is additive; retain every existing trusted origin.
if (process.env.PUBLIC_WEB_URL) origins.push(new URL(process.env.PUBLIC_WEB_URL).origin);
app.use(cors({ origin(origin, callback) { callback(null, !origin || origins.includes(origin)); }, credentials: true }));
// Public QR lookup protection is additive to the durable per-visit PIN lockout.
app.use("/api/guest/entry",createIpRateLimiter(180));
app.use("/api/guest",createIpRateLimiter(800));
app.use("/api/invitations",createIpRateLimiter(240));
// Never expose public sign-up on a real server. The disposable CI-only
// exception exists solely to preserve legacy fixture-based regression suites.
app.post("/api/auth/sign-up/email",(req,res,next)=>{
 if(legacyFixtureMode()){next();return;}
 res.status(403).json({code:"REGISTRATION_CLOSED",
  message:"Only a platform administrator can register restaurants and their owners."});
});
app.all("/api/auth/*", toNodeHandler(auth));
app.use(express.json({ limit: "32kb" }));
app.use("/api/customer",customerAuthRouter);
app.use("/api/customer/orders",customerOrdersRouter);
app.use("/api/customer/reservations",customerReservationsRouter);
app.use("/api/customer/reputation",customerReputationRouter);
app.use("/api/public",publicReputationRouter);
app.use("/api/public",publicReservationsRouter);
app.use("/api/public",publicMenuRouter);
app.use("/api/public",publicDirectoryRouter);
app.use("/api",enforceRestaurantSession);
app.use("/api/tenant/online-orders",staffOnlineOrdersRouter);
app.use("/api/tenant/reservations",staffReservationsRouter);
app.use("/api/tenant/public-profile",ownerDirectoryRouter);
app.use("/api/platform/directory-featured",featuredDirectoryRouter);
app.use("/api/platform/reviews",platformReputationRouter);
app.use("/api/platform/provisioning",platformProvisioningRouter);
app.use("/api/tenant/provisioning",staffProvisioningRouter);
app.use("/api/restaurant-access",restaurantAccessRouter);

app.get("/api/health", (_req, res) => { res.json({ status: "ok" }); });
app.get("/api/health/ready", async (_req, res) => {
  if(draining){ res.status(503).json({code:"SHUTTING_DOWN",message:"Service is draining"});return; }
  try { await db.execute(sql`select 1`); res.json({ status: "ready" }); }
  catch { res.status(503).json({ code: "DB_UNAVAILABLE", message: "Database unavailable" }); }
});
app.use("/api/onboarding", onboardingRouter);
app.use("/api/tenant", staffRouter);
app.use("/api/invitations", publicInvitationRouter);
app.use("/api/platform/restaurants", platformRestaurantRouter);
app.use("/api/menu/categories", categoryRouter);
app.use("/api/menu/groups", groupRouter);
app.use("/api/menu/items", itemRouter);
app.use("/api/menu/images", imageRouter);
app.use("/api/menu", catalogRouter);
app.use("/api/floor/sections", sectionRouter);
app.use("/api/floor/tables", tableRouter);
app.use("/api/floor/visits", visitRouter);
app.use("/api/floor", floorLiveRouter);
app.use("/api/orders", orderRouter);
app.use("/api/orders", waiterCorrectionRouter);
app.use("/api/orders", serviceRouter);
app.use("/api/guest",guestPublicRouter);
app.use("/api/guest",guestOrdersRouter);
app.use("/api/guest/staff",guestStaffRouter);
app.use("/api/finance",financeRouter);
app.use("/api/finance",financeHistoryRouter);
app.use("/api/finance",adjustmentsRouter);
app.use("/api/reports",reportingRouter);
app.use("/api/reports",dashboardRouter);
app.use("/api/subscription",tenantSaasRouter);
app.use("/api/pilot",tenantPilotRouter);
app.use("/api/platform/pilots",platformPilotRouter);
app.use("/api/platform",platformSaasRouter);
app.use("/api/guest",guestFinanceRouter);
app.use("/api/guest",guestAssistanceRouter);
app.use("/api/service",staffAssistanceRouter);

type AuthorizedRequest = Request & { identity?: IdentityContext };
async function requireIdentity(req: AuthorizedRequest, res: Response, next: NextFunction) {
  try {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) { res.status(401).json({ code: "UNAUTHENTICATED", message: "Sign in required" }); return; }
    const identity = await contextFor({ id: session.user.id, email: session.user.email, name: session.user.name });
    if (!identity) { res.status(403).json({ code: "NO_MEMBERSHIP", message: "No active assigned role" }); return; }
    req.identity = identity;
    next();
  } catch (error) {
    console.error("identity request failed", error);
    res.status(503).json({ code: "SERVICE_UNAVAILABLE", message: "Please try again" });
  }
}
app.get("/api/health/operations",requireIdentity,async(req:AuthorizedRequest,res)=>{
 if(req.identity?.role!=="platform_admin"){
  res.status(403).json({code:"ACCESS_DENIED",message:"Platform operator required"});return;
 }
 try{
  const [state]=await db.select({pending:count(),oldest:min(orderOutbox.createdAt)})
   .from(orderOutbox).where(isNull(orderOutbox.deliveredAt));
  const pending=state?.pending??0;
  const oldestPendingAt=state?.oldest??null;
  const ageSeconds=oldestPendingAt===null?null:
   Math.max(0,Math.floor((Date.now()-new Date(oldestPendingAt).getTime())/1000));
  const worker=outboxRuntimeMonitor.snapshot();
  const assessment=evaluateOperations(pending,ageSeconds,worker);
  // A pool's waitingCount is local pressure; it is not proof that a DB query failed.
  const poolPressure={total:pool.totalCount,idle:pool.idleCount,waiting:pool.waitingCount,
   maxConfigured:10};
  const httpPerformance=httpPerformanceMonitor.snapshot();
  const availability=assessAvailability(httpPerformance,poolPressure);
  res.setHeader("Cache-Control","no-store");
  res.json({...assessment,pendingOutbox:pending,oldestPendingAt,
   oldestPendingAgeSeconds:ageSeconds,polling:"database_revision",reconciler:worker,
   performance:{...httpPerformance,pool:poolPressure,availability,
    uptimeSeconds:Math.floor(process.uptime())}});
 }catch{
  res.status(503).json({code:"SERVICE_UNAVAILABLE",message:"Operations summary unavailable"});
 }
});
app.get("/api/context", requireIdentity, (req: AuthorizedRequest, res) => {
 res.setHeader("Cache-Control","no-store");res.json(req.identity);
});
/** Only verified, bound staff sessions may open the operational web shell. */
app.get("/api/web/context", requireIdentity, (req: AuthorizedRequest, res) => {
 res.setHeader("Cache-Control","no-store");const ctx=req.identity!;
 if(!allowsWorkspace(ctx.role,"web","staff")){res.status(403).json({code:"WEB_ROLE_DENIED"});return;}
 if(ctx.needsActivation){res.status(428).json({code:"ACTIVATION_REQUIRED"});return;}
 res.json(ctx);
});
/** Mobile waiter access is checked after the existing bound-session middleware. */
app.get("/api/mobile/context", requireIdentity, (req: AuthorizedRequest, res) => {
 res.setHeader("Cache-Control","no-store");const ctx=req.identity!;
 if(ctx.role!=="waiter"||!allowsWorkspace(ctx.role,"mobile","staff")){res.status(403).json({code:"MOBILE_ROLE_DENIED"});return;}
 if(ctx.needsActivation){res.status(428).json({code:"ACTIVATION_REQUIRED"});return;}
 res.json({role:ctx.role,user:ctx.user,needsActivation:false});
});
app.get("/api/tenants/:tenantId/access", requireIdentity, (req: AuthorizedRequest, res) => {
  const tenantId = req.params.tenantId;
  if (!req.identity || typeof tenantId !== "string" || !canAccessTenant(req.identity, tenantId)) {
    res.status(404).json({ code: "NOT_FOUND", message: "Restaurant unavailable" });
    return;
  }
  res.json({ tenantId: req.identity.tenantId, name: req.identity.tenantName, role: req.identity.role });
});
app.put("/api/preferences/locale", requireIdentity, async (req: AuthorizedRequest, res) => {
  const locale = req.body?.locale;
  if (!isLocale(locale)) { res.status(400).json({ code: "INVALID_LOCALE", message: "Unsupported language" }); return; }
  const userId = req.identity!.user.id;
  try {
    await db.insert(userPreference).values({ userId, locale }).onConflictDoUpdate({
      target: userPreference.userId, set: { locale, updatedAt: new Date() }
    });
    res.json({ locale });
  } catch { res.status(503).json({ code: "SAVE_FAILED", message: "Could not save preference" }); }
});
app.put("/api/context/tenant", requireIdentity, async (req: AuthorizedRequest, res) => {
  const tenantId = req.body?.tenantId;
  const identity = req.identity!;
  if (identity.role === "platform_admin" || typeof tenantId !== "string" || !identity.memberships.some((m) => m.tenantId === tenantId)) {
    res.status(403).json({ code: "ACCESS_DENIED", message: "Not an active member" });
    return;
  }
  const userId = identity.user.id;
  // Provisioned identities are permanently scoped to one restaurant.
  // Do not let historical/accidental extra memberships change that scope.
  const [provisioned]=await db.select({tenantId:provisionedAccount.tenantId})
    .from(provisionedAccount).where(eq(provisionedAccount.userId,userId)).limit(1);
  if(provisioned&&provisioned.tenantId!==tenantId){
    res.status(403).json({code:"ACCESS_DENIED",message:"Use your assigned restaurant."});return;
  }
  try {
    await db.transaction(async (tx) => {
      const [membership] = await tx.select({ id: tenantMembership.id }).from(tenantMembership)
        .where(and(eq(tenantMembership.userId, userId), eq(tenantMembership.tenantId, tenantId), eq(tenantMembership.status, "active"))).limit(1);
      if (!membership) throw new Error("MEMBERSHIP_REVOKED");
      await tx.insert(userPreference).values({ userId, activeTenantId: tenantId }).onConflictDoUpdate({
        target: userPreference.userId, set: { activeTenantId: tenantId, updatedAt: new Date() }
      });
      await tx.insert(auditEvent).values({ id: randomUUID(), userId, tenantId, action: "context.tenant_switch", details: {} });
    });
    res.json({ selected: tenantId });
  } catch { res.status(409).json({ code: "MEMBERSHIP_CHANGED", message: "Access changed, refresh and try again" }); }
});
app.use((_req, res) => res.status(404).json({ code: "NOT_FOUND", message: "Route unavailable" }));
app.use((_error: unknown, _req: Request, res: Response, _next: NextFunction) => res.status(400).json({ code: "BAD_REQUEST", message: "Invalid request" }));
const port = Number(process.env.PORT ?? "4000");
const server=app.listen(port,()=>console.info("DineFlow API listening on port "+port));
// Bounded header/body reception for stalled clients. Generous request timeout
// accommodates slower restaurant/mobile links and small audited image uploads.
server.headersTimeout=45_000;
server.requestTimeout=180_000;
server.keepAliveTimeout=5_000;
const stopOutbox=startOutboxReconciliation();
function shutdown(signal:string){
 if(draining)return;draining=true;
 console.info(JSON.stringify({kind:"shutdown",signal}));
 stopOutbox();
 server.close(()=>{void pool.end().finally(()=>{process.exitCode=0;});});
 setTimeout(()=>{console.error("API shutdown timed out");process.exit(1);},10_000).unref();
}
process.once("SIGINT",()=>shutdown("SIGINT"));
process.once("SIGTERM",()=>shutdown("SIGTERM"));
