import { getTeamUser } from "@/lib/access"
import { prisma } from "@/lib/prisma"
import { incidentFailure, incidentResponse } from "@/lib/incidents/http"
export async function GET(){
  const user=await getTeamUser();if(!user)return incidentResponse({error:"Inicia sesión con tu cuenta del equipo."},401)
  try{return incidentResponse({eventos:await prisma.evento.findMany({orderBy:[{fecha:"desc"},{id:"desc"}],select:{id:true,nombre:true,fecha:true,lugar:true}})})}catch(error){return incidentFailure(error)}
}
