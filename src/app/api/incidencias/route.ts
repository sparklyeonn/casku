import { getTeamUser } from "@/lib/access"
import { prisma } from "@/lib/prisma"
import { action, eventId, filters } from "@/lib/incidents/policy"
import { incidentHistory, listIncidents, reviewIncident } from "@/lib/incidents/store"
import { incidentFailure, incidentJson, incidentResponse } from "@/lib/incidents/http"
import { samePasswordOrigin } from "@/lib/team-passwords/store"
export async function GET(request:Request){
  const user=await getTeamUser();if(!user)return incidentResponse({error:"Inicia sesión con tu cuenta del equipo."},401)
  try {const params=new URL(request.url).searchParams,clave=params.get("clave")
    return incidentResponse(clave?await incidentHistory(prisma,user,eventId(params.get("eventoId")),clave,Number(params.get("pagina")||"1")):await listIncidents(prisma,user,filters(params)))
  }catch(error){return incidentFailure(error)}
}
export async function POST(request:Request){
  const user=await getTeamUser();if(!user)return incidentResponse({error:"Inicia sesión con tu cuenta del equipo."},401)
  if(!samePasswordOrigin(request))return incidentResponse({error:"Solicitud no autorizada."},403)
  try {return incidentResponse(await reviewIncident(prisma,user,action(await incidentJson(request))))
  }catch(error){return incidentFailure(error)}
}
