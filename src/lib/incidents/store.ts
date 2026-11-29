import { recipientKey } from "../mail/webhook-policy.ts"
import { createHash } from "node:crypto"
import { Prisma, type PrismaClient } from "@prisma/client"
import { category, clinicalCodes, contactCodes, permissionCurrent, INCIDENT_LABELS, IncidentError, management, type IncidentCode, type Entity, type action, type filters } from "./policy.ts"
import { TEAM_SESSION_IDLE_MINUTES } from "../team-auth/policy.ts"
import type { Role } from "../roles.ts"
type Tx = Prisma.TransactionClient
export type IncidentActor = {id:string;role:Role;version:number;sessionId:string}
type Source = {entidad:Entity;id:string;titulo:string;nombre:string|null;correo:string|null;numero:number|null;href:string;codes:IncidentCode[];evidence:unknown}
const digest = (data: unknown) => createHash("sha256").update(JSON.stringify(data)).digest("hex")
function projection(eventoId:string, source:Source, codigo:IncidentCode, detected:boolean) {
  return {clave:digest([eventoId,source.entidad,source.id,codigo]),entidad:source.entidad,entidadId:source.id,codigo,tipo:category(codigo),descripcion:INCIDENT_LABELS[codigo],titulo:source.titulo,nombreApoderado:source.nombre,correo:source.correo,numero:source.numero,href:source.href,detectada:detected,huella:digest([source.evidence,codigo,detected])}
}
async function sources(tx:Tx, actor:IncidentActor, eventoId:string):Promise<Source[]> {
  const result:Source[]=[]
  if(actor.role!=="KINESIOLOGO") {
    const rows=await tx.inscripcion.findMany({where:{eventoId},take:5001,orderBy:{id:"asc"},select:{id:true,numero:true,revisionContacto:true,contactoNombre:true,contactoCorreo:true,apoderado:{select:{id:true,nombre:true,correo:true,revisionDatos:true}},paciente:{select:{id:true,nombre:true,nombreNormalizado:true,fechaNacimiento:true,revisionDatos:true}},autorizacion:{select:{versionTexto:true,pacienteId:true,eventoId:true,apoderadoId:true,revision:true,datos:true,correoResultados:true,seguimiento:true}},cancelacion:{select:{id:true}}}})
    if(rows.length>5000)throw new IncidentError("El evento requiere una revisión por bloques. No se muestran totales parciales.",503)
    const groups=new Map<string,Set<string>>()
    for(const row of rows.filter(row=>!row.cancelacion)){const key=JSON.stringify([row.paciente.nombre.normalize("NFC").trim().replace(/\s+/g," ").toLocaleLowerCase("es-CL"),row.paciente.fechaNacimiento.toISOString()]);const ids=groups.get(key)||new Set<string>();ids.add(row.paciente.id);groups.set(key,ids)}
    for(const row of rows){
      const nombre=row.apoderado?.nombre??row.contactoNombre,correo=row.apoderado?.correo??row.contactoCorreo,codes:IncidentCode[]=row.cancelacion?[]:contactCodes(nombre,correo)
      const key=JSON.stringify([row.paciente.nombre.normalize("NFC").trim().replace(/\s+/g," ").toLocaleLowerCase("es-CL"),row.paciente.fechaNacimiento.toISOString()]),coincidencias=groups.get(key)?.size||0
      const validPermission=permissionCurrent(row.autorizacion,row.paciente.id,eventoId,row.apoderado?.id??null)
      if(!row.cancelacion){if(coincidencias>1)codes.push("POSIBLE_COINCIDENCIA");if(!validPermission)codes.push("DATOS_PENDIENTES");if(!validPermission||!row.autorizacion?.correoResultados)codes.push("CORREO_NO_HABILITADO");if(!validPermission||!row.autorizacion?.seguimiento)codes.push("SEGUIMIENTO_NO_HABILITADO")}
      result.push({entidad:"INSCRIPCION",id:row.id,titulo:row.paciente.nombre,nombre,correo,numero:row.numero,href:`/datos-familias?evento=${eventoId}&numero=${row.numero}`,codes,evidence:{row,coincidencias}})
    }
  } else {
    const rows=await tx.evaluacion.findMany({where:{autorId:actor.id,OR:[{eventoId},{eventoId:null,fila:{is:{eventoId}}}]},take:5001,orderBy:{id:"asc"},select:{id:true,revision:true,correoPadre:true,diagnostico:true,recomendacion:true,paciente:{select:{id:true,nombre:true,apoderadoId:true,revisionDatos:true}},autorizacion:{select:{versionTexto:true,pacienteId:true,eventoId:true,apoderadoId:true,revision:true,datos:true,correoResultados:true,seguimiento:true,cambios:{orderBy:{revision:"desc"},take:1,select:{declarante:true}}}},publicacion:{select:{estado:true,versionActual:true}},fila:{select:{inscripcion:{select:{numero:true,contactoNombre:true,contactoCorreo:true,revisionContacto:true,apoderado:{select:{id:true,nombre:true,correo:true,revisionDatos:true}}}}}}}})
    if(rows.length>5000)throw new IncidentError("El evento requiere una revisión por bloques. No se muestran totales parciales.",503)
    for(const row of rows){const reg=row.fila?.inscripcion,nombre=reg?.apoderado?.nombre??reg?.contactoNombre??row.autorizacion?.cambios[0]?.declarante??null,correo=reg?.apoderado?.correo??reg?.contactoCorreo??row.correoPadre,codes=contactCodes(nombre,correo)
      codes.push(...clinicalCodes(row.publicacion?.estado??null,row.diagnostico,row.recomendacion))
      const validPermission=permissionCurrent(row.autorizacion,row.paciente.id,eventoId,row.paciente.apoderadoId)
      if(!validPermission)codes.push("DATOS_PENDIENTES")
      if(!validPermission||!row.autorizacion?.correoResultados)codes.push("CORREO_NO_HABILITADO")
      if(!validPermission||!row.autorizacion?.seguimiento)codes.push("SEGUIMIENTO_NO_HABILITADO")
      result.push({entidad:"EVALUACION",id:row.id,titulo:row.paciente.nombre,nombre,correo,numero:reg?.numero??null,href:`/kinesiologia/resultados/${encodeURIComponent(row.id)}`,codes,evidence:row})
    }
  }
  if(actor.role==="ADMIN") {
    const rows=await tx.$queryRaw<Array<{tipo:string;id:string;numero:number|null;estado:string;entrega:string;huella:string;suprimido:boolean}>>`SELECT tipo,id,numero,estado,entrega,huella,suprimido FROM "VistaCorreoAdministracion" WHERE "eventoId"=${eventoId}::uuid ORDER BY tipo,id LIMIT 5001`
    if(rows.length>5000)throw new IncidentError("El evento requiere una revisión de correos por bloques. No se muestran totales parciales.",503)
    for(const row of rows)result.push({entidad:"CORREO",id:`${row.tipo}:${row.id}`,titulo:"Mensaje de "+(row.tipo==="CONFIRMACION"?"confirmación":"resultados"),nombre:null,correo:null,numero:row.numero,href:"/administracion/correos",codes:row.suprimido||["REBOTE","REBOTE_TEMPORAL","QUEJA"].includes(row.entrega)||["FALLIDO","RECHAZADO","REINTENTABLE","AGOTADO","REVISION"].includes(row.estado)?["ENTREGA_REVISAR"]:[],evidence:row})
  }
  const contacts=result.filter(row=>row.correo),secret=process.env.CASKU_MAIL_SUPPRESSION_SECRET
  if(contacts.length){
    if(!secret||secret.length<32){for(const row of contacts){row.codes.push("ENTREGA_NO_COMPROBADA");row.evidence={source:row.evidence,supresion:"NO_COMPROBADA"}}}
    else {const keys=contacts.map(row=>recipientKey(row.correo!,secret)),suppressed=await tx.supresionCorreo.findMany({where:{clave:{in:keys}},select:{clave:true,motivo:true}}),byKey=new Map(suppressed.map(row=>[row.clave,row.motivo]))
      for(const row of contacts){const state=byKey.get(recipientKey(row.correo!,secret))??null;if(state)row.codes.push("CORREO_SUPRIMIDO");row.evidence={source:row.evidence,supresion:state}}
    }
  }
  return result
}
async function snapshot(tx:Tx,actor:IncidentActor,eventoId:string){
  const evento=await tx.evento.findUnique({where:{id:eventoId},select:{id:true,nombre:true}})
  if(!evento)throw new IncidentError("El evento no está disponible.",404)
  const source=await sources(tx,actor,eventoId),visible=new Map(source.map(row=>[`${row.entidad}:${row.id}`,row]))
  const reviews=await tx.gestionIncidencia.findMany({where:{eventoId}})
  const reviewByKey=new Map(reviews.map(row=>[row.clave,row]))
  const items=new Map<string,ReturnType<typeof projection>>()
  for(const row of source)for(const code of row.codes){const view=projection(eventoId,row,code,true);items.set(view.clave,view)}
  for(const review of reviews){const row=visible.get(`${review.entidad}:${review.entidadId}`);if(!row||!Object.hasOwn(INCIDENT_LABELS,review.codigo))continue;const code=review.codigo as IncidentCode;const view=projection(eventoId,row,code,row.codes.includes(code));if(view.clave===review.clave)items.set(view.clave,view)}
  return {evento,incidencias:[...items.values()].map(item=>{const review=reviewByKey.get(item.clave);return {...item,revision:review?.revision??0,seguimiento:management(review?.estado,review?.huella,item.huella,item.detectada),responsable:review?.responsableNombre??null,actualizada:review?.updatedAt.toISOString()??null}}).sort((a,b)=>a.entidad.localeCompare(b.entidad)||(a.numero??Number.MAX_SAFE_INTEGER)-(b.numero??Number.MAX_SAFE_INTEGER)||a.titulo.localeCompare(b.titulo,"es")||a.codigo.localeCompare(b.codigo)||a.clave.localeCompare(b.clave))}
}
async function audit(tx:Tx,actor:IncidentActor,accion:string,reference:string){await tx.accesoPrivado.create({data:{actorId:actor.id,perfilActor:actor.role,accion,recurso:"INCIDENCIAS",recursoId:reference}})}
export async function listIncidents(db:PrismaClient,actor:IncidentActor,input:ReturnType<typeof filters>){return db.$transaction(async tx=>{
  if(input.tipo==="CLINICA"&&actor.role!=="KINESIOLOGO")throw new IncidentError("Tu perfil no puede consultar incidencias clínicas.",403)
  const all=await snapshot(tx,actor,input.eventoId)
  const rows=all.incidencias.filter(row=>(input.tipo==="TODOS"||row.tipo===input.tipo)&&(input.estado==="TODOS"||(input.estado==="PENDIENTES"?row.seguimiento!=="CERRADO":row.seguimiento===input.estado)))
  await audit(tx,actor,"CONSULTAR_LISTA",input.eventoId)
  const sinEvento=actor.role==="RECEPCION"?null:await tx.evaluacion.count({where:{eventoId:null,filaId:null,...(actor.role==="KINESIOLOGO"?{autorId:actor.id}:{})}})
  return {sinEvento,evento:all.evento,perfil:actor.role,total:rows.length,pagina:input.pagina,hayMas:input.pagina*20<rows.length,incidencias:rows.slice((input.pagina-1)*20,input.pagina*20),resumen:{detectadas:all.incidencias.filter(row=>row.detectada).length,pendientes:all.incidencias.filter(row=>row.seguimiento!=="CERRADO").length,enRevision:all.incidencias.filter(row=>row.seguimiento==="EN_REVISION").length,cerradas:all.incidencias.filter(row=>row.seguimiento==="CERRADO").length},consultadoAt:new Date().toISOString()}
},{isolationLevel:"RepeatableRead",timeout:20000})}
export type IncidentList=Awaited<ReturnType<typeof listIncidents>>
async function validActor(tx:Tx,actor:IncidentActor){
  await tx.$queryRaw`SELECT id FROM "CuentaEquipo" WHERE id=${actor.id} FOR UPDATE`
  const account=await tx.cuentaEquipo.findUnique({where:{id:actor.id}})
  const sessions=await tx.$queryRaw<Array<{id:string}>>`SELECT id FROM "SesionEquipo" WHERE id=${actor.sessionId}::uuid AND "cuentaId"=${actor.id} AND version=${actor.version} AND "revocadaAt" IS NULL AND "expiraAt">CURRENT_TIMESTAMP AND "actividadAt">CURRENT_TIMESTAMP-${TEAM_SESSION_IDLE_MINUTES}*interval '1 minute'`
  if(!account?.active||account.role!==actor.role||account.mustChangePassword||account.version!==actor.version||!sessions.length)throw new IncidentError("Tu acceso cambió. Inicia sesión nuevamente.",403)
  return account
}
export async function incidentHistory(db:PrismaClient,actor:IncidentActor,eventoId:string,clave:string,pagina=1){
  if(!/^[a-f0-9]{64}$/.test(clave)||!Number.isSafeInteger(pagina)||pagina<1||pagina>99999)throw new IncidentError("Referencia o página inválida.")
  return db.$transaction(async tx=>{
    const current=(await snapshot(tx,actor,eventoId)).incidencias.find(row=>row.clave===clave)
    if(!current)throw new IncidentError("La incidencia no está disponible.",404)
    const history=await tx.cambioIncidencia.findMany({where:{clave},orderBy:{revision:"desc"},skip:(pagina-1)*20,take:21,select:{id:true,actorNombre:true,perfilActor:true,accion:true,motivo:true,anterior:true,nueva:true,revision:true,createdAt:true}})
    await audit(tx,actor,"CONSULTAR_HISTORIAL",clave)
    return {historial:history.slice(0,20),pagina,hayMas:history.length>20}
  },{isolationLevel:"RepeatableRead",timeout:20000})
}
export async function reviewIncident(db:PrismaClient,actor:IncidentActor,input:ReturnType<typeof action>){return db.$transaction(async tx=>{
  const account=await validActor(tx,actor)
  const current=(await snapshot(tx,actor,input.eventoId)).incidencias.find(row=>row.clave===input.clave)
  if(!current)throw new IncidentError("La incidencia no está disponible.",404)
  const previous=await tx.cambioIncidencia.findUnique({where:{id:input.id}})
  if(previous){if(previous.clave!==input.clave||previous.actorId!==actor.id||previous.accion!==input.accion||previous.motivo!==input.motivo||previous.huella!==input.huella||previous.revision!==input.revision+1)throw new IncidentError("Esta operación ya se utilizó con otros datos.",409);return {repetida:true}}
  await tx.gestionIncidencia.createMany({data:[{clave:current.clave,eventoId:input.eventoId,entidad:current.entidad,entidadId:current.entidadId,codigo:current.codigo,huella:current.huella}],skipDuplicates:true})
  await tx.$queryRaw`SELECT clave FROM "GestionIncidencia" WHERE clave=${input.clave} FOR UPDATE`
  const row=await tx.gestionIncidencia.findUniqueOrThrow({where:{clave:input.clave}})
  // Un origen cambiado se detecta también entre el listado y esta acción.
  const latest=(await snapshot(tx,actor,input.eventoId)).incidencias.find(item=>item.clave===input.clave)
  if(!latest||row.revision!==input.revision||latest.huella!==input.huella)throw new IncidentError("La incidencia cambió. Actualiza antes de continuar.",409)
  if(input.accion==="REABRIR"&&!["CERRADO","NUEVA_INCIDENCIA"].includes(latest.seguimiento))throw new IncidentError("La revisión todavía no está cerrada.",409)
  if(input.accion==="CERRAR"&&latest.seguimiento==="CERRADO")throw new IncidentError("La revisión ya está cerrada.",409)
  const next=input.accion==="CERRAR"?"CERRADO":"EN_REVISION"
  await tx.gestionIncidencia.update({where:{clave:input.clave},data:{estado:next,revision:{increment:1},huella:latest.huella,responsableId:actor.id,responsableNombre:account.name}})
  await tx.cambioIncidencia.create({data:{id:input.id,clave:input.clave,revision:row.revision+1,actorId:actor.id,actorNombre:account.name,perfilActor:actor.role,accion:input.accion,motivo:input.motivo,huella:input.huella,anterior:latest.seguimiento,nueva:next}})
  await audit(tx,actor,"REVISAR_INCIDENCIA",input.clave)
  return {repetida:false}
},{timeout:30000})}
