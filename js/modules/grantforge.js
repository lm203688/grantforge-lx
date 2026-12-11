/* GrantForge business module: local grant application drafting + BYOK framework.
   Flow: paste a funding call -> BYOK framework (sections + answer stubs) -> edit each
   section locally -> export a Markdown package with a self-checklist + ICS reminder.
   v1 produces a draft: it does not connect to grant portals or submit anything.
   Factory module contract: MODULE = { id, title, order, init(ctx), render(el) }.
   Draft and AI limits are soft (localStorage, resettable by clearing storage). */
import { makeLimit } from './limit.js';

export const MODULE = {
  id: 'grantforge',
  title: 'Drafts',
  order: 70,
  async init(ctx) {
    const api = makeGrantForge(ctx.config, ctx);
    ctx.grantforge = api;
    return api;
  },
  render(el) { el.__api.render(el); }
};

export function makeGrantForge(config, ctx) {
  const cfg = config || {};
  const draftLimit = makeLimit({ prefix: cfg.limitPrefix || 'grantforge_draft_', max: cfg.draftMax || 1 });
  const aiLimit = (ctx && ctx.limit) || makeLimit({ prefix: 'grantforge_ai_', max: 20 });

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function nowIso() { return new Date().toISOString(); }
  /* updatedAt may be an ISO string (created) or ms (db.update) — sort both safely. */
  function ts(v) { const n = Number(v); return isFinite(n) ? n : (Date.parse(String(v || '')) || 0); }

  async function list() {
    const rows = await ctx.db.getAll('drafts');
    return rows.sort((a, b) => ts(b.updatedAt) - ts(a.updatedAt));
  }

  /* Normalize a generated framework into editable sections. */
  function normalizeSections(raw) {
    const arr = Array.isArray(raw) ? raw : (Array.isArray(raw && raw.framework) ? raw.framework : []);
    return arr.map((s) => ({ section: String(s.section || 'Section'), answer: String(s.answer || s.answerStub || '') }));
  }

  function normalizeChecklist(raw) {
    const arr = Array.isArray(raw) ? raw : (Array.isArray(raw && raw.checklist) ? raw.checklist : []);
    return arr.map((c) => (typeof c === 'string' ? c : String(c.text || ''))).filter(Boolean);
  }

  async function createDraft(rec, sections, checklist) {
    const name = String(rec.name || '').trim();
    if (!name) return { ok: false, error: 'Enter a draft name.' };
    if (Number(draftLimit.remaining()) <= 0) {
      return { ok: false, error: 'Draft limit reached for this month (up to ' + draftLimit.max + '). Pro removes the limit \u2014 coming soon.' };
    }
    const secs = normalizeSections(sections);
    const checks = normalizeChecklist(checklist);
    const row = {
      name,
      funder: String(rec.funder || '').trim(),
      deadline: String(rec.deadline || '').trim(),
      call: String(rec.call || ''),
      sections: secs,
      checklist: checks,
      sectionCount: secs.length,
      createdAt: nowIso(),
      updatedAt: nowIso()
    };
    const id = await ctx.db.add('drafts', row);
    draftLimit.recordUsage();
    return { ok: true, id };
  }

  async function saveDraft(id, changes) {
    const cur = await ctx.db.get('drafts', id);
    if (!cur) return { ok: false, error: 'Draft not found.' };
    const c = Object.assign({}, changes || {});
    if (c.sections) c.sectionCount = c.sections.length;
    const next = await ctx.db.update('drafts', id, c);
    if (!next) return { ok: false, error: 'Draft not found.' };
    return { ok: true };
  }

  async function removeDraft(id) { return ctx.db.remove('drafts', id); }

  async function generateFramework(input, opts) {
    opts = opts || {};
    if (!ctx.pro.isPro() && !aiLimit.canUse()) {
      return { ok: false, error: 'AI limit reached for this month (up to ' + aiLimit.max + ' generations). Pro removes the limit \u2014 coming soon.' };
    }
    if (opts.mock) {
      aiLimit.recordUsage();
      return { ok: true, data: mockData() };
    }
    const key = (ctx.settings && ctx.settings.getKey()) || '';
    const r = await ctx.gemini.extract(input, { apiKey: key, provider: 'gemini' });
    if (!r.ok) return r;
    const data = r.data || {};
    if (!normalizeSections(data).length) return { ok: false, error: 'The framework had no sections. Check the input and try again.' };
    aiLimit.recordUsage();
    return { ok: true, data };
  }

  function mockData() {
    return {
      framework: [
        { section: 'Project summary', answer: 'A 12-month literacy program for 300 students, with a part-time coordinator and a measurable outcome framework.' },
        { section: 'Budget', answer: 'Personnel $42,000; materials $18,000; travel $6,000; indirect 10%.' }
      ],
      checklist: ['Does the narrative show need?', 'Is the budget itemized?']
    };
  }

  /* ---------- exports ---------- */

  function download(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function buildMarkdown(d) {
    const lines = [];
    lines.push('# ' + (d.name || 'Grant application'));
    if (d.funder) lines.push('**Funder:** ' + d.funder);
    if (d.deadline) lines.push('**Deadline:** ' + d.deadline);
    lines.push('');
    lines.push('## Application');
    const secs = d.sections || [];
    if (!secs.length) lines.push('_No sections yet._');
    for (const s of secs) {
      lines.push('### ' + (s.section || 'Section'));
      lines.push('');
      lines.push(s.answer || '_Draft this section._');
      lines.push('');
    }
    lines.push('## Self-checklist');
    const checks = d.checklist || [];
    if (!checks.length) lines.push('_No checklist items yet._');
    for (const c of checks) lines.push('- [ ] ' + c);
    return lines.join('\n');
  }

  async function exportMarkdown() {
    const rows = await list();
    if (!rows.length) return 0;
    const doc = rows.reduce((acc, r) => acc + (acc ? '\n\n---\n\n' : '') + buildMarkdown(r), '');
    download('grantforge-package.md', doc, 'text/markdown');
    return rows.length;
  }

  async function exportIcs(days) {
    const rows = await list();
    if (!rows.length) return 0;
    let body = '';
    for (const r of rows) {
      let when = null;
      if (r.deadline) {
        const d = new Date(r.deadline + 'T09:00:00Z');
        if (!isNaN(d.getTime())) when = d;
      }
      if (!when) when = new Date(Date.now() + (Number(days) || 14) * 86400000);
      const stamp = when.toISOString().slice(0, 10).replace(/-/g, '') + 'T090000Z';
      body += 'BEGIN:VEVENT\nSUMMARY:Grant deadline \u2014 ' + String(r.name || '').replace(/[,;]/g, ' ') +
        '\nDESCRIPTION:Submission deadline for ' + String(r.funder || 'the funder').replace(/[,;]/g, ' ') +
        '\nDTSTART:' + stamp + '\nDURATION:PT30M\nEND:VEVENT\n';
    }
    download('grantforge-deadlines.ics',
      'BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//LxStudio//GrantForge//EN\nCALSCALE:GREGORIAN\n' + body + 'END:VCALENDAR',
      'text/calendar');
    return rows.length;
  }

  /* ---------- UI ---------- */

  function renderLimits(el) {
    const node = el.querySelector('[data-x="limits"]');
    if (node) node.textContent = 'Free limits this month \u2014 drafts: ' + draftLimit.remaining() + '/' + draftLimit.max +
      ' \u00b7 AI: ' + aiLimit.remaining() + '/' + aiLimit.max + '.';
  }

  async function renderList(el) {
    const rows = await list();
    const box = el.querySelector('[data-x="list"]');
    if (!rows.length) {
      box.innerHTML = '<p class="empty">No drafts yet. Paste a funding call above and generate a framework.</p>';
      return;
    }
    box.innerHTML = rows.map((r) => {
      const secs = r.sections || [];
      const checks = r.checklist || [];
      return '<div class="add-form" data-draft="' + r.id + '">' +
        '<div class="row between"><h3>' + esc(r.name) + (r.funder ? ' <span class="muted small">/ ' + esc(r.funder) + '</span>' : '') + '</h3>' +
        '<span class="muted small">' + secs.length + ' sections' + (r.deadline ? ' \u00b7 due ' + esc(r.deadline) : '') + '</span></div>' +
        '<div class="sections" data-secs="' + r.id + '">' +
        secs.map((s, i) => '<label><span>' + esc(s.section || 'Section') + '</span><textarea data-si="' + i + '" rows="2">' + esc(s.answer) + '</textarea></label>').join('') +
        '</div>' +
        '<div class="row"><button class="ghost" data-save="' + r.id + '">Save draft</button>' +
        '<button class="ghost" data-ics="' + r.id + '">ICS reminder</button>' +
        '<button class="ghost" data-del="' + r.id + '">Delete</button></div>' +
        '<p class="muted small">Checklist: ' + (checks.length ? checks.map((c) => '<span class="chip">' + esc(c) + '</span>').join(' ') : '<span class="muted">none</span>') + '</p>' +
        '</div>';
    }).join('');

    box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Delete this draft?')) return;
      await removeDraft(Number(b.dataset.del));
      renderList(el);
    }));
    box.querySelectorAll('[data-save]').forEach((b) => b.addEventListener('click', async () => {
      const id = Number(b.dataset.save);
      const card = b.closest('[data-draft]');
      const secs = [];
      card.querySelectorAll('textarea[data-si]').forEach((t) => secs.push({ section: '', answer: t.value }));
      // keep section names
      const names = Array.from(card.querySelectorAll('label > span')).map((s) => s.textContent);
      secs.forEach((s, i) => { s.section = names[i] || 'Section'; });
      const res = await saveDraft(id, { sections: secs });
      const status = el.querySelector('[data-x="status"]');
      if (status) status.textContent = res.ok ? 'Draft saved.' : res.error;
      renderList(el);
    }));
    box.querySelectorAll('[data-ics]').forEach((b) => b.addEventListener('click', async () => {
      const status = el.querySelector('[data-x="status"]');
      const res = await ctx.db.get('drafts', Number(b.dataset.ics));
      if (!res) { if (status) status.textContent = 'Draft not found.'; return; }
      const days = prompt('Days before the deadline to remind you?', '7');
      if (days === null) return;
      const n = await exportIcs(days);
      if (status) status.textContent = n ? ('ICS reminder exported for ' + n + ' draft' + (n === 1 ? '' : 's') + '.') : 'No drafts to remind for.';
    }));
  }

  function render(el) {
    el.innerHTML =
      '<div class="panel narrow">' +
        '<h2>Grant drafts</h2>' +
        '<div class="row between"><p class="muted small" data-x="limits"></p>' +
        '<button class="ghost" data-x="upgrade">Upgrade to Pro ($24) \u2014 coming soon</button></div>' +
      '</div>' +
      '<div class="panel narrow add-form">' +
        '<h3>New draft</h3>' +
        '<div class="grid2">' +
          '<label><span>Draft name</span><input data-x="name" placeholder="Literacy program" /></label>' +
          '<label><span>Funder</span><input data-x="funder" placeholder="Example Foundation" /></label>' +
        '</div>' +
        '<div class="grid2">' +
          '<label><span>Deadline</span><input data-x="deadline" type="date" /></label>' +
          '<label class="inline"><input data-x="mock" type="checkbox" /> Use mock (offline test)</label>' +
        '</div>' +
        '<label><span>Funding call / requirements</span><textarea data-x="call" rows="5" placeholder="Paste the funding call requirements here\u2026"></textarea></label>' +
        '<div class="row"><button class="primary" data-x="generate">Generate framework</button>' +
        '<button class="ghost" data-x="export">Export package (Markdown)</button></div>' +
        '<p class="muted small" data-x="status"></p>' +
      '</div>' +
      '<div class="panel narrow"><h3>Drafts</h3><div data-x="list"></div></div>';

    const q = (x) => el.querySelector('[data-x="' + x + '"]');
    const upgradeBtn = el.querySelector('[data-x="upgrade"]');
    if (upgradeBtn) upgradeBtn.addEventListener('click', () => ctx.pro && ctx.pro.openCheckout());

    q('generate').addEventListener('click', async () => {
      const call = String(q('call').value || '').trim();
      const name = String(q('name').value || '').trim();
      const status = q('status');
      if (!name) { status.textContent = 'Enter a draft name first.'; return; }
      if (!call) { status.textContent = 'Paste the funding call requirements first.'; return; }
      const input = 'Funder: ' + (q('funder').value || '') + '\nDeadline: ' + (q('deadline').value || '') + '\n\nFunding call requirements:\n' + call;
      const gen = await generateFramework(input, { mock: !!q('mock').checked });
      if (!gen.ok) { status.textContent = gen.error; return; }
      const sections = normalizeSections(gen.data);
      const checklist = normalizeChecklist(gen.data);
      const res = await createDraft({ name, funder: q('funder').value, deadline: q('deadline').value, call }, sections, checklist);
      if (!res.ok) { status.textContent = res.error; return; }
      q('name').value = ''; q('funder').value = ''; q('deadline').value = ''; q('call').value = '';
      status.textContent = 'Draft created with ' + sections.length + ' sections.';
      renderLimits(el);
      renderList(el);
    });

    q('export').addEventListener('click', async () => {
      const n = await exportMarkdown();
      q('status').textContent = n ? ('Exported ' + n + ' draft' + (n === 1 ? '' : 's') + ' as one Markdown package.') : 'No drafts to export.';
    });

    renderLimits(el);
    renderList(el);
  }

  return { list, createDraft, saveDraft, removeDraft, generateFramework, normalizeSections, normalizeChecklist, buildMarkdown, exportMarkdown, exportIcs, render };
}
