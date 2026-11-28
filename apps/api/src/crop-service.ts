import { GraphQLError } from 'graphql';

export type ManualConditions = { nitrogen: number; temperature: number; humidity: number; ph: number; rainfall: number };
export type Recommendation = { crop: string; confidence: number; confidence_percentage?: string; suitability?: string; method?: string; note?: string };

export class CropService {
  constructor(private readonly baseUrl: string, private readonly fetcher: typeof fetch = fetch) {}

  private async request(path: string, body?: object): Promise<any> {
    let response: Response;
    try {
      response = await this.fetcher(new URL(path, this.baseUrl), {
        method: body ? 'POST' : 'GET',
        headers: { 'content-type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw new GraphQLError('Crop recommendation service is unavailable', { extensions: { code: 'SERVICE_UNAVAILABLE' } });
    }
    if (!response.ok) throw new GraphQLError('Crop recommendation service failed', { extensions: { code: 'SERVICE_UNAVAILABLE' } });
    try {
      return await response.json();
    } catch {
      throw new GraphQLError('Crop recommendation service returned an invalid response', { extensions: { code: 'SERVICE_UNAVAILABLE' } });
    }
  }

  private validateResult(result: any): Recommendation[] {
    if (!result || result.success !== true || !Array.isArray(result.recommendations)) {
      throw new GraphQLError('Crop recommendations are unavailable for the supplied conditions', { extensions: { code: 'RECOMMENDATION_UNAVAILABLE' } });
    }
    if (result.recommendations.some((item: Recommendation) => item.crop === 'error' || typeof item.crop !== 'string' || typeof item.confidence !== 'number' || !Number.isFinite(item.confidence) || item.confidence < 0 || item.confidence > 1)) {
      throw new GraphQLError('Crop recommendation model did not produce valid results', { extensions: { code: 'RECOMMENDATION_UNAVAILABLE' } });
    }
    return result.recommendations;
  }

  async byLocation(location: string): Promise<Recommendation[]> {
    const normalized = location.trim();
    if (!normalized || normalized.length > 120) throw new GraphQLError('Location must be between 1 and 120 characters', { extensions: { code: 'BAD_USER_INPUT' } });
    return this.validateResult(await this.request('/crop-recommendation', { location: normalized, use_defaults: false }));
  }

  async manual(input: ManualConditions): Promise<Recommendation[]> {
    if (Object.values(input).some(value => !Number.isFinite(value)) || input.ph < 0 || input.ph > 14 || input.humidity < 0 || input.humidity > 100 || input.rainfall < 0 || input.nitrogen < 0) {
      throw new GraphQLError('Invalid environmental conditions', { extensions: { code: 'BAD_USER_INPUT' } });
    }
    return this.validateResult(await this.request('/crop-recommendation/manual', input));
  }
}
