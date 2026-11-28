// Datos ficticios: simula la revisión explícita en cada fixture, nunca en el transporte HTTP.
export function withConfirmedContact(payload) {
  const nombre = (payload.datos?.nombre ?? payload.nombreApoderado ?? payload.declaracion?.declarante ?? "Apoderado ficticio").normalize("NFC").trim().replace(/\s+/g, " ")
  const correo = (payload.datos?.correo ?? payload.correo ?? "").trim().toLowerCase()
  return { ...payload, ...(payload.datos ? {} : {nombreApoderado:nombre}), confirmacionContacto: { version:"2026-11-28.1", nombre, correo, correoRepetido:correo, confirmados:true, advertenciasAceptadas:false } }
}
