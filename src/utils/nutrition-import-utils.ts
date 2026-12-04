import type { MetadataField } from '../types/behavior';
import { DEFAULT_METADATA_RATE_BASIS, getCalculatedMetadataFields } from './metadata-calculation-utils';
import { roundTo2 } from './number-utils';

export interface ParsedNutrient {
  label: string;
  value: number;
  unit?: string;
}

export interface ParsedNutrition {
  /** Gram weight the nutrient values are given for. 100 when the page lists values per 100 g. */
  servingGrams?: number;
  /** Exact calories per 100 g when the page states it, which beats scaling a rounded per-serving value. */
  caloriesPer100g?: number;
  nutrients: ParsedNutrient[];
}

export interface NutritionImportResult {
  values: Record<string, string>;
  matchedFields: MetadataField[];
  unmatchedFields: MetadataField[];
  servingGrams: number;
}

const NUMBER = String.raw`(\d+(?:[.,]\d+)?)`;
const UNIT = String.raw`(kcal|kj|cal|mcg|µg|μg|ug|mg|g|iu)?(?![a-zµμ])`;
const NUTRIENT_LINE = new RegExp(String.raw`^([a-z][a-z ,()/-]{0,40}?)\s*(?:\|\s*)*${NUMBER}\s*${UNIT}`, 'i');
const VALUE_ONLY_LINE = new RegExp(String.raw`^${NUMBER}\s*${UNIT}`, 'i');
const LABEL_ONLY_LINE = /^[a-z][a-z ,()/-]{0,40}$/i;

const GRAMS = String.raw`(\d+(?:[.,]\d+)?)\s*(?:g|grams?)`;
const SERVING_GRAMS_PATTERNS = [
  // eatthismuch with the unit switched to grams: "For 100 grams of tomatoes"
  new RegExp(String.raw`\bfor\s+${GRAMS}\s+of\b`, 'i'),
  // eatthismuch: "For 1 tbsp of sunflower seed kernels (9g)", "For 1 medium whole of tomatoes (123g)".
  // The amount and unit can be split across elements, so allow line breaks and spaced-out parentheses.
  new RegExp(String.raw`\bfor\s+[^()|]{1,200}?\(\s*${GRAMS}\s*\)`, 'i'),
  // "Serving size 1 cup (140 g)"
  new RegExp(String.raw`serving\s+size[^\n]{0,60}?\(\s*${GRAMS}\s*\)`, 'i'),
  // "Serving size: 30 g"
  new RegExp(String.raw`serving\s+size[\s:|]*${GRAMS}(?![a-z])`, 'i'),
];
const PER_100G_TABLE = /(?:amount|nutrition(?:\s+facts)?|values?|nutrients?)\s+per\s+100\s*g(?![a-z])/i;
const CALORIES_PER_100G = /(\d+(?:[.,]\d+)?)\s*(?:k?cal(?:ories)?)\s+per\s+100\s*g(?![a-z])/i;

const ALIASES: Record<string, string> = {
  calorie: 'calories',
  energy: 'calories',
  kcal: 'calories',
  cal: 'calories',
  fat: 'fat',
  totalfat: 'fat',
  lipid: 'fat',
  carb: 'carbs',
  carbohydrate: 'carbs',
  totalcarbohydrate: 'carbs',
  totalcarb: 'carbs',
  netcarb: 'netcarbs',
  fibre: 'fiber',
  dietaryfiber: 'fiber',
  dietaryfibre: 'fiber',
  totalsugar: 'sugar',
  saturatedfat: 'saturatedfat',
  satfat: 'saturatedfat',
  transfat: 'transfat',
  carotene: 'betacarotene',
  bcarotene: 'betacarotene',
  betacarotin: 'betacarotene',
};

const SCHEMA_NUTRITION_LABELS: Record<string, string> = {
  calories: 'Calories',
  proteinContent: 'Protein',
  fatContent: 'Fat',
  saturatedFatContent: 'Saturated fat',
  transFatContent: 'Trans fat',
  unsaturatedFatContent: 'Unsaturated fat',
  carbohydrateContent: 'Carbs',
  fiberContent: 'Fiber',
  sugarContent: 'Sugar',
  sodiumContent: 'Sodium',
  cholesterolContent: 'Cholesterol',
};

const MASS_IN_GRAMS: Record<string, number> = { g: 1, mg: 1e-3, mcg: 1e-6, µg: 1e-6, μg: 1e-6, ug: 1e-6 };
const ENERGY_IN_KCAL: Record<string, number> = { kcal: 1, cal: 1, kj: 1 / 4.184 };
const GRAM_UNITS = new Set(['g', 'gr', 'gram', 'grams']);

