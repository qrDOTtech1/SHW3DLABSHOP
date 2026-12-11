import Link from "next/link";
import { notFound } from "next/navigation";
import { AuthForm } from "../../auth-form";
import { signIn } from "../../actions";

/** Connexion au back-office : uniquement à l'adresse secrète /acces/<ADMIN_LOGIN_SLUG> (aucun lien public). */
function cleAcces(): string | null {
  const c = process.env.ADMIN_LOGIN_SLUG?.trim() ?? "";
  return c.length >= 12 ? c : null;
}

export default async function AccesPage({ params }: { params: Promise<{ cle: string }> }) {
  const { cle } = await params;
  const attendue = cleAcces();
  if (!attendue || cle !== attendue) notFound();
  return (
    <AuthForm
      title="Back-office"
      description="Accès réservé."
      action={signIn}
      hidden={{ next: "/dashboard" }}
      fields={[
        { name: "email", label: "Email", type: "email" },
        { name: "password", label: "Mot de passe", type: "password" },
      ]}
      submitLabel="Se connecter"
      footer={<Link href={`/reset-password?depuis=${encodeURIComponent(cle)}`} className="hover:underline">Mot de passe oublié ?</Link>}
    />
  );
}
