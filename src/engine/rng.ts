/**
 * Generateur pseudo-aleatoire deterministe (mulberry32).
 *
 * Determinisme obligatoire : deux executions de la meme configuration doivent
 * produire EXACTEMENT la meme histoire. Sans cela, un resultat de simulation n'est
 * pas reproductible, donc il ne prouve rien et ne se discute pas.
 */
export interface Rng {
  next(): number;
  int(maxExclusive: number): number;
  normal(): number;
}

export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  let spare: number | null = null;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    int(maxExclusive: number): number {
      if (maxExclusive <= 0) return 0;
      return Math.min(maxExclusive - 1, Math.floor(next() * maxExclusive));
    },
    normal(): number {
      // Box-Muller avec cache : deux normales par paire d'uniformes.
      if (spare !== null) {
        const value = spare;
        spare = null;
        return value;
      }
      const u = Math.max(next(), Number.EPSILON);
      const v = next();
      const radius = Math.sqrt(-2 * Math.log(u));
      const angle = 2 * Math.PI * v;
      spare = radius * Math.sin(angle);
      return radius * Math.cos(angle);
    },
  };
}
