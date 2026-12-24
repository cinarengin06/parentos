export const palettes = [
  { ink: "#0F2B4C", accent: "#A5372F", cover: "#F5F6F8" },
  { ink: "#193C33", accent: "#267D78", cover: "#E8F4ED" },
  { ink: "#563D29", accent: "#A86D43", cover: "#FFE4D3" },
  { ink: "#112D57", accent: "#085AB9", cover: "#DBEDFF" },
  { ink: "#472350", accent: "#932C76", cover: "#FAE5F4" },
  { ink: "#622444", accent: "#B01B5B", cover: "#FFE1EB" },
  { ink: "#143A4A", accent: "#02676F", cover: "#CFF5F5" },
  { ink: "#4C2B13", accent: "#A14211", cover: "#FFE6B2" },
  { ink: "#433953", accent: "#694F96", cover: "#EEE6FA" },
  { ink: "#234334", accent: "#23703E", cover: "#E2F7CE" },
  { ink: "#571F31", accent: "#BD203C", cover: "#FFE0D9" },
] as const;
export function tint(base: string, overlay: string, amount: number) {
  return (
    "#" +
    [1, 3, 5]
      .map((i) =>
        Math.round(
          parseInt(base.slice(i, i + 2), 16) * (1 - amount) +
            parseInt(overlay.slice(i, i + 2), 16) * amount,
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}


export const names=['Mercan','Adaçayı','Şeftali','Teknoloji','Sanat','Çiçek Bahçesi','Uzay Macerası','Yarışma','Duygusal','Mutlu Anlar','Coşku'];
export const symbols=['heart','leaf','sunny','hardware-chip','color-palette','flower','rocket','trophy','moon','happy','balloon'];
