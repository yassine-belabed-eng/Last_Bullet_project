/**
 * Normalise un nom de spot, comme le serveur (utils/slug.js) :
 * « La Marsa », « la marsa » et « LA  MARSA » donnent « la-marsa ».
 */
export function slugify(name: string): string {
  return String(name)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
