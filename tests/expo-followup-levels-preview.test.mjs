import test from 'node:test'
import assert from 'node:assert/strict'
import { levelsAdvicePreview, levelsPreviewPage, LEVELS_ADVICE, LEVELS_INTRO } from '../scripts/lib/expo-followup-levels-preview.mjs'
import { followupPreview, WHATSAPP_URL } from '../scripts/lib/expo-followup-preview.mjs'
import { fictitiousRow, parsePreviewArgs } from '../scripts/previsualizar-seguimiento-expo.mjs'
const row = () => structuredClone(fictitiousRow)
test('guía por niveles: bloque único tras resultados, cada nivel una vez y cierre original intacto', () => {
  const input = row(), before = structuredClone(input), base = followupPreview(input), message = levelsAdvicePreview(input)
  assert.deepEqual(input, before); assert.deepEqual(message.indicatorsUsed, base.indicatorsUsed)
  assert.equal((message.html.match(/<section aria-label="Orientación general de Casku">/g) || []).length, 1)
  assert.equal((message.html.match(/<h2>Orientación general de Casku<\/h2>/g) || []).length, 1)
  assert(message.html.indexOf('Orientación general de Casku') > message.html.indexOf('Desviación occipital'))
  for (const advice of LEVELS_ADVICE) { assert.equal(message.text.split(advice.texto).length - 1, 1); assert(message.html.includes(advice.texto)) }
  assert(message.text.includes(LEVELS_INTRO))
  assert.equal(message.text.slice(message.text.indexOf('Si tienes dudas')), base.text.slice(base.text.indexOf('Si tienes dudas')))
  assert.equal(message.html.slice(message.html.indexOf('<h2>Estamos para acompañarte')), base.html.slice(base.html.indexOf('<h2>Estamos para acompañarte')))
  assert(message.html.includes(WHATSAPP_URL))
})
test('guía por niveles: indicadores discordantes no cambian el bloque ni generan gravedad conjunta', () => {
  const a = row(), b = row(); b.indicadores[1].clasificacion = 'Severa'
  const first = levelsAdvicePreview(a), second = levelsAdvicePreview(b)
  assert.deepEqual(first.orientacionGeneral, second.orientacionGeneral)
  assert.equal(second.clasificacionConjunta, null); assert.equal(second.orientacionGeneral.seleccionAutomatica, false)
  assert(second.text.includes('3 mm')); assert(second.text.includes('Severa')); assert(second.text.includes('Normal'))
  assert.equal(second.textosHash, first.textosHash)
})
test('guía por niveles: históricos CI/CVA y pendientes no se reconstruyen', () => {
  const input = { ...row(), protocolo: 'casku-pdf-borrador-v1', indicadores: row().indicadores.slice(0, 2) }
  input.indicadores[0].clasificacion = 'Límite por confirmar'
  const message = levelsAdvicePreview(input)
  assert.deepEqual(message.indicatorsUsed.map(i => i.nombre), ['CVA'])
  assert(!message.text.includes('por confirmar')); assert(!message.text.includes('CVAI')); assert(!message.text.includes('DPOE'))
})
test('guía por niveles: sin destinatarios, programación, autorización o acceso a datos reales', () => {
  const message = levelsAdvicePreview(row())
  assert.equal(message.aprobado, false); assert.equal(message.aptoParaEnvio, false)
  assert.deepEqual(message.capacidades, { enviar: false, programar: false })
  for (const key of ['to', 'scheduledAt', 'batchId']) assert(!Object.hasOwn(message, key))
  assert(levelsPreviewPage(message).includes('DATOS FICTICIOS'))
  assert.throws(() => levelsAdvicePreview({ ...row(), bebe: 'Paciente real' }))
  assert.throws(() => levelsPreviewPage({ ...message, aprobado: true }))
  assert.equal(parsePreviewArgs(['--ficticia-orientacion-niveles']), '--ficticia-orientacion-niveles')
  for (const args of [['--ficticia-orientacion-niveles', '--send'], ['--ficticia-orientacion-niveles', '--schedule'], ['--privadas-orientacion-niveles']]) assert.throws(() => parsePreviewArgs(args))
})
