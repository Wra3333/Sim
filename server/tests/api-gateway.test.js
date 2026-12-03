const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { ServiceBroker } = require('moleculer');
const request = require('supertest');

let mockUploadRoot;
jest.mock('../src/utils/fileUtils', () => ({
  ...jest.requireActual('../src/utils/fileUtils'),
  get UPLOADS_ROOT() { return mockUploadRoot; }
}));

const sequelize = require('../src/config/database');
let broker;
let http;
let fixtureRoot;

beforeAll(async () => {
  fixtureRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'sim-gateway-test-'));
  mockUploadRoot = path.join(fixtureRoot, 'uploads');
  await fs.mkdir(mockUploadRoot);
  await fs.writeFile(path.join(mockUploadRoot, 'sample.txt'), 'sample upload');
  const outside = path.join(fixtureRoot, 'outside');
  await fs.mkdir(outside);
  await fs.writeFile(path.join(outside, 'sample.txt'), 'outside upload directory');
  await fs.symlink(outside, path.join(mockUploadRoot, 'external'), 'junction');

  const gateway = require('../src/services/api-gateway.service');
  broker = new ServiceBroker({ logger: false });
  const service = broker.createService({ ...gateway, settings: { ...gateway.settings, port: 0 } });
  await broker.start();
  http = request(service.server);
});

afterAll(async () => {
  await broker?.stop();
  if (fixtureRoot) await fs.rm(fixtureRoot, { recursive: true, force: true });
});

test('health reports a reachable database without authentication', async () => {
  await http.get('/api/health').expect(200, { status: 'ok' });
});

test('health reports an unavailable database without exposing its error', async () => {
  jest.spyOn(sequelize, 'authenticate').mockRejectedValueOnce(new Error('Connection failed'));
  await http.get('/api/health').expect(503, { status: 'unavailable' });
});

test('serves an uploaded file and its HEAD response', async () => {
  await http.get('/uploads/sample.txt').expect(200, 'sample upload');
  await http.head('/uploads/sample.txt').expect(200).expect('Content-Length', '13');
});

test('refuses to serve directories and files outside the upload root', async () => {
  await http.get('/uploads/external').expect(404);
  await http.get('/uploads/external/sample.txt').expect(404);
});
