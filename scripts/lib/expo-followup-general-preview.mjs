import { followupPreview } from './expo-followup-preview.mjs'
import { createHash } from 'node:crypto'
// Catálogo nuevo solo para la maqueta general; no sustituye textos de envíos anteriores.
export const GENERAL_TEXT_VERSION='casku-orientacion-general-textos-20261129-v2'
export const GENERAL_ADVICE_TEXTS=Object.freeze([
  {
    "categoria": "Normal",
    "texto": "Los indicadores registrados están dentro del rango normal. Mantén los controles habituales de tu bebé."
  },
  {
    "categoria": "Leve",
    "texto": "Varía las posiciones de tu bebé mientras esté despierto y supervisado: alterna cómo lo sostienes y favorece el juego boca abajo bajo supervisión. Al dormir, recuerda acostarlo boca arriba."
  },
  {
    "categoria": "Moderada",
    "texto": "Conversa con el equipo Casku para revisar la evolución de tu bebé y recibir pautas de cuidado y posicionamiento adaptadas a su edad y sus resultados."
  },
  {
    "categoria": "Severa",
    "texto": "Conversa con Casku para revisar los resultados en conjunto y recibir orientación individualizada sobre los cuidados y los siguientes pasos para tu bebé."
  },
  {
    "categoria": "Muy severa",
    "texto": "Contacta al equipo Casku para revisar el resultado y conversar sobre el acompañamiento y los siguientes pasos que correspondan a tu bebé."
  }
].map(item=>Object.freeze(item)))
export const GENERAL_TEXT_HASH=createHash('sha256').update(JSON.stringify(GENERAL_ADVICE_TEXTS)).digest('hex')
export const GENERAL_MOCKUP_VERSION='expo-seguimiento-orientacion-general-maqueta-v2'
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))
// Variante visual exclusivamente ficticia. La categoría de texto es un ejemplo manual,
// nunca una categoría clínica conjunta calculada a partir de los resultados.
export function generalAdviceMockup(row,exampleCategory){
 if(row?.bebe!=='Bebé de ejemplo'||row?.profesional!=='Profesional de ejemplo')throw Error('FICTITIOUS_MOCKUP_ONLY')
 const advice=GENERAL_ADVICE_TEXTS.find(item=>item.categoria===exampleCategory)
 if(!advice)throw Error('EXPLICIT_EXAMPLE_TEXT_REQUIRED')
 const base=followupPreview(row)
 const htmlMarker='<h2>Estamos para acompañarte</h2>',textMarker='Si tienes dudas sobre el resultado o las indicaciones,'
 if(!base.html.includes(htmlMarker)||!base.text.includes(textMarker))throw Error('PREVIEW_TEMPLATE_CHANGED')
 const block=`<section aria-label="Orientación general de Casku"><h2>Orientación general de Casku</h2><table role="presentation" width="100%"><tr><td style="padding:20px 22px;background:#eff6f5;border:1px solid #d0dfdd;border-radius:12px"><p style="margin:0;color:#004e58">${escape(advice.texto)}</p></td></tr></table></section>`
 return {...base,version:GENERAL_MOCKUP_VERSION,html:base.html.replace(htmlMarker,block+htmlMarker),text:base.text.replace(textMarker,'Orientación general de Casku\n\n'+advice.texto+'\n\n'+textMarker),orientacionGeneral:{texto:advice.texto,categoriaTextoEjemplo:advice.categoria,seleccion:'EJEMPLO_MANUAL'},textosVersion:GENERAL_TEXT_VERSION,textosHash:GENERAL_TEXT_HASH,uso:'MAQUETA_FICTICIA',reglaOrientacion:null,clasificacionConjunta:null,aprobado:false,aptoParaEnvio:false,capacidades:{enviar:false,programar:false}}
}
export function generalMockupPage(message){
 if(message.uso!=='MAQUETA_FICTICIA'||message.aprobado!==false||message.aptoParaEnvio!==false)throw Error('FICTITIOUS_MOCKUP_ONLY')
 const banner='<aside style="padding:16px 20px;background:#fff4d9;color:#493813;font:14px/1.6 Arial,sans-serif;text-align:center"><strong>VISTA PREVIA · DATOS FICTICIOS</strong><br>Un solo bloque de orientación · Sin programación ni envío<br><span style="font-size:12px">Orientación de ejemplo elegida para mostrar el diseño. El criterio para casos reales está pendiente de confirmar con Casku.</span></aside>'
 return message.html.replace('<body>','<body>'+banner)
}
