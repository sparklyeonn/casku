import { incidentsChecks } from "./incidents-checks.mjs"
import { calendlyHooksChecks } from "./calendly-hooks-checks.mjs"
import { calendlyHoldsChecks } from "./calendly-holds-checks.mjs"
import { calendlyFixtureServer, calendlyLinkChecks, calendlyFixtureState } from "./calendly-link-checks.mjs"
import { browserTeamAdminChecks } from "./browser-team-admin.mjs"
import { browserFamilyChecks } from "./browser-families.mjs"
import { browserMailAdminChecks } from "./browser-mail-admin.mjs"
import { mailAdminChecks } from "./mail-admin-checks.mjs"
import { realPostgresFixture } from "./real-postgres-fixture.mjs"
import { queueConcurrencyChecks } from "./queue-concurrency-checks.mjs"
import { browserQueueChecks } from "./browser-queue-checks.mjs"
import { teamPasswordChecks } from "./team-password-checks.mjs"
import { resultVersionChecks } from "./result-version-checks.mjs"
import { beforeMailMigration } from "./mail-migration.mjs"
import { protocolGate } from "./pglite-protocol-gate.mjs"
import { beforePrivacyMigration } from "./privacy-migration.mjs"
import { privacyChecks } from "./privacy-checks.mjs"
import { familyConsent } from "./privacy-fixtures.mjs"
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { once } from "node:events"
import { randomBytes, randomUUID, createHmac } from "node:crypto"
import { createServer } from "node:http"
import { readFile, readdir } from "node:fs/promises"
import { setTimeout as pause } from "node:timers/promises"
import QRCode from "qrcode"
import { Pool, types as pgTypes } from "pg"
import { PGlite } from "@electric-sql/pglite"
import { PGLiteSocketServer } from "@electric-sql/pglite-socket"
import { hashPassword } from "../src/lib/passwords.mjs"
import { receptionChecks } from "./reception-checks.mjs"
import { kinesiologyChecks } from "./kinesiology-checks.mjs"
import { onsiteChecks } from "./onsite-checks.mjs"
import { absenceChecks } from "./absence-checks.mjs"
import { seedBeforeAbsenceMigration } from "./absence-migration.mjs"
import { seedBeforeResultsMigration } from "./results-migration.mjs"
import { resultsChecks } from "./results-checks.mjs"
import { resultContactChecks } from "./result-contact-checks.mjs"
import { linkingChecks } from "./linking-checks.mjs"
import { teamChecks } from "./team-checks.mjs"
import { overviewChecks } from "./overview-checks.mjs"
import { eventEditChecks } from "./event-edit-checks.mjs"
import { seedBeforeEventEditMigration } from "./event-edit-migration.mjs"
import { dataCorrectionsChecks } from "./data-corrections-checks.mjs"
import { seedBeforeDataCorrectionMigration } from "./data-corrections-migration.mjs"
import { beforeWaitlistMigration } from "./waitlist-migration.mjs"
import { waitlistChecks } from "./waitlist-checks.mjs"
import { cancellationChecks } from "./cancellations-checks.mjs"
import { seedBeforeCancellationMigration } from "./cancellations-migration.mjs"

