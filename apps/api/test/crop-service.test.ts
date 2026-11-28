import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CropService } from '../src/crop-service.js';

test('location query sends explicit location without fabricated defaults', async () => {
  let sent: RequestInit | undefined;
  const fetcher: typeof fetch = async (_url, options) => {
    sent = options;
    return Response.json({ success: true, recommendations: [{ crop: 'maize', confidence: 0.5 }] });
  };
  const service = new CropService('http://localhost:8000', fetcher);
  assert.deepEqual(await service.byLocation(' Matale '), [{ crop: 'maize', confidence: 0.5 }]);
  assert.deepEqual(JSON.parse(String(sent?.body)), { location: 'Matale', use_defaults: false });
});

test('rejects invalid manual inputs without calling the service', async () => {
  let called = false;
  const service = new CropService('http://localhost:8000', async () => { called = true; return Response.json({}); });
  await assert.rejects(service.manual({ nitrogen: 1, temperature: 25, humidity: 101, ph: 7, rainfall: 1 }), /Invalid environmental/);
  assert.equal(called, false);
});

test('does not return the legacy model error sentinel as a recommendation', async () => {
  const service = new CropService('http://localhost:8000', async () => Response.json({ success: true, recommendations: [{ crop: 'error', confidence: 0 }] }));
  await assert.rejects(service.manual({ nitrogen: 1, temperature: 25, humidity: 50, ph: 7, rainfall: 1 }), /did not produce valid results/);
});

test('translates unavailable service into a stable error', async () => {
  const service = new CropService('http://localhost:8000', async () => { throw new Error('network'); });
  await assert.rejects(service.byLocation('Matale'), /service is unavailable/);
});
