import fs from "node:fs";
import path from "node:path";

const FICHIER = "medias/demo.mp4";   // deposer la video (30 s, filmee au telephone) dans public/medias/demo.mp4

/** Video de demonstration : affichee seulement si le fichier existe ; lecture auto, muette, en boucle. */
export function VideoDemo({ className = "" }: { className?: string }) {
  if (!fs.existsSync(path.join(process.cwd(), "public", FICHIER))) return null;
  return (
    <video src={`/${FICHIER}`} autoPlay muted loop playsInline preload="metadata"
      className={`w-full rounded-xl border bg-black ${className}`} aria-label="Démonstration d'une carte SHW3D" />
  );
}
