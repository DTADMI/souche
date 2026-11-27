import { viabilityWeight } from "./fitness";

/**
 * Cache de fitness : le phenotype prend peu de valeurs (copies x effet), donc la
 * meme fitness est recalculee des milliers de fois par generation. Memoiser la
 * fonction la plus chaude est le gain le moins risque.
 *
 * La taille est bornee et le vidage est explicite : un cache qui grandit sans borne
 * finit par couter plus qu'il ne rapporte, et personne ne le voit.
 */
export interface FitnessCache {
  get(phenotype: number, optimum: number, width: number): number;
  stats(): { hits: number; misses: number; size: number; maxEntries: number };
  clear(): void;
}

export function createFitnessCache(
  compute: (phenotype: number, optimum: number, width: number) => number,
  maxEntries = 4096
): FitnessCache {
  const store = new Map<string, number>();
  let hits = 0;
  let misses = 0;

  return {
    get(phenotype, optimum, width) {
      // Les phenotypes sont des multiples exacts de l'effet : quatre decimales
      // suffisent a ne pas confondre deux valeurs distinctes.
      const key = `${phenotype.toFixed(4)}|${optimum}|${width}`;
      const cached = store.get(key);
      if (cached !== undefined) {
        hits += 1;
        return cached;
      }
      misses += 1;
      const value = compute(phenotype, optimum, width);
      if (store.size >= maxEntries) store.clear();
      store.set(key, value);
      return value;
    },
    stats() {
      return { hits, misses, size: store.size, maxEntries };
    },
    clear() {
      store.clear();
      hits = 0;
      misses = 0;
    },
  };
}

/** Cache preconfigure pour la fonction de viabilite : c'est celui que le moteur utilise. */
export function createDefaultFitnessCache(maxEntries = 4096): FitnessCache {
  return createFitnessCache(viabilityWeight, maxEntries);
}
