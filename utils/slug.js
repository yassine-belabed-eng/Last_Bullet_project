/**
 * Normalise un nom de spot pour détecter les doublons :
 * « La Marsa », « la marsa » et « LA  MARSA » donnent tous
 * « la-marsa ». Minuscules, accents retirés, tout ce qui n'est pas
 * lettre ou chiffre devient un tiret unique.
 * @param {string} name
 * @return {string}
 */
export function slugify(name) {
  return String(name)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}
