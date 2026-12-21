# Backlog Flair

**Priorités :**
- **P0** : le MVP (sections 1 à 5 quater du cahier des charges).
- **P1, P2, P3** : ensuite, par ordre d'impact sur l'objectif de 500 € par mois.

**Difficulté :** S (une demi-journée), M (1 à 2 jours), L (3 jours ou plus).

**Statuts :**
- ✅ fait
- 🟡 base posée (schéma ou composant prêt)
- ⬜ à faire
- ⛔ exclu

**Phase :** le numéro de la phase du plan où la fonctionnalité sera codée.

Toute fonctionnalité non essentielle sera derrière un **feature flag** (`user_settings.feature_flags`), activable dans Réglages.

## Phase 1 — Fondations ✅

| ID | Fonctionnalité | Statut |
|---|---|---|
| — | Monorepo (`apps/web`, `packages/shared`, `bot/`), Next.js 16, TypeScript strict | ✅ |
| — | Projet Supabase `flair` (Paris), 25 tables, RLS partout, Realtime | ✅ |
| — | `CONTRAT-BOT.md`, `DESIGN.md`, tokens et composants de base | ✅ |
| — | Calculs d'argent partagés et testés (frais Vinted, marge, prix d'achat max, verdict) | ✅ |
| — | Connexion (un seul compte autorisé), coque mobile et ordinateur, thèmes clair et sombre | ✅ |
| INF-01 | Page État du bot (temps réel, commandes à distance, journal) | ✅ |
| — | Landing, page Risques, page Installer, manifest PWA et icônes | ✅ |
| — | Déploiement Vercel (flair-vinted.vercel.app, fonctions à Paris) | ✅ |

## Fait le 21/12/2026 (enchaînement des phases)

