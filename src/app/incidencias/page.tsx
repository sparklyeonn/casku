import { Suspense } from "react"
import { requireTeamRole } from "@/lib/access"
import { TeamShell } from "@/components/TeamShell"
import { IncidentPanel } from "@/components/IncidentPanel"
async function Incidents(){const user=await requireTeamRole(["ADMIN","RECEPCION","KINESIOLOGO"]);return <TeamShell user={user}><IncidentPanel role={user.role}/></TeamShell>}
export default function Page(){return <Suspense fallback={<p role="status" className="p-8">Cargando incidencias…</p>}><Incidents/></Suspense>}
