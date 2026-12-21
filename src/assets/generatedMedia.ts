import loungeHeroBar from './images/lounge_hero_bar_1797822326541.jpg';
import signatureCocktails from './images/signature_cocktails_spread_1797822326871.jpg';
import whiskeyBottlesTable from './images/whiskey_bottles_table_1797822327028.jpg';
import barFoodPlatters from './images/bar_food_platters_1797822327977.jpg';
import poloRlCollectionStudio from './images/polo_rl_collection_studio_1797822328019.jpg';
import crownlineApparelLookbook from './images/crownline_apparel_lookbook_1797822326004.jpg';

export const GENERATED_MEDIA = {
  lounge_hero: loungeHeroBar,
  cocktails: signatureCocktails,
  whiskey: whiskeyBottlesTable,
  bar_food: barFoodPlatters,
  polo_rl_collection: poloRlCollectionStudio,
  crownline_lookbook: crownlineApparelLookbook,
} as const;

export type GeneratedMediaKey = keyof typeof GENERATED_MEDIA;

export function resolveMediaUrl(mediaKey?: string, fallback?: string): string | undefined {
  if (!mediaKey) return fallback;
  if (mediaKey in GENERATED_MEDIA) {
    return GENERATED_MEDIA[mediaKey as GeneratedMediaKey];
  }
  return fallback;
}