function parseNumber(value: string): number {
  return Number(value.replace(',', '.'));
}

export function canonicalNutrientKey(label: string): string {
  const normalized = label
    .toLowerCase()
    .replace(/[βß]/g, 'beta')
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z]/g, '')
    .replace(/s$/, '');
  return ALIASES[normalized] ?? normalized;
}

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|noscript)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/t[dh]>/gi, ' | ')
    .replace(/<(br|\/tr|\/p|\/div|\/li|\/h\d|\/dt|\/dd)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&micro;|&mu;|&#181;|&#956;/gi, 'µ')
    .replace(/&amp;/gi, '&')
    .split('\n')
    .map(line => line.replace(/\s+/g, ' ').replace(/^[\s|]+|[\s|]+$/g, ''))
    .filter(Boolean)
    .join('\n');
}

function parseTextNutrients(text: string): ParsedNutrient[] {
  const lines = text.split('\n');
  const nutrients: ParsedNutrient[] = [];
  lines.forEach((line, index) => {
    const match = line.match(NUTRIENT_LINE);
    if (match) {
      nutrients.push({ label: match[1].trim(), value: parseNumber(match[2]), unit: match[3]?.toLowerCase() });
      return;
    }
    // Label and value rendered as separate blocks, e.g. <div>Protein</div><div>2g</div>
    const next = lines[index + 1];
    const valueMatch = next?.match(VALUE_ONLY_LINE);
    if (LABEL_ONLY_LINE.test(line) && valueMatch) {
      nutrients.push({ label: line.trim(), value: parseNumber(valueMatch[1]), unit: valueMatch[2]?.toLowerCase() });
    }
  });
  return nutrients;
}

function parseQuantity(value: unknown): { value: number; unit?: string } | undefined {
  if (typeof value === 'number') return { value };
  if (typeof value !== 'string') return undefined;
  const match = value.trim().match(VALUE_ONLY_LINE);
  return match ? { value: parseNumber(match[1]), unit: match[2]?.toLowerCase() } : undefined;
}

function findSchemaNutrition(node: unknown): Record<string, unknown> | undefined {
  if (!node || typeof node !== 'object') return undefined;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findSchemaNutrition(item);
      if (found) return found;
    }
    return undefined;
  }
  const record = node as Record<string, unknown>;
  if (record['@type'] === 'NutritionInformation') return record;
  for (const value of Object.values(record)) {
    const found = findSchemaNutrition(value);
    if (found) return found;
  }
  return undefined;
}

function parseJsonLdNutrition(html: string): ParsedNutrition | undefined {
  const scripts = html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi);
  for (const [, json] of scripts) {
    let nutrition: Record<string, unknown> | undefined;
    try {
      nutrition = findSchemaNutrition(JSON.parse(json));
    } catch {
      continue;
    }
    if (!nutrition) continue;

    const nutrients = Object.entries(SCHEMA_NUTRITION_LABELS).flatMap(([property, label]) => {
      const quantity = parseQuantity(nutrition[property]);
      return quantity ? [{ label, ...quantity }] : [];
    });
    if (nutrients.length === 0) continue;

    const servingSize = typeof nutrition.servingSize === 'string' ? nutrition.servingSize : '';
    const servingMatch = servingSize.match(/(\d+(?:[.,]\d+)?)\s*g(?![a-z])/i);
    return { servingGrams: servingMatch ? parseNumber(servingMatch[1]) : undefined, nutrients };
  }
  return undefined;
}

function findServingGrams(text: string): number | undefined {
  if (PER_100G_TABLE.test(text)) return 100;
  for (const pattern of SERVING_GRAMS_PATTERNS) {
    const match = text.match(pattern);
    if (match) return parseNumber(match[1]);
  }
  return undefined;
}

/**
 * Last resort when the page names its serving only by a unit like "medium whole": the per-serving
 * calories over the stated calories per 100 g give the serving's weight.
 */
function servingGramsFromCalories(
  nutrients: ParsedNutrient[],
  caloriesPer100g: number | undefined,
): number | undefined {
  if (!caloriesPer100g || caloriesPer100g <= 0) return undefined;
  const calories = nutrients.find(nutrient => canonicalNutrientKey(nutrient.label) === 'calories');
  if (!calories || !(calories.value > 0)) return undefined;
  const kcal = convertUnit(calories.value, calories.unit ?? 'kcal', 'kcal');
  return Math.round((kcal * 1000) / caloriesPer100g) / 10;
}

