// Revisión humana de datos; no verifica titularidad ni concede permisos de correo.
export const CONTACT_REVIEW_VERSION = "2026-11-28.1"
export const contactName = (value: string) => value.normalize("NFC").trim().replace(/\s+/g, " ")
export const contactEmail = (value: string | null | undefined) => (value || "").trim().toLowerCase()
export type ContactReview = { version: string; nombre: string; correo: string; correoRepetido: string; confirmados: boolean; advertenciasAceptadas: boolean }
const typoDomains = new Set(["hotmal.cl", "hotmal.com", "hotmial.com", "hotmai.com", "gmail.co.com", "gmail.co", "gmial.com", "gmal.com", "gamil.com", "gmai.com", "outlok.com", "outllook.com", "yaho.com"])
export function contactWarnings(email: string | null | undefined): string[] {
  const normalized = contactEmail(email)
  if (!normalized) return []
  const [local, domain] = normalized.split("@")
  const warnings: string[] = []
  if (typoDomains.has(domain)) warnings.push("El dominio podría contener un error de escritura. Revisa la dirección con el apoderado.")
  if (/^(test|prueba|asdf|aaaa+|sin.?correo|no.?tiene|noemail)([._+\d-].*)?$/.test(local)) warnings.push("El correo podría ser de prueba o un dato de relleno. Confirma que sea el contacto real.")
  return warnings
}
export function contactReviewCurrent(value: ContactReview | null, name: string, email?: string | null) {
  return !!value && value.version === CONTACT_REVIEW_VERSION && value.nombre === contactName(name) && value.correo === contactEmail(email)
}
export function contactReviewProblem(value: unknown, name: string, email?: string | null): string | null {
  const normalized = contactName(name), address = contactEmail(email)
  if (normalized.length < 3 || normalized.length > 120 || /^(apoderado presente sin nombre|sin nombre|no registrado)/i.test(normalized)) return "Ingresa el nombre real del apoderado."
  if (address && (address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))) return "Revisa el correo de contacto."
  if (!value || typeof value !== "object" || Array.isArray(value)) return "Confirma los datos del apoderado antes de guardar."
  const review = value as ContactReview
  if (!contactReviewCurrent(review, normalized, address) || review.confirmados !== true) return "Confirma nuevamente el nombre y correo actuales del apoderado."
  if (typeof review.correoRepetido !== "string" || contactEmail(review.correoRepetido) !== address) return "Los correos no coinciden. Escríbelo nuevamente para confirmar."
  if (contactWarnings(address).length && review.advertenciasAceptadas !== true) return "Revisa la advertencia del correo y confirma si debe conservarse tal como está escrito."
  return null
}
