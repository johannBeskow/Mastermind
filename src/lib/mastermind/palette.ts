export type ColorKey = "green" | "magenta" | "blue" | "yellow" | "red" | "white" | "cyan" | "orange";

export interface PegColor {
  /** i18n key for the color name (colors.<key>). */
  key: ColorKey;
  hex: string;
  /** Text color for the number drawn on the peg. */
  ink: string;
}

export const PEG_COLORS: readonly PegColor[] = [
  { key: "green", hex: "#2fd655", ink: "#ffffff" },
  { key: "magenta", hex: "#e24cf0", ink: "#ffffff" },
  { key: "blue", hex: "#2f6bff", ink: "#ffffff" },
  { key: "yellow", hex: "#ffc533", ink: "#ffffff" },
  { key: "red", hex: "#e8000b", ink: "#ffffff" },
  { key: "white", hex: "#f4f4f8", ink: "#111133" },
  { key: "cyan", hex: "#22c7e8", ink: "#ffffff" },
  { key: "orange", hex: "#ff7a1a", ink: "#ffffff" },
];
