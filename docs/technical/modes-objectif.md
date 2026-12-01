# Modes d'objectif de Souche : questions, vues, manques

**Date** : 2026-12-01 · **Cadre** : `nebula-forge/docs/technical/affichage-objectifs.md`

Un affichage sert un humain qui a une question. Au-delà de quelques centaines
d'individus, aucun détail ne se lit : ce n'est pas la taille du dessin qu'il faut
réduire, c'est l'unité d'affichage qu'il faut changer. Ce document fait
l'inventaire pour le produit autonome, comme la cartographie l'a fait pour elle.

## Les questions, et la vue qui y répond aujourd'hui

| Question | Réponse observable | Vue existante | État |
| --- | --- | --- | --- |
| Où sont les individus, et comment se répartissent-ils ? | carte des démès, écart à l'optimum local | « Monde » (`charts/world.ts`, motifs) | **en service** |
| Comment ça évolue dans le temps ? | phénotype moyen, variance, hétérozygotie, Fst par génération | « Courbes » | **en service** |
| Quels traits dominent, et à quelle fréquence ? | distribution des phénotypes, fréquences alléliques | « Courbes » (histogramme, fréquences) | **en service** |
| Qui se reproduit, qui survit ? | réseau trophique, colonie | « Écologie », « Le Semis » | **en service** |
| Que se passe-t-il dans une épidémie ? | SIR, R0, courbe, espace | « Contagion » | **en service** |
| Peut-on lire les chiffres exacts sans canvas ? | table longue | « Données » | **en service** |
| Comment ça circule entre sous-populations ? | part des individus migrants, Fst, cline | « Monde » + « Courbes » | **partiel** : la part de variance entre démès n'est pas mise en avant |
| Qu'est-ce qui a changé entre deux états ? | écart entre deux exécutions | absent | **manque** |
| Dans quel sens vont les échanges ? | flux entre démès | absent (la migration est un taux, pas un flux orienté) | **manque** |

## Le manque structurel : au-delà des bornes, le produit refuse

Le panneau de réglages applique les bornes du registre et **refuse** une
configuration hors bornes (mesure P2-06 : 5 000 individus refusés, avec message).
C'est correct pour un champ de saisie, et contraire à la doctrine retenue pour les
affichages : au-delà des bornes, on continue avec un mode approprié, on ne ferme
pas la porte.

Ce que le laboratoire de `nebula-forge-web` fait déjà et qui manque ici :

| Mécanisme | Effet | Où il est en service |
| --- | --- | --- |
| Budget de paires (`individus x sous-populations <= 4 000`) | au-delà : cadence ralentie et affichage agrégé, jamais un refus | laboratoire de la démonstration |
| Agrégation par sous-population | un blob par démè, teinte = phénotype moyen, taille = effectif | idem |
| Échantillon déterministe | image stable quand tout ne tient pas | idem |
| Avancée par lots découpée | progresser sans figer la page, avec arrêt possible | idem |

## Ce qui est décidé ici

1. Les modes ci-dessus sont des **modes d'objectif**, pas des replis : ils sont
   disponibles à toute taille, et deviennent le défaut quand le détail ne l'est plus.
2. Le produit autonome doit **cesser de refuser** une configuration hors bornes et
   **basculer** : affichage agrégé + cadence ralentie + notice, comme la démonstration.
3. Le détail (un individu, un nom) devient indisponible au-delà de ses bornes, avec
   sa raison, au lieu d'être dessiné illisible.

## Suivi

Deux entrées ouvertes dans `docs/action-plan.md` :

- **P7-07** : panneau de structure (répartition par démè, part de variance entre
  démès, Fst, isolement) sur le modèle du mode Tendances de la cartographie.
- **P7-08** : mode grande population (accepter et basculer au lieu de refuser),
  avec le budget de paires et la cadence ralentie.

Critère d'entrée commun : une question posée par une personne réelle, et une
mesure avant/après (temps par pas, temps de disposition).
