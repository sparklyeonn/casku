import { contactName, contactReviewProblem } from "@/lib/contact-review"
import { parseEvaluationEvent, EvaluationContextError } from "@/lib/evaluation-context"
import { complementaryData } from "@/lib/measurement-storage"
import { randomUUID } from "node:crypto"
import { parsePrivacy, paperDeclaration, PrivacyInputError } from "@/lib/privacy/policy"
import { recordConsent, PrivacyConflict, trace } from "@/lib/privacy/store"
import { NextResponse } from "next/server"
import { Prisma } from "@prisma/client"
import { getTeamUser } from "@/lib/access"
import { canEvaluate } from "@/lib/roles"
import { parseEvaluation, parseMeasurements, InvalidEvaluation } from "@/lib/evaluation-input"
import { parseEventId } from "@/lib/events/input"
import { clinicalFailure, clinicalResponse } from "@/lib/kinesiology/http"
import { saveAssignedEvaluation } from "@/lib/kinesiology/store"
import { prisma } from "@/lib/prisma"

class PatientConflict extends Error {}
export async function POST(req: Request) {
  const user = await getTeamUser()
  if (!user) return NextResponse.json({ error: "Inicia sesión para continuar." }, { status: 401 })
  if (!canEvaluate(user.role)) return NextResponse.json({ error: "Tu perfil no puede registrar evaluaciones." }, { status: 403 })
  if (req.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return NextResponse.json({ error: "Envía los datos en formato JSON." }, { status: 400 })
  let input: unknown
  try { input = await req.json() } catch { return NextResponse.json({ error: "El formulario no es válido." }, { status: 400 }) }
  try {
    if (input && typeof input === "object" && Object.hasOwn(input, "atencionId")) {
      const body = input as Record<string, unknown>
      try {
        const saved = await saveAssignedEvaluation(user, parseEventId(body.atencionId), parseEventId(body.reservaId), parseMeasurements(body))
        return clinicalResponse({ ok: true, evaluacionId: saved.evaluacionId, correo: "no_enviado", mensaje: "Evaluación guardada y atención finalizada." }, saved.nueva ? 201 : 200)
      } catch (error) { return clinicalFailure(error) }
    }
    const data = parseEvaluation(input)
    const body = input as Record<string, unknown>
    const eventoId = parseEvaluationEvent(body.eventoId)
    const privacy = parsePrivacy(body.privacidad)
    const presencial = body.autorizacionPresencial !== undefined
    if (presencial && body.autorizacionPresencial !== true) throw new PrivacyInputError("El apoderado debe marcar la autorización antes de guardar.")
    const declaration = presencial ? null : paperDeclaration(body.declaracion)
    if (privacy.correoResultados || privacy.seguimiento) throw new PrivacyInputError("El correo clínico requiere autorización desde una cuenta familiar verificada.")
    const nombreApoderado = typeof body.nombreApoderado === "string" ? contactName(body.nombreApoderado) : ""
    const problem = contactReviewProblem(body.confirmacionContacto, nombreApoderado, data.correo)
    if (problem) throw new InvalidEvaluation(problem)
    if (declaration && contactName(declaration.declarante) !== nombreApoderado) throw new PrivacyInputError("La autorización documentada debe corresponder al apoderado confirmado.")
    const evaluacion = await prisma.$transaction(async tx => {
      const events = await tx.$queryRaw<Array<{id:string}>>`SELECT id FROM "Evento" WHERE id=${eventoId}::uuid FOR SHARE`
      if (!events.length) throw new EvaluationContextError("El evento ya no está disponible. Selecciona otro evento antes de guardar.")
      const matches = await tx.paciente.findMany({ where: { rut: { in: data.rutVariants } }, take: 2 })
      if (matches.length > 1) throw new PatientConflict()
      let paciente = matches[0]
      if (paciente && (paciente.apoderadoId || await tx.inscripcion.count({ where: { pacienteId: paciente.id } }))) throw new PatientConflict("Este bebé tiene una inscripción. Abre su atención desde la fila de kinesiología.")
      if (paciente && (paciente.nombre.trim().toLocaleLowerCase() !== data.nombre.toLocaleLowerCase() || paciente.fechaNacimiento.toISOString().slice(0, 10) !== data.fecha.toISOString().slice(0, 10))) throw new PatientConflict()
      if (!paciente) paciente = await tx.paciente.create({ data: { rut: data.rut, nombre: data.nombre, fechaNacimiento: data.fecha } })
      const id = randomUUID()
      const consent = declaration ?? { declarante: nombreApoderado, canal: "CASILLA_PRESENCIAL" as const }
      const authorization = await recordConsent(tx, { pacienteId: paciente.id, eventoId, apoderadoId: null, ambito: `evaluacion:${id}` }, privacy, { id: user.id, role: user.role }, consent)
      const result = await tx.evaluacion.create({ data: { id, eventoId, origen: "DIRECTA_SIN_INSCRIPCION", autorizacionId: authorization.id,
        autorId: user.id, pacienteId: paciente.id, correoPadre: data.correo, anteroposterior: data.ap, biparietal: data.bp,
        diagonalIzq: data.di, diagonalDer: data.dd, medicionesComplementarias: complementaryData(data), indiceCraneal: data.indiceCraneal, indiceAsimetria: data.indiceAsimetria,
        diagnostico: data.diagnostico, recomendacion: data.recomendacion, kinesiologa: user.name,
      } })
      await trace(tx, { id: user.id, role: user.role }, "GUARDAR", "EVALUACION", result.id)
      return result
    })
    // La revisión y publicación se realizan por separado del guardado.
    return NextResponse.json({ ok: true, evaluacionId: evaluacion.id, correo: "no_enviado", mensaje: "Borrador guardado. Revisa el resultado antes de publicarlo." }, { status: 201 })
  } catch (error) {
    if (error instanceof EvaluationContextError) return NextResponse.json({ error: error.message }, { status: 400 })
    if (error instanceof PrivacyInputError) return NextResponse.json({ error: error.message }, { status: 400 })
    if (error instanceof PrivacyConflict) return NextResponse.json({ error: error.message }, { status: 409 })
    if (error instanceof InvalidEvaluation) return NextResponse.json({ error: error.message }, { status: 400 })
    if (error instanceof PatientConflict || (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) return NextResponse.json({ error: error instanceof PatientConflict && error.message ? error.message : "El RUT ya está registrado con otros datos o se está registrando. Revisa la identidad antes de continuar." }, { status: 409 })
    if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2021", "P2022"].includes(error.code)) return NextResponse.json({ error: "La base de evaluaciones necesita actualizarse antes de guardar el evento y origen." }, { status: 503 })
    console.error("No se pudo guardar la evaluación", error instanceof Error ? error.name : "Error")
    return NextResponse.json({ error: "No pudimos guardar la evaluación. Intenta nuevamente." }, { status: 500 })
  }
}
