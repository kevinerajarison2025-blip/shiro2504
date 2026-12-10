import express from 'express';
import axios from 'axios';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const _d = path.dirname(fileURLToPath(import.meta.url));
const _u = path.join(_d, 'usernames.json');
const _c = path.join(_d, 'cookies.txt');
const TZ = 'Indian/Antananarivo';
const B = [];
const BM = 3000;

const ts = (d = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(d instanceof Date ? d : new Date(d)) + ' +03';
const iso = (d = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(d instanceof Date ? d : new Date(d)).replace(' ', 'T') + '+03:00';
const push = (t) => { B.push(t); if (B.length > BM) B.shift(); console.log(t); };
const log = (...a) => push(`[${ts()}] ${a.map(String).join(' ')}`);
const slp = (ms) => new Promise((r) => setTimeout(r, ms));
const tail = (n = 200) => B.slice(-n);

const loadCk = () => {
  const r = fs.readFileSync(_c, 'utf8');
  const ls = r.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  if (!ls.length) throw new Error('cookies.txt is empty');
  return ls.map((ck, i) => {
    const ds = ck.match(/ds_user_id=(\d+)/);
    const e = ck.match(/rur=[^;]*?%2C(\d{15,})/);
    const w = ck.match(/rur=[^;]*?,(\d{15,})/);
    const av = e ? e[1] : w ? w[1] : null;
    if (!ds) throw new Error(`cookies.txt line ${i + 1}: ds_user_id missing`);
    return { line: i + 1, cookie: ck, ds_user_id: ds[1], av, username: null };
  });
};
const loadU = () => { try { return JSON.parse(fs.readFileSync(_u, 'utf8')); } catch { return {}; } };
const saveU = (c) => fs.writeFileSync(_u, JSON.stringify(c, null, 2), 'utf8');

const PR = 'https://api.pr.social/api/v1';
function pc(tok) {
  if (!tok?.startsWith('prsa_')) throw new Error('api_token missing or malformed');
  const h = axios.create({ baseURL: PR, params: { api_token: tok }, validateStatus: () => true, timeout: 30_000 });
  const call = async (m, u, { q, b } = {}) => {
    const { data, status } = await h.request({ method: m, url: u, params: q, data: b, headers: b ? { 'Content-Type': 'application/json' } : undefined });
    if (status !== 200) { const e = new Error(`HTTP ${status} ${u}`); e.transport = true; throw e; }
    if (data?.error) { const e = new Error(`${u} → ${data.error}`); e.business = data.error; e.payload = data; throw e; }
    return data;
  };
  return {
    services: () => call('GET', '/services'),
    accounts: (q = {}) => call('GET', '/accounts', { q }),
    addAccounts: (p, u) => call('POST', '/accounts/add', { b: { platform: p, usernames: u } }),
    limits: (u) => call('GET', '/accounts/limits', { q: u ? { usernames: u.join(',') } : undefined }),
    confirm: (q = {}) => call('GET', '/accounts/confirm', { q }),
    getOrders: (sid, n = 50) => call('POST', '/getOrders', { b: { service_id: sid, count: n } }),
    report: (r) => call('POST', '/report', { b: { reports: r } }),
    ignore: (oid, acc) => call('GET', '/ignore', { q: { order_id: oid, account_identity: acc } }),
    cancel: (oid, acc) => call('GET', '/cancel', { q: { order_id: oid, account_identity: acc } }),
  };
}
const pickSv = (sv, action) => (sv || []).filter((s) => s.action === action && s.platform === 'instagram' && s.available > 0).sort((a, b) => b.reward - a.reward)[0];

const IG = 'https://www.instagram.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36 Edg/157.0.0.0';
const XA = '1217981644879628';
const XS = '359341';
const DF = '26508036048874888';
const DL = '29239450962377927';
const FF = 'usePolarisFollowMutation';
const FL = 'usePolarisLikeMediaXIGLikeMutation';
const ex = (h, r, d = '') => { const m = h.match(r); return m ? m[1] : d; };

class S {
  constructor({ cookie, av }) {
    this.ck = cookie;
    this.av = av || '';
    this.h = axios.create({
      baseURL: IG,
      headers: { 'User-Agent': UA, 'Accept-Encoding': 'gzip, deflate, br', 'x-requested-with': 'mark.via.gp', 'accept-language': 'fr-FR,fr;q=0.9,en;q=0.8', Cookie: cookie },
      validateStatus: () => true,
      timeout: 30_000,
    });
    this.t = { fbDtsg: '', lsd: '', jazoest: '', csrf: '', spinR: '', spinT: '', hsi: '', hs: '', dyn: '', csr: '', hsdp: '', hblp: '', sjsp: '', s: '', rev: '1055549427', entryNonce: '', user: '', qplActiveFlowIds: '' };
  }
  _rf(h) {
    const s = this.t;
    s.fbDtsg = ex(h, /"DTSGInitialData",\[\],\{"token":"([^"]+)"/) || s.fbDtsg;
    s.lsd = ex(h, /"LSD",\[\],\{"token":"([^"]+)"/) || s.lsd;
    s.hsi = ex(h, /"hsi":"(\d+)"/) || s.hsi;
    s.spinR = ex(h, /"__spin_r":(\d+)/) || s.spinR;
    s.hs = ex(h, /"__hs":"([^"]+)"/) || s.hs;
    s.dyn = ex(h, /"__dyn":"([^"]+)"/) || s.dyn;
    s.csr = ex(h, /"__csr":"([^"]+)"/) || s.csr;
    s.hsdp = ex(h, /"__hsdp":"([^"]+)"/) || s.hsdp;
    s.hblp = ex(h, /"__hblp":"([^"]+)"/) || s.hblp;
    s.sjsp = ex(h, /"__sjsp":"([^"]+)"/) || s.sjsp;
    s.s = ex(h, /"__s":"([^"]+)"/) || s.s;
    s.rev = ex(h, /"__rev":(\d+)/) || s.rev;
    s.entryNonce = ex(h, /"x-fb-entry-nonce":"([^"]+)"/) || s.entryNonce;
    s.spinT = String(Math.floor(Date.now() / 1000));
    if (s.fbDtsg) s.jazoest = [...s.fbDtsg].map((c) => c.charCodeAt(0)).sort((a, b) => a - b).reduce((a, b) => a + b, 0).toString().slice(0, 5);
    const c = this.ck.match(/csrftoken=([^;]+)/);
    if (c) s.csrf = c[1];
  }
  async user() {
    const { data: h, status } = await this.h.get('/', { headers: { Accept: 'text/html', Referer: IG, 'Upgrade-Insecure-Requests': '1' } });
    if (status !== 200) throw new Error(`ig home failed: ${status}`);
    const p = h.match(/"should_show_public_contacts":null,"username":"([^"]+)"/) || h.match(/"should_show_public_contacts":[^,]+,"username":"([^"]+)"/);
    if (p) return p[1].toLowerCase();
    for (const r of [/"viewer":\{[^{}]*?"username":"([^"]+)"/, /"currentUser":\{[^{}]*?"username":"([^"]+)"/, /"user":\{[^{}]*?"username":"([^"]+)"[^{}]*?"pk":"?\d{10,}"?/, /"user":\{[^{}]*?"pk":"?\d{10,}"?[^{}]*?"username":"([^"]+)"/, /"viewer_username":"([^"]+)"/, /"username":"([a-z0-9._]{2,30})"/i]) {
      const m = h.match(r);
      if (m && !['null', 'false', 'true', ''].includes(m[1])) return m[1].toLowerCase();
    }
    throw new Error('cannot extract viewer username');
  }
  async prof(u) {
    const { data: h, status } = await this.h.get(`/${u}`, { headers: { Accept: 'text/html', Referer: IG, 'Sec-Fetch-Dest': 'document', 'Upgrade-Insecure-Requests': '1' } });
    if (status !== 200) throw new Error(`ig profile failed: ${status}`);
    const m = h.match(/PolarisProfilePostsTabRoot[^}]*"props":\{"id":"(\d+)"/) || h.match(/"props":\{"id":"(\d+)","show_suggested_profiles"/);
    if (!m) throw new Error('ig user id not found');
    if (!this.av) {
      for (const r of [/"viewerId":"(\d{15,})"/, /"actorId":"(\d{15,})"/, /"viewer":\{[^}]*?"id":"(\d{15,})"/]) {
        const mm = h.match(r); if (mm) { this.av = mm[1]; break; }
      }
      if (!this.av) { const d = this.ck.match(/ds_user_id=(\d+)/); if (d) this.av = d[1]; }
    }
    this._rf(h);
    return { userId: m[1] };
  }
  async post(url) {
    const { data: h, status } = await this.h.get(new URL(url).pathname.replace(/\/$/, ''), { headers: { Accept: 'text/html', Referer: IG, 'Sec-Fetch-Dest': 'document', 'Upgrade-Insecure-Requests': '1' } });
    if (status !== 200) throw new Error(`post failed: ${status}`);
    const c = [h.match(/"carousel_parent_id":"(\d+)_\d+"/), h.match(/"media_id":"(\d+)"/), h.match(/"id":"(\d{15,})_\d+"/), h.match(/"pk":"(\d{15,})"/)].filter(Boolean);
    if (!c.length) throw new Error('media_id not found');
    const tt = h.match(/"organic_tracking_token":"([^"]+)"/);
    if (!tt) throw new Error('tracking token not found');
    this._rf(h);
    return { mediaId: c[0][1], tracking: tt[1] };
  }
  async follow(u) {
    const { userId } = await this.prof(u);
    const s = this.t;
    const body = new URLSearchParams({
      av: this.av, __d: 'www', __user: s.user, __a: '1', __req: 'k', __hs: s.hs, dpr: '2', __ccg: 'MODERATE',
      __rev: s.rev, __s: s.s, __hsi: s.hsi, __dyn: s.dyn, __csr: s.csr, __hsdp: s.hsdp, __hblp: s.hblp, __sjsp: s.sjsp,
      __comet_req: '7', fb_dtsg: s.fbDtsg, jazoest: s.jazoest, lsd: s.lsd, __spin_r: s.spinR, __spin_b: 'trunk', __spin_t: s.spinT,
      __jssesw: '1', __crn: 'comet.igweb.PolarisProfilePostsTabRoute', qpl_active_flow_ids: s.qplActiveFlowIds,
      fb_api_caller_class: 'RelayModern', fb_api_req_friendly_name: FF, server_timestamps: 'true',
      variables: JSON.stringify({ target_user_id: userId, container_module: 'profile', nav_chain: 'PolarisProfilePostsTabRoot:profilePage:1:via_cold_start' }),
      doc_id: DF, fb_api_analytics_tags: JSON.stringify([`qpl_active_flow_ids=${s.qplActiveFlowIds}`]),
    });
    const { data, status } = await this.h.post('/api/graphql', body.toString(), { headers: {
      'Content-Type': 'application/x-www-form-urlencoded', 'x-ig-app-id': XA, 'x-fb-lsd': s.lsd, 'x-csrftoken': s.csrf,
      'x-fb-friendly-name': FF, 'x-asbd-id': XS, 'x-fb-entry-nonce': s.entryNonce, 'x-ig-max-touch-points': '2', Accept: '*/*', Referer: `${IG}/${u}`,
    } });
    const ok = data?.data?.xdt_create_friendship?.friendship_status?.following === true;
    return { ok: status === 200 && ok, status, data };
  }
  async like(url) {
    const { mediaId, tracking } = await this.post(url);
    if (!this.av) throw new Error('av missing — call prof() once');
    const s = this.t;
    const vars = { include_hidden_likes_string_variant: false, input: { actor_id: this.av, client_mutation_id: '1', container_module: 'feed_timeline', media_id: mediaId, tracking_token: tracking } };
    const body = new URLSearchParams({
      av: this.av, __d: 'www', __user: '0', __a: '1', __req: 'l', __hs: s.hs, dpr: '2', __ccg: 'GOOD', __rev: s.rev,
      __s: s.s, __hsi: s.hsi, __dyn: s.dyn, __csr: s.csr, __hsdp: s.hsdp, __hblp: s.hblp, __sjsp: s.sjsp, __comet_req: '7',
      fb_dtsg: s.fbDtsg, jazoest: s.jazoest, lsd: s.lsd, __spin_r: s.spinR, __spin_b: 'trunk', __spin_t: s.spinT,
      __crn: 'comet.igweb.PolarisFeedRoute', fb_api_caller_class: 'RelayModern', fb_api_req_friendly_name: FL,
      server_timestamps: 'true', variables: JSON.stringify(vars), doc_id: DL,
    });
    const { data, status } = await this.h.post('/api/graphql', body.toString(), { headers: {
      'Content-Type': 'application/x-www-form-urlencoded', 'x-ig-app-id': XA, 'x-fb-lsd': s.lsd, 'x-csrftoken': s.csrf,
      'x-fb-friendly-name': FL, 'x-asbd-id': XS, 'x-fb-entry-nonce': s.entryNonce, 'x-ig-max-touch-points': '2', Accept: '*/*', Referer: IG + '/',
    } });
    const ok = data?.data?.xig_media_like?.media?.has_liked === true;
    return { ok: status === 200 && ok, status, data, mediaId };
  }
}

