/**
 * Normalise un nom de spot, comme le serveur (utils/slug.js) :
 * « Saint-Malo », « saint malo » et « SAINT  MALO » donnent « saint-malo ».
 */
export function slugify(name: string): string {
  return String(name)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
