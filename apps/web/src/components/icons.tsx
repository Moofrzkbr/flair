/**
 * Icônes maison, trait de 1,5 px, dessinées sur une grille 20×20.
 * Pas de bibliothèque : 1 Ko au lieu de 30, et un dessin cohérent avec le ruban.
 */
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = { width: 20, height: 20, viewBox: "0 0 20 20", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

/** Feed : une pile d'annonces */
export const IconFeed = (p: P) => (<svg {...base} {...p}><rect x="3" y="3" width="6" height="7" rx="1" /><rect x="11" y="3" width="6" height="7" rx="1" /><path d="M3 14h14M3 17h9" /></svg>);
/** Jarvis : une règle de tailleur et un repère */
export const IconJarvis = (p: P) => (<svg {...base} {...p}><path d="M2.5 13.5h15v3h-15z" /><path d="M5 13.5v1.5M8 13.5v1M11 13.5v1.5M14 13.5v1" /><path d="M10 3.5l3 5H7z" /></svg>);
/** Achats : une étiquette */
export const IconAchats = (p: P) => (<svg {...base} {...p}><path d="M3 4.5v5.2l7.3 7.3 6.2-6.2L9.2 3.5H4a1 1 0 0 0-1 1z" /><circle cx="6.6" cy="7.1" r="1.1" /></svg>);
/** Réglages : deux curseurs */
export const IconReglages = (p: P) => (<svg {...base} {...p}><path d="M3 6h14M3 14h14" /><circle cx="7" cy="6" r="2" fill="var(--toile)" /><circle cx="13" cy="14" r="2" fill="var(--toile)" /></svg>);
export const IconFiltres = (p: P) => (<svg {...base} {...p}><path d="M3 4.5h14l-5.5 6.5v5l-3-1.5V11z" /></svg>);
export const IconBot = (p: P) => (<svg {...base} {...p}><rect x="3.5" y="6" width="13" height="9.5" rx="2" /><path d="M10 6V3.5M7.5 10.5h.01M12.5 10.5h.01" /></svg>);
export const IconExterne = (p: P) => (<svg {...base} {...p}><path d="M11 3.5h5.5V9M16.5 3.5L9 11M14 12v3.5a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1H8" /></svg>);
export const IconCoeur = (p: P) => (<svg {...base} {...p}><path d="M10 16.5s-6-3.6-6-8A3.5 3.5 0 0 1 10 6a3.5 3.5 0 0 1 6 2.5c0 4.4-6 8-6 8z" /></svg>);
export const IconMasquer = (p: P) => (<svg {...base} {...p}><path d="M3 3l14 14M8.2 5.2A8 8 0 0 1 10 5c4.5 0 7 5 7 5a12 12 0 0 1-2.2 2.8M5.3 6.6C3.8 7.8 3 10 3 10s2.5 5 7 5c1 0 2-.2 2.8-.6" /></svg>);
export const IconPhotos = (p: P) => (<svg {...base} {...p}><rect x="3" y="5" width="11" height="11" rx="1" /><path d="M6 3h11v11" /></svg>);
export const IconSoleil = (p: P) => (<svg {...base} {...p}><circle cx="10" cy="10" r="3.2" /><path d="M10 2.5v1.5M10 16v1.5M2.5 10H4M16 10h1.5M4.7 4.7l1 1M14.3 14.3l1 1M4.7 15.3l1-1M14.3 5.7l1-1" /></svg>);
export const IconLune = (p: P) => (<svg {...base} {...p}><path d="M16 12.5A6.5 6.5 0 0 1 7.5 4a6.5 6.5 0 1 0 8.5 8.5z" /></svg>);
export const IconAuto = (p: P) => (<svg {...base} {...p}><circle cx="10" cy="10" r="6.5" /><path d="M10 3.5v13A6.5 6.5 0 0 0 10 3.5z" fill="currentColor" /></svg>);