export function parseNutritionHtml(html: string): ParsedNutrition {
  const text = htmlToText(html);
  const caloriesMatch = text.match(CALORIES_PER_100G);
  const caloriesPer100g = caloriesMatch ? parseNumber(caloriesMatch[1]) : undefined;

  const jsonLd = parseJsonLdNutrition(html);
  // schema.org has no potassium, carotene etc., so the page's own table fills what the JSON-LD lacks.
  // JSON-LD comes first because mapNutritionToMetadata keeps the first value per nutrient.
  const nutrients = [...(jsonLd?.nutrients ?? []), ...parseTextNutrients(text)];
  const servingGrams =
    jsonLd?.servingGrams ?? findServingGrams(text) ?? servingGramsFromCalories(nutrients, caloriesPer100g);
  return { servingGrams, caloriesPer100g, nutrients };
}

function convertUnit(value: number, fromUnit: string | undefined, toUnit: string | undefined): number {
  const from = fromUnit?.toLowerCase();
  const to = toUnit?.toLowerCase();
  if (!from || !to || from === to) return value;
  if (from in MASS_IN_GRAMS && to in MASS_IN_GRAMS) return (value * MASS_IN_GRAMS[from]) / MASS_IN_GRAMS[to];
  if (from in ENERGY_IN_KCAL && to in ENERGY_IN_KCAL) return (value * ENERGY_IN_KCAL[from]) / ENERGY_IN_KCAL[to];
  return value;
}

export function isGramAmountField(field: MetadataField | undefined): boolean {
  return GRAM_UNITS.has(field?.unit?.trim().toLowerCase() ?? '');
}

/** Converts parsed page values to rates per `rateBasis` grams (default 100 g) keyed by the category's `per100` fields. */
export function mapNutritionToMetadata(
  parsed: ParsedNutrition,
  fields: MetadataField[],
  rateBasis: number = DEFAULT_METADATA_RATE_BASIS,
): NutritionImportResult {
  const servingGrams = parsed.servingGrams;
  if (!servingGrams || servingGrams <= 0) throw new Error("Couldn't find the serving weight in grams on that page.");

  const nutrientByKey = new Map<string, ParsedNutrient>();
  for (const nutrient of parsed.nutrients) {
    const key = canonicalNutrientKey(nutrient.label);
    if (key && Number.isFinite(nutrient.value) && !nutrientByKey.has(key)) nutrientByKey.set(key, nutrient);
  }

  const values: Record<string, string> = {};
  const matchedFields: MetadataField[] = [];
  const unmatchedFields: MetadataField[] = [];
  for (const field of getCalculatedMetadataFields(fields)) {
    const key = canonicalNutrientKey(field.label);
    const nutrient = nutrientByKey.get(key);
    if (!nutrient) {
      unmatchedFields.push(field);
      continue;
    }
    const per100 =
      key === 'calories' && parsed.caloriesPer100g != null && convertUnit(1, 'kcal', field.unit) === 1
        ? parsed.caloriesPer100g
        : (convertUnit(nutrient.value, nutrient.unit, field.unit) * 100) / servingGrams;
    values[field.key] = String(roundTo2((per100 * rateBasis) / 100));
    matchedFields.push(field);
  }

  return { values, matchedFields, unmatchedFields, servingGrams };
}

// eatthismuch's food API lists full-precision per-100 g values, while its pages round them (2.9 g shows as 3 g).
const API_NUTRIENTS: Record<string, [label: string, unit: string]> = {
  calories: ['Calories', 'kcal'],
  proteins: ['Protein', 'g'],
  fats: ['Fat', 'g'],
  saturated_fats: ['Saturated fat', 'g'],
  trans_fats: ['Trans fat', 'g'],
  carbs: ['Carbs', 'g'],
  fiber: ['Fiber', 'g'],
  sugar: ['Sugar', 'g'],
  cholesterol: ['Cholesterol', 'mg'],
  sodium: ['Sodium', 'mg'],
  potassium: ['Potassium', 'mg'],
  calcium: ['Calcium', 'mg'],
  iron: ['Iron', 'mg'],
  magnesium: ['Magnesium', 'mg'],
  phosphorus: ['Phosphorus', 'mg'],
  zinc: ['Zinc', 'mg'],
  caffeine: ['Caffeine', 'mg'],
  vit_c: ['Vitamin C', 'mg'],
};

