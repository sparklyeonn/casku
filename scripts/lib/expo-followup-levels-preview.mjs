import { createHash } from 'node:crypto'
import { followupPreview } from './expo-followup-preview.mjs'

// Guía común para revisión visual. No selecciona una gravedad conjunta ni habilita envíos.
export const LEVELS_PREVIEW_VERSION = 'expo-seguimiento-guia-niveles-ficticia-20261129-v1'
export const LEVELS_INTRO = 'Consulta la orientación correspondiente a la clasificación de cada indicador. Si aparecen niveles distintos, conversa con Casku.'
export const LEVELS_ADVICE = Object.freeze([
  { categoria: 'Leve', texto: 'Se observan cambios leves en la forma de la cabeza. En la plagiocefalia pueden asociarse a una preferencia por apoyar la cabeza hacia un lado. Coméntalo con su pediatra o kinesiólogo para recibir orientación y evitar que progrese.' },
  { categoria: 'Moderada', texto: 'Se observan cambios moderados en la forma de la cabeza. En la plagiocefalia puede haber preferencia por apoyar un lado; en la braquicefalia, el aplanamiento es principalmente posterior. Conversa con su pediatra, kinesiólogo o Casku para revisar su evolución y las pautas de cuidado.' },
  { categoria: 'Severa o muy severa', texto: 'Se observan cambios marcados en la forma de la cabeza. Si aún no ha recibido atención, solicita una evaluación profesional prontamente para definir el tratamiento adecuado.' },
].map(item => Object.freeze(item)))
export const LEVELS_TEXT_HASH = createHash('sha256').update(JSON.stringify({ intro: LEVELS_INTRO, niveles: LEVELS_ADVICE })).digest('hex')
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])

// El bloque compartido no contiene pacientes, destinatarios o transporte.
export function levelsOrientationBlock() {
  const paragraphs = LEVELS_ADVICE.map(({ categoria, texto }) => `<p style="margin:16px 0 0;color:#004e58"><strong>${escape(categoria)}:</strong> ${escape(texto)}</p>`).join('')
  const block = `<section aria-label="Orientación general de Casku"><h2>Orientación general de Casku</h2><table role="presentation" width="100%"><tr><td style="padding:20px 22px;background:#eff6f5;border:1px solid #d0dfdd;border-radius:12px"><p style="margin:0;color:#004e58">${escape(LEVELS_INTRO)}</p>${paragraphs}</td></tr></table></section>`
  const textBlock = ['Orientación general de Casku', LEVELS_INTRO, ...LEVELS_ADVICE.map(({ categoria, texto }) => `${categoria}: ${texto}`)].join('\n\n')
  return { html: block, text: textBlock }
}
export function levelsAdvicePreview(row) {
  if (row?.bebe !== 'Bebé de ejemplo' || row?.profesional !== 'Profesional de ejemplo') throw Error('FICTITIOUS_PREVIEW_ONLY')
  const base = followupPreview(row)
  const htmlMarker = '<h2>Estamos para acompañarte</h2>'
  const textMarker = 'Si tienes dudas sobre el resultado o las indicaciones,'
  if (!base.html.includes(htmlMarker) || !base.text.includes(textMarker)) throw Error('PREVIEW_TEMPLATE_CHANGED')
  const { html: block, text: textBlock } = levelsOrientationBlock()
  return { ...base, version: LEVELS_PREVIEW_VERSION,
    html: base.html.replace(htmlMarker, block + htmlMarker),
    text: base.text.replace(textMarker, textBlock + '\n\n' + textMarker),
    orientacionGeneral: { tipo: 'GUIA_COMUN_POR_NIVELES', niveles: LEVELS_ADVICE, seleccionAutomatica: false },
    textosHash: LEVELS_TEXT_HASH, uso: 'VISTA_FICTICIA_NIVELES', clasificacionConjunta: null,
    aprobado: false, aptoParaEnvio: false, capacidades: { enviar: false, programar: false },
  }
}
export function levelsPreviewPage(message) {
  if (message.uso !== 'VISTA_FICTICIA_NIVELES' || message.aprobado !== false || message.aptoParaEnvio !== false) throw Error('FICTITIOUS_PREVIEW_ONLY')
  const banner = '<aside style="padding:16px 20px;background:#fff4d9;color:#493813;font:14px/1.6 Arial,sans-serif;text-align:center"><strong>VISTA PREVIA · DATOS FICTICIOS</strong><br>Un solo bloque de orientación por niveles · Sin programación ni envío<br><span style="font-size:12px">Textos basados en la descripción del osteópata, adaptados para revisión. La guía no asigna una gravedad general al bebé.</span></aside>'
  return message.html.replace('<body>', '<body>' + banner)
}
