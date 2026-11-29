import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { mkdir } from "node:fs/promises"
import { chromium, webkit, devices, expect as pwExpect } from "@playwright/test"
import { hashPassword } from "../src/lib/passwords.mjs"
import { teamNavigate } from "./team-navigation.mjs"
const expect=pwExpect.configure({timeout:30000})
export async function browserIncidentChecks({db,base,password,accounts,eventId}){
 const admin={id:randomUUID(),email:`quality-admin-${randomUUID()}@example.test`,role:"ADMIN"}
 await db.query('INSERT INTO "CuentaEquipo" (id,email,name,role,"passwordHash",active,"mustChangePassword",version,"updatedAt") VALUES ($1,$2,\'Revisión operativa ficticia\',\'ADMIN\',$3,true,false,1,CURRENT_TIMESTAMP)',[admin.id,admin.email,await hashPassword(password)])
 const profiles=[
  {name:"desktop-chromium-admin",engine:chromium,account:admin,options:{viewport:{width:1440,height:1000}}},
  {name:"android-chromium-recepcion",engine:chromium,account:accounts[0],options:devices["Pixel 7"]},
  {name:"ipad-webkit-kinesiologia",engine:webkit,account:accounts[2],options:devices["iPad (gen 7)"]},
  {name:"desktop-webkit-admin",engine:webkit,account:admin,options:{viewport:{width:1440,height:1000}}},
  {name:"small-dark-chromium-kinesiologia",engine:chromium,account:accounts[2],options:{viewport:{width:320,height:740},colorScheme:"dark"}},
 ]
 await mkdir("test-results/incidents",{recursive:true})
 for(const profile of profiles){const browser=await profile.engine.launch({headless:true}),context=await browser.newContext({...profile.options,baseURL:base}),page=await context.newPage(),errors=[]
  page.on("pageerror",error=>errors.push(error.message))
  context.on("request",request=>{if(!["localhost","127.0.0.1"].includes(new URL(request.url()).hostname))errors.push("Recurso externo inesperado")})
  try{
   await page.goto("/login");await page.getByLabel("Correo",{exact:true}).fill(profile.account.email);await page.getByLabel("Contraseña",{exact:true}).fill(password);await page.getByRole("button",{name:"Ingresar",exact:true}).click()
   await expect(page).not.toHaveURL(/\/login/)
   await teamNavigate(page,"Incidencias y calidad de datos")
   await expect(page.getByRole("heading",{name:"Incidencias y calidad de datos",exact:true})).toBeVisible()
   await page.getByLabel("Evento",{exact:true}).selectOption(eventId)
   await expect(page.getByRole("region",{name:"Resumen de incidencias",exact:true})).toBeVisible()
   const clinical=profile.account.role==="KINESIOLOGO"
   await page.getByLabel("Tipo de incidencia",{exact:true}).selectOption(clinical?"CLINICA":"CONTACTO")
   const list=page.getByRole("region",{name:"Listado de incidencias",exact:true})
   await expect(list.locator("article").first()).toBeVisible()
   const card=list.locator("article").first()
   await card.getByLabel("Motivo",{exact:true}).selectOption("REVISION_RESPONSABLE")
   const saved=page.waitForResponse(response=>new URL(response.url()).pathname==="/api/incidencias"&&response.request().method()==="POST")
   await card.getByRole("button",{name:"Guardar revisión",exact:true}).click();assert.equal((await saved).status(),200)
   await expect(page.getByRole("status").filter({hasText:"Revisión registrada."})).toContainText("No se modificaron datos, permisos ni correos")
   await expect(list.locator("article").first()).toBeVisible()
   await list.locator("article").first().getByRole("button",{name:"Ver historial de revisión",exact:true}).click()
   await expect(list.getByRole("region",{name:"Historial de revisión",exact:true})).toBeVisible()
   if(clinical){await expect(page.getByRole("main")).toContainText("Solo se muestran tus propias evaluaciones");await expect(page.getByRole("main")).not.toContainText("Bebé clínico privado 2")}
   else {assert.equal(await page.getByLabel("Tipo de incidencia",{exact:true}).locator('option[value="CLINICA"]').count(),0);await expect(page.getByRole("main")).not.toContainText("Bebé clínico privado")}
   await expect(page.getByRole("main")).not.toContainText("DIAGNOSTICO_PRIVADO")
   assert.equal(await page.getByRole("main").getByRole("button",{name:/enviar|programar|fusionar/i}).count(),0)
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),"Sin desbordamiento horizontal")
   assert.deepEqual(errors,[])
   await page.screenshot({path:`test-results/incidents/${profile.name}.png`,fullPage:true})
   console.log(`OK incidencias ${profile.name}: permisos visibles, revisión manual, historial, sin acciones de envío ni desbordamiento.`)
  }catch(error){await page.screenshot({path:`test-results/incidents/${profile.name}-error.png`,fullPage:true}).catch(()=>{});throw error}
  finally{await context.close();await browser.close()}
 }
 // El administrador visual es un fixture aislado: no debe alterar la prueba del último administrador.
 await db.query('UPDATE "CuentaEquipo" SET active=false,version=version+1,"updatedAt"=CURRENT_TIMESTAMP WHERE id=$1',[admin.id])
 await db.query('UPDATE "SesionEquipo" SET "revocadaAt"=CURRENT_TIMESTAMP WHERE "cuentaId"=$1 AND "revocadaAt" IS NULL',[admin.id])
}
