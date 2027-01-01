import type { ParkConfig } from "../../core/types";
import { tr } from "../../locale";
import { residentData } from "./resident-data";
import photo0 from "../../../../public/assets/images/giant-panda-512.webp";
import photo1 from "../../../../public/assets/images/koala-512.webp";
import photo2 from "../../../../public/assets/images/golden-snub-nosed-monkey-512.webp";
import photo3 from "../../../../public/assets/images/arctic-fox-512.webp";
import photo4 from "../../../../public/assets/images/walrus-512.webp";
import photo5 from "../../../../public/assets/images/capybara-512.webp";
import photo6 from "../../../../public/assets/images/aldabra-giant-tortoise-512.webp";
import photo7 from "../../../../public/assets/images/black-necked-swan-512.webp";
import photo8 from "../../../../public/assets/images/emu-512.webp";
import photo9 from "../../../../public/assets/images/scalloped-hammerhead-512.webp";
import photo10 from "../../../../public/assets/images/horned-sea-star-512.webp";
import photo11 from "../../../../public/assets/images/sea-urchin-512.webp";

import savanna0 from "../../../../public/assets/images/giraffe-512.webp";
import savanna1 from "../../../../public/assets/images/zebra-512.webp";
import savanna2 from "../../../../public/assets/images/white-rhino-512.webp";
import savanna3 from "../../../../public/assets/images/asian-elephant-512.webp";
import savanna4 from "../../../../public/assets/images/hippopotamus-512.webp";
import savanna5 from "../../../../public/assets/images/african-lion-512.webp";
import savanna6 from "../../../../public/assets/images/ostrich-512.webp";
import savanna7 from "../../../../public/assets/images/oryx-512.webp";
import savanna8 from "../../../../public/assets/images/meerkat-512.webp";

const photos: Record<string, string> = {
  "giraffe": savanna0,
  "zebra": savanna1,
  "white-rhino": savanna2,
  "asian-elephant": savanna3,
  "hippopotamus": savanna4,
  "african-lion": savanna5,
  "ostrich": savanna6,
  "oryx": savanna7,
  "meerkat": savanna8,

  "giant-panda": photo0,
  koala: photo1,
  "golden-snub-nosed-monkey": photo2,
  "arctic-fox": photo3,
  walrus: photo4,
  capybara: photo5,
  "aldabra-giant-tortoise": photo6,
  "black-necked-swan": photo7,
  emu: photo8,
  "scalloped-hammerhead": photo9,
  "horned-sea-star": photo10,
  "sea-urchin": photo11,
};
export const residents = residentData(tr).map((r) => ({
  ...r,
  photo: photos[r.id],
}));
export const residentByKey = new Map(
  residents.map((r) => [r.theme + "/" + r.id, r]),
);

export function addResidents(config: ParkConfig) {
  for (const room of Object.values(config.interiors)) {
    const walk = room.walk;
    if (!walk) continue;
    for (const {
      theme,
      id,
      lesson,
      position: [x, y, z],
      size,
    } of residents) {
      if (theme !== walk.theme) continue;
      const at: [number, number, number] =
        theme === "ocean"
          ? [-20.7, 2.95, Math.sign(z) * 1.24]
          : theme === "aquarium"
            ? [1.72, 2.45, z]
            : [x, y + size + 0.24, z];
      (room.hotspots ??= []).push({
        id,
        title: lesson[0],
        desc: lesson[4],
        at,
      });
      if (
        theme !== "savanna" &&
        theme !== "ocean" &&
        theme !== "aquarium" &&
        id !== "black-necked-swan"
      ) {
        const radius = size * 0.55 + 0.32;
        (walk.avoids ??= []).push([x, z, radius, radius]);
      }
    }
  }
}
