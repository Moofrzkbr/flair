# Bot Flair (PC Windows)

Le bot tourne sur ton PC. Il lit les nouvelles annonces de vêtements sur Vinted France, les compare à tes filtres, calcule la marge, te prévient (Discord / Telegram) et repasse sur les annonces pour savoir lesquelles se vendent : c'est ce qui nourrit Jarvis.

Il ne parle jamais directement au site : tout passe par Supabase (voir [`../CONTRAT-BOT.md`](../CONTRAT-BOT.md)).

## Installation (une seule fois)

1. Ouvre **PowerShell** et place-toi où tu veux ranger Flair (par exemple tes Documents) :
   ```powershell
   cd $HOME\Documents
   git clone https://github.com/Moofrzkbr/flair.git
   cd flair\bot
   ```
   (Si `git` n'existe pas : `winget install --id Git.Git -e`, puis ferme et rouvre PowerShell.)
2. Garde sous la main l'**e-mail et le mot de passe de ton compte Flair** (ceux du site). Le bot s'en sert pour se connecter, comme toi sur le site. Ils restent dans `bot\.env`, sur ton PC uniquement.
   (Si tu as accès au tableau de bord Supabase, tu peux à la place mettre la clé secrète dans `SUPABASE_SERVICE_ROLE_KEY` : ce n'est pas obligatoire.)
3. Lance l'installation :
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\install.ps1
   ```
   Elle installe Node.js si besoin, les dépendances, crée `bot\.env` avec ton e-mail et ton mot de passe, télécharge le petit modèle d'IA si Ollama est installé, et inscrit le bot au démarrage de Windows.
4. Démarre-le tout de suite :
   ```powershell
   Start-ScheduledTask FlairBot
   ```
   Le site affiche « Bot en ligne » en moins d'une minute.

## Au quotidien

- Le bot démarre seul à l'ouverture de ta session Windows et se relance s'il plante.
- Depuis le site (page **État du bot**) : pause, reprise, redémarrage, mise à jour, diagnostic.
- Journaux : `bot\logs\` (14 jours gardés).
- Diagnostic manuel : `npm run doctor` dans le dossier `bot`.
- Arrêter : `Stop-ScheduledTask FlairBot`. Désinstaller : `Unregister-ScheduledTask FlairBot`.

## Comment il travaille

- **Une page Vinted toutes les 10 s** (réglable dans Réglages, 10 s minimum : le bot lit les pages publiques, comme un visiteur), réparties entre :
  1. la fiche détaillée des annonces qui viennent de passer un filtre (prioritaire : photos et description) ;
  2. la collecte « marché » (catalogues Femmes et Hommes, puis les catégories découvertes) pour Jarvis ;
  3. les recherches propres à tes filtres (mots-clés, ou le lien Vinted importé) ;
  4. la revérification des annonces pour détecter les ventes (toutes les 2 h, 12 h puis 48 h selon l'âge).
- **Plafond** de 6 000 annonces « marché » par jour (`MARKET_MAX_PER_DAY`) pour rester dans les 500 Mo gratuits. Les annonces qui passent un filtre sont toujours gardées.
- **Si Vinted refuse ou demande de ralentir** (429 / 403), le bot s'arrête de lui-même : 5 min, puis 10, 20… jusqu'à 2 h. Il ne cherche jamais à contourner : pas de faux navigateur, pas de proxy, pas de compte.
- Il n'achète rien, n'envoie aucun message et ne fait aucune action sur Vinted.

## IA locale (facultatif)

Ollama + `qwen2.5:3b` (environ 2 Go). Une tâche à la fois, et pause automatique si la RAM libre passe sous 1,5 Go : la collecte passe toujours avant. Installer : `winget install Ollama.Ollama`, puis relancer `install.ps1`. Sans Ollama, mets `AI_ENABLED=0` dans `bot\.env`.

## Limites connues

- Vinted ne publie pas d'API : le format des réponses peut changer. Toute la lecture est isolée dans `src/vinted/` (interface `VintedSource`), et `npm run doctor` dit tout de suite si la lecture ne marche plus.
- Une annonce qui disparaît sans être marquée « vendue » est comptée comme **retirée**, pas comme une vente.
- Les notifications sur le téléphone passent pour l'instant par **Discord** ou **Telegram** (gratuits). Les notifications Web Push du site viendront plus tard.
