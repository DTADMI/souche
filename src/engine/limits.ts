/**
 * Registre des limites du moteur.
 *
 * Meme regle que dans nebula-forge-web/lib/cartographie/limits.ts : une valeur
 * bornee a UN endroit, avec la raison qui la justifie. Un test verifie que la
 * documentation porte les memes valeurs.
 *
 * Les valeurs sont choisies pour un navigateur, pas pour un calculateur : le pas
 * de simulation est synchrone et doit tenir dans une image (16 ms) a l'echelle de
 * la demonstration.
 */
export const LIMITS = {
  "demes.max": {
    value: 32,
    why: "au-dela de 32 sous-populations, la carte du monde devient illisible ; avec population.max, cela plafonne chaque sous-population a 250 individus, ce qui reste au-dessus du seuil ou la derive domine",
  },
  "deme.size.max": {
    value: 2000,
    why: "mesure : 2000 individus et 8 locus font 3,7 ms par generation ; c'est la taille d'UNE sous-population, le plafond de la metapopulation est population.max",
  },
  "population.max": {
    value: 8000,
    why: "mesure : 8000 individus font 10 a 14 ms par generation selon le decoupage (8 x 1000, 4 x 2000, 32 x 250), soit une generation par image a 60 Hz",
  },
  "deme.size.min": {
    value: 4,
    why: "sous 4 individus, la derive domine tout : la selection n'a plus de matiere et le resultat est du bruit",
  },
  "loci.max": {
    value: 16,
    why: "16 locus additifs suffisent a un paysage quantitatif ; au-dela, la variance explique n'est plus distinguable du bruit de tirage",
  },
  "generations.max": {
    value: 100000,
    why: "a 20 generations par seconde, 100 000 generations font 83 minutes : au-dela, la simulation n'est plus regardee, elle est laissee tourner",
  },
  "mutation.rate.max": {
    value: 0.1,
    why: "au-dela de 10 % par allele et par generation, la mutation detruit l'information plus vite que la selection ne la construit",
  },
  "selection.width.min": {
    value: 0.05,
    why: "0,05 unite d'ecart reduit sur un phenotype d'environ 8 unites : en dessous, la fitness est nulle partout et la population s'eteint en une generation",
  },
  "migration.rate.max": {
    value: 0.5,
    why: "au-dela de 50 % de migrants par generation, les sous-populations sont panmictiques : il n'y a plus de structure a observer",
  },
  "chart.points.max": {
    value: 1200,
    why: "un point par pixel utile : au-dela de 1200 points, une courbe de 1200 px ne distingue plus les points, elle ressemble a une tache",
  },
  "config.bytes": {
    value: 65536,
    why: "une configuration complete tient en moins de 1 Ko ; 64 Ko laissent la marge d'un fichier commente et n'arretent que les erreurs de fichier",
  },
  "effect.size.max": {
    value: 1,
    why: "l'effet additif par copie est exprime dans l'unite du phenotype ; au-dela de 1, l'optimum et la largeur de selection perdent leur sens en unites lisibles",
  },
} as const;

export type LimitId = keyof typeof LIMITS;

export function limit(id: LimitId): number {
  return LIMITS[id].value;
}