| Quoi | Statut |
|---|---|
| Refonte du design « Signal » (sombre, mono, HUD, accent citron) avec le plugin UI UX Pro Max | ✅ |
| Feed en temps réel : fonction SQL `feed()`, tri, filtre, pause (barre d'espace), son sur pépite, favoris, masquer, pagination | ✅ |
| Éditeur de filtres complet + import d'un lien de recherche Vinted (testé) | ✅ |
| Jarvis : classement des niches `niche_ranking()` (score 0-100 expliqué, notes demande/marge/concurrence, tendance 7 j), poids réglables | ✅ |
| « Surveiller cette niche » : crée un filtre pré-rempli depuis Jarvis | ✅ |
| Alerte « bot hors ligne » par pg_cron (chaque minute, une alerte par panne) | ✅ |
| Achats et ventes : stock, statuts, ventes multi-plateformes, dépenses, objectif du mois, ROI, argent immobilisé, stock dormant, export CSV | ✅ |
| Bot Windows (collecte, matches, statistiques de niches, push/Discord/Telegram, Ollama) | ⬜ prochaine étape, à faire avec le PC du bot allumé |

## A. Feed et monitoring

| ID | Fonctionnalité | P | Diff. | Phase | Statut |
|---|---|---|---|---|---|
| FEED-01 | Feed temps réel avec l'ancienneté affichée | P0 | M | 2 | 🟡 carte prête |
| FEED-02 | Un feed par filtre + vue « tous » | P0 | S | 2 | ⬜ |
| FEED-03 | Modes compact, grandes photos et liste | P1 | S | 2 | ⬜ |
| FEED-04 | Pause sans perdre les annonces arrivées | P0 | S | 2 | ⬜ |
| FEED-05 | Masquer une annonce, un vendeur ou une marque (glisser) | P0 | M | 2 | 🟡 table `hidden_items` |
| FEED-06 | Favoris avec note | P1 | S | 2 | 🟡 table `favorites` |
| FEED-07 | Badges : verdict, marge, achat max, contrefaçon, vitesse de la niche | P0 | M | 2-4 | 🟡 carte prête |
| FEED-08 | Remise en % par rapport au marché | P0 | S | 3 | 🟡 |
| FEED-09 | Aperçu rapide (toutes les photos, zoom) | P0 | M | 2 | ⬜ |
| FEED-10 | Historique des baisses de prix | P1 | S | 3 | 🟡 `listing_snapshots` |
| FEED-11 | Détection des doublons | P2 | M | bot | 🟡 `signals.duplicate_of` |
| FEED-12 | « Encore dispo ? » vérifié avant le clic | P2 | S | bot | ⬜ ⚠️ chaque vérification est une requête vers Vinted : seulement à l'ouverture de l'aperçu |
| FEED-13 | Tris (récent, marge, remise, score) | P0 | S | 2 | ⬜ |
| FEED-14 | Multi-pays | P3 | M | bot | ⬜ tu as demandé surtout la France : FR seulement au début |
| FEED-15 | Raccourcis clavier J/K/O/F/H | P1 | S | 2 | ⬜ |

## B. Filtres

| ID | Fonctionnalité | P | Diff. | Phase | Statut |
|---|---|---|---|---|---|
| FILT-01 | Filtres complets (mots-clés, marques, tailles…) | P0 | M | 2 | 🟡 format dans le contrat |
| FILT-02 | Import d'une URL de recherche Vinted | P0 | S | 2 | ⬜ |
| FILT-03 | Import et export CSV | P3 | S | — | ⬜ |
| FILT-04 | Modèles de filtres prêts à l'emploi | P1 | S | 4 | ⬜ générés par Jarvis à partir des vraies niches, pas écrits à la main |
| FILT-05 | Marge minimum et score Jarvis minimum | P0 | S | 3 | 🟡 |
| FILT-06 | « Mal référencées seulement » | P1 | S | 3 | 🟡 |
| FILT-07 | Planning d'un filtre | P2 | S | 2 | 🟡 colonne `schedule` |
| FILT-08 | Statistiques par filtre (trouvées, achetées, bénéfice) | P1 | M | 6 | ⬜ |
| FILT-09 | Filtres suggérés par Jarvis | P1 | M | 4 | ⬜ |

## C. Alertes

| ID | Fonctionnalité | P | Diff. | Phase | Statut |
|---|---|---|---|---|---|
| ALRT-01 | Push PWA, son, Discord, Telegram (pas d'e-mail payant) | P0 | M | 2 + bot | 🟡 tables prêtes |
| ALRT-02 | Baisse de prix d'une annonce suivie | P1 | S | bot | ⬜ |
| ALRT-03 | Nouvelle annonce d'un vendeur suivi | P2 | S | bot | ⬜ |
| ALRT-04 | Niveaux d'urgence | P0 | S | 2 | 🟡 `alert_level` |
| ALRT-05 | Heures calmes | P0 | S | 2 | 🟡 `quiet_hours` |
| ALRT-06 | Regroupement anti-spam | P1 | S | bot | ⬜ |
| ALRT-07 | Actions depuis la notification | P2 | S | 7 | ⬜ limité sur iPhone (iOS n'affiche pas les boutons d'action des notifications web) |
| ALRT-08 | Contenu complet de l'annonce (photos, description, prix détaillé…) | P0 | M | 2 + bot | 🟡 `listing_photos`, `description` |

## D. Achat assisté (toujours confirmé par toi)

| ID | Fonctionnalité | P | Diff. | Phase | Statut |
|---|---|---|---|---|---|
| BUY-01 | Bouton « Acheter » | P0 | S | 2 | ⬜ ouvre l'annonce dans l'app Vinted, puis 1 tap (pas de lien direct vers le paiement) |
| BUY-02 | Générateur d'offre + message | P1 | S | 6 | ⬜ |
| BUY-03 | Calculateur avant achat | P0 | S | 2 | 🟡 `pricing.ts` |
| BUY-04 | Messages types au vendeur | P1 | S | 6 | ⬜ |
| BUY-05 | Liste de courses avec budget | P2 | S | 6 | ⬜ |
| BUY-06 | Achat enregistré dans le CRM en 1 tap | P0 | S | 6 | 🟡 `stock_items.listing_id` |

## E. Jarvis

| ID | Fonctionnalité | P | Diff. | Phase | Statut |
|---|---|---|---|---|---|
| JRV-01 | Classement des niches (score réglable) | P0 | M | 3-4 | 🟡 `score_weights` |
| JRV-02 | Fiche niche complète | P0 | L | 4 | ⬜ |
| JRV-03 | Index de prix sur les ventes | P0 | M | 3 | 🟡 `niche_stats_daily` |
| JRV-04 | Estimateur de prix de revente | P0 | M | 3 | ⬜ |
| JRV-05 | Annonces mal référencées | P0 | M | 3 + bot | 🟡 `brand_aliases` + `pg_trgm` |
| JRV-06 | Chasseur de lots | P1 | M | 3 | 🟡 `signals.lot` |
| JRV-07 | Vendeurs pressés | P1 | S | bot | 🟡 `signals.seller_in_hurry` |
| JRV-08 | Niches qui montent ou qui chutent | P0 | M | 3 | ⬜ |
| JRV-09 | Calendrier saisonnier | P2 | M | — | ⬜ ⚠️ il faut environ un an de données pour être fiable : en attendant, ce sera une simple tendance sur 30 jours |
| JRV-10 | Comparaison entre pays | P3 | M | — | ⬜ dépend de FEED-14 |
| JRV-11 | Analyse des meilleurs vendeurs d'une niche | P2 | M | 4 | ⬜ |
| JRV-12 | Chat Jarvis (Ollama + outils SQL) | P0 | L | 5 | 🟡 `ai_jobs` |
| JRV-13 | Rapport du jour et de la semaine | P0 | M | 5 | ⬜ |
| JRV-14 | Mémoire de tes préférences | P2 | S | 5 | ⬜ |
| JRV-15 | Explication de chaque score | P0 | S | 3 | ⬜ |

## F. Authenticité et sécurité

| ID | Fonctionnalité | P | Diff. | Phase | Statut |
|---|---|---|---|---|---|
| AUTH-01 | Analyse du risque de contrefaçon (règles + vision locale) | P0 | L | bot | 🟡 |
| AUTH-02 | Fiches de référence par marque | P0 | M | 6 | 🟡 `auth_reference_points` |
| AUTH-03 | Check-list à la réception | P1 | S | 6 | ⬜ |
| AUTH-04 | Score de fiabilité du vendeur | P1 | M | 3 | 🟡 `sellers` |
| AUTH-05 | Photos volées sur internet | P2 | M | bot | ⬜ ⚠️ sans API payante, on ne peut détecter que les photos déjà vues dans notre base (empreinte perceptuelle) et les photos « catalogue » (fond blanc parfait) |
| AUTH-06 | Historique vrai ou faux → taux de réussite | P1 | S | 6 | 🟡 `stock_items.authenticity` |
| AUTH-07 | Rappel des délais de réclamation | P1 | S | 6 | ⬜ |

## G. Création d'annonces et photos

| ID | Fonctionnalité | P | Diff. | Phase | Statut |
|---|---|---|---|---|---|
| LIST-01 | Créateur d'annonce IA | P0 | L | bot + 6 | ⬜ |
| LIST-02 | Mots-clés gagnants de la niche | P0 | M | 3 | ⬜ |
| LIST-03 | Modèles de description | P1 | S | 6 | ⬜ |
| LIST-04 | Mise en forme des mesures | P2 | S | 6 | ⬜ |
| LIST-05 | Traduction | P3 | S | — | ⬜ ⚠️ un modèle 3B traduit mal : reportée |
| LIST-06 | Studio photo (rembg + OpenCV) | P0 | L | bot | ⬜ |
| LIST-07 | Coach photo | P1 | M | bot | ⬜ |
| LIST-08 | « Copier tout » | P0 | S | 6 | ⬜ |
| LIST-09 | Export Leboncoin + eBay (API officielle) | P3 | L | — | ⬜ module optionnel |
| LIST-10 | Meilleur moment pour publier | P1 | M | 3 | ⬜ |

## H. Stock et ventes (CRM)

| ID | Fonctionnalité | P | Diff. | Phase | Statut |
|---|---|---|---|---|---|
| CRM-01 | Fiche article | P0 | M | 6 | 🟡 `stock_items` |
| CRM-02 | Lots d'achat (coût réparti) | P1 | M | 6 | 🟡 `purchase_lots` |
| CRM-03 | Statuts | P0 | S | 6 | 🟡 |
| CRM-04 | Vente multi-plateformes | P0 | S | 6 | 🟡 `sales.platform` |
| CRM-05 | Alerte stock dormant chiffrée | P1 | M | 6 | ⬜ |
| CRM-06 | Baisse de prix intelligente | P1 | M | 6 | ⬜ |
| CRM-07 | Rappel « offre aux favoris » | P2 | S | 6 | ⬜ |
| CRM-08 | Suivi des envois | P2 | M | 6 | ⬜ |
| CRM-09 | Fiches acheteurs | P3 | S | — | ⬜ ⚠️ peu utile pour 50 ventes par mois : à confirmer |
| CRM-10 | Litiges et retours | P1 | S | 6 | 🟡 statuts `litige` et `retour` |
| CRM-11 | Scan code-barres / QR du stock | P2 | M | 7 | ⬜ |
| CRM-12 | Import des ventes passées (CSV) | P2 | M | 6 | ⬜ la lecture d'une capture d'écran par IA est reportée (trop lourde pour 8 Go) |

## I. Finances

| ID | Fonctionnalité | P | Diff. | Phase | Statut |
|---|---|---|---|---|---|
| FIN-01 | Tableau de bord « Objectif 500 € » | P0 | M | 6 | 🟡 `monthly_goal` |
| FIN-02 | Bénéfice, CA, ROI, panier moyen… | P0 | M | 6 | 🟡 `roi()` |
| FIN-03 | Stats par niche, marque, source, plateforme, filtre | P1 | M | 6 | ⬜ |
| FIN-04 | Argent immobilisé + valeur du stock | P0 | S | 6 | ⬜ |
| FIN-05 | Budget d'achat intelligent | P1 | M | 4 | ⬜ |
| FIN-06 | Dépenses annexes | P1 | S | 6 | 🟡 `expenses` |
| FIN-07 | Mode micro-entreprise (URSSAF, plafond) | P1 | S | 6 | ⬜ |
| FIN-08 | Seuils DAC7 | P1 | S | 6 | ⬜ (30 ventes ou 2 000 € par an) |
| FIN-09 | Factures automatiques | P3 | M | — | ⬜ |
| FIN-10 | Export comptable CSV / Excel | P0 | S | 6 | ⬜ |
| FIN-11 | Objectifs, séries, badges | P3 | S | — | ⬜ |

## J. Terrain (mobile)

| ID | Fonctionnalité | P | Diff. | Phase | Statut |
|---|---|---|---|---|---|
| FLD-01 | Scan photo → identification + prix de revente | P0 | L | 5 + bot | 🟡 `ai_jobs` priorité 1 |
| FLD-02 | Scan code-barres | P2 | M | 7 | ⬜ |
| FLD-03 | Simulateur de lot | P1 | S | 4 | ⬜ |
| FLD-04 | Mode hors ligne (prix de référence en cache) | P1 | M | 7 | ⬜ |
| FLD-05 | Carnet de sources | P2 | S | 6 | ⬜ |

⚠️ **FLD-01 en moins de 10 s** : avec un modèle vision 3B sur un PC sans carte graphique, compte plutôt 15 à 40 s. On mesurera le vrai temps et on affichera une estimation.

## K. Bot et infrastructure

| ID | Fonctionnalité | P | Diff. | Phase | Statut |
|---|---|---|---|---|---|
| INF-01 | Page État du bot | P0 | M | 1 | ✅ |
| INF-02 | Rythme réglable + arrêt automatique | P0 | S | bot | 🟡 `bot_interval_s`, `backoff_until` |
| INF-03 | Journal lisible | P0 | S | 1 | ✅ |
| INF-04 | Alerte si le bot tombe | P0 | S | 3 | ⬜ (`pg_cron` vérifie le battement et écrit une alerte) |
| INF-05 | Sauvegarde de la base | P2 | S | bot | ⬜ l'offre gratuite n'a pas de sauvegarde automatique : `pg_dump` hebdomadaire depuis le PC |

## L. Confort

| ID | Fonctionnalité | P | Diff. | Phase | Statut |
|---|---|---|---|---|---|
| UX-01 | Palette ⌘K | P0 | M | 7 | ⬜ |
| UX-02 | Thème sombre, clair, auto | P0 | S | 1 | ✅ |
| UX-03 | Français et anglais | P3 | M | — | ⬜ outil personnel en français : reporté |
| UX-04 | Tutoriel au premier lancement | P2 | M | 7 | ⬜ |
| UX-05 | Centre d'aide | P2 | M | 7 | ⬜ |
| UX-06 | Widgets d'accueil | P3 | M | — | ⬜ |
| UX-07 | Rapport mensuel PDF | P2 | M | 7 | ⬜ |

## M. SaaS (plus tard)

| ID | Fonctionnalité | P | Statut |
|---|---|---|---|
| SAAS-01 | Multi-utilisateurs | P3 | 🟡 `user_id` + RLS partout. Il faudra retirer le verrou « un seul compte » (trigger `single_user_guard`) |
| SAAS-02 | Abonnements | P3 | ⬜ ⚠️ Vercel Hobby interdit l'usage commercial : il faudra passer à Vercel Pro (payant) |
| SAAS-03 à 05 | Parrainage, admin, limites | P3 | ⬜ |

## ⛔ Exclu volontairement

- Achat automatique sans clic.
- Multi-comptes, rotation de comptes, générateur de comptes.
- Usurpation d'empreinte, proxys.
- Auto-follow, auto-like, messages ou offres en masse.
- Republication en boucle.
- Publication automatique sur Vinted ou Leboncoin.

**Raison :** ces fonctions vont contre les conditions d'utilisation de Vinted et mettent ton compte en danger.
