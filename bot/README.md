# Bot Flair (étape 2)

Ce dossier accueillera le bot qui tourne sur le PC Windows : collecte Vinted, détection des ventes, alertes, worker IA (Ollama + rembg), battement de cœur.

Avant d'écrire une ligne ici, lire **[`../CONTRAT-BOT.md`](../CONTRAT-BOT.md)** : il décrit tout ce que le bot doit lire et écrire dans Supabase.

Le bot importera les calculs et les types partagés depuis `@flair/shared` (`packages/shared`), pour que le site et le bot donnent exactement les mêmes chiffres.
