import assert from "node:assert/strict"
import { randomUUID, createHmac } from "node:crypto"
import { browserIncidentChecks } from "./browser-incidents.mjs"
export async function incidentsChecks({db,client,signIn,password,accounts,admin,anonymous,family,post,createEvent,mails,secret,base,browsers=false}){
 const reception=client(),otherReception=client(),kine=client(),otherKine=client()
 for(const [who,account]of[[reception,accounts[0]],[otherReception,accounts[1]],[kine,accounts[2]],[otherKine,accounts[3]]])await signIn(who,"equipo",{email:account.email,password})
 const event=await createEvent(admin,"Calidad de datos ficticia",100,false),otherEvent=await createEvent(admin,"Calidad aislada ficticia",20,false),path="/api/incidencias"
 const parent=await family("incident-family@example.test"),emails=mails.length
 const page=(eventId=event.id,extra={})=>path+"?"+new URLSearchParams({eventoId:eventId,estado:"TODOS",...extra})
 async function json(who,url,options,status=200){const response=await who(url,options),value=await response.json();assert.equal(response.status,status,JSON.stringify(value));if(status===200)assert(response.headers.get("cache-control").includes("no-store"));return value}
 const rows=[]
 for(let n=1;n<=8;n++){
  const id=randomUUID(),patient=randomUUID(),name=n===4||n===5?"Bebé coincidencia ficticia":`Bebé operativo ${n}`
  await db.query(`INSERT INTO "Paciente" (id,nombre,"fechaNacimiento") VALUES ($1,$2,'2026-01-01')`,[patient,name])
  await db.query(`INSERT INTO "Inscripcion" (id,"solicitudHash","eventoId","pacienteId",numero,"qrToken","contactoNombre","contactoCorreo",origen,"registradoPorId") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'PRESENCIAL',$9)`,[id,randomUUID(),event.id,patient,n,randomUUID(),n===1?"Apoderado presente sin nombre registrado":"Apoderado operativo ficticio",n===1?"aaaa@hotmal.cl":n===2?null:n===3?"bloqueado@example.test":"familia-compartida@example.test",accounts[0].id])
  rows.push({id,patient})
 }
 await db.query(`UPDATE "Evento" SET inscritos=8,"ultimoNumero"=8 WHERE id=$1`,[event.id])
 const recipient=createHmac("sha256",secret).update("mail:bloqueado@example.test").digest("hex")
 await db.query(`INSERT INTO "SupresionCorreo" (clave,motivo) VALUES ($1,'REBOTE')`,[recipient])
 const mailId=randomUUID();await db.query(`INSERT INTO "CorreoInscripcion" (id,"inscripcionId",estado,"updatedAt") VALUES ($1,$2,'FALLIDO',CURRENT_TIMESTAMP)`,[mailId,rows[0].id])
 const clinical=[]
 for(const [n,owner,ev]of[[1,accounts[2],event],[2,accounts[3],event],[3,accounts[2],otherEvent]]){
  const patient=randomUUID(),id=randomUUID(),guardian=randomUUID()
  await db.query(`INSERT INTO "Paciente" (id,nombre,"fechaNacimiento") VALUES ($1,$2,'2026-01-01')`,[patient,`Bebé clínico privado ${n}`])
  await db.query(`INSERT INTO "AutorizacionPrivacidad" (id,ambito,"pacienteId","eventoId",datos,"versionTexto","updatedAt") VALUES ($1,$2,$3,$4,true,'2026-11-11.1',CURRENT_TIMESTAMP)`,[guardian,`evaluacion:${id}`,patient,ev.id])
  await db.query(`INSERT INTO "Evaluacion" (id,"eventoId",origen,"pacienteId","autorId","autorizacionId","correoPadre",anteroposterior,biparietal,"diagonalIzq","diagonalDer","indiceCraneal","indiceAsimetria",diagnostico,recomendacion,kinesiologa) VALUES ($1,$2,'DIRECTA_SIN_INSCRIPCION',$3,$4,$5,'clinico@example.test',140,120,135,138,85.7,3,'DIAGNOSTICO_PRIVADO: CVA límite decimal por confirmar','RECOMENDACION_PRIVADA','Profesional ficticia')`,[id,ev.id,patient,owner.id,guardian])
  clinical.push({id,patient})
 }
 const tables=["Paciente","Evaluacion","Inscripcion","Evento","AutorizacionPrivacidad","CambioPrivacidad","SupresionCorreo","EnvioTransaccional","OrdenCorreo","CorreoInscripcion","ResultadoPublicado","CorreoResultado","ResultadoContacto"]
 async function snapshot(){const value={};for(const table of tables)value[table]=(await db.query(`SELECT to_jsonb(t) data FROM "${table}" t ORDER BY to_jsonb(t)::text`)).rows;return value}
 let before=await snapshot()
 for(const who of [anonymous,parent.request])for(const url of ["/api/incidencias/eventos",page()])await json(who,url,undefined,401)
 await json(anonymous,path,post({}),401)
 for(const who of [admin,reception,kine]){await json(who,"/api/incidencias/eventos");await json(who,page("no-es-evento"),undefined,400);await json(who,page(randomUUID()),undefined,404)}
 await json(admin,page(event.id,{tipo:"CLINICA"}),undefined,403)
 async function collect(who){const items=[];let first;for(let p=1;;p++){const data=await json(who,page(event.id,{pagina:String(p)}));first??=data;items.push(...data.incidencias);if(!data.hayMas)break}assert.equal(new Set(items.map(row=>row.clave)).size,items.length);assert.equal(first.total,items.length);return {items,first}}
 const operational=await collect(admin),front=await collect(reception),own=await collect(kine),other=await collect(otherKine)
 assert(operational.first.hayMas,"Paginación real de incidencias")
 assert.equal(operational.items.filter(row=>row.codigo==="POSIBLE_COINCIDENCIA").length,2,"Compartir correo con bebés distintos no se marca como duplicado")
 for(const view of [operational,front]){assert(view.items.every(row=>row.entidad!=="EVALUACION"));assert(!JSON.stringify(view).includes("DIAGNOSTICO_PRIVADO"));assert(!JSON.stringify(view).includes("Bebé clínico privado"))}
 assert(operational.items.some(row=>row.entidad==="CORREO"));assert(front.items.every(row=>row.entidad!=="CORREO"));assert(front.items.some(row=>row.codigo==="CORREO_SUPRIMIDO"));assert.equal(front.first.sinEvento,null)
 assert(own.items.every(row=>row.entidadId===clinical[0].id));assert(other.items.every(row=>row.entidadId===clinical[1].id));assert(own.items.some(row=>row.codigo==="BORRADOR"));assert(own.items.some(row=>row.codigo==="INDICADOR_PENDIENTE"));assert(!JSON.stringify(own).includes("DIAGNOSTICO_PRIVADO"));assert(!JSON.stringify(own).includes("RECOMENDACION_PRIVADA"))
 assert.equal((await db.query('SELECT count(*)::int n FROM "GestionIncidencia"')).rows[0].n,0,"Consultar no crea revisiones")
 assert.deepEqual(await snapshot(),before,"Lecturas no modifican fichas ni permisos ni envíos")
 const target=operational.items.find(row=>row.codigo==="CORREO_REVISAR"),privateCase=own.items.find(row=>row.codigo==="INDICADOR_PENDIENTE")
 const body=(row,accion="REVISAR",extra={})=>({id:randomUUID(),eventoId:event.id,clave:row.clave,huella:row.huella,revision:row.revision,accion,motivo:"REVISION_RESPONSABLE",...extra})
 const historic=(row)=>page(event.id,{clave:row.clave})
 for(const who of [admin,reception,otherKine]){await json(who,historic(privateCase),undefined,404);await json(who,path,post(body(privateCase)),404)}
 await json(kine,historic(target),undefined,404)
 await json(reception,path,{...post(body(target)),headers:{...post({}).headers,origin:"https://ajeno.test"}},403)
 await json(reception,path,post(body(target,"CERRAR")),400)
 await json(reception,path,{...post({}),body:"{"},400)
 await json(reception,path,{...post({}),body:"x".repeat(5000)},413)
 const review=body(target);await json(reception,path,post(review));await json(reception,path,post(review))
 assert.equal((await db.query(`SELECT count(*)::int n FROM "CambioIncidencia" WHERE clave=$1`,[target.clave])).rows[0].n,1)
 await json(reception,path,post({...review,motivo:"DERIVADO"}),409)
 await json(otherReception,path,post(body(target)),409)
 let current=(await collect(reception)).items.find(row=>row.clave===target.clave);assert.equal(current.seguimiento,"EN_REVISION");assert(current.responsable)
 await json(reception,path,post(body(current,"CERRAR",{confirmado:true})))
 current=(await collect(admin)).items.find(row=>row.clave===target.clave);assert.equal(current.seguimiento,"CERRADO");assert.equal(current.detectada,true,"Cerrar no corrige el correo")
 assert.deepEqual(await snapshot(),before,"Revisar y cerrar solo escriben metadatos separados")
 const firstHistory=await json(reception,historic(target));assert.equal(firstHistory.historial.length,2);assert(firstHistory.historial.every(row=>row.actorNombre&&row.perfilActor==="RECEPCION"));assert(!JSON.stringify(firstHistory).includes("aaaa@hotmal.cl"))
 await assert.rejects(db.query(`UPDATE "CambioIncidencia" SET motivo='DERIVADO' WHERE clave=$1`,[target.clave]));await assert.rejects(db.query(`DELETE FROM "CambioIncidencia" WHERE clave=$1`,[target.clave]))
 // Simula una corrección explícita externa al panel; la lectura no asigna ni borra historia.
 await db.query(`UPDATE "Inscripcion" SET "contactoCorreo"='familia@gmial.com',"revisionContacto"="revisionContacto"+1 WHERE id=$1`,[target.entidadId])
 current=(await collect(reception)).items.find(row=>row.clave===target.clave);assert.equal(current.seguimiento,"NUEVA_INCIDENCIA");await json(reception,path,post(body({...current,huella:target.huella})),409)
 await json(reception,path,post(body(current,"REABRIR")))
 await db.query(`UPDATE "Inscripcion" SET "contactoCorreo"='familia@example.test',"revisionContacto"="revisionContacto"+1 WHERE id=$1`,[target.entidadId])
 current=(await collect(reception)).items.find(row=>row.clave===target.clave);assert.equal(current.detectada,false);assert.equal((await json(reception,historic(target))).historial.length,3)
 const managementBefore=(await db.query('SELECT * FROM "GestionIncidencia" WHERE clave=$1',[target.clave])).rows
 before=await snapshot();const beforeReviews=(await db.query('SELECT count(*)::int n FROM "CambioIncidencia"')).rows[0].n
 await db.exec(`CREATE FUNCTION fail_incident_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.recurso='INCIDENCIAS' AND NEW.accion='REVISAR_INCIDENCIA' THEN RAISE EXCEPTION 'audit unavailable'; END IF; RETURN NEW; END $$;CREATE TRIGGER incident_audit_failure BEFORE INSERT ON "AccesoPrivado" FOR EACH ROW EXECUTE FUNCTION fail_incident_audit();`)
 await json(reception,path,post(body(current,"CERRAR",{confirmado:true})),503)
 await db.exec('DROP TRIGGER incident_audit_failure ON "AccesoPrivado";DROP FUNCTION fail_incident_audit();')
 assert.equal((await db.query('SELECT count(*)::int n FROM "CambioIncidencia"')).rows[0].n,beforeReviews)
 assert.deepEqual(await snapshot(),before)
 assert.deepEqual((await db.query('SELECT * FROM "GestionIncidencia" WHERE clave=$1',[target.clave])).rows,managementBefore)
 // Dos responsables distintos compiten por la misma revisión: solo uno gana.
 current=(await collect(admin)).items.find(row=>row.codigo==="CORREO_AUSENTE")
 const races=await Promise.all([reception(path,post(body(current))),otherReception(path,post(body(current)))])
 assert.deepEqual(races.map(row=>row.status).sort(),[200,409])
 await json(kine,path,post(body(privateCase)))
 assert.equal((await collect(otherKine)).items.some(row=>row.clave===privateCase.clave),false)
 const beforeBrowser=await snapshot()
 if(browsers)await browserIncidentChecks({db,base,password,accounts,eventId:event.id})
 assert.deepEqual(await snapshot(),beforeBrowser,"La interfaz solo registra revisiones; no cambia fichas, evaluaciones, permisos ni envíos")
 assert.equal(mails.length,emails,"No se programan ni envían correos desde el panel")
 console.log("OK incidencias: permisos por perfil y autoría, evento, paginación, coincidencias sin fusiones, originales intactos, sin recálculo ni envíos, revisión idempotente, concurrencia, historial inmutable y rollback auditado.")
}
