# Design « Signal » (refonte du 21/12/2026)

Direction choisie avec le plugin UI UX Pro Max (recommandation : tableau de bord sombre, chiffres en mono, un seul accent), adaptée pour ne pas faire « généré par IA ».

- **Fond** noir mat `#08090a` (pas de bleu nuit), grille fine de 32 px comme du papier millimétré. Sombre par défaut, clair en option.
- **Un seul accent** : le signal citron `#c6f432`. Il veut dire « bonne affaire / achat max / en ligne ». Jamais décoratif.
- **Polices** : Geist pour les mots, Geist Mono pour tous les chiffres (`.chiffres`) et les étiquettes d'instrument (`.etiquette`, capitales espacées).
- **Cadres HUD** (`.hud`) : coins marqués comme un viseur, arêtes nettes (rayons 2–3 px), filets de 1 px.
- **Mouvement** : voyant qui respire (`.voyant`), balayage sur la règle de la landing, rien d'autre. Désactivé si « réduire les animations ».
- Interdits conservés : pas de dégradés violets, pas de verre dépoli décoratif, pas d'emoji, pas de cartes « +12 % ».

Les noms de tokens (craie, toile, encre, ruban…) sont gardés de l'ancien système pour ne pas tout renommer : `ruban` = le signal.

---

# Design system « Signal »

**L'idée :** l'outil d'un tailleur pointilleux. La craie, la toile, l'encre et un **ruban de mesure jaune**. Flair mesure les prix comme un tailleur mesure un vêtement. Toute l'identité découle de cette image, et l'élément signature est le **réglet de prix**.

Les tokens sont dans `apps/web/src/app/globals.css`. La page de référence est `/design-system`, visible seulement en développement.

## Couleurs

| Token | Clair | Sombre | Usage |
|---|---|---|---|
| `craie` | `#ecebe6` | `#131412` | fond de page (un gris craie, pas un crème) |
| `toile` | `#ffffff` | `#1b1c19` | cartes, panneaux |
| `toile-2` | `#f6f5f1` | `#222320` | champs, zones en retrait |
| `encre` | `#17181b` | `#e9e7e0` | texte principal, bouton principal |
| `fil` | `#5f5f5a` | `#a3a198` | texte secondaire (contraste AA) |
| `trait` / `trait-fort` | `#d4d2ca` / `#b9b7ad` | `#2f302c` / `#45463f` | filets, graduations |
| `ruban` | `#f2b300` | `#f2b300` | **le seul accent** |
| `perte` | `#b42318` | `#f97066` | argent perdu, erreurs (jamais décoratif) |
| `ok` | `#1f6f43` | `#4ac287` | uniquement le point « bot en ligne » |

**Règle du ruban :** le jaune signale ce qui compte pour gagner de l'argent, et rien d'autre : le badge « Pépite », le trait « prix d'achat max », « Mal référencée », le focus clavier et l'onglet actif. Si tout est jaune, plus rien ne l'est.

Texte posé sur du jaune : toujours `ruban-encre` (encre foncée), dans les deux thèmes.

## Typographie

Une seule famille : **Schibsted Grotesk**, une grotesque de presse au dessin net et légèrement condensé, avec de vrais chiffres. Les graisses ont chacune un rôle :

| Rôle | Taille | Graisse |
|---|---|---|
| Titre de page | 28 → 36 px | 800, interlettrage −0,03 em |
| Prix d'une carte | 18 → 22 px | 700 |
| Texte | 15 px | 400 |
| Interface (boutons, navigation) | 13 à 15 px | 500 à 600 |
| Graduations, légendes | 11 px | 400 |

- Chiffres alignés en colonne (`tabular-nums`) **seulement dans les tableaux** (`table`, `.colonnes`). Les gros prix restent proportionnels, sinon la virgule tabulaire donne « 16 , 30 ».
- Les montants suivent le format français : `16,30 €`, `+21,40 €`, `−3,10 €` (vrai signe moins).
- Pas de capitales pour les étiquettes et pas de « sur-titres » au-dessus des titres.

## Espaces, rayons, ombres

- Espacement en base 4 px (l'échelle Tailwind).
- Rayons **hiérarchisés** : 2 px pour les badges, 4 px pour les photos et les champs, 6 px pour les cartes et les boutons, 10 px pour les feuilles mobiles. Jamais de `rounded-2xl` partout.
- Ombres : `shadow-1` (un simple filet) pour les cartes, `shadow-2` seulement pour ce qui flotte (menus, aperçus). Pas d'ombres colorées.

## Mouvement

| Token | Durée | Usage |
|---|---|---|
| `instant` | 90 ms | survol, pression |
| `rapide` | 160 ms | ouverture d'un menu |
| `pose` | 280 ms | une nouvelle annonce arrive dans le feed : elle « se pose » (`.anim-pose`) |

Un seul mouvement automatique, l'arrivée d'une annonce, car c'est l'information. Les squelettes de chargement sont un « fil » qui passe. `prefers-reduced-motion` coupe tout.

## Composants

- **Réglet de prix** (`components/reglet.tsx`) : une règle graduée.
  - La bande foncée va de P25 à P75 des prix vendus de la niche.
  - Le trait gris est la médiane.
  - Le trait jaune est le prix d'achat max.
  - Le triangle d'encre est l'annonce.
- **Carte d'annonce** (`components/listing-card.tsx`) :
  - une photo 4:5, qui est la star ;
  - l'ancienneté (« 4 s ») en haut à gauche ;
  - le verdict en bas à gauche de la photo ;
  - la marque en gras et la taille ;
  - le prix total (frais et port inclus) et la marge ;
  - le réglet ;
  - les détails sous un filet.
- **État vide** (`EmptyState`) : il dit ce qui manque et quoi faire. Les étapes ne sont numérotées que si c'est vraiment une suite dans l'ordre.
- **Boutons** : `primaire` (encre), `ruban` (une seule action mise en avant par écran au maximum), `secondaire`, `discret`. Hauteur de 44 px minimum.
- **Navigation** : barre du bas sur téléphone (Feed, Jarvis, Achats, Réglages), avec un bout de ruban jaune sur l'onglet actif ; barre latérale sur ordinateur.
- **Icônes** : dessinées à la main (`components/icons.tsx`), trait de 1,5 px sur une grille 20×20. Pas d'émojis.

## Interdits

Ne jamais utiliser :
- de dégradés violet ou bleu, de fonds « aurora » ni de glassmorphism ;
- Inter ou Poppins par défaut ;
- d'icônes dans des carrés colorés ;
- de héros « Supercharge your… » suivi de trois cartes identiques ;
- de cartes de stats « +12 % ↑ » sans contexte ;
- de fausses données dans le produit (la page `/design-system` n'existe qu'en développement) ;
- de fondu sur chaque élément au scroll.
