import { atelier, roue } from "./engrenage.js"; import { prototypes, eclate } from "./appareils.js"; import { film } from "./film.js";
window.SHW_SCENES = { atelier, prototypes, eclate, film: (S) => film(S, roue) };