export function parseEatThisMuchApi(json: unknown): ParsedNutrition | undefined {
  const nutrition = (json as { nutrition?: Record<string, number | null> } | null)?.nutrition;
  if (!nutrition) return undefined;
  const nutrients: ParsedNutrient[] = [];
  for (const [key, [label, unit]] of Object.entries(API_NUTRIENTS)) {
    const value = nutrition[key];
    if (typeof value === 'number' && Number.isFinite(value)) nutrients.push({ label, value, unit });
  }
  if (nutrients.length === 0) return undefined;
  return { servingGrams: 100, nutrients };
}

async function fetchEatThisMuchApi(url: string): Promise<ParsedNutrition | undefined> {
  const id = url.match(/eatthismuch\.com\/calories\/[a-z0-9-]*?-(\d+)(?:[/?#]|$)/i)?.[1];
  if (!id) return undefined;
  try {
    const response = await fetch(`${EATTHISMUCH_ORIGIN}/api/v1/food/${id}/`, {
      headers: { Accept: 'application/json' },
    });
    return response.ok ? parseEatThisMuchApi(await response.json()) : undefined;
  } catch {
    return undefined;
  }
}

export async function fetchNutritionFromUrl(
  url: string,
  fields: MetadataField[],
  rateBasis?: number,
): Promise<NutritionImportResult> {
  const apiParsed = await fetchEatThisMuchApi(url);
  if (apiParsed) return mapNutritionToMetadata(apiParsed, fields, rateBasis);
  const response = await fetch(url, {
    headers: {
      Accept: 'text/html,application/xhtml+xml',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
    },
  });
  if (!response.ok) throw new Error(`The page returned an error (${response.status}).`);
  return mapNutritionToMetadata(parseNutritionHtml(await response.text()), fields, rateBasis);
}

export interface FoodSearchResult {
  name: string;
  description?: string;
  /** Medium-size photo from images.eatthismuch.com (sharper than the list thumbnail), when the row has one. */
  imageUrl?: string;
  /** The small list thumbnail, the fallback if the medium photo is missing. */
  thumbUrl?: string;
  url: string;
}

const EATTHISMUCH_ORIGIN = 'https://www.eatthismuch.com';
const FOOD_LINK = /<a\b[^>]*?href="(\/calories\/[a-z0-9-]+-\d+)(?:\?[^"]*)?"[^>]*>([\s\S]*?)<\/a>/i;
const FOOD_IMAGE = /https:\/\/images\.eatthismuch\.com\/[^"'\s,)<>]+/i;

function cleanText(html: string): string[] {
  return htmlToText(html)
    .split('\n')
    .map(line =>
      line
        .replace(/&#39;|&#x27;|&apos;/g, "'")
        .replace(/&quot;/g, '"')
        .trim(),
    )
    .filter(Boolean);
}

/** Reads the foods (name, grey subtext like "raw, skinless", thumbnail, link) out of an eatthismuch.com search page. */
export function parseFoodSearchHtml(html: string): FoodSearchResult[] {
  const results: FoodSearchResult[] = [];
  const seen = new Set<string>();
  for (const row of html.split(/<tr\b/i)) {
    const link = row.match(FOOD_LINK);
    if (!link || seen.has(link[1])) continue;
    const [name, ...inLink] = cleanText(link[2]);
    if (!name) continue;
    // The subtext sits beside the link inside the same cell.
    const cell = (row.split(/<\/t[dh]>/i).find(part => part.includes(link[1])) ?? '')
      .replace(/^[^<]*>/, '')
      .replace(FOOD_LINK, '\n');
    const description = [...inLink, ...cleanText(cell)].join(', ');
    seen.add(link[1]);
    const thumbUrl = row.match(FOOD_IMAGE)?.[0].replace(/&amp;/g, '&');
    results.push({
      name,
      description: description || undefined,
      imageUrl: thumbUrl?.replace('/thmb/', '/med/'),
      thumbUrl,
      url: `${EATTHISMUCH_ORIGIN}${link[1]}`,
    });
  }
  return results;
}

export async function searchEatThisMuch(query: string): Promise<FoodSearchResult[]> {
  const response = await fetch(`${EATTHISMUCH_ORIGIN}/food/browse?q=${encodeURIComponent(query.trim())}`, {
    headers: { Accept: 'text/html,application/xhtml+xml' },
  });
  if (!response.ok) throw new Error(`The search returned an error (${response.status}).`);
  return parseFoodSearchHtml(await response.text());
}
