/** Production restaurant onboarding is strictly platform-provisioned.
 * The old public flow remains available ONLY to isolated disposable CI tests
 * that need legacy fixtures, never on any Render or customer database. */
export function legacyFixtureMode(env:NodeJS.ProcessEnv=process.env){
 return env.CI==="true"&&env.NODE_ENV!=="production"&&
  /^postgres(?:ql)?:\/\/[^@]+@(?:localhost|127\.0\.0\.1):5432\/dineflow_ci(?:\?|$)/.test(env.DATABASE_URL??"");
}
