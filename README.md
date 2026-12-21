# Flair

Outil personnel de sourcing Vinted : un feed des nouvelles annonces en temps réel, et **Jarvis**, qui découvre tout seul les niches de vêtements qui se revendent.

## Comment c'est organisé

```
apps/web/            le site (Next.js), hébergé sur Vercel
packages/shared/     calculs d'argent + types de la base, partagés par le site et le bot
supabase/migrations/ le schéma de la base (le « contrat »)
bot/                 le bot pour le PC Windows (étape 2)
CONTRAT-BOT.md       ce que le bot lit et écrit
DESIGN.md            le design system « Atelier »
BACKLOG.md           toutes les fonctionnalités, avec leur priorité et leur statut
```

Le site et le bot ne se parlent jamais : ils passent tous les deux par **Supabase** (base de données + temps réel).

```
[PC du bot] ──écrit les annonces──▶ [Supabase] ◀──lit / écoute── [Site sur Vercel] ◀── ton téléphone
            ◀──lit les filtres────             ──écrit les filtres──
```

## Coût : 0 €

- Vercel Hobby (gratuit) pour le site.
- Supabase Free pour la base (500 Mo).
- GitHub (dépôt privé gratuit).
- Ollama (IA locale gratuite) sur le PC du bot.

## Le code circule par GitHub

1. Claude fait les modifications, puis `git push`.
2. Vercel voit le push et redéploie le site tout seul (environ 1 minute).
3. Sur le PC du bot : `git pull` (ou le bouton « Mettre à jour » de la page État du bot).

## Lancer le site en local (facultatif)

```bash
npm install
cp apps/web/.env.example apps/web/.env.local   # puis remplir les 2 valeurs
npm run dev                                    # http://localhost:3000
npm test                                       # tests des calculs
```

## Déployer sur Vercel (une seule fois)

1. Sur vercel.com : **Add New… → Project**, puis importer le dépôt GitHub `flair`.
2. **Root Directory** : `apps/web`. Le framework est détecté tout seul (Next.js).
3. **Deploy**. Les clés publiques Supabase sont déjà dans `apps/web/.env.production`.
4. Dans Supabase → Authentication → URL Configuration, mettre l'adresse Vercel dans **Site URL**, et `https://<ton-site>.vercel.app/auth/callback` dans **Redirect URLs**.

Brancher un nom de domaine plus tard : Vercel → Project → Settings → Domains → Add.
