/**
 * Normalise un nom de spot pour détecter les doublons :
 * « Saint-Malo », « saint malo » et « SAINT  MALO » donnent tous
 * « saint-malo ». Minuscules, accents retirés, tout ce qui n'est pas
 * lettre ou chiffre devient un tiret unique.
 * @param {string} name
 * @return {string}
 */
export function slugify(name) {
  return String(name)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
