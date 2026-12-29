import type { Kind } from "./types.ts";

/** Direction marks and byte-order marks that WhatsApp sprinkles through its exports. */
const MARKS = /[\u200e\u200f\u202a-\u202c\u2066\u2067\ufeff]/g;

export const stripMarks = (text: string): string => text.replace(MARKS, "");

export const cleanName = (name: string): string => stripMarks(name).normalize("NFC").trim();

const MEDIA_WORDS = [
  // en
  "image|video|video note|audio|sticker|gif|document|contact card|media|file",
  // fr, es, pt, it, de
  "image|vidéo|note vidéo|audio|sticker|gif|document|fiche contact|média|médias",
  "imagen|vídeo|video|nota de vídeo|audio|sticker|gif|documento|tarjeta de contacto|multimedia|archivo",
  "imagem|vídeo|áudio|figurinha|gif|documento|cartão do contato|mídia|ficheiro",
  "immagine|video|videomessaggio|audio|sticker|gif|documento|scheda contatto|media|file",
  "bild|video|videonachricht|audio|sticker|gif|dokument|kontaktkarte|medien|datei",
].join("|");
const OMITTED =
  "omitted|absente?|absents?|omise?|omis|omitid[oa]|ocult(?:ad)?[oa]|omess[oa]|omessi|omesso|weggelassen|ausgeschlossen|non inclus[oaie]?";
const MEDIA = new RegExp(
  `^(?:<(?:${MEDIA_WORDS})[^<>]{0,20}(?:${OMITTED})>|(?:<)?(?:${MEDIA_WORDS}) (?:${OMITTED})(?:>)?|<(?:attached|pièce jointe|adjunto|anexado|allegato|anhang)\\s*:[^>]*>)$`,
  "iu",
);
/** iPhone puts the file name first: "Plan.pdf • 3 pages document omitted". */
const MEDIA_TAIL = new RegExp(
  `\\s(?:${MEDIA_WORDS}) (?:${OMITTED})$|^(?:location|localisation|ubicación|localização|posizione|standort): https:`,
  "iu",
);
/** Android names the file: "IMG-20240102-WA0001.jpg (file attached)". */
const ATTACHED =
  /^\S[^\n]*\.\w{2,5} \((?:file attached|fichier joint|archivo adjunto|arquivo anexado|ficheiro anexado|file allegato|Datei angehängt)\)/iu;

/**
 * Sentences WhatsApp writes itself. They count only on lines without an author or behind WhatsApp's own direction
 * mark, so a person who writes "I changed the group description" is still a person.
 */
const QUOTING = [
  /(?:created|a créé|creó|criou|ha creato|hat) (?:this group|the group|group|le groupe|ce groupe|el grupo|este grupo|o grupo|il gruppo|die Gruppe|diese Gruppe)\b/iu,
  /(?:changed|a changé|a modifié|cambió|mudou|alterou|ha cambiato|hat) (?:the|this group's|le|la|l'|el|o|a|il|den|das|die|their|to)\s?(?:group |icône |asunto|descripción|imagen|ícono|sujet|nom|description|subject|settings|phone|assunto|descrição|oggetto|descrizione|immagine|icona|Betreff|Gruppen)/iu,
];
const SYSTEM = [
  ...QUOTING,
  /end-to-end encrypted|chiffrés de bout en bout|cifrados de extremo a extremo|criptografia de ponta a ponta|crittografati end-to-end|Ende-zu-Ende-verschlüsselt/iu,
  /^[^:]{1,80} (?:joined using (?:this group's|a group|an) invite|joined from the community|a rejoint (?:le groupe )?(?:via|en utilisant|grâce)|se unió (?:usando|mediante|con)|entrou usando|è entrat[oa] tramite|ist (?:über|mithilfe))/iu,
  /^[^:]{1,80} (?:left|a quitté(?: le groupe)?|est parti(?:\(e\))?|salió(?: del grupo)?|saiu(?: do grupo)?|ha abbandonato(?: il gruppo)?|è uscit[oa]|hat die Gruppe verlassen)$/iu,
  /^[^:]{1,60} (?:added|removed|a ajouté|a retiré|a supprimé|añadió a|eliminó a|adicionou|removeu|ha aggiunto|ha rimosso) [^:]{1,80}$|^[^:]{1,60} hat [^:]{1,80} (?:hinzugefügt|entfernt)$/iu,
  /(?:security code|code de sécurité|código de seguridad|código de segurança|codice di sicurezza|Sicherheitsnummer)/iu,
  /^(?:missed |silenced )?(?:(?:group )?(?:voice|video) call|appel (?:vocal|vidéo)|llamada|videollamada|chamada|chiamata|videochiamata|sprachanruf|videoanruf)/iu,
];

/** True when a candidate author is really the start of a sentence quoting a subject with a colon in it. */
export const isSentenceStart = (candidate: string): boolean => QUOTING.some((rule) => rule.test(candidate));

const DELETED =
  /^(?:you deleted this message|this message was deleted|(?:vous avez supprimé|tu as supprimé) ce message|ce message a été supprimé|(?:se )?eliminó este mensaje|eliminaste este mensaje|esta mensagem foi apagada|(?:você )?apagou esta mensagem|(?:hai )?eliminato questo messaggio|questo messaggio è stato eliminato|diese nachricht wurde gelöscht|du hast diese nachricht gelöscht)\.?$/iu;
const EDITED =
  /\s*<(?:this message was edited|ce message a été modifié|se editó este mensaje|esta mensagem foi editada|questo messaggio è stato modificato|diese nachricht wurde bearbeitet)>$/iu;

/** Classifies the text after "Name: ". `marked` says WhatsApp put a direction mark in front, as it does for its own text. */
export function classify(raw: string): { kind: Kind; text: string } {
  const marked = raw.startsWith("\u200e");
  const text = stripMarks(raw).trim().replace(EDITED, "");
  if (text === "" || (marked && MEDIA_TAIL.test(text)) || MEDIA.test(text) || ATTACHED.test(text))
    return { kind: "media", text: "" };
  if (DELETED.test(text)) return { kind: "system", text };
  if (marked && SYSTEM.some((rule) => rule.test(text))) return { kind: "system", text };
  return { kind: "text", text };
}
