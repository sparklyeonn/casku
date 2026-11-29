import { Prisma } from "@prisma/client"
import { IncidentError } from "./policy"
export const incidentResponse=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}})
export function incidentFailure(error:unknown){
  if(error instanceof IncidentError)return incidentResponse({error:error.message},error.status)
  if(error instanceof Prisma.PrismaClientKnownRequestError&&["P2002","P2034"].includes(error.code))return incidentResponse({error:"Otra persona actualizó la revisión. Recarga antes de continuar."},409)
  if(error instanceof Prisma.PrismaClientKnownRequestError&&["P2021","P2022"].includes(error.code))return incidentResponse({error:"El panel de incidencias necesita actualizar su base antes de continuar."},503)
  return incidentResponse({error:"No pudimos consultar o registrar la revisión. Intenta nuevamente."},503)
}

export async function incidentJson(request:Request):Promise<unknown>{
  if(request.headers.get("content-type")?.split(";")[0].trim()!=="application/json")throw new IncidentError("Envía la acción en formato JSON.")
  if(Number(request.headers.get("content-length"))>4096)throw new IncidentError("La acción supera el tamaño permitido.",413)
  if(!request.body)throw new IncidentError("Completa la acción de revisión.")
  const reader=request.body.getReader(),chunks:Uint8Array[]=[];let size=0
  try{
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();throw new IncidentError("La acción supera el tamaño permitido.",413)}chunks.push(value)}
    const data=new Uint8Array(size);let offset=0;for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.byteLength}
    return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(data))
  }catch(error){if(error instanceof IncidentError)throw error;throw new IncidentError("La acción no es válida.")}
  finally{reader.releaseLock()}
}
