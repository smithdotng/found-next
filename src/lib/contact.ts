// Found's official contact points. Single source of truth so emails, the footer
// and the contact page can't drift. The WhatsApp line is the number realtors use
// to confirm a listing is still available when an enquiry comes in.

/** Display form, e.g. for tel: labels. */
export const FOUND_PHONE_DISPLAY = "+234 909 235 7149";
/** E.164 form, for tel: links. */
export const FOUND_PHONE_E164 = "+2349092357149";
/** Digits only, for wa.me links (no "+"). */
export const FOUND_WHATSAPP = "2349092357149";
export const FOUND_EMAIL = "admin@found.ng";
export const FOUND_SUPPORT_EMAIL = "hello@found.ng";

/** Build a click-to-chat WhatsApp link to Found's official number with a prefilled message. */
export function foundWhatsAppLink(text: string) {
  return `https://wa.me/${FOUND_WHATSAPP}?text=${encodeURIComponent(text)}`;
}
