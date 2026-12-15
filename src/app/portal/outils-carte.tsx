"use client";
import { useState } from "react";
import { Button } from "@/components/ui";
import type { Profil } from "@/lib/contact";

const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Signature email (HTML à coller dans Gmail / Outlook / Apple Mail) avec lien vers la carte. */
function signature(p: Profil, pageUrl: string, origine: string, photo: string | null) {
  const c = p.couleur || "#1d1d1f";
  const ligne = (v: string, href?: string) => (v ? `<div>${href ? `<a href="${esc(href)}" style="color:#444;text-decoration:none">${esc(v)}</a>` : esc(v)}</div>` : "");
  return `<table cellpadding="0" cellspacing="0" style="font-family:Arial,sans-serif;font-size:13px;color:#444;line-height:1.45"><tr>
${photo ? `<td style="padding-right:14px;vertical-align:top"><img src="${origine}${photo}" width="72" height="72" style="border-radius:50%;object-fit:cover;display:block" alt=""></td>` : ""}
<td style="border-left:3px solid ${c};padding-left:12px;vertical-align:top">
<div style="font-size:15px;font-weight:bold;color:#1d1d1f">${esc(p.nom)}</div>
${p.metier || p.entreprise ? `<div style="color:${c}">${esc([p.metier, p.entreprise].filter(Boolean).join(" · "))}</div>` : ""}
${ligne(p.telephone, `tel:${p.telephone.replace(/[^\d+]/g, "")}`)}${ligne(p.email, `mailto:${p.email}`)}${ligne(p.site.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), p.site)}
<div style="margin-top:6px"><a href="${pageUrl}" style="color:${c};font-weight:bold;text-decoration:none">Ma carte de visite</a>${p.avis ? ` · <a href="${esc(p.avis)}" style="color:${c};text-decoration:none">Laisser un avis</a>` : ""}</div>
</td><td style="padding-left:14px;vertical-align:top"><img src="${origine}${new URL(pageUrl).pathname}/qr" width="64" height="64" alt="QR"></td></tr></table>`;
}

/** Fond d'écran visio 1920×1080 (Teams, Zoom, Meet) : nom, métier, et QR de la carte en bas à droite. */
async function fondVisio(p: Profil, qrUrl: string) {
  const cv = document.createElement("canvas");
  cv.width = 1920; cv.height = 1080;
  const g = cv.getContext("2d")!;
  const c = p.couleur || "#1d1d1f";
  const grad = g.createLinearGradient(0, 0, 1920, 1080);
  grad.addColorStop(0, "#1d1d1f"); grad.addColorStop(1, c);
  g.fillStyle = grad; g.fillRect(0, 0, 1920, 1080);
  g.fillStyle = "#ffffff"; g.font = "bold 64px Arial"; g.fillText(p.nom || p.entreprise, 1180, 150, 680);
  g.globalAlpha = 0.85; g.font = "36px Arial"; g.fillText([p.metier, p.entreprise].filter(Boolean).join(" · "), 1180, 205, 680);
  g.globalAlpha = 1;
  const qr = new Image();
  qr.src = qrUrl;
  await qr.decode();
  g.fillStyle = "#ffffff"; g.beginPath(); g.roundRect(1620, 780, 240, 240, 24); g.fill();
  g.drawImage(qr, 1640, 800, 200, 200);
  g.font = "24px Arial"; g.textAlign = "right"; g.fillText("Ma carte de visite", 1600, 1000);
  const a = document.createElement("a");
  a.href = cv.toDataURL("image/jpeg", 0.9); a.download = "fond-visio.jpg"; a.click();
}

export function OutilsCarte({ p, code, pageUrl, photo }: { p: Profil; code: string; pageUrl: string; photo: string | null }) {
  const [note, setNote] = useState("");
  async function copier() {
    const html = signature(p, pageUrl, location.origin, photo);
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([pageUrl], { type: "text/plain" }) })]);
      setNote("Signature copiée : collez-la dans les réglages de signature de votre messagerie.");
    } catch { setNote("Copie impossible sur ce navigateur."); }
  }
  return (
    <div className="space-y-2 rounded-md border p-3 text-xs">
      <p className="font-medium">Outils</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" onClick={copier}>Copier ma signature email</Button>
        <Button type="button" size="sm" variant="outline" onClick={() => fondVisio(p, `/r/${code}/qr`).catch(() => setNote("Création impossible, réessayez."))}>Fond d&apos;écran visio</Button>
        <a href={`/r/${code}/qr`} download={`qr-${code}.svg`} className="inline-flex h-9 items-center rounded-md border px-3">QR code (SVG)</a>
      </div>
      {note && <p className="text-muted-foreground">{note}</p>}
    </div>
  );
}
