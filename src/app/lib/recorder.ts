/**
 * Enregistrement du canvas en WebM, dans le navigateur.
 *
 * POURQUOI CE MODULE EXISTE
 * Une session du Semis se raconte mal en chiffres : la reproduction, la mort et la
 * derive se lisent dans le mouvement. Une capture video de six secondes suffit a
 * montrer la mecanique, sans serveur, sans dependance et sans envoyer une image.
 *
 * CE QU'IL NE FAIT PAS
 * Pas d'audio, pas de montage, pas de duree infinie : `MediaRecorder` enregistre le
 * flux du canvas tel quel. Un navigateur qui n'expose pas `captureStream` ou
 * `MediaRecorder` recoit un refus nomme, pas un bouton qui ne fait rien.
 */

export function webmSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof MediaRecorder !== "undefined" &&
    typeof HTMLCanvasElement !== "undefined" &&
    typeof HTMLCanvasElement.prototype.captureStream === "function"
  );
}

function preferredMime(): string {
  if (typeof MediaRecorder === "undefined") return "video/webm";
  for (const mime of ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return "video/webm";
}

/** Nom stable : le canvas et la date, pour ne pas ecraser deux captures. */
export function webmName(canvas: HTMLCanvasElement, date = new Date()): string {
  const label = canvas.getAttribute("aria-label")?.split(":")[0]?.trim().toLowerCase() ?? "souche";
  const slug = label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32) || "souche";
  const stamp = date.toISOString().slice(0, 19).replace(/[:T]/g, "-");
  return `${slug}-${stamp}.webm`;
}

/**
 * Enregistre `durationMs` millisecondes du canvas et rend le blob WebM.
 * Le flux est coupe a la fin, meme si l'enregistreur echoue : sinon la capture
 * laisserait une piste active et le navigateur afficherait l'onglet comme capturé.
 */
export async function recordCanvas(canvas: HTMLCanvasElement, durationMs = 6000, fps = 30): Promise<Blob> {
  if (!webmSupported()) {
    throw new Error("Enregistrement video non disponible dans ce navigateur.");
  }
  const stream = canvas.captureStream(fps);
  const mimeType = preferredMime();
  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks: BlobPart[] = [];

  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };

  const finished = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
    recorder.onerror = () => reject(new Error("L'enregistrement video a echoue."));
  });

  try {
    recorder.start();
    await new Promise((resolve) => window.setTimeout(resolve, durationMs));
  } finally {
    if (recorder.state !== "inactive") recorder.stop();
    for (const track of stream.getTracks()) track.stop();
  }
  return finished;
}
