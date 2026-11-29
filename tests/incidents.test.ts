import test from "node:test"
import assert from "node:assert/strict"
import { action, clinicalCodes, contactCodes, filters, management, permissionCurrent } from "../src/lib/incidents/policy.ts"
const id="047c4f7f-a32f-4f4a-96c3-39da98abb14f",base={id,eventoId:id,clave:"a".repeat(64),huella:"b".repeat(64),revision:0,accion:"REVISAR",motivo:"RESPALDO_PENDIENTE"}
test("incidencias: datos faltantes y dominios sospechosos no corrigen ni atribuyen titularidad",()=>{
 assert.deepEqual(contactCodes(null,null),["NOMBRE_PENDIENTE","CORREO_AUSENTE"])
 assert.deepEqual(contactCodes("  Apoderado presente sin nombre registrado  ","aaaa@hotmal.cl"),["NOMBRE_PENDIENTE","CORREO_REVISAR"])
 assert.deepEqual(contactCodes("Apoderado ficticio","familia@institucion.cl"),[])
 assert.deepEqual(contactCodes("Apoderado ficticio","no es correo"),["CORREO_REVISAR"])
})
test("incidencias: solo lee señales de los textos originales, sin recalcular clasificación conjunta",()=>{
 assert.deepEqual(clinicalCodes(null,"CVA límite decimal por confirmar","Original"),["BORRADOR","INDICADOR_PENDIENTE"])
 assert.deepEqual(clinicalCodes("RETIRADO","Diagnóstico original","Original"),["RETIRADO"])
 assert.deepEqual(clinicalCodes("VIGENTE","Clasificación conjunta pendiente de confirmación clínica.","Original"),[])
})
test("incidencias: cierre explícito, motivos limitados, filtros y revisiones válidas",()=>{
 assert.equal(action(base).accion,"REVISAR")
 for(const change of [{accion:"ENVIAR"},{motivo:"Texto con datos privados"},{revision:-1},{clave:"otro"},{accion:"CERRAR",confirmado:false}])assert.throws(()=>action({...base,...change}))
 assert.equal(action({...base,accion:"CERRAR",confirmado:true}).accion,"CERRAR")
 assert.equal(filters(new URLSearchParams({eventoId:id,pagina:"2"})).pagina,2)
 for(const values of [{eventoId:"otro"},{eventoId:id,pagina:"0"},{eventoId:id,tipo:"OTRO"},{eventoId:id,estado:"RESUELTO"}] as Array<Record<string,string>>)assert.throws(()=>filters(new URLSearchParams(values)))
})
test("incidencias: cambios posteriores no borran cierres ni dan por resuelta una advertencia",()=>{
 assert.equal(management("CERRADO","a","b",true),"NUEVA_INCIDENCIA")
 assert.equal(management("CERRADO","a","a",true),"CERRADO")
 assert.equal(management("CERRADO","a","b",false),"CERRADO")
 assert.equal(management(undefined,undefined,"b",true),"PENDIENTE")
})
test("incidencias: un permiso exige paciente, evento, cuenta y versión actuales",()=>{
 const p={datos:true,versionTexto:"2026-11-11.1",pacienteId:"p",eventoId:id,apoderadoId:null}
 assert.equal(permissionCurrent(p,"p",id,null),true)
 for(const change of [{datos:false},{pacienteId:"otro"},{eventoId:null},{apoderadoId:"otra"},{versionTexto:"anterior"}])assert.equal(permissionCurrent({...p,...change},"p",id,null),false)
})
