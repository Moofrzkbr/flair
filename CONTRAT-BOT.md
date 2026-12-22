# Contrat entre le bot et le site

Le site (Vercel) et le bot (PC Windows) ne se parlent **jamais directement**. Tous les deux lisent et écrivent dans **Supabase**. Ce fichier décrit exactement ce que le bot doit écrire et lire. Le bot peut être codé plus tard, dans `bot/`, sans toucher au site, à condition de respecter ce contrat.

Le schéma de référence est dans `supabase/migrations/`, et les types TypeScript dans `packages/shared/src/database.ts` (le bot les importe aussi).

---

## 1. Connexion et sécurité

| | Site | Bot |
|---|---|---|
| Clé | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (publique) | `SUPABASE_SERVICE_ROLE_KEY` (**secrète**) |
| RLS | s'applique | ignorée (la clé service_role passe outre) |
| Où est la clé | Vercel + `.env.local` | `bot/.env` sur le PC uniquement |

- La clé service_role ne doit **jamais** apparaître dans `apps/web`, dans un commit ou dans GitHub.
- Pour pg-boss (file de tâches), le bot utilise la chaîne de connexion Postgres **Session pooler** (port 5432, `aws-0-eu-west-3.pooler.supabase.com`). La connexion directe `db.xxx.supabase.co` est en IPv6 seulement sur l'offre gratuite et ne marche pas sur beaucoup de box.
- L'identifiant de l'utilisateur (`user_id`) se lit une fois au démarrage : `select user_id from user_settings limit 1` (un seul compte est autorisé).

---

## 2. Ce que le bot ÉCRIT

### 2.1 Battement de cœur : `bot_status` (toutes les 30 s)

Une seule ligne, `id = 'main'`, en `upsert` :

| Colonne | Contenu |
|---|---|
| `heartbeat_at` | `now()` à chaque battement. **Le site affiche « Hors ligne » après 90 s sans battement.** |
| `version` | version du bot (`package.json` de `bot/` + hash git court) |
| `started_at` | heure de démarrage du processus |
| `last_request_at` | dernière requête vers Vinted |
| `listings_last_hour`, `requests_last_hour`, `errors_last_hour` | compteurs glissants sur 60 min |
| `backoff_until` | rempli après une réponse 429 ou 403 de Vinted (pause automatique), sinon `null` |
| `ram_free_mb`, `ram_total_mb`, `disk_free_gb` | mesurés avec `os.freemem()` et `os.totalmem()`, et l'espace disque |
| `ai_state` | `pret`, `occupe`, `pause_ram` (RAM libre < 1,5 Go) ou `hors_ligne` (Ollama ne répond pas) |
| `ai_model_text`, `ai_model_vision` | ex. `qwen2.5:3b`, `qwen2.5vl:3b` |
| `ai_avg_ms` | durée moyenne des 20 dernières tâches IA |
| `message` | phrase courte en français affichée sur la page « État du bot » |

### 2.2 Journal : `bot_events`

Une ligne par événement important (démarrage, arrêt, erreur, pause Vinted, mise à jour). `level` vaut `info`, `warn` ou `error`, et `message` est écrit en français lisible. Le bot supprime les événements de plus de 14 jours.

### 2.3 Annonces : `listings`, `listing_photos`, `sellers`, `listing_snapshots`

**Deux flux de collecte :**