const uFromUrl = (url) => { try { const u = new URL(url); if (!/instagram\.com$/i.test(u.hostname)) return null; const s = u.pathname.split('/').filter(Boolean)[0]; return s ? s.replace(/^@/, '').toLowerCase() : null; } catch { return null; } };
const isPost = (url) => { try { const u = new URL(url); return /(^|\.)instagram\.com$/i.test(u.hostname) && /^\/(p|reel|tv)\//.test(u.pathname); } catch { return false; } };

function mkWorker({ action, token, count = 4, maxOrders = 0, serviceId = null, actionDelay = null }) {
  if (action !== 'follow' && action !== 'like') throw new Error('bad action');
  const T = action === 'follow' ? '[FOLLOW]' : '[LIKE]';
  const pr = pc(token);
  const ck = loadCk();
  const cache = loadU();
  for (const c of ck) if (cache[c.ds_user_id]?.username) c.username = cache[c.ds_user_id].username;

  const byDs = new Map(ck.map((c) => [c.ds_user_id, c]));
  const byU = new Map();
  for (const c of ck) if (c.username) byU.set(c.username, c);

  const S_ = new Map();
  const P = new Map();

  const st = {
    kind: action, running: false, cancelRequested: false,
    startedAt: null, stoppedAt: null,
    processed: 0, settled: 0, failed: 0, emptyStreak: 0,
    lastError: null, currentOrder: null, service: null, delay: 15,
    cookieCount: ck.length,
    resolvedUsernames: ck.filter((c) => c.username).length,
    byUsernameCount: byU.size,
  };

  const sess = (ds) => {
    if (!S_.has(ds)) {
      const c = byDs.get(ds);
      if (!c) return null;
      S_.set(ds, new S({ cookie: c.cookie, av: c.av }));
    }
    return S_.get(ds);
  };
  const ready = (ds) => Date.now() >= (P.get(ds) || 0);
  const pace = (ds, s) => P.set(ds, Date.now() + s * 1000);

  const run = async () => {
    if (st.running) return;
    st.running = true; st.cancelRequested = false; st.startedAt = iso();
    log(`${T} worker STARTED (cookies=${st.cookieCount}, count=${count})`);

    try {
      if (st.resolvedUsernames < ck.length) {
        for (const c of ck) {
          if (c.username) continue;
          try {
            const s = new S({ cookie: c.cookie, av: c.av });
            const u = await s.user();
            c.username = u; byU.set(u, c);
            cache[c.ds_user_id] = { username: u, resolvedAt: new Date().toISOString() };
            saveU(cache);
            log(`${T} resolved ${c.ds_user_id} → @${u}`);
          } catch (e) { log(`${T} ✖ resolve ${c.ds_user_id}: ${e.message}`); }
        }
        st.resolvedUsernames = ck.filter((c) => c.username).length;
        st.byUsernameCount = byU.size;
      }
      if (!st.byUsernameCount) { log(`${T} no usernames — aborting`); return; }

      const { services } = await pr.services();
      const svc = serviceId ? services.find((s) => s.service_id === serviceId) : pickSv(services, action);
      if (!svc) { log(`${T} no eligible service`); return; }
      st.service = svc;
      st.delay = actionDelay ?? svc.delay ?? 15;
      log(`${T} service: ${svc.service_id} "${svc.name}" reward=${svc.reward} delay=${st.delay}s`);

      while (!st.cancelRequested && (!maxOrders || st.processed < maxOrders)) {
        let rdy = ck.filter((c) => c.username);
        try {
          const lim = await pr.limits(rdy.map((c) => c.username));
          rdy = (lim.accounts || []).filter((a) => {
            const x = action === 'follow' ? a.follow : a.like;
            return x && x.wait === 0 && !a.rest_until && x.hour.used < x.hour.cap && x.day.used < x.day.cap;
          });
          if (!rdy.length) {
            const waits = (lim.accounts || []).map((a) => (action === 'follow' ? a.follow?.wait : a.like?.wait) ?? 60);
            const w = Math.max(30, Math.min(...waits) || 60);
            log(`${T} limits gate: no eligible — sleeping ${w}s`);
            await slp(w * 1000);
            continue;
          }
        } catch (e) { log(`${T} limits fetch failed: ${e.message}`); }

        const eff = Math.min(count, rdy.length);
        let batch;
        try { batch = await pr.getOrders(svc.service_id, eff); }
        catch (e) {
          if (e.business === 'empty' || e.business === 'flood') {
            st.emptyStreak++;
            const w = e.payload?.retry_after ?? 60;
            log(`${T} ${e.business} — sleeping ${w}s (${st.emptyStreak}/10)`);
            if (st.emptyStreak >= 10) break;
            await slp(w * 1000);
            continue;
          }
          st.lastError = e.business || e.message;
          log(`${T} getOrders failed: ${st.lastError}`);
          await slp(15_000);
          continue;
        }
        st.emptyStreak = 0;

        const os = batch.orders || [];
        if (!os.length) { await slp(30_000); continue; }
        log(`${T} issued ${batch.issued} orders (ttl=${batch.ttl}s)`);

        const rp = [];
        for (const o of os) {
          if (st.cancelRequested) break;
          if (maxOrders && st.processed >= maxOrders) break;

          const k = (o.account || '').replace(/^@/, '').toLowerCase();
          const c = byU.get(k);
          const ds = c?.ds_user_id;
          if (!ds) { log(`${T} ⚠ unknown "${k}"`); try { await pr.ignore(o.order_id, o.account); } catch (_) {} continue; }
          if (!ready(ds)) { try { await pr.ignore(o.order_id, o.account); } catch (_) {} continue; }

          if (action === 'follow') {
            const tgt = uFromUrl(o.url);
            if (!tgt) { try { await pr.cancel(o.order_id, o.account); } catch (_) {} continue; }
            st.currentOrder = { order_id: o.order_id, account: k, url: o.url, target: tgt };
            log(`${T} ▶ ${o.order_id} → @${tgt} (via @${k})`);
            try {
              const s = sess(ds);
              const r = await s.follow(tgt);
              if (!r.ok) throw new Error(`status=${r.status}`);
              log(`${T}   ✔ ok`);
            } catch (e) {
              log(`${T}   ✖ ${e.message}`);
              st.failed++;
              try { await pr.ignore(o.order_id, o.account); } catch (_) {}
              continue;
            }
          } else {
            if (!isPost(o.url)) { try { await pr.cancel(o.order_id, o.account); } catch (_) {} continue; }
            st.currentOrder = { order_id: o.order_id, account: k, url: o.url, target: o.url };
            log(`${T} ▶ ${o.order_id} → ${o.url} (via @${k})`);
            try {
              const s = sess(ds);
              if (!s.av) await s.prof(k);
              const r = await s.like(o.url);
              if (!r.ok) throw new Error(`status=${r.status}`);
              log(`${T}   ✔ media=${r.mediaId}`);
            } catch (e) {
              log(`${T}   ✖ ${e.message}`);
              st.failed++;
              try { await pr.ignore(o.order_id, o.account); } catch (_) {}
              continue;
            }
          }

          rp.push({ order_id: o.order_id, account: o.account });
          st.processed++;
          pace(ds, st.delay);
          st.currentOrder = null;
        }

        if (rp.length) {
          try {
            const res = await pr.report(rp);
            st.settled += res.settled || 0;
            log(`${T} report → settled=${res.settled}`);
            for (const r of res.results || []) if (!r.ok) { st.failed++; log(`${T}   ✖ ${r.order_id} → ${r.error}`); }
          } catch (e) { st.lastError = e.business || e.message; log(`${T} report failed: ${st.lastError}`); }
        }
        await slp(2_000);
      }
    } catch (e) { st.lastError = e.message; log(`${T} error: ${e.message}`); }
    finally {
      st.running = false; st.currentOrder = null; st.stoppedAt = iso();
      log(`${T} STOPPED — processed=${st.processed} settled=${st.settled} failed=${st.failed}`);
    }
  };

  return { run, stop: () => { st.cancelRequested = true; log(`${T} stop requested`); }, status: () => ({ ...st }) };
}

const app = express();
app.use(express.json({ limit: '1mb' }));

let TOK = process.env.PR_API_TOKEN || '';
const W = { follow: null, like: null };
const CF = { follow: { count: 4, maxOrders: 0, serviceId: null, actionDelay: null }, like: { count: 4, maxOrders: 0, serviceId: null, actionDelay: null } };
let CKP = [];
let UC = {};

function refCk() {
  try {
    const r = fs.readFileSync(_c, 'utf8');
    const ls = r.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
    CKP = ls.map((l, i) => { const ds = l.match(/ds_user_id=(\d+)/); return { line: i + 1, ds_user_id: ds ? ds[1] : null, length: l.length }; });
  } catch { CKP = []; }
}
function refU() { UC = loadU(); }
refCk(); refU();

app.get('/api/status', (req, res) => {
  const o = { timezone: TZ, now: iso(), tokenSet: !!TOK, cookies: CKP, usernames: UC, workers: {} };
  for (const k of ['follow', 'like']) {
    const w = W[k];
    o.workers[k] = w ? { ...w.status(), config: CF[k], label: k.toUpperCase() }
      : { kind: k, running: false, processed: 0, settled: 0, failed: 0, emptyStreak: 0, currentOrder: null, service: null, startedAt: null, stoppedAt: null, lastError: null, cookieCount: CKP.length, byUsernameCount: Object.keys(UC).length, config: CF[k], label: k.toUpperCase() };
  }
  res.json(o);
});

app.get('/api/log', (req, res) => {
  const n = Math.min(parseInt(req.query.n ?? '200', 10) || 200, 2000);
  res.json({ ok: true, timezone: TZ, log: tail(n) });
});

app.post('/api/cookies/reload', (req, res) => { refCk(); log(`cookies.txt reloaded — ${CKP.length} line(s)`); res.json({ ok: true, cookies: CKP }); });
app.post('/api/usernames/reload', (req, res) => { refU(); res.json({ ok: true, usernames: UC }); });

app.post('/api/link', async (req, res) => {
  try {
    const tok = (req.body?.token || TOK || '').trim();
    if (!tok.startsWith('prsa_')) return res.status(400).json({ ok: false, error: 'api_token missing' });
    TOK = tok;

    const ck = loadCk();
    const cache = loadU();
    let added = 0, resolved = 0;
    for (const c of ck) {
      if (cache[c.ds_user_id]?.username) { c.username = cache[c.ds_user_id].username; resolved++; continue; }
      try {
        const s = new S({ cookie: c.cookie, av: c.av });
        const u = await s.user();
        c.username = u;
        cache[c.ds_user_id] = { username: u, resolvedAt: new Date().toISOString() };
        saveU(cache);
        resolved++;
        log(`[LINK] ✔ ${c.ds_user_id} → @${u}`);
      } catch (e) { log(`[LINK] ✖ ${c.ds_user_id}: ${e.message}`); }
    }

    const us = ck.filter((c) => c.username).map((c) => c.username);
    if (!us.length) return res.json({ ok: false, error: 'no usernames resolved', resolved, added: 0 });
    const pr = pc(TOK);
    const r = await pr.addAccounts('instagram', us);
    added = r.added || 0;
    log(`[LINK] /accounts/add → added=${r.added} reactivated=${r.reactivated} already_yours=${r.already_yours} total_active=${r.total_active}`);
    refU();
    res.json({ ok: true, resolved, added, response: r });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

function start(k, body = {}) {
  const tok = (body.token || TOK || '').trim();
  if (!tok.startsWith('prsa_')) throw new Error('api_token missing or malformed');
  TOK = tok;
  if (W[k]?.status().running) throw new Error(`${k} worker already running`);

  const cfg = {
    count: Math.min(Math.max(parseInt(body.count ?? CF[k].count, 10) || CF[k].count, 1), 200),
    maxOrders: Math.max(parseInt(body.maxOrders ?? '0', 10) || 0, 0),
    serviceId: body.serviceId ? parseInt(body.serviceId, 10) : null,
    actionDelay: body.actionDelay ? parseInt(body.actionDelay, 10) : null,
  };
  CF[k] = cfg;
  refCk(); refU();
  if (!CKP.length) throw new Error('cookies.txt is empty');

  const w = mkWorker({ action: k, token: tok, ...cfg });
  W[k] = w;
  w.run().catch((e) => log(`[${k}] crash: ${e.message}`));
  log(`[${k}] started · ${JSON.stringify(cfg)}`);
  return cfg;
}

app.post('/api/follow/run', (req, res) => { try { res.json({ ok: true, started: true, config: start('follow', req.body) }); } catch (e) { res.status(400).json({ ok: false, error: e.message }); } });
app.post('/api/like/run', (req, res) => { try { res.json({ ok: true, started: true, config: start('like', req.body) }); } catch (e) { res.status(400).json({ ok: false, error: e.message }); } });
app.post('/api/follow/stop', (req, res) => { if (!W.follow?.status().running) return res.json({ ok: true, was: 'idle' }); W.follow.stop(); res.json({ ok: true }); });
app.post('/api/like/stop', (req, res) => { if (!W.like?.status().running) return res.json({ ok: true, was: 'idle' }); W.like.stop(); res.json({ ok: true }); });
app.post('/api/run', (req, res) => { try { res.json({ ok: true, started: true, config: start('follow', req.body) }); } catch (e) { res.status(400).json({ ok: false, error: e.message }); } });
app.post('/api/stop', (req, res) => { W.follow?.stop(); W.like?.stop(); res.json({ ok: true }); });
app.get('/api/health', (req, res) => res.json({ ok: true, ts: iso() }));

const UI = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PR.SOCIAL Worker</title>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
:root{color-scheme:dark;--bg:#101418;--p:#181e24;--in:#0c0f12;--b:#2a333c;--t:#e8edf0;--d:#93a1ac;--follow:#5cc8ff;--like:#ff7eb6;--ok:#58d6a0;--w:#f2c14e;--e:#ff7a70}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--t);font:14px/1.5 'IBM Plex Sans',system-ui,sans-serif}
.w{max-width:1400px;margin:auto;padding:20px}
.i{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
header,.row,.hl,.chips{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
header,.row{justify-content:space-between}
header{margin-bottom:18px}
h1{font-size:20px;margin:0}h2{font-size:15px;margin:0;display:flex;align-items:center;gap:8px}
.mu{color:var(--d);font-size:12px}
.logo{width:40px;height:40px;border-radius:10px;display:grid;place-items:center;background:var(--t);color:var(--bg)}
.chip{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border:1px solid var(--b);border-radius:99px;font-size:12px;color:var(--d)}
.chip.ok{color:var(--ok)}.chip.w{color:var(--w)}.chip.e{color:var(--e)}
button{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:36px;padding:7px 13px;border:1px solid var(--b);border-radius:8px;background:transparent;color:var(--t);font:600 13px 'IBM Plex Sans',sans-serif;cursor:pointer}
button:hover:not(:disabled){border-color:var(--d)}
button:disabled{opacity:.4;cursor:not-allowed}
button:focus-visible,input:focus-visible{outline:2px solid var(--follow);outline-offset:2px}
button.go{background:var(--c);border-color:var(--c);color:var(--in);flex:1}
button.halt{color:var(--e)}
button[aria-pressed=true]{background:var(--t);color:var(--bg)}
input{width:100%;min-height:36px;padding:7px 10px;background:var(--in);border:1px solid var(--b);border-radius:8px;color:var(--t);font:13px 'IBM Plex Mono',monospace}
label{display:block;font-size:12px;color:var(--d)}label input{margin-top:4px}
main{display:grid;grid-template-columns:430px minmax(0,1fr);gap:16px;align-items:start}
.card{background:var(--p);border:1px solid var(--b);border-radius:12px;padding:16px;margin-bottom:14px}
.wk{--c:var(--follow);border-top:3px solid var(--c)}.wk.like{--c:var(--like)}
.wk h2 .i{color:var(--c)}
.wk.on{border-color:var(--c)}
.wk.on .chip .i{animation:spin 1.4s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.fr{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}
.st{display:grid;grid-template-columns:repeat(4,1fr);margin:14px 0 8px;text-align:center}
.st b{display:block;font:500 22px 'IBM Plex Mono',monospace}
.bar{height:5px;border-radius:3px;background:var(--in);overflow:hidden}.bar i{display:block;height:100%;width:0;background:var(--ok);transition:width .3s}
dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 14px;font-size:12px;margin:12px 0}
dt{color:var(--d)}dd{margin:0;overflow-wrap:anywhere}
.log{position:sticky;top:16px;margin:0}
.tools{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0}.tools input{flex:1;min-width:140px}
#lo{height:calc(100vh - 230px);min-height:420px;overflow:auto;background:var(--in);border-radius:8px;padding:8px;font:12px/1.6 'IBM Plex Mono',monospace}
.ln{display:flex;gap:8px;padding:2px 4px;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--d)}
.ln .i{width:13px;height:13px;margin-top:3px}
.ln.follow{color:var(--follow)}.ln.like{color:var(--like)}.ln.ok{color:var(--ok)}.ln.w{color:var(--w)}.ln.e{color:var(--e);background:#ff7a7014}
#to{position:fixed;top:16px;right:16px;max-width:min(380px,90vw);display:none;gap:8px;align-items:center;padding:11px 15px;background:var(--p);border:1px solid currentColor;border-radius:9px;z-index:9}
#to.sh{display:flex}#to.ok{color:var(--ok)}#to.e{color:var(--e)}
@media(max-width:1000px){main{grid-template-columns:1fr}.log{position:static}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style></head>
<body>
<svg style="display:none">
<symbol id="i-zap" viewBox="0 0 24 24"><path d="M13 2 3 14h9l-1 8 10-12h-9z"/></symbol>
<symbol id="i-refresh" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/></symbol>
<symbol id="i-link" viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></symbol>
<symbol id="i-user" viewBox="0 0 24 24"><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6"/></symbol>
<symbol id="i-heart" viewBox="0 0 24 24"><path d="M12 21 4 13a5.5 5.5 0 0 1 8-7.5A5.500 5.500 0 0 1 20 13z"/></symbol>
<symbol id="i-play" viewBox="0 0 24 24"><path d="m7 4 13 8-13 8z"/></symbol>
<symbol id="i-stop" viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="1"/></symbol>
<symbol id="i-eye" viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></symbol>
<symbol id="i-copy" viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H3V3h12v2"/></symbol>
<symbol id="i-trash" viewBox="0 0 24 24"><path d="M3 6h18M8 6V3h8v3M6 6l1 15h10l1-15"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24"><path d="m4 12 5 5L20 6"/></symbol>
<symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></symbol>
<symbol id="i-alert" viewBox="0 0 24 24"><path d="M12 3 2 21h20zM12 10v5M12 18h.01"/></symbol>
<symbol id="i-dot" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/></symbol>
</svg>
<div class="w">
<header>
<div class="hl"><div class="logo"><svg class="i"><use href="#i-zap"/></svg></div><div><h1>PR.SOCIAL Worker</h1><div class="mu" id="clk">Connecting…</div></div></div>
<div class="chips"><span class="chip" id="cb">Cookies: 0</span><span class="chip" id="ub">Linked: 0</span>
<button id="brc"><svg class="i"><use href="#i-refresh"/></svg>Reload cookies</button>
<button id="blk"><svg class="i"><use href="#i-link"/></svg>Link accounts</button></div>
</header>
<main>
<div>
<div class="card"><label for="tk">API token</label><div class="hl" style="flex-wrap:nowrap;margin-top:4px"><input id="tk" type="password" placeholder="prsa_…" autocomplete="off"><button id="eye" aria-label="Show token" aria-pressed="false"><svg class="i"><use href="#i-eye"/></svg></button></div></div>
<div id="workers"></div>
</div>
<section class="card log">
<div class="row"><h2>Live log</h2><span class="mu" id="cnt"></span></div>
<div class="tools">
<button data-f="all" aria-pressed="true">All</button><button data-f="follow" aria-pressed="false">Follow</button><button data-f="like" aria-pressed="false">Like</button><button data-f="e" aria-pressed="false">Errors</button>
<input id="q" placeholder="Search log" aria-label="Search log">
<button id="cp" aria-label="Copy shown lines" title="Copy shown lines"><svg class="i"><use href="#i-copy"/></svg></button>
<button id="bcl" aria-label="Clear view" title="Clear view"><svg class="i"><use href="#i-trash"/></svg></button>
</div>
<div id="lo"></div>
</section>
</main>
<p class="mu" style="text-align:center">PR.SOCIAL Worker API v1, Madagascar time (UTC+3)</p>
</div>
<div id="to" role="status"></div>

<script>
const $=id=>document.getElementById(id);
const ic=n=>'<svg class="i"><use href="#i-'+n+'"/></svg>';
const eh=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const api=async(p,o={})=>{const r=await fetch(p,{headers:{'Content-Type':'application/json'},...o,body:o.body?JSON.stringify(o.body):undefined});return{status:r.status,data:await r.json().catch(()=>({}))}};
let tt;function to(m,k=''){const el=$('to');el.innerHTML=ic(k==='e'?'alert':'check')+eh(m);el.className='sh '+k;clearTimeout(tt);tt=setTimeout(()=>el.className='',3500)}

const field=(id,label,attr)=>'<label>'+label+'<input id="'+id+'" type="number" '+attr+'></label>';
$('workers').innerHTML=[['follow','f','Follow','user'],['like','l','Like','heart']].map(([k,p,n,icon])=>
'<section class="card wk '+k+'" id="w-'+k+'"><div class="row"><h2>'+ic(icon)+n+' worker</h2><span class="chip" id="b-'+k+'"></span></div>'+
'<div class="fr">'+field(p+'-count','Count per batch','min="1" max="200" value="4"')+field(p+'-max','Max orders (0 = no limit)','min="0" value="0"')+field(p+'-svc','Service ID','min="0" placeholder="Auto"')+field(p+'-delay','Delay in seconds','min="0" placeholder="Auto"')+'</div>'+
'<div class="st">'+[['proc','Processed'],['set','Settled'],['fail','Failed'],['empty','Empty']].map(([s,l])=>'<div><b id="'+p+'-'+s+'">0</b><span class="mu">'+l+'</span></div>').join('')+'</div>'+
'<div class="bar"><i id="'+p+'-bar"></i></div><div class="mu" id="'+p+'-rate"></div><dl id="'+p+'-kv"></dl>'+
'<div class="hl"><button class="go" id="run-'+k+'">'+ic('play')+'Run '+k+'</button><button class="halt" id="stop-'+k+'" disabled>'+ic('stop')+'Stop</button></div></section>').join('');

for(const id of ['tk','f-count','f-max','f-svc','f-delay','l-count','l-max','l-svc','l-delay']){const el=$(id);el.value=sessionStorage.getItem('w:'+id)||el.value;el.oninput=()=>sessionStorage.setItem('w:'+id,el.value);}
$('eye').onclick=()=>{const show=$('tk').type==='password';$('tk').type=show?'text':'password';$('eye').setAttribute('aria-pressed',show);};

async function act(btn,path,body,done){const html=btn.innerHTML;btn.disabled=true;btn.textContent='Working…';try{const{data}=await api(path,{method:'POST',body});if(data.ok)to(done(data),'ok');else to(data.error||'Request failed','e');}catch(x){to('Cannot reach the server','e');}btn.innerHTML=html;btn.disabled=false;refresh();}
$('brc').onclick=()=>act($('brc'),'/api/cookies/reload',undefined,d=>'Cookies reloaded: '+d.cookies.length+' line(s)');
$('blk').onclick=()=>act($('blk'),'/api/link',{token:$('tk').value},d=>'Linked '+d.added+', resolved '+d.resolved);
for(const k of ['follow','like']){const p=k[0],v=s=>$(p+'-'+s).value;
$('run-'+k).onclick=()=>act($('run-'+k),'/api/'+k+'/run',{token:$('tk').value,count:v('count'),maxOrders:v('max'),serviceId:v('svc')||null,actionDelay:v('delay')||null},()=>k+' worker started');
$('stop-'+k).onclick=()=>act($('stop-'+k),'/api/'+k+'/stop',undefined,()=>k+' stop requested');}

let lines=[],shown=[],filter='all',cleared=null,sig='';
function info(l){const src=l.includes('[LIKE]')?'like':l.includes('[FOLLOW]')?'follow':'';const lv=/FAILED|✖|error|crash/i.test(l)?'e':/⚠|⏸|↻|empty|flood/i.test(l)?'w':/✔|settled|started/i.test(l)?'ok':'';return{src,lv};}
function draw(){const el=$('lo'),end=el.scrollHeight-el.scrollTop-el.clientHeight<80,q=$('q').value.toLowerCase();
const cut=cleared===null?-1:lines.lastIndexOf(cleared);
shown=lines.slice(cut+1).filter(l=>{const i=info(l);return(filter==='all'||i.src===filter||i.lv===filter)&&l.toLowerCase().includes(q);});
el.innerHTML=shown.map(l=>{const i=info(l);return'<div class="ln '+(i.lv||i.src)+'">'+ic({e:'x',w:'alert',ok:'check'}[i.lv]||{follow:'user',like:'heart'}[i.src]||'dot')+'<span>'+eh(l.replace(/✔|✖|⚠|⏸|↻|▶|■|🔗/gu,''))+'</span></div>';}).join('')||'<div class="ln">No lines to show. Run a worker or change the filter.</div>';
$('cnt').textContent=shown.length+' of '+lines.length+' lines';if(end)el.scrollTop=el.scrollHeight;}
document.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{filter=b.dataset.f;document.querySelectorAll('[data-f]').forEach(x=>x.setAttribute('aria-pressed',x===b));draw();});
$('q').oninput=draw;
$('bcl').onclick=()=>{cleared=lines.length?lines[lines.length-1]:null;draw();};
$('cp').onclick=async()=>{try{await navigator.clipboard.writeText(shown.join(String.fromCharCode(10)));to('Log copied','ok');}catch(x){to('Copy was blocked by the browser','e');}};

function sw(k,w){const p=k[0],on=!!w.running,set=w.settled??0,fail=w.failed??0,sv=w.service,o=w.currentOrder;
$('w-'+k).classList.toggle('on',on);$('b-'+k).className='chip'+(on?' ok':'');$('b-'+k).innerHTML=ic(on?'refresh':'stop')+(on?'Running':'Idle');
$(p+'-proc').textContent=w.processed??0;$(p+'-set').textContent=set;$(p+'-fail').textContent=fail;$(p+'-empty').textContent=w.emptyStreak??0;
const rate=set+fail?Math.round(set*100/(set+fail)):null;$(p+'-bar').style.width=(rate||0)+'%';$(p+'-rate').textContent=rate===null?'No results yet':rate+'% settled';
$('run-'+k).disabled=on;$('stop-'+k).disabled=!on;
$(p+'-kv').innerHTML=[['Service',sv?'#'+sv.service_id+' '+sv.name+', reward '+sv.reward:'—'],['Delay',w.delay!=null?w.delay+'s':'—'],['Current',o?'#'+o.order_id+' @'+(o.target||o.url||'?'):'—'],['Started',w.startedAt||'—'],['Stopped',w.stoppedAt||'—'],['Last error',w.lastError||'—']].map(([a,b])=>'<dt>'+a+'</dt><dd>'+eh(b)+'</dd>').join('');}
function chip(id,label,n){$(id).textContent=label+': '+n;$(id).className='chip '+(n?'ok':'w');}
let busy=false;
async function refresh(){if(busy)return;busy=true;try{const{data:s}=await api('/api/status');$('clk').textContent=s.now+', '+s.timezone;chip('cb','Cookies',s.cookies.length);chip('ub','Linked',Object.keys(s.usernames||{}).length);sw('follow',s.workers.follow);sw('like',s.workers.like);
const{data:lg}=await api('/api/log?n=400');if(lg.ok){const next=lg.log.join(String.fromCharCode(10));if(next!==sig){sig=next;lines=lg.log;draw();}}}catch(x){$('clk').textContent='Server unreachable, retrying';}busy=false;}
draw();refresh();setInterval(refresh,2000);
</script></body></html>`;

app.get('/', (req, res) => { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.send(UI); });

const P = process.env.PORT || 3000;
app.listen(P, () => {
  log(`▶ PR.SOCIAL Worker UI on http://localhost:${P}`);
  log(`  cookies.txt: ${CKP.length} line(s) · linked usernames: ${Object.keys(UC).length}`);
});