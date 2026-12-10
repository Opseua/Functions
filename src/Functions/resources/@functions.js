// src\Functions\resources\@functions.js

// -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

function getEngType() { // DETECÇÃO DE AMBIENTE engType [0: UNKNOWN | 1: EXTENSION | 2: NODE | 3: GOOGLE | 4: HTML | 5: CLOUDFLARE] # engSystem: WINDOWS, LINUX, UNKNOWN
    let x = 'undefined'; x = typeof chrome !== x && chrome.runtime ? 1 : typeof global !== x && typeof WebSocketPair === x ? 2 : typeof ScriptApp !== x ? 3 : typeof window !== x && typeof window.document
        !== x ? 4 : typeof navigator !== x && navigator.userAgent === 'Cloudflare-Workers' ? 5 : 0; let y = 'UNKNOWN', p = x === 2 && typeof process !== 'undefined' ? process.platform : y, w = ['WINDOWS',
            'LINUX',]; x = { 'engType': x, 'engName': [y, 'EXTENSION', 'NODE', 'GOOGLE', 'HTML', 'CLOUDFLARE',][x], }; x['engSystem'] = p === 'win32' ? w[0] : p === 'linux' ? w[1] : y; return x;
} let { engType, engName, engSystem, } = getEngType(); function urlParse(u) {
    let m = `${u}`.match(/^([a-z][a-z0-9+.-]*:)\/\/([^/?#]*)([^?#]*)(\?[^#]*)?(#.*)?$/i); if (!m) { return null; }
    return { 'pro': m[1].toLowerCase(), 'origin': `${m[1].toLowerCase()}//${m[2].toLowerCase()}`, 'host': m[2].toLowerCase(), 'path': m[3] || '/', 'query': m[4] || '', 'hash': m[5] || '', };
} function setRetRun({ p1, p2, nameFun, retRes = false, hides = [], }) {
    let x = getTypeof, act = null, msg = null, obj = x(p1) === 'object' ? p1 : (x(p2) === 'object' ? p2 : {}); if (x(p1) === 'array') { [act, msg,] = p1; } else if (x(p1) === 'string') { msg = p1; }
    let s = obj.ret ? 'OK' : 'ERRO'; msg = msg ? `${nameFun}${act ? ` [${act}]` : ''}: ${s} | ${msg}` : (obj.msg || `${nameFun}${act ? ` [${act}]` : ''}: ${s}`); let r = { 'ret': !!obj.ret, msg, };
    if ((r.ret || retRes) && obj.hasOwnProperty('res')) { r.res = obj.res; if (hides.length && x(obj.res) === 'object') { r.res = { ...obj.res, }; hides.forEach((k) => delete r.res[k]); } } return r;
} function getTypeof(v) { // 'number' / 'nan' / 'string' / 'boolean' / 'null' / 'undefined' / 'array' / 'object' / 'buffer' / 'function' / 'date' / 'set' / 'map' / 'regexp' / 'error' → getTypeof(false)
    let t = typeof v; return (t !== 'object') ? ((t === 'number') ? (Number.isNaN(v) ? 'nan' : 'number') : t) : (v === null) ? 'null' :
        ((engType === 2 ? (Buffer.isBuffer(v)) : v instanceof Uint8Array) ? 'buffer' : (Array.isArray(v)) ? 'array' : (v instanceof Error) ? 'error' : (v instanceof Date) ? 'date' : (v instanceof Set) ?
            'set' : (v instanceof Map) ? 'map' : (v instanceof RegExp) ? 'regexp' : 'object');
} function getPath(obj, parts) { let cur = obj; for (let p of parts) { if (cur === null || cur === undefined) { return undefined; } cur = cur[p]; } return cur; } function urlParams(val, type, char = '&') {
    if (type === 'object') { return Object.entries(val).map(([k, v,]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join(char); }
    return Object.fromEntries(val.split('?').pop().split(char).filter(p => p.includes('=')).map(p => p.split(/=(.*)/s).slice(0, 2).map(decodeURIComponent)));
} function parsePath(p) { let parts = [], m, re = /([^.[\]]+)|\[(\d+)\]/g; while ((m = re.exec(p))) { parts.push(m[2] !== undefined ? Number(m[2]) : m[1]); } return parts; } function urlResolve(loc, base) {
    loc = `${loc}`.trim(); if (/^[a-z][a-z0-9+.-]*:/i.test(loc)) { return loc; } let b = urlParse(base); if (!b) { return loc; } if (loc.startsWith('//')) { return `${b.pro}${loc}`; }
    if (loc.startsWith('#')) { return `${b.origin}${b.path}${b.query}${loc}`; } if (loc.startsWith('?')) { return `${b.origin}${b.path}${loc}`; } let [pathQ, hash = '',] =
        loc.split(/(?=#)/); let [p, q = '',] = pathQ.split(/(?=\?)/); let dir = p.startsWith('/') ? [] : b.path.replace(/[^/]*$/, '').split('/').filter(Boolean); let o = [...dir,];
    for (let s of p.split('/')) { if (s === '..') { o.pop(); } else if (s !== '.' && s !== '') { o.push(s); } } return `${b.origin}/${o.join('/')}${p.endsWith('/') && o.length ? '/' : ''}${q}${hash}`;
} function cloneDeep(v, seen = new WeakMap()) {
    let t = getTypeof(v); if (!['object', 'array', 'map', 'set', 'date', 'regexp', 'buffer',].includes(t)) { return v; } if (seen.has(v)) { return seen.get(v); }
    if (t === 'date') { return new Date(v.getTime()); } if (t === 'regexp') { return new RegExp(v.source, v.flags); } if (t === 'buffer') { return v.slice(); }
    if (t === 'map') { let m = new Map(); seen.set(v, m); v.forEach((val, key) => m.set(cloneDeep(key, seen), cloneDeep(val, seen))); return m; }
    if (t === 'set') { let s = new Set(); seen.set(v, s); v.forEach((val) => s.add(cloneDeep(val, seen))); return s; }
    if (t === 'array') { let a = []; seen.set(v, a); v.forEach((val, i) => { a[i] = cloneDeep(val, seen); }); return a; }
    let o = {}; seen.set(v, o); for (let k of Object.keys(v)) { o[k] = cloneDeep(v[k], seen); } return o;
} function setPath(o, pt, value) {
    let x = getTypeof, c = o; for (let i = 0; i < pt.length - 1; i++) { let p = pt[i], next = pt[i + 1]; if (c[p] === null || x(c[p]) !== 'object') { c[p] = (x(next) === 'number') ? [] : {}; } c = c[p]; }
    c[pt[pt.length - 1]] = value;
} function validatePar({ par, rules = {}, nameFun = 'validatePar', action, }) { // → let retValidadePar = validatePar({ par, rules, nameFun, action, });
    let xxx = `TIPOS DE PARÂMETRO ACEITOS [${(rules.parTypes || []).join(', ')}]`; function setRet(p1, p2) { return setRetRun({ p1, p2, nameFun, }); } let parType = getTypeof(par);
    if (rules.parTypes?.length && !rules.parTypes.includes(parType)) { return setRet([action, xxx,]); } let k = rules.keys || {}; let r = (parType === 'object') ? { ...par, } : par;
    for (let [key, rule,] of Object.entries(k)) {
        let isNested = key.includes('.') || key.includes('['); let parts = isNested ? parsePath(key) : null; let value = isNested ? getPath(r, parts) : r[key]; if (!(value !== undefined)) {
            if (rule.required) { return setRet([action, `INFORMAR '${key}'`,]); } if (rule.hasOwnProperty('default')) {
                let def = ['object', 'array', 'map', 'set',].includes(getTypeof(rule.default)) ? cloneDeep(rule.default) : rule.default; if (isNested) { setPath(r, parts, def); } else { r[key] = def; }
            } continue;
        } if (rule.types?.length) { let vType = getTypeof(value); if (!rule.types.includes(vType)) { return setRet([action, `'${key}' TIPOS ACEITOS [${rule.types.join(', ')}]`,]); } }
        if (rule.values?.length && !rule.values.includes(value)) { return setRet([action, `'${key}' VALORES ACEITOS [${rule.values.join(', ')}]`,]); }
    } if (rules.keepOnly && parType === 'object') { let a = new Set([...Object.keys(k).map((k) => parsePath(k)[0]), 'hides', 'ignoreErr',]); for (let k of Object.keys(r)) { if (!a.has(k)) { delete r[k]; } } }
    if (rules.keepOrder && parType === 'object') {
        let ordered = {}, rootKeys = [...new Set(Object.keys(k).map((k) => parsePath(k)[0])),]; for (let k of rootKeys) { if (r.hasOwnProperty(k)) { ordered[k] = r[k]; } }
        for (let k of Object.keys(r)) { if (!ordered.hasOwnProperty(k)) { ordered[k] = r[k]; } } r = ordered;
    } return setRet([action, null,], { 'ret': true, 'res': r, });
} function sleepRun(ms) { return engName === 'GOOGLE' ? Utilities.sleep(ms) : new Promise(r => setTimeout(r, ms)); } function encryptDecrypt(pass, string, encrypt) {
    let a = pass, b = string, c = encrypt; try {
        let bf = new _Blowfish(a, _Blowfish.MODE.ECB, _Blowfish.PADDING.NULL); if (c) {
            let t = new TextEncoder().encode(b), blockSize = 8, padLen = blockSize - (t.length % blockSize), padded = new Uint8Array(t.length + padLen); padded.set(t);
            let encrypted = Array.from(new Uint8Array(bf.encode(padded.buffer))).map(byte => byte.toString(16).padStart(2, '0').toUpperCase()).join(''); return encrypted;
        } else {
            let m = b.trim().match(/.{1,2}/g); if (!m) { return null; } let bytes = new Uint8Array(m.map(byte => parseInt(byte, 16))); let decrypted = new TextDecoder('utf-8').decode
                (bf.decode(bytes, _Blowfish.TYPE.UINT8_ARRAY)).replace(/\0+$/, ''); if (/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFD]/.test(decrypted)) { return false; } return decrypted;
        }
    } catch { return null; }
} function shortRet({ obj, }) { let res = obj?.res; return (obj?.ret && res && typeof res === 'object' && !Array.isArray(res) && 'ret' in res) ? res : obj; }
let _rateLimitHits = new Map(), _rateLimitSweep = 0; function rateLimit({ identification, maxCall, windowSec, }) {
    let t = Date.now(), w = windowSec * 1000; if (t - _rateLimitSweep >= 60000) { _rateLimitSweep = t; _rateLimitHits.forEach((v, k) => { if (t - v.start >= v.w) { _rateLimitHits.delete(k); } }); }
    let item = _rateLimitHits.get(identification); if (!item || t - item.start >= w) { item = { 'start': t, 'count': 0, w, }; _rateLimitHits.set(identification, item); } return ++item.count <= maxCall;
}

// ---------------------------------------------------------- globalThis
// VARIÁVEIS
globalThis['engType'] = engType; globalThis['engName'] = engName; globalThis['engSystem'] = engSystem; globalThis['thisIgnore'] = '';

// FUNÇÕES
globalThis['getTypeof'] = getTypeof; globalThis['setRetRun'] = setRetRun; globalThis['urlParams'] = urlParams; globalThis['urlParse'] = urlParse; globalThis['urlResolve'] = urlResolve;
globalThis['validatePar'] = validatePar; globalThis['sleepRun'] = sleepRun; globalThis['encryptDecrypt'] = encryptDecrypt; globalThis['shortRet'] = shortRet; globalThis['rateLimit'] = rateLimit;


