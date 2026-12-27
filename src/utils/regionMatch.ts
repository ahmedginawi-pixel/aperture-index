import { Competition } from '../types';

const REGION_ALIASES: Record<string, string[]> = {
  europe: ['europe', 'uk', 'united kingdom', 'london', 'britain', 'england', 'italy', 'siena', 'france', 'paris', 'germany', 'oldenburg', 'netherlands', 'amsterdam', 'eu'],
  'middle east': ['middle east', 'mena', 'uae', 'dubai', 'turkey', 'istanbul', 'arab', 'gulf', 'gcc'],
  americas: ['americas', 'america', 'north america', 'south america', 'usa', 'us', 'united states', 'new york', 'los angeles', 'california', 'canada', 'latin america'],
  asia: ['asia', 'japan', 'tokyo', 'east asia', 'south asia', 'southeast asia', 'china', 'india', 'korea'],
  oceania: ['oceania', 'australia', 'sydney', 'new zealand', 'pacific'],
  africa: ['africa', 'african', 'kenya', 'nigeria', 'ghana', 'south africa', 'egypt', 'morocco', 'mena'],
};

export const SUGGESTED_REGIONS = [
  'Europe',
  'Middle East',
  'Americas',
  'Asia',
  'Africa',
  'Oceania',
  'UK',
  'USA',
  'Italy',
  'France',
  'Germany',
  'UAE / Dubai',
  'Turkey',
  'Japan',
  'Australia',
];

/**
 * Flexible regional matcher: matches exact country/city/region text as well as
 * continent/alias groupings (e.g. typing "UK" matches London competitions; typing
 * "Middle East" matches Dubai and Istanbul competitions).
 */
export function matchesRegionQuery(comp: Competition, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const compText = [
    comp.region,
    comp.location,
    comp.organizer,
    comp.title,
    ...comp.categories,
  ]
    .join(' ')
    .toLowerCase();

  // Direct substring match
  if (compText.includes(q)) return true;

  // Multi-word token match (e.g. "uae / dubai" or "north america")
  const tokens = q.split(/[\s/,&-]+/).filter((t) => t.length >= 2);
  if (tokens.length > 1 && tokens.some((tok) => compText.includes(tok))) {
    return true;
  }

  // Alias expansion: check if query belongs to a known region group and comp matches that group
  for (const [groupKey, aliases] of Object.entries(REGION_ALIASES)) {
    const queryMatchesGroup =
      q === groupKey ||
      aliases.some((a) => a === q || (q.length >= 3 && a.includes(q)) || (a.length >= 3 && q.includes(a)));
    if (queryMatchesGroup) {
      if (comp.region.toLowerCase() === groupKey) return true;
      if (aliases.some((a) => compText.includes(a))) return true;
    }
  }

  return false;
}
