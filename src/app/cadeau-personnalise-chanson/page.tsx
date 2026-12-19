import { Cadeau, metaCadeau } from "@/components/page-cadeau";
import { cadeau } from "@/lib/cadeaux";

export const dynamic = "force-dynamic";   // prix et disponibilité lus en base
const c = cadeau("cadeau-personnalise-chanson");
export const metadata = metaCadeau(c);
export default function Page() { return <Cadeau c={c} />; }