1. **Collecte marché (pour Jarvis)** : le bot parcourt les nouvelles annonces du catalogue **Vêtements** de Vinted France (femmes, hommes, enfants), triées par date. Il n'a pas besoin de filtre : c'est ce qui permet à Jarvis de **découvrir les niches tout seul**. Il enregistre chaque annonce avec sa marque et sa catégorie.
2. **Feed (pour l'utilisateur)** : pour chaque filtre actif, le bot vérifie si l'annonce correspond (section 3) et écrit un `filter_matches`.

**Ordre d'écriture d'une nouvelle annonce (vitesse d'abord) :**

1. `sellers` en upsert, si on a les infos du vendeur.
2. `listings` en upsert avec les infos du résultat de recherche : `id`, `url`, `title`, `price`, `buyer_fee`, `shipping_estimate`, `brand_id`, `brand_raw`, `category_id`, `size`, `condition`, `first_photo_url`, `photo_count`, `posted_at`, `seller_id`, `country`.
   - `buyer_fee` se calcule avec `buyerFee()` de `@flair/shared`. **Ne pas réécrire la formule.**
   - `total_price` est calculé par Postgres : ne pas l'envoyer.
3. Si l'annonce correspond à un filtre : `filter_matches` **tout de suite**. Le site affiche la carte avec la première photo.
4. Puis, **seulement pour les annonces qui correspondent à un filtre**, le bot récupère la fiche détaillée et complète `description`, `color`, `material`, `favourites_count`, `views_count`, `details_fetched_at`, ainsi que **toutes** les photos dans `listing_photos` (`position` 0, 1, 2… avec `url` et `thumb_url`). La carte se complète en temps réel.

**Valeurs autorisées :**
- `condition` : `neuf_etiquette`, `neuf`, `tres_bon`, `bon`, `satisfaisant`.
- `status` : `active`, `reserved`, `sold`, `removed`.

**Les photos ne sont jamais téléchargées ni copiées.** On enregistre seulement les liens Vinted.

**Référentiels :** `brands` et `categories` sont remplis par le bot à la volée (upsert sur `vinted_brand_id` et `vinted_catalog_id`). `categories.path` est le chemin lisible (« Hommes > Manteaux et vestes > Vestes en jean »).

### 2.4 Détection des ventes (le cœur de Jarvis)

Le bot **repasse** sur les annonces actives pour savoir lesquelles partent :

| Âge de l'annonce | Fréquence de vérification |
|---|---|
| moins de 24 h | toutes les 2 h |
| de 1 à 7 jours | toutes les 12 h |
| de 7 à 30 jours | toutes les 48 h |

À chaque passage :
- il écrit une ligne dans `listing_snapshots` (`price`, `status`, `favourites_count`) **seulement si quelque chose a changé** (pour économiser la base) ;
- si le prix a baissé, il incrémente `price_drops` ;
- si l'annonce est vendue, il passe `status = 'sold'` et remplit `sold_detected_at = now()` ;
- si elle a disparu sans être marquée vendue, il passe `status = 'removed'` (ce n'est **pas** compté comme une vente) ;
- il met à jour `last_checked_at`.

### 2.5 Signaux : `listings.signals` (JSON)

Calculés par le bot sans IA :

```json
{
  "misspelled_brand": "carhart",
  "lot": { "pieces": 5 },
  "seller_in_hurry": true,
  "counterfeit_risk": "moyen",
  "duplicate_of": 123456789
}
```

- **Faute de marque** : on compare `brand_raw` et le titre aux `brand_aliases`, avec `similarity()` de `pg_trgm` (seuil 0,45).
- **Lot** : mots « lot », « x3 », « vide dressing ».
- **Vendeur pressé** : « déménagement », « urgent », « tout doit partir », ou au moins 2 baisses de prix.

### 2.6 Alertes : `alerts` + envoi des notifications

Pour chaque `filter_matches` créé :

1. Le bot écrit une ligne `alerts` (`user_id`, `listing_id`, `filter_id`, `level` = celui du filtre, `title`, `body`, `channels`).
2. Il envoie les notifications **lui-même**, avec les canaux de `user_settings.channels` :
   - **Web Push** (bibliothèque `web-push` + clés VAPID dans `bot/.env`) vers chaque ligne de `push_subscriptions`. Contenu : photo principale, prix total, marge, titre. Un tap ouvre `/annonce/{id}`. Un abonnement qui répond 404 ou 410 est supprimé.
   - **Discord** (`user_settings.discord_webhook`) : album de toutes les photos, description, prix et lien.
   - **Telegram** (`user_settings.telegram_chat_id`) : même contenu, avec `sendMediaGroup`.
3. **Heures calmes** (`user_settings.quiet_hours`) : seules les alertes de niveau `pepite` sonnent la nuit.

---

## 3. Ce que le bot LIT

### 3.1 Filtres : `filters`

Le bot lit les filtres `is_active = true`, puis **écoute les changements en temps réel** (Realtime sur la table `filters`) pour réagir sans redémarrer.

Format de `criteria` (tous les champs sont facultatifs) :

```ts
{
  keywords?: string[];      // tous présents dans le titre ou la description
  exclude?: string[];       // aucun présent
  brand_ids?: number[];     // brands.id
  sizes?: string[];
  conditions?: ("neuf_etiquette"|"neuf"|"tres_bon"|"bon"|"satisfaisant")[];
  category_ids?: number[];  // categories.id, sous-catégories incluses
  colors?: string[]; materials?: string[];
  price_min?: number; price_max?: number;  // sur le prix affiché
  countries?: string[];     // "FR" par défaut
  min_photos?: number; min_rating?: number; min_reviews?: number;
  min_margin?: number;      // marge estimée minimum (€)
  min_score?: number;       // score de la niche minimum (0-100)
  misspelled_only?: boolean;
}
```

`schedule` (facultatif) : `{ "days": [1,2,3,4,5], "from": "08:00", "to": "23:00" }`. En dehors de ces créneaux, le filtre est ignoré.

### 3.2 Réglages : `user_settings`

`bot_interval_s` (secondes entre deux requêtes vers Vinted), `min_margin`, `default_shipping`, `channels`, `quiet_hours`. À relire toutes les 5 minutes, ou en temps réel.

### 3.3 Commandes à distance : `bot_commands`

À chaque battement, le bot lit `status = 'en_attente'`, passe la commande en `en_cours` (`picked_at`), l'exécute, puis la passe en `termine` ou `echec` (`done_at`, `result` en français).

| `command` | Action |
|---|---|
| `redemarrer` | `pm2 restart flair-bot` |
| `mettre_a_jour` | `git pull`, `npm install`, puis redémarrage |
| `pause` / `reprendre` | suspend ou relance la collecte |
| `diagnostic` | lance `npm run doctor` et écrit le résumé dans `result` |

---

## 4. File de tâches IA : `ai_jobs`

Le site (ou le téléphone) **crée** une tâche. Le PC du bot la **prend**, la traite avec Ollama et **écrit** le résultat. Le site l'affiche en temps réel. Le téléphone n'a jamais besoin de joindre le PC.

**Prendre une tâche sans conflit** (une seule à la fois) :

```sql
update ai_jobs set status = 'en_cours', started_at = now()
where id = (
  select id from ai_jobs where status = 'en_attente'
  order by priority, created_at
  for update skip locked limit 1
)
returning *;
```

**Priorités** (1 = la plus urgente) :

| `kind` | priorité |
|---|---|
| `scan_terrain` | 1 |
| `authenticite` | 2 |
| `chat` | 3 |
| `annonce`, `coach_photo` | 4 |
| `studio_photo` | 5 |
| `rapport` | 9 |

**Règles pour un PC de 8 Go de RAM :**
- `OLLAMA_MAX_LOADED_MODELS=1`, `OLLAMA_NUM_PARALLEL=1`, et un `keep_alive` court (`"2m"`).
- Uniquement des petits modèles quantifiés (environ 3B en Q4). Pas de 7B ni plus.
- Si `os.freemem()` passe sous 1,5 Go : aucune nouvelle tâche, `bot_status.ai_state = 'pause_ram'`. **La collecte passe toujours avant l'IA.**
- Fin de tâche : remplir `result`, `model`, `duration_ms`, `ram_used_mb`, `finished_at` et `status = 'termine'`. En cas d'erreur : `status = 'echec'` et `error` en français.
- Une tâche `en_cours` depuis plus de 5 minutes (le bot a planté) repasse en `en_attente`.
- **Tous les chiffres d'une réponse IA viennent du SQL**, jamais du modèle.

---

## 5. Limites de l'offre gratuite Supabase (500 Mo)

- Les annonces `active` ou `removed` vues il y a plus de 30 jours, sans `filter_matches`, sans favori et sans lien avec un article du stock, sont supprimées chaque nuit (tâche `pg_cron`, ajoutée en phase 3). Les ventes restent résumées dans `niche_stats_daily`.
- Les `listing_snapshots` de plus de 30 jours sont supprimés.
- Le site affiche l'espace utilisé dans Réglages (`rpc('storage_usage')`).

## 6. Règles d'accès à Vinted (non négociables)

- Un seul compte (celui de l'utilisateur), un rythme réglable (`bot_interval_s`), un cache, un arrêt automatique (backoff exponentiel) sur 429 ou 403.
- Aucun contournement anti-bot : pas d'usurpation d'empreinte navigateur, pas de rotation de proxys, pas de multi-comptes.
- Aucune action automatique sur Vinted : ni achat, ni message, ni offre, ni like, ni follow.
- Toute la couche Vinted passe par une interface `VintedSource` (`search()`, `getItem()`, `getUser()`), remplaçable si Vinted change son format.

## Ajouts phase 2 (feed et filtres)

- Le site lit le feed avec la fonction SQL `public.feed()` (migration `20261221000003_feed.sql`). Le bot n'a rien à appeler : il doit seulement remplir `filter_matches` (avec `est_margin`, `max_buy_price`, `discount_pct`, `verdict`) et `niche_stats_daily`.
- Nouveaux champs possibles dans `filters.criteria` :
  - `brands: string[]` — marques écrites en clair. Le bot les compare à `brands.name` et `brand_aliases` (insensible à la casse et aux accents).
  - `vinted_brand_ids`, `vinted_catalog_ids`, `vinted_size_ids: number[]` — repris d'un lien de recherche Vinted importé. Le bot les compare aux identifiants Vinted de l'annonce (`brands.vinted_brand_id`, `categories.vinted_catalog_id`).
  - `sizes` est toujours en capitales (« M », « W32 »).
- Les annonces masquées (`hidden_items`) et les favoris (`favorites`) sont gérés par le site seul.

## Ajouts étape 2 (bot écrit le 21/12/2026)

- **Pas de pm2 ni de pg-boss** : sur Windows, le bot est lancé par une tâche planifiée (`FlairBot`) qui exécute `bot/run.ps1`, une boucle qui relance le bot dès qu'il s'arrête. Les commandes `redemarrer` et `mettre_a_jour` arrêtent simplement le processus. La file IA utilise la fonction SQL `claim_ai_job()` (avec `for update skip locked`).
- **Fonctions SQL réservées au bot** (clé service_role, migration `20261221000005_bot.sql`) : `refresh_niche_stats(jour)`, `claim_ai_job()`, `guess_brand(texte)`, `purge_old()`.
- **pg_cron** calcule `niche_stats_daily` toutes les 30 min (prix vendus sur 30 jours glissants) et purge la base chaque nuit à 3 h 20. Le bot n'a donc pas à calculer les statistiques.
- **Niche = marque × catégorie** (clé `b{brand_id}:c{category_id}`), sans la taille, pour réunir assez de ventes vite.
- **Mots-clés d'un filtre** : l'annonce passe si elle contient **l'une** des expressions, et une expression passe si tous ses mots sont présents (logique dans `packages/shared/src/match.ts`, testée).
- **Plafond** `MARKET_MAX_PER_DAY` (6 000 par défaut) pour les annonces hors filtre.
- Notifications : Discord et Telegram. Web Push pas encore branché (il faudra un service worker côté site).

## Connexion sans clé secrète (22/12/2026)

Le bot peut se connecter avec le **compte Flair** (`FLAIR_EMAIL` + `FLAIR_PASSWORD` dans `bot/.env`) et la clé publique, au lieu de la clé service_role. RLS reste active : la migration `20261222000006_bot_with_login.sql` autorise le compte connecté à écrire les tables de marché, `bot_status` et `bot_events`. C'est sans risque parce que Flair n'accepte qu'un seul compte (`single_user_guard`). Si `SUPABASE_SERVICE_ROLE_KEY` est rempli, il est utilisé en priorité.
