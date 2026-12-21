import type { Condition } from "@flair/shared";

/** Annonce telle que le bot la comprend, quel que soit le format de Vinted. */
export type VItem = {
  id: number;
  url: string;
  title: string;
  description: string | null;
  price: number;
  currency: string;
  brandTitle: string | null;
  vintedBrandId: number | null;
  vintedCatalogId: number | null;
  catalogTitle: string | null;
  size: string | null;
  vintedSizeId: number | null;
  condition: Condition | null;
  color: string | null;
  material: string | null;
  photos: { url: string; thumb: string | null; width: number | null; height: number | null }[];
  postedAt: Date | null;
  favourites: number | null;
  views: number | null;
  seller: { id: number; login: string } | null;
  country: string | null;
  /** pour la détection des ventes */
  state: "active" | "reserved" | "sold" | "removed";
};

export type VUser = {
  id: number;
  login: string;
  rating: number | null; // 0-5
  reviews: number;
  country: string | null;
  city: string | null;
  itemsCount: number | null;
  lastActiveAt: Date | null;
};

/** Erreur Vinted : `status` 429/403 déclenche une pause automatique. */
export class VintedError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/**
 * Toute la couche Vinted passe par cette interface (CONTRAT-BOT §6).
 * Si Vinted change son format, on remplace l'implémentation sans toucher au reste.
 */
export interface VintedSource {
  search(opts: { catalogId: number; page?: number; perPage?: number }): Promise<VItem[]>;
  /** Recherche avec les paramètres d'un lien Vinted (filtre importé), toujours triée par date */
  searchQuery(params: Record<string, string | string[]>): Promise<VItem[]>;
  /** null = annonce introuvable (supprimée) */
  getItem(id: number): Promise<VItem | null>;
  getUser(id: number): Promise<VUser | null>;
}
