import test from "node:test"
import assert from "node:assert/strict"
import { contactWarnings, contactReviewProblem } from "../src/lib/contact-review.ts"
import { parseOnsiteInput } from "../src/lib/reception/onsite-input.ts"
import { parseCalendlyArrival } from "../src/lib/reception/calendly-input.ts"
import { correctionInput } from "../src/lib/data-corrections/input.ts"
import { withConfirmedContact } from "./contact-fixtures.mjs"
const name = "Apoderado ficticio"
const base = { id:"047c4f7f-a32f-4f4a-96c3-39da98abb14f", eventoId:"047c4f7f-a32f-4f4a-96c3-39da98abb140", nombreApoderado:name, nombreBebe:"Bebé ficticio", fechaNacimiento:"2026-01-01", correo:"familia@example.test" }
const reviewed = withConfirmedContact(base)
test("contacto: exige revisión actual, repetición coincidente y nombre real", () => {
  assert.equal(contactReviewProblem(reviewed.confirmacionContacto, name, base.correo), null)
  for (const invalid of [null, {}, { ...reviewed.confirmacionContacto, confirmados:false }, { ...reviewed.confirmacionContacto, confirmados:"true" }, { ...reviewed.confirmacionContacto, version:"anterior" }, { ...reviewed.confirmacionContacto, correoRepetido:"otra@example.test" }]) assert.ok(contactReviewProblem(invalid, name, base.correo))
  assert.ok(contactReviewProblem(reviewed.confirmacionContacto, "Otra persona", base.correo))
  assert.ok(contactReviewProblem(reviewed.confirmacionContacto, name, "otra@example.test"))
  for (const missing of ["", "  ", "Apoderado presente sin nombre registrado"]) assert.ok(contactReviewProblem(null,missing,base.correo))
})
test("contacto: advierte errores sin sustituir dominios ni bloquear direcciones inusuales", () => {
  for (const email of ["familia@gmial.com", "familia@hotmal.cl", "prueba@example.test"]) {
    const input = withConfirmedContact({ ...base, correo:email }), original = JSON.stringify(input)
    assert.ok(contactWarnings(email).length)
    assert.ok(contactReviewProblem(input.confirmacionContacto,name,email))
    assert.equal(contactReviewProblem({ ...input.confirmacionContacto, advertenciasAceptadas:true },name,email),null)
    assert.equal(JSON.stringify(input),original,"La revisión no corrige ni muta el contacto")
  }
  for (const email of ["familia@dominio-institucional.cl","familia@subdominio.example.test","familia+expo@gmail.com"]) {
    assert.deepEqual(contactWarnings(email),[])
    assert.equal(contactReviewProblem(withConfirmedContact({...base,correo:email}).confirmacionContacto,name,email),null)
  }
})
test("contacto: no confunde falta de correo, correo inválido ni confirmación de titularidad", () => {
  const input = withConfirmedContact({...base,correo:""})
  assert.equal(contactReviewProblem(input.confirmacionContacto,name,null),null)
  assert.ok(contactReviewProblem(reviewed.confirmacionContacto,name,""))
  for (const email of ["no es correo", "x@@example.test", "x@example", "a".repeat(255)+"@example.test"]) assert.ok(contactReviewProblem(withConfirmedContact({...base,correo:email}).confirmacionContacto,name,email))
  const parsed=parseOnsiteInput(input)
  assert.equal(parsed.correo,null)
  for (const key of ["confirmacionContacto","apoderadoId","correoVerificado","autorizarCorreo"]) assert.equal(Object.hasOwn(parsed,key),false)
})
test("contacto: recepción, Calendly y correcciones rechazan omisiones y datos obsoletos en servidor", () => {
  const calendar={...reviewed,confirmado:true,autorizado:true,reservaId:"reserva",invitadoId:"invitado",privacidad:{version:"2026-11-11.1",datos:true,correoResultados:false,seguimiento:false}}
  const correction={seccion:"CONTACTO",revision:1,motivo:"Familia confirma su dirección",datos:{nombre:name,correo:base.correo},confirmacionContacto:reviewed.confirmacionContacto}
  for (const [parse,input] of [[parseOnsiteInput,reviewed],[parseCalendlyArrival,calendar],[correctionInput,correction]] as const) {
    assert.doesNotThrow(()=>parse(input))
    assert.throws(()=>parse({...input,confirmacionContacto:null}))
    assert.throws(()=>parse({...input,confirmacionContacto:{...reviewed.confirmacionContacto,nombre:"otra persona"}}))
  }
  const typo=withConfirmedContact({...base,correo:"familia@gmial.com"})
  assert.throws(()=>parseOnsiteInput(typo))
  const result=parseOnsiteInput({...typo,confirmacionContacto:{...typo.confirmacionContacto,advertenciasAceptadas:true}})
  assert.equal(result.correo,"familia@gmial.com","Se conserva la dirección confirmada sin corrección automática")
  assert.equal(parseCalendlyArrival(calendar).privacidad.correoResultados,false)
  assert.equal(parseCalendlyArrival(calendar).privacidad.seguimiento,false)
})