// PGlite y los procesos HTTP deben compartir UTC: en zonas locales su reloj
// SQL puede desplazar leases timestamptz frente a Date.now(). Las fechas del
// negocio siguen comprobándose explícitamente en America/Santiago.
process.env.TZ = "UTC"
const production = process.argv.includes("--production")
const calendlyHooksOnly = process.argv.includes("--calendly-hooks-only")
const calendlyHoldsOnly = process.argv.includes("--calendly-holds-only")
const calendlyLinkOnly = process.argv.includes("--calendly-link-only") || calendlyHoldsOnly || calendlyHooksOnly
const realPostgres = process.argv.includes("--postgres")
const browserTests = realPostgres || process.argv.includes("--devices") || process.argv.includes("--team-visual-only")
assert(!realPostgres || production, "PostgreSQL real se comprueba con --production")
const embeddedDb = realPostgres ? null : new PGlite()
const socket = embeddedDb ? new PGLiteSocketServer({ db: embeddedDb, host: "127.0.0.1", port: 0, maxConnections: 20 }) : null
let db = embeddedDb, fixturePool, gate, databaseHost, databaseUrl, secondary, secondaryExited = false
const authSecret=randomBytes(32).toString("base64url")
const basePort = Number(process.env.CASKU_TEST_HTTP_PORT || (realPostgres ? process.env.CASKU_REAL_TEST_PORT : null) || 3120)
assert(Number.isInteger(basePort) && basePort>=1024 && basePort<=65534)
const secondaryBase = `http://localhost:${basePort+1}`
const base = `http://localhost:${basePort}`, password = randomBytes(20).toString("base64url")
const mailAttempts = []
const mails = [], deduped = new Map(), sentPayloads = new Map()
let failConfirmation = false, failResults = false, failAll = false, testFailed = false, child, exited = false, log = "", renderingFailure = false
function recordLog(value) {
  log = (log + value).slice(-15000)
  if (/blocking-prerender-|unhandledRejection|uncaughtException/.test(log)) renderingFailure = true
}
const mailServer = createServer(async (request, response) => {
  const chunks = []; for await (const chunk of request) chunks.push(chunk)
  const raw = JSON.parse(Buffer.concat(chunks).toString())
  assert.equal(request.url,"/v3/smtp/email")
  assert.equal(request.headers["api-key"],"brevo_local_test_only")
  assert.deepEqual(raw.sender,{email:"test@example.com",name:"Casku"})
  assert.equal(raw.to.length,1);assert.equal(typeof raw.to[0].email,"string")
  assert.equal(raw.to[0].contactPixelTrackingConsent,false)
  assert.equal(typeof raw.htmlContent,"string");assert.equal(typeof raw.textContent,"string")
  assert(/^[a-f0-9-]{14}5[a-f0-9-]{21}$/i.test(raw.headers.idempotencyKey))
  assert(Object.keys(raw).every(key=>["sender","to","subject","htmlContent","textContent","headers","attachment"].includes(key)))
  assert((raw.attachment||[]).every(file=>Object.keys(file).sort().join(",")==="content,name"))
  mailAttempts.push({ key: raw.headers.idempotencyKey, to: raw.to.map(value => value.email), subject: raw.subject })
  const body={to:raw.to.map(value=>value.email),subject:raw.subject,html:raw.htmlContent,text:raw.textContent,attachments:(raw.attachment||[]).map(file=>({filename:file.name,content:file.content}))}
  response.setHeader("Content-Type", "application/json")
  if (failAll || (failResults && body.subject === "Tu resultado de craneometría en Casku") || (failConfirmation && body.subject?.startsWith("Inscripción"))) { response.setHeader("Retry-After","0"); response.writeHead(429); response.end(JSON.stringify({ code: "too_many_requests", message: "Fallo ficticio recuperable" })); return }
  const key = raw.headers.idempotencyKey
  if (deduped.has(key)) { if (JSON.stringify(raw) !== JSON.stringify(sentPayloads.get(key))) { response.writeHead(409); response.end(JSON.stringify({ code: "invalid_parameter", message: "Idempotency payload changed" })); return }; response.end(JSON.stringify({ code: "duplicate_parameter", message: "Clave ya aceptada" })); return }
  const id = `<${randomUUID()}@brevo.test>`; deduped.set(key, id); sentPayloads.set(key, raw); mails.push({ ...body, providerId: id, key })
  response.writeHead(201); response.end(JSON.stringify({ messageId: id }))
})
function client(target = base) {
  const cookies = new Map()
  return async (path, options = {}) => {
    const response = await fetch(target + path, { ...options, redirect: "manual", signal: AbortSignal.timeout(60000), headers: { ...options.headers, cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join("; ") } })
    for (const cookie of response.headers.getSetCookie()) { const pair = cookie.split(";")[0], at = pair.indexOf("="); cookies.set(pair.slice(0, at), pair.slice(at + 1)) }
    return response
  }
}
const post = body => ({ method: "POST", headers: { "Content-Type": "application/json", origin: base }, body: JSON.stringify(body) })
const session = async request => (await (await request("/api/auth/session")).json())?.user
async function signIn(request, provider, values) {
  const { csrfToken } = await (await request("/api/auth/csrf")).json()
  await request(`/api/auth/callback/${provider}`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", "X-Auth-Return-Redirect": "1", origin: base }, body: new URLSearchParams({ csrfToken, ...values, callbackUrl: base + "/panel" }) })
  return session(request)
}
async function challenge(request, correo, fixtureAddress) {
  const options = post({ correo })
  if (fixtureAddress) options.headers["x-forwarded-for"] = fixtureAddress
  const response = await request("/api/familias/acceso", options)
  assert.equal(response.status, 200, "Solicitud de código")
  const value = await response.json()
  assert(!Object.hasOwn(value, "codigo"))
  const mail = mails.filter(m => [].concat(m.to).includes(correo) && m.subject === "Tu código de acceso a Casku").at(-1)
  assert(mail)
  return { ...value, codigo: mail.text.match(/es (\d{6})\./)[1] }
}
// Cada familia ficticia representa un cliente independiente. Los escenarios
// explícitos de límites siguen usando challenge sin dirección alternativa.
let familyFixtureNumber = 0
async function family(correo) {
  const fixtureAddress = `198.51.100.${++familyFixtureNumber}`
  const request = client(), access = await challenge(request, correo, fixtureAddress)
  const user = await signIn(request, "familias", access)
  assert.equal(user?.role, "APODERADO")
  return { request, access, user }
}
async function createEvent(admin, nombre, cupos, open = true) {
  const input = { id: randomUUID(), nombre, fecha: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10), lugar: "Lugar ficticio", cupos }
  const response = await admin("/api/eventos", post(input)); assert.equal(response.status, 201)
  if (open) { const opened = await admin(`/api/eventos/${input.id}/inscripciones`, { ...post({ abiertas: true }), method: "PATCH" }); assert.equal(opened.status, 200) }
  return input
}
const registration = (event, changes = {}) => ({ ...familyConsent, id: randomUUID(), eventoId: event.id, nombreApoderado: "Apoderado ficticio", nombreBebe: "Bebé ficticio", fechaNacimiento: "2026-01-01", ...changes })
const clinicalSnapshot = async () => {
  const snapshot = await db.query(`SELECT to_jsonb(p) - 'apoderadoId' - 'nombreNormalizado' - 'revisionDatos' AS row FROM "Paciente" p WHERE id='legacy-baby' UNION ALL SELECT to_jsonb(e) - 'filaId' - 'autorId' - 'revision' - 'autorizacionId' - 'medicionesComplementarias' - 'eventoId' - 'origen' FROM "Evaluacion" e WHERE id='legacy-evaluation'`)
  const context = (await db.query(`SELECT to_jsonb(e)->'eventoId' evento, to_jsonb(e)->'origen' origen FROM "Evaluacion" e WHERE id='legacy-evaluation'`)).rows[0]
  assert.equal(context.evento,null,"El histórico no se asocia automáticamente a un evento")
  assert.equal(context.origen,null,"El histórico no recibe un origen inventado")
  return snapshot
}
try {
  if (realPostgres) {
    const fixture = await realPostgresFixture()
    db = fixture.db; fixturePool = fixture.pool; databaseUrl = fixture.url
  } else await db.waitReady
  const migrations = (await readdir("prisma/migrations", { withFileTypes: true })).filter(e => e.isDirectory()).map(e => e.name).sort()
  for (const name of migrations.filter(name => name < "20261109000200_inscripcion_familiar")) await db.exec(await readFile(`prisma/migrations/${name}/migration.sql`, "utf8"))
  await db.exec(`INSERT INTO "Paciente" (id,rut,nombre,"fechaNacimiento") VALUES ('legacy-baby','11111111-1','Bebé anterior ficticio','2026-01-01');
    INSERT INTO "Evaluacion" (id,"pacienteId","correoPadre",anteroposterior,biparietal,"diagonalIzq","diagonalDer","indiceCraneal","indiceAsimetria",diagnostico,recomendacion,kinesiologa) VALUES ('legacy-evaluation','legacy-baby','legacy@example.com',140,120,135,138,85.7,3,'Ejemplo','Ejemplo','Profesional ficticio');`)
  const before = await clinicalSnapshot()
  for (const name of migrations.filter(name => name >= "20261109000200_inscripcion_familiar")) {
    const verify = name === "20261109000600_ausencias_reincorporacion" ? await seedBeforeAbsenceMigration(db) : name === "20261109000700_publicacion_resultados" ? await seedBeforeResultsMigration(db) : name === "20261110000100_edicion_eventos" ? await seedBeforeEventEditMigration(db) : name === "20261110000200_correccion_datos" ? await seedBeforeDataCorrectionMigration(db) : name === "20261110000300_cancelacion_inscripciones" ? await seedBeforeCancellationMigration(db) : name === "20261110000400_lista_espera" ? await beforeWaitlistMigration(db) : name === "20261111000100_consentimiento_privacidad" ? await beforePrivacyMigration(db) : name === "20261112000100_infraestructura_correos" ? await beforeMailMigration(db) : null
    await db.exec(await readFile(`prisma/migrations/${name}/migration.sql`, "utf8"))
    if (verify) await verify()
  }
  assert.deepEqual((await clinicalSnapshot()).rows, before.rows)
  assert.equal((await db.query('SELECT "medicionesComplementarias" FROM "Evaluacion" WHERE id=$1', ["legacy-evaluation"])).rows[0].medicionesComplementarias, null)
  if (!realPostgres) {
    await socket.start()
    // PGlite tiene un único backend también en desarrollo: serializar sus ciclos de protocolo.
    gate = await protocolGate({host:"127.0.0.1",port:Number(socket.getServerConn().split(":").at(-1))})
    databaseHost = gate ? `127.0.0.1:${gate.port}` : socket.getServerConn()
    // Las comprobaciones también pasan por el multiplexor: una consulta directa a
    // PGlite podría entrar en la transacción que la aplicación aún está revirtiendo.
    fixturePool = new Pool({ connectionString: `postgresql://postgres:postgres@${databaseHost}/postgres?sslmode=disable`, max: 1, types: { getTypeParser: (oid, format) => oid === 1114 && format !== "binary" ? value => new Date(value.replace(" ", "T") + "Z") : pgTypes.getTypeParser(oid, format) } })
    db = { query: (sql, values) => fixturePool.query(sql, values?.map(value => value instanceof Date ? value.toISOString() : value)), exec: sql => fixturePool.query(sql) }
    databaseUrl = `postgresql://postgres:postgres@${databaseHost}/postgres?sslmode=disable`
  }
  await new Promise(resolve => mailServer.listen(0, "127.0.0.1", resolve))
  const adminAccount = { id: "family-test-admin", email: "admin@example.com", name: "Admin ficticio", role: "ADMIN", active: true, passwordHash: await hashPassword(password) }
  const receptionAccounts = await Promise.all(["RECEPCION", "RECEPCION", "KINESIOLOGO", "KINESIOLOGO"].map(async (role, i) => ({ id: `reception-test-${i}`, email: `reception-${i}@example.com`, name: `Equipo ficticio ${i}`, role, active: true, passwordHash: await hashPassword(password) })))
  const extraAccounts = browserTests ? await Promise.all(Array.from({length: 16}, async (_,i) => ({id:`real-pg-team-${i}`,email:`real-pg-${i}@example.com`,name:`Equipo de prueba ${i}`,role:i%2===0?"RECEPCION":"KINESIOLOGO",active:true,passwordHash:await hashPassword(password)}))) : []
  if (calendlyLinkOnly) await new Promise(resolve => calendlyFixtureServer.listen(0, "127.0.0.1", resolve))
  if(calendlyHooksOnly)calendlyFixtureState.callback=base+"/api/calendly/webhook"
  child = spawn(process.execPath, [...(production ? ["--import", new URL("./production-mail-preload.mjs", import.meta.url).href] : []), ...(calendlyLinkOnly ? ["--import", new URL("./calendly-link-preload.mjs", import.meta.url).href] : []), "node_modules/next/dist/bin/next", production ? "start" : "dev", "--port", String(basePort)], { cwd: process.cwd(), env: { ...process.env, CALENDLY_WEBHOOK_ENABLED:calendlyHooksOnly?"1":"0",CALENDLY_WEBHOOK_SIGNING_KEY:calendlyHooksOnly?authSecret:"",CALENDLY_WEBHOOK_SUBSCRIPTION_ID:calendlyHooksOnly?"fixture-hook":"",CRON_SECRET:calendlyHooksOnly?authSecret:"",CALENDLY_ENABLED: calendlyLinkOnly ? "1" : "0", CALENDLY_API_TOKEN: calendlyLinkOnly ? "calendly_fixture_only" : "", ...(calendlyLinkOnly ? { CASKU_TEST_CALENDLY_URL: `http://127.0.0.1:${calendlyFixtureServer.address().port}` } : {}), NODE_ENV: production ? "production" : "development", CASKU_PRODUCTION_TEST: production ? "1" : "0", NODE_DISABLE_COMPILE_CACHE: "1", CASKU_TEST_MODE: production ? "0" : "1", CASKU_PASSWORD_RECOVERY_ENABLED:"1", CASKU_PASSWORD_RECOVERY_QUEUE_KEY:authSecret, CASKU_PASSWORD_RECOVERY_WORKER_SECRET:authSecret, CASKU_MAIL_AUTOMATION: "0", CASKU_CLINICAL_MAIL_ENABLED: "1",  CASKU_TEAM_ACCOUNTS: JSON.stringify([adminAccount, ...receptionAccounts, ...extraAccounts]), AUTH_SECRET: authSecret, AUTH_URL: base, NEXTAUTH_URL: base, AUTH_TRUST_HOST: "true", BREVO_API_KEY: "brevo_local_test_only", BREVO_SENDER_EMAIL: "test@example.com", BREVO_SENDER_NAME: "Casku", BREVO_SENDER_VERIFIED: "1", CASKU_MAIL_ENABLED: "1", CASKU_MAIL_DELIVERY_SECRET: authSecret, CASKU_MAIL_SUPPRESSION_SECRET: authSecret, CASKU_TEST_MAIL_URL: `http://127.0.0.1:${mailServer.address().port}`, DATABASE_URL: databaseUrl }, stdio: ["ignore", "pipe", "pipe"] })
  child.stdout.on("data", recordLog); child.stderr.on("data", recordLog); child.on("exit", () => { exited = true })
  let ready = false
  for (const started = Date.now(); Date.now() - started < 180000;) {
    if (exited) throw new Error("El servidor no inició.")
    try { if ((await fetch(base + "/api/auth/csrf", { signal: AbortSignal.timeout(5000) })).ok) { ready = true; break } } catch {}
    await pause(200)
  }
  assert(ready)
  if (realPostgres) {
    secondary = spawn(process.execPath, ["--import",new URL("./production-mail-preload.mjs",import.meta.url).href,...(calendlyLinkOnly ? ["--import",new URL("./calendly-link-preload.mjs",import.meta.url).href] : []),"node_modules/next/dist/bin/next","start","--port",String(basePort+1)], {cwd:process.cwd(),env:{...process.env,CALENDLY_WEBHOOK_ENABLED:calendlyHooksOnly?"1":"0",CALENDLY_WEBHOOK_SIGNING_KEY:calendlyHooksOnly?authSecret:"",CALENDLY_WEBHOOK_SUBSCRIPTION_ID:calendlyHooksOnly?"fixture-hook":"",CRON_SECRET:calendlyHooksOnly?authSecret:"",CALENDLY_ENABLED:calendlyLinkOnly?"1":"0",CALENDLY_API_TOKEN:calendlyLinkOnly?"calendly_fixture_only":"",...(calendlyLinkOnly?{CASKU_TEST_CALENDLY_URL:`http://127.0.0.1:${calendlyFixtureServer.address().port}`} : {}),NODE_ENV:"production",CASKU_PRODUCTION_TEST:"1",CASKU_TEST_MODE:"0",CASKU_PASSWORD_RECOVERY_ENABLED:"1",CASKU_PASSWORD_RECOVERY_QUEUE_KEY:authSecret,CASKU_PASSWORD_RECOVERY_WORKER_SECRET:authSecret,CASKU_MAIL_AUTOMATION:"0",CASKU_CLINICAL_MAIL_ENABLED:"1",CASKU_TEAM_ACCOUNTS:JSON.stringify([adminAccount,...receptionAccounts,...extraAccounts]),AUTH_SECRET:authSecret,AUTH_URL:base,NEXTAUTH_URL:base,AUTH_TRUST_HOST:"true",BREVO_API_KEY:"brevo_local_test_only",BREVO_SENDER_EMAIL:"test@example.com",BREVO_SENDER_NAME:"Casku",BREVO_SENDER_VERIFIED:"1",CASKU_MAIL_ENABLED:"1",CASKU_MAIL_DELIVERY_SECRET:authSecret,CASKU_MAIL_SUPPRESSION_SECRET:authSecret,CASKU_TEST_MAIL_URL:`http://127.0.0.1:${mailServer.address().port}`,DATABASE_URL:databaseUrl},stdio:["ignore","pipe","pipe"]})
    secondary.stdout.on("data",recordLog);secondary.stderr.on("data",recordLog);secondary.on("exit",()=>{secondaryExited=true})
    let secondaryReady=false
    for(const started=Date.now();Date.now()-started<60000;){
      if(secondaryExited) throw new Error("La segunda instancia no inició")
      try{if((await fetch(secondaryBase+"/api/auth/csrf",{signal:AbortSignal.timeout(5000)})).ok){secondaryReady=true;break}}catch{}
      await pause(200)
    }
    assert(secondaryReady)
  }
  const admin = client(); assert.equal((await signIn(admin, "equipo", { email: adminAccount.email, password })).role, "ADMIN")
  if (process.argv.includes("--incidents-only")) {
    await incidentsChecks({db,client,signIn,password,accounts:receptionAccounts,admin,anonymous:client(),family,post,createEvent,mails,secret:authSecret,base,browsers:production||browserTests})
  } else if (process.argv.includes("--result-contact-only")) {
    const anonymous=client(),f1=await family("contact-scope-family1@example.com"),f2=await family("contact-scope-family2@example.com")
    await resultContactChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, anonymous, f1, f2, post, createEvent, mails, mailAttempts, authSecret, base, browsers:production||browserTests,
      resetGlobalLogin: async () => {
        const key=createHmac("sha256",authSecret).update("team-auth:global").digest("hex")
        await db.query(`UPDATE "LimiteSolicitud" SET "expiraAt"=CURRENT_TIMESTAMP-interval '1 second' WHERE clave=$1`,[key])
      }, setResultFailure: value => { failResults = value } })
    console.log("OK resultados de contacto: comprobación focalizada sin cuenta, sin base ni correos reales.")
  } else if (calendlyHooksOnly) {
    await calendlyHooksChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, post, mails, secret: authSecret, secondaryBase: realPostgres ? secondaryBase : undefined, base, adminAccount })
  } else if (calendlyHoldsOnly) {
    await calendlyHoldsChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, post, mails, family, secondaryBase: realPostgres ? secondaryBase : undefined, base })
  } else if (calendlyLinkOnly) {
    await calendlyLinkChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, post, mails, secondaryBase: realPostgres ? secondaryBase : undefined, base })
  } else if(process.argv.includes("--overview-only")) {
    const f1 = await family("overview-scope@example.com")
    await overviewChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, anonymous: client(), f1, post, createEvent, mails })
    if (production) await browserTeamAdminChecks({ db, base, password })
  } else if(process.argv.includes("--calendly-only")) {
    await browserTeamAdminChecks({db,base,password})
  } else if(process.argv.includes("--family-visual-only")) {
    const reception=client(),kine=client()
    await signIn(reception,"equipo",{email:receptionAccounts[0].email,password})
    await signIn(kine,"equipo",{email:receptionAccounts[2].email,password})
    await browserFamilyChecks({base,mails,admin,createEvent,publish:async(receipt)=>{
      assert.equal((await reception("/api/recepcion/llegadas",post({eventoId:receipt.evento.id,inscripcionId:receipt.id}))).status,201)
      const called=await kine("/api/kinesiologia/llamar",post({id:randomUUID(),eventoId:receipt.evento.id}));assert.equal(called.status,200)
      const attention=(await called.json()).atencion
      const evaluated=await kine("/api/evaluaciones",post({atencionId:attention.id,reservaId:attention.reservaId,ap:140,bp:120,di:135,dd:138}));assert.equal(evaluated.status,201)
      const {evaluacionId}=await evaluated.json()
      const published=await kine(`/api/kinesiologia/resultados/${evaluacionId}/publicar`,post({revision:1}));assert.equal(published.status,201)
    }})
  } else if(process.argv.includes("--team-visual-only")) {
    await browserQueueChecks({db,base,accounts:extraAccounts.slice(4),password,admin,family,post,createEvent})
    await browserTeamAdminChecks({db,base,password})
  } else if(process.argv.includes("--mail-admin-only")) {
    const fixture=await mailAdminChecks({db,client,signIn,password,accounts:receptionAccounts,admin,anonymous:client(),family,post,createEvent,mails,setMailFailure:value=>{failConfirmation=value}})
    if(process.argv.includes("--devices"))await browserMailAdminChecks({db,base,password,fixture})
    console.log("OK gestión de correos HTTP focalizada; datos y proveedor ficticios.")
  } else if(process.argv.includes("--passwords-only")) {
    const anonymous=client(),f1=await family("password-isolation@example.com")
    await teamPasswordChecks({db,client,signIn,password,admin,anonymous,f1,post,mails,secret:authSecret,production,setFailure:value=>{failAll=value},processRecovery:async()=>{const response=await anonymous("/api/interno/recuperaciones/procesar",{method:"POST",headers:{authorization:`Bearer ${authSecret}`}});assert.equal(response.status,200);const result=await response.json();assert.equal(typeof result.procesadas,"number");return result}})
    console.log("OK recuperación HTTP focalizada: solicitud uniforme, cola privada, entrega posterior y claves de uso único; no reemplaza la batería integral.")
  } else if (realPostgres && process.argv.includes("--queue-only")) {
    await queueConcurrencyChecks({db,base,secondaryBase,client,signIn,password,accounts:extraAccounts.slice(0,4),admin,family,post,createEvent})
    await browserQueueChecks({db,base,accounts:extraAccounts.slice(4),password,admin,family,post,createEvent})
    console.log("OK comprobación focalizada de fila y dispositivos; no reemplaza el recorrido integral.")
  } else {
  const a = await createEvent(admin, "Evento A", 2), b = await createEvent(admin, "Evento B", 20), closed = await createEvent(admin, "Evento cerrado", 10, false)
  const anonymous = client()
  assert.equal((await anonymous("/api/familias/inscripciones", post({ ...familyConsent,}))).status, 401)
  assert.equal((await anonymous("/api/familias/inscripciones")).status, 401)
  const available = await (await anonymous("/api/eventos/disponibles")).json()
  const mailSummaryPath=`/api/administracion/correos?eventoId=${a.id}`
  assert.equal((await anonymous(mailSummaryPath)).status,401)
  const mailSummary=await admin(mailSummaryPath);assert.equal(mailSummary.status,200)
  assert.deepEqual((await mailSummary.json()).estados,[])
  assert(available.eventos.some(e => e.id === a.id)); assert(!available.eventos.some(e => e.id === closed.id))
  assert.equal((await admin("/api/familias/inscripciones")).status, 401)

  const firstRequest = client(), firstChallenge = await challenge(firstRequest, "family1@example.com")
  assert.equal((await firstRequest("/api/familias/acceso", post({ correo: "family1@example.com" }))).status, 429)
  const wrong = firstChallenge.codigo === "000000" ? "000001" : "000000"
  assert(!(await signIn(firstRequest, "familias", { ...firstChallenge, codigo: wrong })))
  assert.equal((await signIn(firstRequest, "familias", firstChallenge)).role, "APODERADO")
  assert(!(await signIn(client(), "familias", firstChallenge)), "Código de un solo uso")
  const storedChallenge = (await db.query('SELECT * FROM "CodigoAccesoFamilia" WHERE correo=$1', ["family1@example.com"])).rows[0]
  assert.notEqual(storedChallenge.codigoHash, firstChallenge.codigo); assert.notEqual(storedChallenge.navegadorHash, firstChallenge.navegador)
  const f1 = { request: firstRequest, user: await session(firstRequest) }, f2 = await family("family2@example.com")
  assert.equal((await f1.request("/api/eventos")).status, 401)
  assert.equal((await f1.request(`/api/eventos/${a.id}/inscripciones`, { ...post({ abiertas: false }), method: "PATCH" })).status, 401)

  const expiry = client(), expiredChallenge = await challenge(expiry, "expired@example.com")
  await db.query('UPDATE "CodigoAccesoFamilia" SET "expiraAt"=$1 WHERE correo=$2', [new Date(Date.now() - 1000), "expired@example.com"])
  assert(!(await signIn(expiry, "familias", expiredChallenge)))
  const locked = client(), lockedChallenge = await challenge(locked, "locked@example.com")
  for (let n = 0; n < 5; n++) assert(!(await signIn(locked, "familias", { ...lockedChallenge, codigo: lockedChallenge.codigo === "000000" ? "000001" : "000000" })))
  assert(!(await signIn(locked, "familias", lockedChallenge)))
  failAll = true
  assert.equal((await anonymous("/api/familias/acceso", post({ correo: "mailfail@example.com" }))).status, 503)
  failAll = false
  assert((await db.query('SELECT "consumidoAt" FROM "CodigoAccesoFamilia" WHERE correo=$1', ["mailfail@example.com"])).rows[0].consumidoAt)
  console.log("OK acceso: código real de prueba, expiración, un solo uso, intentos limitados y fallo de envío sin sesión.")

  assert.equal((await f1.request("/api/familias/inscripciones", post(registration(closed)))).status, 409)
  assert.equal((await f1.request("/api/familias/inscripciones", post(registration(a, { rutBebe: "11111111-1" })))).status, 409)
  assert.equal((await db.query('SELECT "apoderadoId" FROM "Paciente" WHERE id=$1', ["legacy-baby"])).rows[0].apoderadoId, null)
  const payload = registration(a, { nombreBebe: "Bebé primero", rutApoderado: "12345678-5", correo: "intruso@example.com" })
  const response = await f1.request("/api/familias/inscripciones", post(payload)); assert.equal(response.status, 201)
  const first = (await response.json()).inscripcion
  const capacityResponse = await anonymous("/api/eventos/disponibles")
  assert.equal(capacityResponse.status,200)
  assert(capacityResponse.headers.get("cache-control").includes("no-store"))
  const updatedCapacity = (await capacityResponse.json()).eventos.find(event=>event.id===a.id)
  assert.equal(updatedCapacity.disponibles,1,"Los cupos públicos se actualizan después de reservar; no quedan fijados durante la compilación")
  assert.equal(first.numero, 1); assert.equal(first.correo.estado, "ENVIADO")
  assert(!JSON.stringify(first).includes("qrToken"))
  const confirmation = mails.filter(m => m.subject.startsWith("Inscripción")).at(-1)
  assert([].concat(confirmation.to).includes("family1@example.com")); assert(![].concat(confirmation.to).includes("intruso@example.com"))
  assert.equal(confirmation.attachments[0].filename, "casku-001.png"); assert(!confirmation.html.includes("cid:"))
  const png = Buffer.from(confirmation.attachments[0].content, "base64")
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a")
  const qr = await f1.request(`/api/familias/inscripciones/${first.id}/qr`)
  assert.equal(qr.status, 200); assert(qr.headers.get("cache-control").includes("no-store"))
  assert.deepEqual(Buffer.from(await qr.arrayBuffer()), png)
  const token = (await db.query('SELECT "qrToken" FROM "Inscripcion" WHERE id=$1', [first.id])).rows[0].qrToken
  assert.deepEqual(png, await QRCode.toBuffer(`CASKU:INSCRIPCION:${token}`, { type: "png", width: 240, margin: 4, errorCorrectionLevel: "M" }))
  assert.equal((await f2.request(`/api/familias/inscripciones/${first.id}/qr`)).status, 404)
  assert.equal((await anonymous(`/api/familias/inscripciones/${first.id}/qr`)).status, 401)
  assert.equal((await f2.request(`/api/familias/inscripciones/${first.id}/correo`, post({}))).status, 404)
  const mailCount = mails.length
  const duplicate = await (await f1.request("/api/familias/inscripciones", post(payload))).json()
  assert.equal(duplicate.inscripcion.id, first.id); assert.equal(mails.length, mailCount)
  const duplicateNewKey = await (await f1.request("/api/familias/inscripciones", post({ ...familyConsent, ...payload, id: randomUUID() }))).json()
  assert.equal(duplicateNewKey.inscripcion.numero, 1)
  const second = await (await f1.request("/api/familias/inscripciones", post(registration(a, { nombreBebe: "Bebé segundo", rutApoderado: "12345678-5" })))).json()
  assert.equal(second.inscripcion.numero, 2)
  assert.equal((await f2.request("/api/familias/inscripciones", post(registration(a, { nombreBebe: "Sin cupo" })))).status, 409)
  assert((await (await anonymous("/api/eventos/disponibles")).json()).eventos.find(e => e.id === a.id).listaEspera)
  const own2 = await (await f2.request("/api/familias/inscripciones", post(registration(b, { nombreBebe: "Bebé de otra familia" })))).json()
  assert.equal(own2.inscripcion.numero, 1)
  const otherEvent = await (await f1.request("/api/familias/inscripciones", post(registration(b, { bebeId: first.bebe.id, revisionApoderado: (await (await f1.request("/api/familias/inscripciones")).json()).perfil.revisionDatos })))).json()
  assert.equal(otherEvent.inscripcion.numero, 2); assert.equal(otherEvent.inscripcion.bebe.id, first.bebe.id)
  assert.equal((await f2.request("/api/familias/inscripciones", post(registration(b, { bebeId: first.bebe.id })))).status, 409)
  assert(!(await (await f2.request("/api/familias/inscripciones")).json()).inscripciones.some(row => row.id === first.id))
  console.log("OK inscripción: bebés sin RUT, varios bebés, números por evento, cupos, reintentos y comprobante PNG privado adjunto al correo.")

  const c = await createEvent(admin, "Último cupo", 1)
  const race = await Promise.all([f1.request("/api/familias/inscripciones", post(registration(c, { bebeId: first.bebe.id }))), f2.request("/api/familias/inscripciones", post(registration(c, { bebeId: own2.inscripcion.bebe.id })))])
  assert.deepEqual(race.map(r => r.status).sort(), [201, 409])
  assert.equal((await db.query('SELECT inscritos FROM "Evento" WHERE id=$1', [c.id])).rows[0].inscritos, 1)

  failConfirmation = true
  const failedPayload = registration(b, { nombreBebe: "Bebé con correo pendiente" })
  const failedResponse = await f1.request("/api/familias/inscripciones", post(failedPayload)); assert.equal(failedResponse.status, 201)
  const failed = (await failedResponse.json()).inscripcion
  assert.equal(failed.correo.estado, "FALLIDO")
  assert.equal((await (await f1.request("/api/familias/inscripciones", post(failedPayload))).json()).inscripcion.numero, failed.numero)
  failConfirmation = false
  await db.query('UPDATE "CorreoInscripcion" SET "disponibleAt"=$1 WHERE "inscripcionId"=$2', [new Date(Date.now() - 1000), failed.id])
  const retry = await f1.request(`/api/familias/inscripciones/${failed.id}/correo`, post({})); assert.equal((await retry.json()).estado, "ENVIADO")
  const countAfterSent = mails.length
  await f1.request(`/api/familias/inscripciones/${failed.id}/correo`, post({})); assert.equal(mails.length, countAfterSent)
  // Simula pérdida de la respuesta del proveedor después de aceptar el correo.
  await db.query('UPDATE "CorreoInscripcion" SET estado=\'FALLIDO\', "disponibleAt"=$1 WHERE "inscripcionId"=$2', [new Date(Date.now() - 1000), failed.id])
  await f1.request(`/api/familias/inscripciones/${failed.id}/correo`, post({})); assert.equal(mails.length, countAfterSent)
  const actual = (await db.query('SELECT count(*)::int AS total FROM "Inscripcion" WHERE "eventoId"=$1', [b.id])).rows[0].total
  assert.equal((await db.query('SELECT inscritos FROM "Evento" WHERE id=$1', [b.id])).rows[0].inscritos, actual)
  const parentPage = await f1.request("/familias"); assert.equal(parentPage.status, 200); assert((await parentPage.text()).includes("Mis inscripciones"))
  assert.deepEqual((await clinicalSnapshot()).rows, before.rows)
  assert.equal((await db.query('SELECT "medicionesComplementarias" FROM "Evaluacion" WHERE id=$1', ["legacy-evaluation"])).rows[0].medicionesComplementarias, null)
  console.log("OK concurrencia y correo: último cupo protegido, fallos recuperables, idempotencia del envío y datos clínicos anteriores intactos.")
  await receptionChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, anonymous, f1, a, b, first, second, own2, png, token, post, createEvent })
  assert.deepEqual((await clinicalSnapshot()).rows, before.rows)
  assert.equal((await db.query('SELECT "medicionesComplementarias" FROM "Evaluacion" WHERE id=$1', ["legacy-evaluation"])).rows[0].medicionesComplementarias, null)
  await kinesiologyChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, anonymous, f1, a, b, first, second, post, mails })
  assert.deepEqual((await clinicalSnapshot()).rows, before.rows)
  assert.equal((await db.query('SELECT "medicionesComplementarias" FROM "Evaluacion" WHERE id=$1', ["legacy-evaluation"])).rows[0].medicionesComplementarias, null)
  await onsiteChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, anonymous, f1, post, createEvent, mails, setMailFailure: value => { failConfirmation = value } })
  assert.deepEqual((await clinicalSnapshot()).rows, before.rows)
  assert.equal((await db.query('SELECT "medicionesComplementarias" FROM "Evaluacion" WHERE id=$1', ["legacy-evaluation"])).rows[0].medicionesComplementarias, null)
  await absenceChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, anonymous, f1, post, createEvent, mails })
  assert.deepEqual((await clinicalSnapshot()).rows, before.rows)
  assert.equal((await db.query('SELECT "medicionesComplementarias" FROM "Evaluacion" WHERE id=$1', ["legacy-evaluation"])).rows[0].medicionesComplementarias, null)
  await resultsChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, anonymous, f1, f2, post, createEvent, mails, setResultFailure: value => { failResults = value } })
  assert.deepEqual((await clinicalSnapshot()).rows, before.rows)
  assert.equal((await db.query('SELECT "medicionesComplementarias" FROM "Evaluacion" WHERE id=$1', ["legacy-evaluation"])).rows[0].medicionesComplementarias, null)
  // Escenario independiente: test:security verifica la ventana global sin reiniciarla.
  await db.query(`UPDATE "LimiteSolicitud" SET "expiraAt"=CURRENT_TIMESTAMP-interval '1 second' WHERE clave=$1`,[createHmac("sha256",authSecret).update("team-auth:global").digest("hex")])
  await resultContactChecks({ db, base, browsers: production || browserTests,
    resetGlobalLogin: async () => {
      const key = createHmac("sha256", authSecret).update("team-auth:global").digest("hex")
      await db.query(`UPDATE "LimiteSolicitud" SET "expiraAt"=CURRENT_TIMESTAMP-interval '1 second' WHERE clave=$1`, [key])
    }, client, signIn, password, accounts: receptionAccounts, admin, anonymous, f1, f2, post, createEvent, mails, mailAttempts, authSecret, setResultFailure: value => { failResults = value } })
  assert.deepEqual((await clinicalSnapshot()).rows, before.rows)
  await db.query(`UPDATE "LimiteSolicitud" SET "expiraAt"=CURRENT_TIMESTAMP-interval '1 second' WHERE clave=$1`,[createHmac("sha256",authSecret).update("team-auth:global").digest("hex")])
  await linkingChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, anonymous, f1, f2, family, post, createEvent, mails })
  assert.deepEqual((await clinicalSnapshot()).rows, before.rows)
  assert.equal((await db.query('SELECT "medicionesComplementarias" FROM "Evaluacion" WHERE id=$1', ["legacy-evaluation"])).rows[0].medicionesComplementarias, null)
  // Escenario independiente: test:security verifica la ventana global sin reiniciarla.
  await db.query(`UPDATE "LimiteSolicitud" SET "expiraAt"=CURRENT_TIMESTAMP-interval '1 second' WHERE clave=$1`,[createHmac("sha256",authSecret).update("team-auth:global").digest("hex")])
  await overviewChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, anonymous, f1, post, createEvent, mails })
  assert.deepEqual((await clinicalSnapshot()).rows, before.rows)
  assert.equal((await db.query('SELECT "medicionesComplementarias" FROM "Evaluacion" WHERE id=$1', ["legacy-evaluation"])).rows[0].medicionesComplementarias, null)
  // Escenario independiente: test:security verifica la ventana global sin reiniciarla.
  await db.query(`UPDATE "LimiteSolicitud" SET "expiraAt"=CURRENT_TIMESTAMP-interval '1 second' WHERE clave=$1`,[createHmac("sha256",authSecret).update("team-auth:global").digest("hex")])
  await eventEditChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, anonymous, family, post, createEvent, mails })
  assert.deepEqual((await clinicalSnapshot()).rows, before.rows)
  assert.equal((await db.query('SELECT "medicionesComplementarias" FROM "Evaluacion" WHERE id=$1', ["legacy-evaluation"])).rows[0].medicionesComplementarias, null)
  // Escenario independiente: test:security verifica la ventana global sin reiniciarla.
  await db.query(`UPDATE "LimiteSolicitud" SET "expiraAt"=CURRENT_TIMESTAMP-interval '1 second' WHERE clave=$1`,[createHmac("sha256",authSecret).update("team-auth:global").digest("hex")])
  await dataCorrectionsChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, anonymous, family, post, createEvent, mails })
  assert.deepEqual((await clinicalSnapshot()).rows, before.rows)
  assert.equal((await db.query('SELECT "medicionesComplementarias" FROM "Evaluacion" WHERE id=$1', ["legacy-evaluation"])).rows[0].medicionesComplementarias, null)
  // Escenario independiente: test:security verifica la ventana global sin reiniciarla.
  await db.query(`UPDATE "LimiteSolicitud" SET "expiraAt"=CURRENT_TIMESTAMP-interval '1 second' WHERE clave=$1`,[createHmac("sha256",authSecret).update("team-auth:global").digest("hex")])
  await cancellationChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, anonymous, family, post, createEvent, mails })
  assert.deepEqual((await clinicalSnapshot()).rows, before.rows)
  assert.equal((await db.query('SELECT "medicionesComplementarias" FROM "Evaluacion" WHERE id=$1', ["legacy-evaluation"])).rows[0].medicionesComplementarias, null)
  // Escenario independiente: test:security verifica la ventana global sin reiniciarla.
  await db.query(`UPDATE "LimiteSolicitud" SET "expiraAt"=CURRENT_TIMESTAMP-interval '1 second' WHERE clave=$1`,[createHmac("sha256",authSecret).update("team-auth:global").digest("hex")])
  await waitlistChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, anonymous, family, post, createEvent, mails, setMailFailure: value => { failConfirmation = value } })
  assert.deepEqual((await clinicalSnapshot()).rows, before.rows)
  assert.equal((await db.query('SELECT "medicionesComplementarias" FROM "Evaluacion" WHERE id=$1', ["legacy-evaluation"])).rows[0].medicionesComplementarias, null)
  // Escenario independiente: test:security verifica la ventana global sin reiniciarla.
  await db.query(`UPDATE "LimiteSolicitud" SET "expiraAt"=CURRENT_TIMESTAMP-interval '1 second' WHERE clave=$1`,[createHmac("sha256",authSecret).update("team-auth:global").digest("hex")])
  await privacyChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, anonymous, f1, f2, post, createEvent, mails, setResultFailure: value => { failResults = value } })
  assert.deepEqual((await clinicalSnapshot()).rows, before.rows)
  assert.equal((await db.query('SELECT "medicionesComplementarias" FROM "Evaluacion" WHERE id=$1', ["legacy-evaluation"])).rows[0].medicionesComplementarias, null)
  // Escenario independiente: test:security verifica la ventana global sin reiniciarla.
  await db.query(`UPDATE "LimiteSolicitud" SET "expiraAt"=CURRENT_TIMESTAMP-interval '1 second' WHERE clave=$1`,[createHmac("sha256",authSecret).update("team-auth:global").digest("hex")])
  await resultVersionChecks({db,client,signIn,password,accounts:receptionAccounts,admin,anonymous,f1,f2,post,createEvent,mails,setResultFailure:value=>{failResults=value}})
  // Grupos independientes: la versión compilada ejecuta sus accesos en menos de un minuto.
  // La batería test:security comprueba el límite global sin reiniciar esta ventana.
  const globalLoginKey=createHmac("sha256",authSecret).update("team-auth:global").digest("hex")
  await db.query(`UPDATE "LimiteSolicitud" SET "expiraAt"=CURRENT_TIMESTAMP-interval '1 second' WHERE clave=$1`,[globalLoginKey])
  if (realPostgres) {
    await queueConcurrencyChecks({db,base,secondaryBase,client,signIn,password,accounts:extraAccounts.slice(0,4),admin,family,post,createEvent})
    await db.query(`UPDATE "LimiteSolicitud" SET "expiraAt"=CURRENT_TIMESTAMP-interval '1 second' WHERE clave=$1`,[globalLoginKey])
  }
  if (browserTests) {
    await browserQueueChecks({db,base,accounts:extraAccounts.slice(4),password,admin,family,post,createEvent})
    await db.query(`UPDATE "LimiteSolicitud" SET "expiraAt"=CURRENT_TIMESTAMP-interval '1 second' WHERE clave=$1`,[globalLoginKey])
  }
  await incidentsChecks({db,client,signIn,password,accounts:receptionAccounts,admin,anonymous,family,post,createEvent,mails,secret:authSecret,base,browsers:production})
  await db.query(`UPDATE "LimiteSolicitud" SET "expiraAt"=CURRENT_TIMESTAMP-interval '1 second' WHERE clave=$1`,[globalLoginKey])
  await mailAdminChecks({db,client,signIn,password,accounts:receptionAccounts,admin,anonymous,family,post,createEvent,mails,setMailFailure:value=>{failConfirmation=value}})
  await db.query(`UPDATE "LimiteSolicitud" SET "expiraAt"=CURRENT_TIMESTAMP-interval '1 second' WHERE clave=$1`,[globalLoginKey])
  await teamPasswordChecks({db,client,signIn,password,admin,anonymous,f1,post,mails,secret:authSecret,production,setFailure:value=>{failAll=value},processRecovery:async()=>{const response=await anonymous("/api/interno/recuperaciones/procesar",{method:"POST",headers:{authorization:`Bearer ${authSecret}`}});assert.equal(response.status,200);const result=await response.json();assert.equal(typeof result.procesadas,"number");return result}})
  await db.query(`UPDATE "LimiteSolicitud" SET "expiraAt"=CURRENT_TIMESTAMP-interval '1 second' WHERE clave=$1`,[globalLoginKey])
  await teamChecks({ db, client, signIn, password, accounts: receptionAccounts, admin, anonymous, f1, post, createEvent })
  assert.deepEqual((await clinicalSnapshot()).rows, before.rows)
  assert.equal((await db.query('SELECT "medicionesComplementarias" FROM "Evaluacion" WHERE id=$1', ["legacy-evaluation"])).rows[0].medicionesComplementarias, null)
  console.log(realPostgres ? "OK recorrido integral con PostgreSQL real aislado y dos instancias. Sin correos reales." : "Pruebas completas con PostgreSQL y correo locales. No se usó Neon ni se enviaron mensajes reales.")
  }
  assert(!renderingFailure, "El servidor no debe registrar errores de prerender ni excepciones sin manejar")
} catch (error) { console.error(error); console.error(log.slice(-3000)); testFailed = true }
finally {
  if (child && !exited) { child.kill("SIGTERM"); await Promise.race([once(child, "exit"), pause(5000)]) }
  if (secondary && !secondaryExited) { secondary.kill("SIGTERM"); await Promise.race([once(secondary,"exit"),pause(5000)]) }
  if (calendlyLinkOnly) { calendlyFixtureServer.closeAllConnections(); await new Promise(resolve => calendlyFixtureServer.close(resolve)) }
  mailServer.closeAllConnections(); await new Promise(resolve => mailServer.close(resolve)); if (fixturePool) await fixturePool.end(); if (gate) await gate.close(); await socket?.stop(); await embeddedDb?.close()
}

// El cierre de la base WASM puede modificar exitCode: aplicar el resultado al final.
if (testFailed) process.exitCode = 1
