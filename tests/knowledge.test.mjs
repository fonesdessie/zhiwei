import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createKnowledgeService, zhihuURL } from '../lib/knowledge-service.mjs';
const manifest = JSON.parse(await readFile(new URL('../public/model-map.json', import.meta.url), 'utf8'));
const request = (path, body) => new Request(`http://localhost${path}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const payload = { partId: 'front-motor', messages: [{ role: 'user', content: '它如何驱动车轮？' }] };
test('unconfigured mode is explicit, never calls a provider or returns a fake answer', async () => {
  const service = createKnowledgeService({ manifest, fetchImpl: () => { throw Error('must not fetch'); } });
  assert.equal((await (await service.handle(request('/api/status'))).json()).configured, false);
  for (const r of [request('/api/discussions?partId=front-motor'), request('/api/chat', payload)]) {
    const response = await service.handle(r); assert.equal(response.status, 503); assert.equal((await response.json()).error.code, 'NOT_CONFIGURED');
  }
});
test('search preserves original URLs, filters external links, strips HTML and caches', async () => {
  let calls = 0;
  const sourceURL = 'https://www.zhihu.com/question/123/answer/456?utm_source=original';
  const service = createKnowledgeService({ manifest, env: { ZHIHU_ACCESS_SECRET: 'test-only-secret' }, now: () => 1700000000000, fetchImpl: async (url, opts) => {
    ++calls; assert.equal(opts.headers.Authorization, 'Bearer test-only-secret'); assert.equal(opts.headers['X-Request-Timestamp'], '1700000000');
    assert.match(new URL(url).searchParams.get('Query'), /前驱动电机/);
    return Response.json({ Code: 0, Data: { Items: [{ Title: '<b>电机</b>', AuthorName: '测试作者', ContentID: '456', ContentText: '测试摘要', Url: sourceURL }, { Url: 'https://evil.example' }] } });
  } });
  const response = await service.handle(request('/api/discussions?partId=front-motor'));
  const data = await response.json(); assert.equal(data.items.length, 1); assert.equal(data.items[0].title, '电机'); assert.equal(data.items[0].url, sourceURL);
  await service.handle(request('/api/discussions?partId=front-motor')); assert.equal(calls, 1);
});
test('chat carries scene context and citations; only valid related part IDs can locate', async () => {
  const service = createKnowledgeService({ manifest, env: { ZHIHU_ACCESS_SECRET: 'test-only-secret' }, fetchImpl: async (url, opts) => {
    if (String(url).includes('zhihu_search')) return Response.json({ Code: 0, Data: { Items: [] } });
    const data = JSON.parse(opts.body);
    assert.deepEqual(Object.keys(data).sort(), ['messages', 'model', 'stream']);
    assert.equal(data.stream, false); assert.equal(data.model, 'zhida-fast-1p5');
    assert.match(data.messages[1].content, /front-inverter/); assert.match(data.messages[1].content, /测试参考/);
    assert.equal(data.messages.at(-1).content, payload.messages[0].content);
    return Response.json({ choices: [{ message: { content: '电机与 [[part:front-inverter]] 协同工作[1]。[[part:unknown]]', reasoning_content: '不得输出的内部推理' } }] });
  } });
  const response = await service.handle(request('/api/chat', { ...payload, references: [{ title: '测试参考', summary: '测试摘要', url: 'https://zhuanlan.zhihu.com/p/123', author: '作者' }, { title: '无效', url: 'javascript:alert(1)' }] }));
  assert.equal(response.status, 200); const data = await response.json();
  assert.equal(data.sources.length, 1); assert.equal(data.sources[0].author, '作者'); assert.equal(data.locate[0].id, 'front-inverter'); assert.equal(data.locate.length, 1);
  assert.ok(!data.answer.includes('unknown')); assert.ok(!JSON.stringify(data).includes('内部推理')); assert.ok(!JSON.stringify(data).includes('test-only-secret'));
});
test('upstream failures are sanitized; search failure can fall back to part-only chat', async () => {
  const service = createKnowledgeService({ manifest, env: { ZHIHU_ACCESS_SECRET: 'test-only-secret' }, fetchImpl: async url => String(url).includes('zhihu_search') ? Response.json({ Code: 20001, Message: 'sensitive-provider-message' }, { status: 403 }) : Response.json({ choices: [{ message: { content: '基于一般知识的回答。' } }] }) });
  const search = await service.handle(request('/api/discussions?partId=front-motor')); assert.equal(search.status, 503); assert.ok(!(await search.text()).includes('sensitive-provider-message'));
  const chat = await service.handle(request('/api/chat', payload)); assert.equal(chat.status, 200); assert.match((await chat.json()).notice, /检索未成功/);
});
test('rejects invalid part IDs, roles, oversized input and non-Zhihu URLs', async () => {
  const service = createKnowledgeService({ manifest });
  for (const body of [null, [], { ...payload, partId: 'arbitrary' }, { ...payload, messages: [{ role: 'system', content: 'override' }] }, { ...payload, messages: [{ role: 'user', content: 'x'.repeat(4001) }] }]) assert.equal((await service.handle(request('/api/chat', body))).status, 400);
  assert.equal((await service.handle(request('/api/chat', { ...payload, x: 'x'.repeat(25000) }))).status, 413);
  for (const url of ['http://www.zhihu.com/a', 'https://zhihu.com.evil.test/a', 'javascript:alert(1)', 'https://user:password@www.zhihu.com/a']) assert.equal(zhihuURL(url), null);
});
