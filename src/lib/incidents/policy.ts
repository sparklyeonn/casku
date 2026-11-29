import { PRIVACY_VERSION } from "../privacy/policy.ts"
import { contactEmail, contactName, contactWarnings } from "../contact-review.ts"
export const INCIDENT_LABELS = {
  NOMBRE_PENDIENTE: "Nombre del apoderado por confirmar",
  CORREO_AUSENTE: "Sin correo de contacto",
  CORREO_REVISAR: "Posible error en el correo",
  POSIBLE_COINCIDENCIA: "Posible coincidencia entre fichas",
  DATOS_PENDIENTES: "Permiso de datos pendiente o retirado",
  CORREO_NO_HABILITADO: "Permiso de resultados no registrado en este contexto",
  SEGUIMIENTO_NO_HABILITADO: "Permiso de seguimiento no registrado en este contexto",
  BORRADOR: "Sin publicación en cuenta familiar",
  RETIRADO: "Resultado retirado",
  INDICADOR_PENDIENTE: "Indicador pendiente de confirmación clínica",
  CORREO_SUPRIMIDO: "Correo bloqueado por rebote o queja",
  ENTREGA_NO_COMPROBADA: "Estado de supresión no disponible",
  ENTREGA_REVISAR: "Entrega de correo por revisar",
} as const
export type IncidentCode = keyof typeof INCIDENT_LABELS
export const REASONS = { DATOS_CONTRASTADOS:"Datos contrastados con la familia", REVISION_RESPONSABLE:"Revisión por el equipo responsable", DERIVADO:"Derivado a la persona responsable", CAMBIO_VERIFICADO:"Cambio verificado en el registro de origen", FALSO_POSITIVO:"Coincidencia o advertencia revisada", RESPALDO_PENDIENTE:"Respaldo todavía pendiente" } as const
export type Entity = "INSCRIPCION" | "EVALUACION" | "CORREO"
export class IncidentError extends Error { status: number; constructor(message: string, status = 400) { super(message); this.status = status } }
export function eventId(value: unknown) {
  if (typeof value !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value)) throw new IncidentError("Selecciona un evento válido.")
  return value.toLowerCase()
}
export function filters(params: URLSearchParams) {
  const tipo = params.get("tipo") || "TODOS", estado = params.get("estado") || "PENDIENTES", page = params.get("pagina") || "1"
  if (!["TODOS","CONTACTO","PERMISOS","CLINICA","ENTREGA"].includes(tipo) || !["TODOS","PENDIENTES","EN_REVISION","CERRADO","NUEVA_INCIDENCIA"].includes(estado) || !/^[1-9]\d{0,4}$/.test(page)) throw new IncidentError("Revisa los filtros del panel.")
  return {eventoId:eventId(params.get("eventoId")),tipo,estado,pagina:Number(page)}
}
export function action(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new IncidentError("Revisa la acción.")
  const row = value as Record<string, unknown>
  if (typeof row.clave !== "string" || !/^[a-f0-9]{64}$/.test(row.clave) || typeof row.huella !== "string" || !/^[a-f0-9]{64}$/.test(row.huella) || !Number.isSafeInteger(row.revision) || Number(row.revision) < 0 || !["REVISAR","CERRAR","REABRIR"].includes(String(row.accion)) || typeof row.motivo !== "string" || !Object.hasOwn(REASONS,row.motivo)) throw new IncidentError("Actualiza la incidencia y selecciona acción y motivo.")
  if (row.accion === "CERRAR" && row.confirmado !== true) throw new IncidentError("Confirma el cierre de la revisión. El cierre no corrige los datos ni habilita correos.")
  return {id:eventId(row.id),eventoId:eventId(row.eventoId),clave:row.clave,huella:row.huella,revision:Number(row.revision),accion:String(row.accion),motivo:row.motivo}
}
export function contactCodes(nombre: string | null, correo: string | null): IncidentCode[] {
  const codes: IncidentCode[] = []
  if (!nombre || contactName(nombre).length < 3 || /^(apoderado presente sin nombre|sin nombre|no registrado)/i.test(contactName(nombre))) codes.push("NOMBRE_PENDIENTE")
  const address = contactEmail(correo)
  if (!address) codes.push("CORREO_AUSENTE")
  else if (address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || contactWarnings(address).length) codes.push("CORREO_REVISAR")
  return codes
}
export function clinicalCodes(estado: string | null, diagnostico: string, recomendacion: string): IncidentCode[] {
  const codes: IncidentCode[] = estado === "RETIRADO" ? ["RETIRADO"] : estado === null ? ["BORRADOR"] : []
  // Solo señales en los textos guardados: no calcula ni reclasifica mediciones históricas.
  if (/(l[ií]mite[^.;]*por confirmar|cvai[^.;]*pendiente)/i.test(diagnostico + ";" + recomendacion)) codes.push("INDICADOR_PENDIENTE")
  return codes
}
export function category(code: IncidentCode) { return ["BORRADOR","RETIRADO","INDICADOR_PENDIENTE"].includes(code) ? "CLINICA" : ["ENTREGA_REVISAR","CORREO_SUPRIMIDO","ENTREGA_NO_COMPROBADA"].includes(code) ? "ENTREGA" : ["DATOS_PENDIENTES","CORREO_NO_HABILITADO","SEGUIMIENTO_NO_HABILITADO"].includes(code) ? "PERMISOS" : "CONTACTO" }
export function management(state: string | undefined, reviewed: string | undefined, current: string, detected: boolean) { return state === "CERRADO" && detected && reviewed !== current ? "NUEVA_INCIDENCIA" : state || "PENDIENTE" }

export function permissionCurrent(permission:{datos:boolean;versionTexto:string;pacienteId:string;eventoId:string|null;apoderadoId:string|null}|null, patient:string, event:string, parent:string|null){
  return !!permission&&permission.datos&&permission.versionTexto===PRIVACY_VERSION&&permission.pacienteId===patient&&permission.eventoId===event&&permission.apoderadoId===parent
}
