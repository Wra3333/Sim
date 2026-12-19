const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { ServiceBroker } = require('moleculer');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const CustomValidator = require('../src/validators/custom.validator');
const { User } = require('../src/models');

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
  broker = new ServiceBroker({ logger: false, validator: new CustomValidator() });
  const service = broker.createService({ ...gateway, settings: { ...gateway.settings, port: 0 } });
  for (const name of ['equipment', 'lessons', 'templates', 'repairs', 'worktime']) {
    broker.createService(require(`../src/services/${name}.service`));
  }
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

test('accepts catalog flags, both repair statuses and analytics dates over HTTP', async () => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'gateway-test-secret';
  const user = jest.spyOn(User, 'findByPk').mockResolvedValue({ id: 1, role: 'admin', is_active: true });
  const token = jwt.sign({ id: 1 }, process.env.JWT_SECRET, { expiresIn: '1m' });
  const get = url => http.get(url).auth(token, { type: 'bearer' });
  try {
    for (const url of ['/api/equipment?catalog=true', '/api/lessons?catalog=true',
      '/api/templates?catalog=true', '/api/lessons?filterOptions=true']) {
      const response = await get(url).expect(200);
      expect(Array.isArray(response.body)).toBe(true);
    }
    for (const status of ['true', 'false']) {
      const response = await get(`/api/repairs?page=1&limit=24&is_resolved=${status}`).expect(200);
      expect(Array.isArray(response.body.items)).toBe(true);
    }
    await get('/api/equipment?catalog=invalid').expect(422);
    await http.post('/api/worktime/analytics').auth(token, { type: 'bearer' })
      .send({ dateFrom: '2026-01-01', dateTo: '2026-12-31' }).expect(200);
  } finally {
    user.mockRestore();
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  }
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

test('report downloads require authentication', async () => {
  await http.post('/api/reports').send({ kind:'templates', format:'xlsx', filters:{} }).expect(401);
});

test('reports use saved categories and respect both filters and the selected ID', async () => {
  const { Template } = require('../src/models');
  const original = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'gateway-test-secret';
  const user = jest.spyOn(User, 'findByPk').mockResolvedValue({id:1,role:'admin',is_active:true});
  try {
    const token = jwt.sign({id:1},process.env.JWT_SECRET,{expiresIn:'1m'});
    const rows = await Template.bulkCreate(['A','A','B'].map((category,i) => ({
      title:'Example '+i, discipline:'ОСКЭ', category, is_active:true
    })));
    const list = await http.get('/api/templates?page=1&limit=1&category=A&is_active=true')
      .auth(token,{type:'bearer'}).expect(200);
    expect(list.body.total).toBe(2);
    const report = (format,id) => http.post('/api/reports').auth(token,{type:'bearer'})
      .send({kind:'templates',format,id,filters:{category:'A',is_active:true}})
      .buffer(true).parse((res,cb) => {
        const chunks = [];
        res.on('data',chunk => chunks.push(chunk));
        res.on('end',() => cb(null,Buffer.concat(chunks)));
      });
    const excel = await report('xlsx').expect(200);
    const book = new (require('exceljs').Workbook)();
    await book.xlsx.load(excel.body);
    expect(book.worksheets[0].rowCount).toBe(4);
    const word = await report('docx',rows[0].id).expect(200);
    const zip = await require('unzipper').Open.buffer(word.body);
    const xml = (await zip.files.find(f=>f.path==='word/document.xml').buffer()).toString();
    expect(xml).toContain('Example 0');
    expect(xml).not.toContain('Example 1');
    await report('docx',rows[2].id).expect(422);
  } finally {
    user.mockRestore();
    if (original === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = original;
  }
});
