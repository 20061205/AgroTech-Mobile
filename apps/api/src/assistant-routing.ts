import type { Db } from 'mongodb';
import type { AssistantInput, AssistantIntent } from './assistant.js';
import { parseAssistantTopics, type AssistantLlm } from './assistant-llm.js';
import { cropAliases } from './plant-model-contract.js';

type CropMatch = { cropId?: string; cropName?: string };
type Route = { intent: AssistantIntent; question: string; location?: string } & CropMatch;
type Candidate = { intent: AssistantIntent; question: string; crop?: string; location?: string };
const topics: [AssistantIntent, RegExp][] = [
  ['APP_HELP', /\b(?:app help|use (?:this|the) app|sign in|log ?in|sign up|account|(?:post|create) (?:a |my )?listing|place an order|upload a photo|scan a leaf)\b|යෙදුම|செயலி/iu],
  ['MARKET_PRICE', /\b(?:prices?|costs?|wholesale|farm[ -]gate|market rates?|per (?:kg|kilo|kilogram))\b|මිල|விலை/iu],
  ['DISEASE', /\b(?:diseases?|pests?|blight|mildew|rust|wilt(?:ing)?|spots?|yellow(?:ing)? leaves|leaves (?:are )?(?:turning )?yellow|leaf scan)\b|රෝග|පළිබෝධ|நோய்|பூச்சி/iu],
  ['WEATHER', /\b(?:weather|forecast|rain(?:ing|fall)?|temperature|humidity)\b|කාලගුණ|වැසි|வானிலை|மழை/iu],
  ['CROP_GUIDE', /\b(?:grow(?:ing)?|cultivat\w*|plant(?:ing)?|sow(?:ing)?|harvest(?:ing)?|water(?:ing)?|irrigat\w*|fertili[sz]\w*|crop guide|soil)\b|වගා|පොහොර|சாகுபடி|உரம்/iu],
];

const localAliases: Record<string, string[]> = {
  bean: ['බෝංචි', 'பீன்ஸ்'],
  brinjal: ['වම්බටු', 'கத்தரிக்காய்'],
  corn: ['බඩ ඉරිඟු', 'மக்காச்சோளம்'],
  coconut: ['පොල්', 'தேங்காய்'],
  grape: ['මිදි', 'திராட்சை'],
  potato: ['අර්තාපල්', 'உருளைக்கிழங்கு'],
  rice: ['paddy', 'වී', 'நெல்'],
  tomato: ['තක්කාලි', 'தக்காளி'],
};

const normalize = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const contains = (text: string, phrase: string) => Boolean(phrase && (' ' + text + ' ').includes(' ' + phrase + ' '));
function variants(name: string) {
  if (!/^[a-z]+$/.test(name) || name.endsWith('s')) return [name];
  if (/[^aeiou]y$/.test(name)) return [name, name.slice(0, -1) + 'ies'];
  return name.endsWith('o') ? [name, name + 'es', name + 's'] : [name, name + 's'];
}

function oneEditApart(word: string, name: string) {
  if (Math.abs(word.length - name.length) > 1) return false;
  const [shorter, longer] = word.length <= name.length ? [word, name] : [name, word];
  let index = 0;
  while (index < shorter.length && shorter[index] === longer[index]) index++;
  return shorter.slice(index + Number(shorter.length === longer.length)) === longer.slice(index + 1);
}

function classifyWithRules(message: string): Candidate[] {
  const parts = message.split(/[?!;\n]+|\.\s+/u).flatMap(sentence =>
    sentence.split(/\b(?:and also|and|also|plus)\b/iu).reduce<string[]>((clauses, part) => {
      const question = part.trim();
      if (question && (!clauses.length || topics.some(([, pattern]) => pattern.test(question)))) clauses.push(question);
      else if (question) clauses[clauses.length - 1] += ` and ${question}`;
      return clauses;
    }, []),
  );
  return parts.flatMap(question => {
    const matches = topics.filter(([, pattern]) => pattern.test(question));
    // A topic such as "rice market price" or "how to plant rice" has one route,
    // while explicitly requested topics in the same clause can share the crop.
    return matches.filter(([intent]) => intent !== 'CROP_GUIDE' || matches.length === 1 || /\b(?:grow|planting|cultivation|watering|irrigation|fertili[sz]er)\b|වගා|පොහොර|சாகுபடி|உரம்/iu.test(question))
      .map(([intent]) => ({ intent, question }));
  });
}

