import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { randomBytes } from "node:crypto"
import { readFile } from "node:fs/promises"
const env = {
  ...process.env,
  CALENDLY_WEBHOOK_ENABLED:"0", CALENDLY_ENABLED: "0", CALENDLY_API_TOKEN: "",
  NODE_ENV: "production",
  CASKU_PRODUCTION_TEST: "1",
  CASKU_TEST_MODE: "0",
  DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:1/casku_build?sslmode=disable&connect_timeout=1",
  AUTH_SECRET: randomBytes(32).toString("base64url"),
  AUTH_URL: "http://localhost:3120",
  NEXTAUTH_URL: "http://localhost:3120",
  BREVO_API_KEY: "brevo_local_test_only",
  BREVO_SENDER_EMAIL: "test@example.com",
  BREVO_SENDER_NAME: "Casku",
  BREVO_SENDER_VERIFIED: "1",
  CASKU_MAIL_ENABLED: "1",
  CASKU_MAIL_DELIVERY_SECRET: randomBytes(32).toString("base64url"), CASKU_MAIL_SUPPRESSION_SECRET: randomBytes(32).toString("base64url"),
  CASKU_TEAM_ACCOUNTS: "[]",
}
async function run(args) {
  const child = spawn(process.execPath, args, {env, stdio:"inherit"})
  const code = await new Promise((resolve,reject)=>{child.once("error",reject);child.once("exit",(code,signal)=>resolve(signal ? 1 : code))})
  assert.equal(code,0,`Falló la comprobación: ${args.join(" ")}`)
}
if (!process.argv.includes("--skip-build")) {
  await run(["node_modules/prisma/build/index.js","generate"])
  await run(["node_modules/next/dist/bin/next","build"])
}
assert((await readFile(".next-production-tests/BUILD_ID","utf8")).trim())
await run(["tests/http-smoke.mjs","--production"])
await run(["tests/families-http.mjs","--production",...(process.argv.includes("--incidents-only")?["--incidents-only"]:[]),...(process.argv.includes("--overview-only")?["--overview-only"]:[]),...(process.argv.includes("--calendly-hooks-only")?["--calendly-hooks-only"]:[]),...(process.argv.includes("--calendly-holds-only")?["--calendly-holds-only"]:[]),...(process.argv.includes("--calendly-link-only")?["--calendly-link-only"]:[]),...(process.argv.includes("--calendly-only")?["--calendly-only"]:[]),...(process.argv.includes("--passwords-only")?["--passwords-only"]:[]),...(process.argv.includes("--devices")?["--devices"]:[]),...(process.argv.includes("--mail-admin-only")?["--mail-admin-only"]:[]),...(process.argv.includes("--family-visual-only")?["--family-visual-only"]:[]),...(process.argv.includes("--team-visual-only")?["--team-visual-only"]:[])])
if (!process.argv.some(flag => flag.endsWith("-only"))) await run(["tests/families-http.mjs", "--production", "--calendly-link-only"])
if (!process.argv.some(flag => flag.endsWith("-only"))) await run(["tests/families-http.mjs", "--production", "--calendly-holds-only"])
if (!process.argv.some(flag => flag.endsWith("-only"))) await run(["tests/families-http.mjs", "--production", "--calendly-hooks-only"])
console.log("OK producción: compilación aislada, recursos, acceso por perfil y recorridos familiares sobre next start, sin usar la base ni el correo reales.")
