import { tavily, type TavilyClient } from '@tavily/core';

export type AssistantSource = { title: string; url?: string | null; observedAt?: string | null };
export type ProviderAnswer = { answer: string; sources: AssistantSource[] };
export type AssistantSearchContext = 'GENERAL' | 'AGRICULTURE_MARKET';

const timeout = 12_000;

async function json(url: URL): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error(`Provider returned HTTP ${response.status}`);
  return response.json();
}

export class OpenWeatherProvider {
  constructor(private readonly apiKey?: string) {}

  get configured() { return Boolean(this.apiKey); }

  async forecast(location: string): Promise<ProviderAnswer | null> {
    if (!this.apiKey) return null;
    const geocode = new URL('https://api.openweathermap.org/geo/1.0/direct');
    const geocodeLocation = location.includes(',') ? location : `${location},LK`;
    geocode.search = new URLSearchParams({ q: geocodeLocation, limit: '1', appid: this.apiKey }).toString();
    const places = await json(geocode);
    if (!Array.isArray(places) || !places.length) return null;
    const place = places[0] as Record<string, unknown>;
    if (typeof place.lat !== 'number' || typeof place.lon !== 'number') return null;

    const forecastUrl = new URL('https://api.openweathermap.org/data/2.5/forecast');
    forecastUrl.search = new URLSearchParams({ lat: String(place.lat), lon: String(place.lon), units: 'metric', appid: this.apiKey }).toString();
    const payload = await json(forecastUrl) as Record<string, unknown>;
    const rows = Array.isArray(payload.list) ? payload.list.slice(0, 8) as Record<string, unknown>[] : [];
    const values = rows.map(row => {
      const main = row.main as Record<string, unknown> | undefined;
      return {
        temperature: typeof main?.temp === 'number' ? main.temp : null,
        rainProbability: typeof row.pop === 'number' ? row.pop : null,
        timestamp: typeof row.dt_txt === 'string' ? row.dt_txt : null,
      };
    }).filter(row => row.temperature != null);
    if (!values.length) return null;
    const temperatures = values.map(row => row.temperature as number);
    const rain = Math.max(...values.map(row => row.rainProbability == null ? 0 : row.rainProbability));
    const placeName = [place.name, place.state, place.country].filter(value => typeof value === 'string').join(', ');
    const observedAt = values[0].timestamp;
    return {
      answer: `${placeName || location}: the next 24 hours are forecast between ${Math.min(...temperatures).toFixed(1)}°C and ${Math.max(...temperatures).toFixed(1)}°C, with peak precipitation probability of ${Math.round(rain * 100)}%. Forecasts can change; check again before field work.`,
      sources: [{ title: 'OpenWeather 5 day / 3 hour forecast', url: 'https://openweathermap.org/forecast5', observedAt }],
    };
  }
}

type TavilyClientLike = Pick<TavilyClient, 'search'>;

function safeWebUrl(value: string) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

function publishedAt(value: string | undefined) {
  if (!value) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
}

function cleanSearchText(value: string, limit: number) {
  const cleaned = value
    .replace(/\[([^\]]+)]\([^)]+\)/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[#*_`~\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= limit) return cleaned;
  return `${cleaned.slice(0, limit).replace(/\s+\S*$/, '').trim()}...`;
}

function conciseSnippet(value: string) {
  const cleaned = cleanSearchText(value, 600);
  const sentences = cleaned.split(/(?:[.!?]\s+|\s+[|]\s+)/).filter(Boolean);
  const useful = sentences.find(sentence => /\b(?:lkr|price|prices|wholesale|retail|farm[- ]gate|market rate)\b|(?:per\s*(?:kg|kilogram)|\/\s*kg)/i.test(sentence));
  return cleanSearchText(useful || sentences[0] || cleaned, 180);
}

function predominantlyEnglish(value: string) {
  const visible = [...value].filter(character => !/\s|[\d\p{P}\p{S}]/u.test(character));
  if (!visible.length) return false;
  return visible.filter(character => /[A-Za-z]/.test(character)).length / visible.length >= 0.7;
}

function relevantAgricultureMarketResult(item: { title: string; content: string; url: string }) {
  const text = `${item.title} ${item.content}`;
  if (!predominantlyEnglish(item.title)) return false;
  if (/\b(?:iphone|ipad|macbook|smartphone|mobile phone|apple store|consumer electronics?|laptop)\b/i.test(text)) return false;
  if (!/\b(?:lkr|price|prices|wholesale|retail|farm[- ]gate|market rate)\b|(?:per\s*(?:kg|kilogram)|\/\s*kg)/i.test(text)) return false;
  const host = new URL(item.url).hostname.toLowerCase();
  return host.endsWith('.lk') || /\b(?:sri lanka|sri lankan|lkr|harti|dambulla|narahenpita|pettah)\b/i.test(text);
}

export class TavilySearchProvider {
  private readonly client: TavilyClientLike | null;

  constructor(private readonly apiKey?: string, client?: TavilyClientLike) {
    this.client = client || (apiKey ? tavily({ apiKey }) : null);
  }

  get configured() { return Boolean(this.apiKey && this.client); }

  async search(query: string, context: AssistantSearchContext = 'GENERAL'): Promise<ProviderAnswer | null> {
    if (!this.client || !this.apiKey) return null;
    const isMarketSearch = context === 'AGRICULTURE_MARKET';
    const payload = await this.client.search(query, {
      searchDepth: 'basic',
      topic: 'general',
      maxResults: isMarketSearch ? 8 : 3,
      includeAnswer: false,
      includeRawContent: false,
      includeImages: false,
      includePublishedDate: true,
      safeSearch: true,
      timeout: timeout / 1000,
      ...(isMarketSearch ? {
        country: 'sri lanka',
        language: 'en',
        filterByLanguage: true,
        includeDomains: ['harti.gov.lk', 'doa.gov.lk', 'statistics.gov.lk'],
        includeDomainsMode: 'prefer' as const,
      } : {}),
    });
    const results = payload.results.map(item => ({
      title: cleanSearchText(item.title, 140),
      url: safeWebUrl(item.url),
      content: conciseSnippet(item.content),
      observedAt: publishedAt(item.publishedDate),
    })).filter((item): item is { title: string; url: string; content: string; observedAt: string | null } => Boolean(item.title && item.url))
      .filter(item => !isMarketSearch || relevantAgricultureMarketResult(item))
      .slice(0, 3);
    if (!results.length) return null;
    const heading = isMarketSearch
      ? 'No verified MongoDB price was available. Relevant Sri Lankan agricultural market sources:'
      : 'Internal information was unavailable. Relevant external sources:';
    const warning = isMarketSearch
      ? 'These external results are unreviewed. Confirm the observation date, market, unit, and whether each price is wholesale or retail.'
      : 'These external results have not been agronomically reviewed. Verify dates, units, and recommendations before acting.';
    return {
      answer: `${heading}\n${results.map(item => `- ${item.title}${item.content ? `: ${item.content}` : ''}`).join('\n')}\n${warning}`,
      sources: results.map(item => ({ title: item.title, url: item.url, observedAt: item.observedAt })),
    };
  }
}

export type AssistantProviders = {
  weather: Pick<OpenWeatherProvider, 'forecast'>;
  search: Pick<TavilySearchProvider, 'search'>;
};

export const defaultAssistantProviders = (): AssistantProviders => ({
  weather: new OpenWeatherProvider(process.env.OPENWEATHER_API_KEY),
  search: new TavilySearchProvider(process.env.TAVILY_API_KEY),
});
