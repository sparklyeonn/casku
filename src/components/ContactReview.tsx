"use client"
import { CONTACT_REVIEW_VERSION, contactName, contactEmail, contactWarnings, contactReviewCurrent, type ContactReview as Review } from "@/lib/contact-review"
export function ContactReview({ nombre, correo, value, onChange, disabled = false }: { nombre: string; correo?: string | null; value: Review | null; onChange: (value: Review) => void; disabled?: boolean }) {
  const current = contactReviewCurrent(value, nombre, correo), warnings = contactWarnings(correo)
  const state: Review = current && value ? value : { version: CONTACT_REVIEW_VERSION, nombre: contactName(nombre), correo: contactEmail(correo), correoRepetido: "", confirmados: false, advertenciasAceptadas: false }
  function update(change: Partial<Review>) { onChange({ ...state, ...change }) }
  return <fieldset disabled={disabled} className="space-y-3 rounded-xl border p-4" aria-label="Revisión del contacto del apoderado">
    <legend className="px-2 font-semibold">Confirma los datos con el apoderado</legend>
    <p className="break-words">{contactName(nombre) || "Nombre pendiente"} · {contactEmail(correo) || "Sin correo de contacto"}</p>
    {!!contactEmail(correo) && <label className="block">Repite el correo de contacto<input type="email" autoComplete="off" maxLength={254} required value={state.correoRepetido} onChange={e => update({ correoRepetido: e.target.value, confirmados: false })} className="mt-2 block w-full rounded-lg border p-3" /></label>}
    {warnings.length > 0 && <div role="note" className="space-y-2 rounded-lg bg-amber-50 p-3 text-amber-950"><ul>{warnings.map(warning => <li key={warning}>{warning}</li>)}</ul><label className="flex items-start gap-3"><input type="checkbox" checked={state.advertenciasAceptadas} onChange={e => update({ advertenciasAceptadas: e.target.checked, confirmados: false })} /><span>Revisé la advertencia con el apoderado y confirmó conservar este correo tal como está escrito.</span></label></div>}
    <label className="flex items-start gap-3"><input type="checkbox" checked={state.confirmados} onChange={e => update({ confirmados: e.target.checked })} /><span>Confirmé con el apoderado su nombre y {contactEmail(correo) ? "su correo de contacto" : "que esta inscripción quedará sin correo"}.</span></label>
    <p className="text-sm">Esta revisión no verifica la titularidad del correo ni autoriza resultados o seguimientos. No se corrigen direcciones automáticamente.</p>
  </fieldset>
}