export async function classifyAssistantQuestion(cropDatabase: Db, input: AssistantInput, llm?: AssistantLlm): Promise<Route[]> {
  let extracted: ReturnType<typeof parseAssistantTopics> = null;
  if (llm) {
    try {
      extracted = parseAssistantTopics(await llm.classify(input.question));
    } catch { /* Continue with local rules. */ }
  }
  const modelTopics = extracted?.filter(topic => topic.intent !== 'GENERAL') ?? [];
  const candidates: Candidate[] = modelTopics.length
    ? modelTopics.map(topic => ({ ...topic, question: input.question }))
    : classifyWithRules(input.question);
  if (input.diagnosis && !candidates.some(route => route.intent === 'DISEASE')) {
    candidates.unshift({ intent: 'DISEASE', question: input.question });
  }
  if (!candidates.length) candidates.push({ intent: 'GENERAL', question: input.question });

  const needsCrop = (intent: AssistantIntent) => intent === 'CROP_GUIDE' || intent === 'MARKET_PRICE' || intent === 'GENERAL';
  const catalog = candidates.some(route => needsCrop(route.intent)) && !input.cropId
    ? await cropDatabase.collection('crops').find({}, { projection: { name: 1, cropKey: 1, localizedNames: 1 } }).toArray()
    : [];
  const crops: { match: CropMatch; names: string[] }[] = catalog.map(row => {
    const names = [row.name, row.cropKey, ...Object.values(row.localizedNames ?? {})]
      .filter((name): name is string => typeof name === 'string').map(normalize).filter(Boolean);
    const modelAliases = Object.values(cropAliases).find(aliases => aliases.some(alias => names.includes(normalize(alias))));
    const aliases = [...(modelAliases ?? []), ...[...names, ...(modelAliases ?? [])].flatMap(name => localAliases[name] ?? [])];
    return { match: { cropId: String(row._id) }, names: [...names, ...aliases.map(normalize)].flatMap(variants) };
  });
  // Coconut market sources can exist even when the crop catalog has no record.
  const coconutNames = ['coconut', 'coconuts', ...localAliases.coconut];
  const coconut = crops.find(crop => crop.names.some(name => coconutNames.includes(name)));
  if (coconut) coconut.names.push(...coconutNames);
  else crops.push({ match: { cropName: 'Coconut' }, names: coconutNames });
  const matchingCrops = (question: string) => {
    const normalized = normalize(question);
    const matches = crops.flatMap(crop => crop.names.filter(name => contains(normalized, name)).map(name => ({ crop, name })));
    if (matches.length) {
      return [...new Set(matches.filter(match => !matches.some(other => other.name !== match.name && contains(other.name, match.name))).map(({ crop }) => crop.match))];
    }
    const words = normalized.split(' ').filter(word => /^[a-z]{5,}$/.test(word));
    const corrections = crops.filter(crop => crop.names.some(name => /^[a-z]{5,}$/.test(name) && words.some(word => oneEditApart(word, name))));
    return corrections.length === 1 ? [corrections[0].match] : [];
  };
  const mentioned = matchingCrops(input.question);
  const routes = candidates.flatMap<Route>(({ intent, question, crop, location }) => {
    if (!needsCrop(intent)) return [{ intent, question, ...(intent === 'WEATHER' && location && !input.location ? { location } : {}) }];
    const direct = crop ? matchingCrops(crop) : modelTopics.length ? [] : matchingCrops(question);
    const matches = input.cropId ? [{ cropId: input.cropId }] : direct.length ? direct : mentioned.length === 1 ? mentioned : [];
    if (!matches.length) return [{ intent, question }];
    return matches.map(match => ({ intent: intent === 'GENERAL' ? 'CROP_GUIDE' as const : intent, question, ...match }));
  });
  const unique = new Map(routes.map(route => [JSON.stringify([route.intent, route.cropId ?? route.cropName, ['WEATHER', 'DISEASE'].includes(route.intent) ? route.location ?? route.question : null]), route]));
  return [...unique.values()].slice(0, 5);
}
