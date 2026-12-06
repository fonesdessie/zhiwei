import { KNOWLEDGE_SEEDS, KNOWLEDGE_TYPES } from './knowledge-seeds.js';
export const COMMUNITY_KEY = 'zhiwei-community-v1';
export function safeSource(value) { try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password ? u.href : null; } catch { return null; } }
const text = (v, n) => String(v ?? '').trim().slice(0, n);
export function createCommunityStore({ storage, partIds, now = () => new Date().toISOString(), uid = () => crypto.randomUUID() }) {
  const known = new Set(partIds);
  let state = { cards: [], ledger: [], bookmarks: [], unlocks: [] };
  try { const saved = JSON.parse(storage.getItem(COMMUNITY_KEY) || 'null'); if (saved && ['cards','ledger','bookmarks','unlocks'].every(k => Array.isArray(saved[k]))) state = saved; } catch {}
  function commit(fn) { const before = structuredClone(state); try { const result = fn(); storage.setItem(COMMUNITY_KEY, JSON.stringify(state)); return result; } catch (e) { state = before; throw e; } }
  function validate(input) {
    const data = { title: text(input.title, 100), summary: text(input.summary, 220), type: input.type, author: text(input.author, 50), expertise: text(input.expertise, 120), applies: text(input.applies, 350), body: text(input.body, 4000), disciplines: (Array.isArray(input.disciplines) ? input.disciplines : []).map(x => text(x, 30)).filter(Boolean).slice(0, 5), disclosure: text(input.disclosure, 200), partIds: [...new Set(input.partIds || [])].filter(id => known.has(id)).slice(0, 6), sources: (input.sources || []).slice(0, 3).map(x => ({ title: text(x.title, 100), url: safeSource(x.url) })).filter(x => x.url && x.title) };
    if (!KNOWLEDGE_TYPES[data.type] || data.title.length < 6 || data.summary.length < 12 || data.body.length < 50 || !data.author || !data.expertise || data.applies.length < 8 || !data.partIds.length || !data.sources.length || !data.disclosure) throw Error('请补全标题、结论、作者与经验、适用范围、至少 50 字正文、关联部件、有效来源和商业关联说明。');
    return data;
  }
  return {
    snapshot: () => structuredClone(state),
    all: () => [...KNOWLEDGE_SEEDS.map(x => structuredClone(x)), ...structuredClone(state.cards.filter(x => x.status === 'published'))],
    balance: () => state.ledger.reduce((sum, x) => sum + x.delta, 0),
    submit(input, editId) { return commit(() => {
      const data = validate(input), old = state.cards.find(x => x.id === editId);
      if (editId && (!old || old.status !== 'rejected')) throw Error('仅退回的投稿可以修改后重新提交。');
      if (!old && state.cards.length >= 100) throw Error('当前浏览器已保存 100 篇投稿，请先导出资料。');
      if (state.cards.some(x => x.id !== editId && x.title === data.title && x.author === data.author)) throw Error('已有同名投稿，请避免重复提交。');
      const card = { ...data, id: old?.id || uid(), version: (old?.version || 0) + 1, updatedAt: now(), status: 'pending', seed: false, history: [...(old?.history || []), { action: old ? '修改后提交' : '提交审核', at: now() }] };
      if (old) state.cards[state.cards.indexOf(old)] = card; else state.cards.unshift(card);
      return structuredClone(card);
    }); },
    review(id, approve, note) { return commit(() => {
      const card = state.cards.find(x => x.id === id);
      if (!card || card.status !== 'pending') throw Error('这篇投稿已处理，请刷新审核列表。');
      if (text(note, 400).length < 5) throw Error('请填写至少 5 个字的审核意见。');
      card.status = approve ? 'published' : 'rejected'; card.reviewNote = text(note, 400); card.updatedAt = now();
      card.history.push({ action: approve ? '本机演示审核通过' : '退回补充', note: card.reviewNote, at: now() });
      if (approve && !state.ledger.some(x => x.key === `approval:${id}`)) state.ledger.unshift({ key: `approval:${id}`, delta: 5, title: `首发审核通过：${card.title}`, at: now() });
      return structuredClone(card);
    }); },
    bookmark(id) { return commit(() => { const i = state.bookmarks.indexOf(id); if (i < 0) state.bookmarks.push(id); else state.bookmarks.splice(i, 1); }); },
    unlock() { return commit(() => { if (state.unlocks.includes('charge-checklist')) return false; if (state.ledger.reduce((n,x)=>n+x.delta,0) < 5) throw Error('需要 5 积分。先提交知识卡，通过演示审核即可获得。'); state.unlocks.push('charge-checklist'); state.ledger.unshift({ key:'unlock:charge-checklist', delta:-5, title:'解锁充电观察与就修沟通模板', at:now() }); return true; }); }
  };
}
