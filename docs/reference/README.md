# Reference

| Fichier | Contenu | Regeneration |
| --- | --- | --- |
| `youtube-corpus.md` | index des 37 videos d'inspiration : titre, duree, premiere phrase, grandeurs citees, mots-cles, etat | `node scripts/nf-youtube-corpus.mjs --urls <liste> --out out/youtube-corpus --index-only` |

Les **transcriptions completes** ne sont pas versionnees (poids et droits) : elles vivent dans
`out/youtube-corpus/`, ignore par git, et se regenerent avec la meme commande sans
`--index-only`.
