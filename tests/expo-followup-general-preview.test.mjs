import test from 'node:test'
import assert from 'node:assert/strict'
import {generalAdviceMockup,generalMockupPage,GENERAL_MOCKUP_VERSION,GENERAL_ADVICE_TEXTS} from '../scripts/lib/expo-followup-general-preview.mjs'
import {followupPreview,WHATSAPP_URL} from '../scripts/lib/expo-followup-preview.mjs'
import {fictitiousRow,parsePreviewArgs} from '../scripts/previsualizar-seguimiento-expo.mjs'
const row=()=>structuredClone(fictitiousRow)
test('maqueta general: un bloque debajo de todos los indicadores, con originales y cierre intactos',()=>{
 const input=row(),before=structuredClone(input),base=followupPreview(input),message=generalAdviceMockup(input,'Leve')
 assert.deepEqual(input,before);assert.deepEqual(message.indicatorsUsed,base.indicatorsUsed)
 assert.equal(message.version,GENERAL_MOCKUP_VERSION)
 assert.equal((message.html.match(/<h2>Orientación general de Casku<\/h2>/g)||[]).length,1)
 assert.equal((message.text.match(/Orientación general de Casku/g)||[]).length,1)
 const advice=GENERAL_ADVICE_TEXTS.find(item=>item.categoria==='Leve').texto
 assert.equal(message.text.split(advice).length-1,1)
 assert(message.html.indexOf('Orientación general de Casku')>message.html.indexOf('Desviación occipital'))
 const start=base.text.indexOf('Si tienes dudas'),now=message.text.indexOf('Si tienes dudas')
 assert.equal(message.text.slice(now),base.text.slice(start));assert(message.html.includes(WHATSAPP_URL))
 for(const item of input.indicadores){assert(message.text.includes(item.valor));assert(message.text.includes(item.clasificacion))}
})
test('maqueta general: no calcula la categoría general ni elige texto desde indicadores discordantes',()=>{
 const input=row();input.indicadores[1].clasificacion='Severa'
 const message=generalAdviceMockup(input,'Leve')
 assert.equal(message.orientacionGeneral.categoriaTextoEjemplo,'Leve');assert.equal(message.orientacionGeneral.seleccion,'EJEMPLO_MANUAL')
 assert.equal(message.reglaOrientacion,null);assert.equal(message.clasificacionConjunta,null)
 assert(message.text.includes('Severa'));assert(message.text.includes('Normal'))
 assert.throws(()=>generalAdviceMockup(input));assert.throws(()=>generalAdviceMockup(input,'Texto arbitrario'))
})
test('maqueta general: respeta históricos y omite pendientes sin completar medidas o categorías',()=>{
 const input={...row(),protocolo:'casku-pdf-borrador-v1',indicadores:row().indicadores.slice(0,2)}
 input.indicadores[0].clasificacion='Límite por confirmar'
 const message=generalAdviceMockup(input,'Leve')
 assert.deepEqual(message.indicatorsUsed.map(item=>item.nombre),['CVA'])
 assert(!message.text.includes('por confirmar'));assert(!message.text.includes('CVAI'));assert(!message.text.includes('DPOE'))
})
test('maqueta general: solo ficticios, sin destino ni aprobación o capacidades de transporte',()=>{
 const message=generalAdviceMockup(row(),'Leve')
 assert.equal(message.aprobado,false);assert.equal(message.aptoParaEnvio,false)
 assert.deepEqual(message.capacidades,{enviar:false,programar:false})
 assert(!Object.hasOwn(message,'to'));assert(!Object.hasOwn(message,'scheduledAt'))
 assert(generalMockupPage(message).includes('DATOS FICTICIOS'));assert(generalMockupPage(message).includes('criterio para casos reales'))
 assert.throws(()=>generalAdviceMockup({...row(),bebe:'Nombre de paciente real'},'Leve'))
 assert.throws(()=>generalMockupPage({...message,aprobado:true}))
 assert.equal(parsePreviewArgs(['--ficticia-orientacion-general']),'--ficticia-orientacion-general')
 for(const args of [['--ficticia-orientacion-general','--send'],['--ficticia-orientacion-general','--schedule'],['--privadas-orientacion-general']])assert.throws(()=>parsePreviewArgs(args))
})
