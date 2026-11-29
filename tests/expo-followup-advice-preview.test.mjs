import test from 'node:test'
import assert from 'node:assert/strict'
import { followupAdvicePreview,adviceSelectionsFromOriginal,ADVICE_TEXTS,ADVICE_HASH,ADVICE_PREVIEW_VERSION } from '../scripts/lib/expo-followup-advice-preview.mjs'
import { followupPreview,WHATSAPP_URL } from '../scripts/lib/expo-followup-preview.mjs'
import { fictitiousRow,parsePreviewArgs } from '../scripts/previsualizar-seguimiento-expo.mjs'
const row=()=>structuredClone(fictitiousRow)
test('consejos: conserva resultados y añade exactamente el texto aprobado del indicador elegido',()=>{
 const input=row(),original=structuredClone(input),base=followupPreview(input)
 const message=followupAdvicePreview(input,[{indicador:'CVA',categoria:'Leve'}])
 assert.deepEqual(input,original);assert.deepEqual(message.indicatorsUsed,base.indicatorsUsed)
 assert.equal(message.version,ADVICE_PREVIEW_VERSION);assert.equal(message.textosHash,ADVICE_HASH)
 assert(message.text.includes(ADVICE_TEXTS.find(item=>item.categoria==='Leve').texto))
 assert(message.text.includes('Asimetría craneal · CVA: 3 mm\nClasificación: Leve\nOrientación de Casku:'))
 const start=base.text.indexOf('Si tienes dudas'),now=message.text.indexOf('Si tienes dudas')
 assert.equal(message.text.slice(now),base.text.slice(start));assert(message.html.includes(WHATSAPP_URL))
 assert.equal(message.aprobado,false);assert.equal(message.seleccionAutomatica,false)
 assert(!Object.hasOwn(message,'to'));assert(!Object.hasOwn(message,'scheduledAt'))
})
test('consejos: prueba las cinco categorías con datos ficticios, sin clasificar por números',()=>{
 for(const advice of ADVICE_TEXTS){const input={...row(),indicadores:[{nombre:'CVA',valor:'Valor ficticio sin cálculo',clasificacion:advice.categoria}]},message=followupAdvicePreview(input,[{indicador:'CVA',categoria:advice.categoria}]);assert(message.text.includes(advice.texto));assert.equal(message.indicatorsUsed[0].valor,input.indicadores[0].valor)}
})
test('consejos: no elige una gravedad global cuando los indicadores difieren',()=>{
 const input=row();input.indicadores[1].clasificacion='Moderada'
 assert.throws(()=>followupAdvicePreview(input))
 const message=followupAdvicePreview(input,[{indicador:'CVA',categoria:'Moderada'},{indicador:'DPOE',categoria:'Normal'}])
 assert.deepEqual(message.orientaciones.map(item=>item.indicador),['CVA','DPOE'])
 assert(!/diagnóstico global|gravedad global/i.test(message.text))
 assert.throws(()=>followupAdvicePreview(input,[{indicador:'CI',categoria:'Severa'}]))
})
test('consejos: históricos y pendientes se conservan sin inventar indicadores',()=>{
 const input={...row(),protocolo:'casku-pdf-borrador-v1',indicadores:row().indicadores.slice(0,2)}
 assert.equal(followupAdvicePreview(input,[{indicador:'CVA',categoria:'Leve'}]).indicatorsUsed.length,2)
 assert.throws(()=>followupAdvicePreview(input,[{indicador:'CVAI',categoria:'Leve'}]))
 input.indicadores[1].clasificacion='Límite por confirmar'
 assert.throws(()=>followupAdvicePreview(input,[{indicador:'CVA',categoria:'Leve'}]))
})
test('consejos: rechaza selecciones duplicadas, texto arbitrario y clasificaciones incompatibles',()=>{
 for(const selections of [[],[{indicador:'OTRO',categoria:'Leve'}],[{indicador:'CVA',categoria:'Tratamiento inventado'}],[{indicador:'CVA',categoria:'Leve'},{indicador:'CVA',categoria:'Leve'}]])assert.throws(()=>followupAdvicePreview(row(),selections))
 const input=row();input.bebe='<script>ficticio</script>'
 const message=followupAdvicePreview(input,[{indicador:'CVA',categoria:'Leve'}]);assert(!message.html.includes('<script>'));assert(message.html.includes('&lt;script&gt;'))
})

test('consejos: regla confirmada mantiene orientaciones separadas y omite pendientes',()=>{
 const input=row();input.indicadores[1].clasificacion='Moderada';input.indicadores[2].clasificacion='Límite por confirmar'
 const selections=adviceSelectionsFromOriginal(input)
 assert.deepEqual(selections,[{indicador:'CI',categoria:'Leve'},{indicador:'CVA',categoria:'Moderada'},{indicador:'DPOE',categoria:'Normal'}])
 const message=followupAdvicePreview(input,selections)
 assert.equal(message.reglaOrientacion,'POR_INDICADOR_ORIGINAL');assert.equal(message.clasificacionConjunta,null)
 assert.deepEqual(message.orientaciones.map(item=>item.indicador),['CI','CVA','DPOE'])
 assert.equal((message.html.match(/<strong>Orientación de Casku<\/strong>/g)||[]).length,3)
 input.indicadores[1].clasificacion='Categoría histórica desconocida'
 assert.throws(()=>adviceSelectionsFromOriginal(input))
})

test('consejos: vista ficticia explicita sin transporte',()=>{assert.equal(parsePreviewArgs(['--ficticia-con-consejos']),'--ficticia-con-consejos');for(const args of [['--ficticia-con-consejos','--send'],['--ficticia-con-consejos','--schedule']])assert.throws(()=>parsePreviewArgs(args))})
