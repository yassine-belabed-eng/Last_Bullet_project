// Material colors of the 3D figurine and its props. three.js cannot read CSS tokens,
// so the figurine palette lives here, matched to the tokens in src/styles.css.
export const palette = {
  skin: "#f6c6a4",
  blush: "#f08a7c",
  nose: "#eeb08c",
  ink: "#17130f",
  jacket: "#1f1b18",
  trousers: "#4b4845",
  vest: "#5f5b57",
  shirt: "#f6f0e3",
  cane: "#c4642e",
  yellow: "#f2c935",
  wood: "#8b5a32",
  woodDark: "#6e4526",
  bronze: "#c08a3e",
  eye: "#ffffff",
  mouth: "#5a1f1a",
} as const;
