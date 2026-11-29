import { createHash } from 'node:crypto'
import { followupPreview } from './expo-followup-preview.mjs'
// Textos institucionales aprobados sin cambios; la constancia nominativa se conserva privadamente.
export const ADVICE_VERSION='casku-orientaciones-20261129-v1'
export const ADVICE_TEXTS=Object.freeze([
  {
    "categoria": "Normal",
    "texto": "Mantén los controles habituales de tu bebé. Si notas cambios en la forma de su cabeza o tienes dudas, coméntalos con su pediatra o con el equipo Casku."
  },
  {
    "categoria": "Leve",
    "texto": "Conversa con el equipo Casku para revisar la evolución y recibir pautas de cuidado y posicionamiento adaptadas a la edad y a la evaluación de tu bebé."
  },
  {
    "categoria": "Moderada",
    "texto": "Coordina una evaluación de seguimiento para revisar la forma de la cabeza y la movilidad del cuello de tu bebé, y definir con la profesional si necesita un plan de atención individualizado."
  },
  {
    "categoria": "Severa",
    "texto": "Solicita una valoración presencial con el equipo tratante para revisar el resultado, la evolución y las opciones de atención que correspondan a tu bebé."
  },
  {
    "categoria": "Muy severa",
    "texto": "Contacta al equipo Casku para priorizar la coordinación de una valoración presencial y revisar si corresponde una derivación especializada."
  }
].map(item=>Object.freeze(item)))
export const ADVICE_HASH=createHash('sha256').update(JSON.stringify(ADVICE_TEXTS)).digest('hex')
export const ADVICE_PREVIEW_VERSION='expo-seguimiento-20261130-consejos-v2'
const labels={CI:'Índice cefálico · CI',CVA:'Asimetría craneal · CVA',CVAI:'Índice de asimetría · CVAI',DPOE:'Desviación occipital · DPOE'}
const escape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const normalized=value=>String(value).normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('es-CL')
export function followupAdvicePreview(row,selections){
 const base=followupPreview(row)
 if(!Array.isArray(selections)||!selections.length)throw Error('MANUAL_ADVICE_SELECTION_REQUIRED')
 const selected=[]
 for(const selection of selections){
  if(!selection||typeof selection.indicador!=='string'||typeof selection.categoria!=='string')throw Error('INVALID_ADVICE_SELECTION')
  const indicator=base.indicatorsUsed.find(item=>item.nombre===selection.indicador),advice=ADVICE_TEXTS.find(item=>item.categoria===selection.categoria)
  if(!indicator||!advice||selected.some(item=>item.indicador===selection.indicador))throw Error('UNAVAILABLE_OR_DUPLICATE_ADVICE_INDICATOR')
  const category=normalized(advice.categoria),classification=normalized(indicator.clasificacion)
  const valid=[category,...['braquicefalia','dolicocefalia','plagiocefalia'].map(condition=>`${condition} ${category}`),...(category==='normal'?['proporción normal']:[])]
  if(!valid.includes(classification))throw Error('ADVICE_DOES_NOT_MATCH_ORIGINAL_CATEGORY')
  selected.push({indicador:indicator.nombre,clasificacion:indicator.clasificacion,categoria:advice.categoria,texto:advice.texto})
 }
 let html=base.html,text=base.text
 for(const advice of selected){
  const indicator=base.indicatorsUsed.find(item=>item.nombre===advice.indicador)
  const originalHtml=`<tr><td style="padding:20px;border:1px solid #d0dfdd;background:#eff6f5"><div style="font-size:13px;color:#4a5858">${labels[indicator.nombre]}</div><div style="font-size:27px;color:#004e58;margin:10px 0">${escape(indicator.valor)}</div><div style="font-size:14px;color:#004e58;line-height:1.5"><strong>Clasificación:</strong> ${escape(indicator.clasificacion)}</div></td></tr>`
  const originalText=`${labels[indicator.nombre]}: ${indicator.valor}\nClasificación: ${indicator.clasificacion}`
  if(!html.includes(originalHtml)||!text.includes(originalText))throw Error('PREVIEW_TEMPLATE_CHANGED')
  const block=`<div style="margin-top:16px;border-top:1px solid #d0dfdd;padding-top:14px;font-size:14px;line-height:1.65"><strong>Orientación de Casku</strong><p style="margin:8px 0 0;font-size:14px">${escape(advice.texto)}</p></div>`
  html=html.replace(originalHtml,originalHtml.replace('</td></tr>',block+'</td></tr>'))
  text=text.replace(originalText,originalText+'\nOrientación de Casku: '+advice.texto)
 }
 return {...base,version:ADVICE_PREVIEW_VERSION,html,text,orientaciones:selected,textosVersion:ADVICE_VERSION,textosHash:ADVICE_HASH,reglaOrientacion:'POR_INDICADOR_ORIGINAL',clasificacionConjunta:null,seleccionAutomatica:false,aprobado:false}
}
// Regla institucional confirmada: correspondencia por categoría original de cada indicador,
// sin ordenar severidades, agregar un diagnóstico global ni completar indicadores ausentes.
export function adviceSelectionsFromOriginal(row){
 const {indicatorsUsed}=followupPreview(row)
 return indicatorsUsed.map(indicator=>{
  const classification=normalized(indicator.clasificacion)
  const matches=ADVICE_TEXTS.filter(advice=>{
   const category=normalized(advice.categoria)
   return [category,...['braquicefalia','dolicocefalia','plagiocefalia'].map(condition=>`${condition} ${category}`),...(category==='normal'?['proporción normal']:[])].includes(classification)
  })
  if(matches.length!==1)throw Error('ORIGINAL_CATEGORY_REQUIRES_REVIEW')
  return {indicador:indicator.nombre,categoria:matches[0].categoria}
 })
}
