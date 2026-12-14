// src\Functions\resources\getToken.js

// let infGetToken, retGetToken;
// infGetToken = { 'provider': 'google', 'service': 'cloud.serviceAccount', };
// retGetToken = await getToken(infGetToken); console.log(retGetToken);

// eslint-disable-next-line custom/regraA
let ___config = {};
async function getToken(inf = {}) {
    let ret = { 'ret': false, }, hides = inf.hides || [], nameFun = `getToken`; function setRet(p1, p2) { ret = setRetRun({ p1, p2, nameFun, hides, }); return ret; }
    try {
        // PROVEDORES E SERVIÇOS DISPONÍVEIS (LIDOS DE config.credentials)
        // OBS: um nó é um SERVIÇO quando tem a chave '___value'; do contrário, é um agrupador (ex: 'cloud') e descemos mais um nível
        if (!config?.credentials || typeof config.credentials !== 'object') { return setRet(`'config.credentials' NÃO ENCONTRADO`); } let listServices = (node, prefix = []) => {
            let r = []; for (let [k, v,] of Object.entries(node || {})) {
                if (!v || typeof v !== 'object' || Array.isArray(v)) { continue; }
                if (Object.prototype.hasOwnProperty.call(v, '___value')) { r.push([...prefix, k,].join('.')); } else { r.push(...listServices(v, [...prefix, k,])); }
            } return r;
        }; let providers = {}; for (let [name, node,] of Object.entries(config.credentials)) { if (node && typeof node === 'object' && !Array.isArray(node)) { providers[name] = listServices(node); } }
        if (Object.keys(providers).length === 0) { return setRet(`SEM PROVEDORES EM 'config.credentials'`); }

        // VALIDAÇÃO DINÂMICA DO PARÂMETRO (OS 'values' DE 'service' DEPENDEM DO 'provider' INFORMADO)
        let servicesOfProvider = providers[inf?.provider] || [...new Set(Object.values(providers).flat()),]; let rulesGetToken = {
            'parTypes': ['object',], 'keepOrder': true, 'keepOnly': true, 'keys': {
                'provider': { 'required': true, 'types': ['string',], 'values': Object.keys(providers), }, 'service': { 'required': true, 'types': ['string',], 'values': servicesOfProvider, },
            },
        }; let retValidadePar = validatePar({ 'par': inf, 'rules': rulesGetToken, nameFun, }); if (!retValidadePar.ret) { return retValidadePar; } inf = retValidadePar.res;
        let { provider, service, } = inf; let offsetSec = 120, now = Math.floor(Date.now() / 1000); let keys = ['credentials', provider, ...`${service}`.split('.'),];

        // HELPERS
        let fmtDate = (t) => {
            let d = new Date((t - 10800) * 1000); return `${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
        }; let getPathObj = (obj, path) => path.reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), obj); let pad = (n) => `${n}`.padStart(2, '0');
        let setPath = (obj, path, val) => { let o = obj; path.slice(0, -1).forEach((k) => { o[k] = o[k] || {}; o = o[k]; }); o[path[path.length - 1]] = val; }; let out = (s, t) => setRet([provider, null,], {
            'ret': true, 'res': {
                'storage': s, 'createDate': t.createDate, 'createTimestamp': t.createTimestamp, 'expirationDate': t.expirationDate,
                'expirationTimestamp': t.expirationTimestamp, 'offsetAppliedSec': t.offsetAppliedSec, 'type': t.type ?? null, 'token': t.token,
            },
        });

        // CACHE
        let saved = getPathObj(___config, keys), hadSaved = !!(saved && saved.token); if (hadSaved && saved.expirationTimestamp > now) { return out('cache', saved); } let xxx = `NÃO ENCONTRADA EM 'config'`;

        // CREDENCIAL
        let serviceNode = getPathObj(config, keys); let gen, cred = serviceNode?.___value; if (cred === undefined || cred === null) { return setRet(`CREDENCIAL '${provider}.${service}' ${xxx}`); }
        let rawScope = serviceNode?.___add?.scope; let scopeStr = Array.isArray(rawScope) ? rawScope.filter(Boolean).join(' ') : (typeof rawScope === 'string' ? rawScope.trim() : '');

        if (provider === 'google') {
            // ––––––––––––––– PROVEDOR: google –––––––––––––––
            if (service === 'cloud.serviceAccount') {
                // → google.cloud.serviceAccount
                if (!cred.client_email || !cred.private_key) { return setRet(`CREDENCIAL '${provider}.${service}' INCOMPLETA`); }
                if (!scopeStr) { return setRet(`SCOPE NÃO CONFIGURADO EM '${provider}.${service}.___add.scope'`); } let tokenUri = cred.token_uri, privateKey = `${cred.private_key}`.replace(/\\n/g, '\n');

                // JWT
                let header = { 'alg': 'RS256', 'typ': 'JWT', }; let claim = { 'iss': cred.client_email, 'scope': scopeStr, 'aud': tokenUri, 'iat': now, 'exp': now + 3600, };
                let isGoogle = typeof Utilities !== 'undefined' && typeof UrlFetchApp !== 'undefined'; let jwt; if (isGoogle) {
                    let enc = (o) => Utilities.base64EncodeWebSafe(JSON.stringify(o), Utilities.Charset.UTF_8).replace(/=+$/, ''); let unsigned = `${enc(header)}.${enc(claim)}`;
                    let sig = Utilities.base64EncodeWebSafe(Utilities.computeRsaSha256Signature(unsigned, privateKey)).replace(/=+$/, ''); jwt = `${unsigned}.${sig}`;
                } else {
                    let xxx = 'RSASSA-PKCS1-v1_5', yyy = { 'hash': 'SHA-256', }; let b64url = (bytes) => {
                        let s = ''; for (let i = 0; i < bytes.length; i++) { s += String.fromCharCode(bytes[i]); } return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
                    }; let te = new TextEncoder(); let unsigned = `${b64url(te.encode(JSON.stringify(header)))}.${b64url(te.encode(JSON.stringify(claim)))}`;
                    let pem = privateKey.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '').replace(/\s+/g, ''); let bin = atob(pem), der = new Uint8Array(bin.length);
                    for (let i = 0; i < bin.length; i++) { der[i] = bin.charCodeAt(i); } let cryKey = await globalThis.crypto.subtle.importKey('pkcs8', der, { 'name': xxx, ...yyy, }, false, ['sign',]);
                    let sig = await globalThis.crypto.subtle.sign(xxx, cryKey, te.encode(unsigned)); jwt = `${unsigned}.${b64url(new Uint8Array(sig))}`;
                }

                // REQUISIÇÃO DO TOKEN
                let retApi = await api({
                    'method': 'POST', 'url': tokenUri, 'headers': { 'Content-Type': 'application/x-www-form-urlencoded', },
                    'body': { 'grant_type': 'urn:ietf:params:oauth:grant-type:jwt-bearer', 'assertion': jwt, },
                }); if (!retApi.ret) { return retApi; } let b = retApi.res.body; if (!b || !b.access_token) { return setRet(`RESPOSTA SEM 'access_token'`); }
                gen = { 'token': b.access_token, 'expiresIn': Number(b.expires_in) || 3600, 'type': b.token_type ? `${b.token_type}`.toLowerCase() : null, };

            } else if (service === 'appScript') {
                // → google.appScript
                return setRet(`AINDA NÃO IMPLEMENTADO '${provider}.${service}'`);

            } else if (service === 'cloud.apiKey') {
                // → google.cloud.apiKey
                return setRet(`AINDA NÃO IMPLEMENTADO '${provider}.${service}'`);

            } else if (service === 'cloud.oAuth') {
                // → google.cloud.oAuth
                return setRet(`AINDA NÃO IMPLEMENTADO '${provider}.${service}'`);

            }

        } else if (provider === 'outro') {
            // ––––––––––––––– PROVEDOR: (NOVO PROVEDOR AQUI) –––––––––––––––
            // if (service === '...') { gen = { token, expiresIn, type, }; }

        }

        if (!gen) { return setRet(`'${provider}.${service}' AINDA NÃO IMPLEMENTADO`); } let expTs = now + gen.expiresIn - offsetSec, createDate = fmtDate(now), createTimestamp = now;

        // SALVAR
        let token = { createDate, createTimestamp, 'expirationDate': fmtDate(expTs), 'expirationTimestamp': expTs, 'offsetAppliedSec': offsetSec, 'type': gen.type ?? null, 'token': gen.token, };
        setPath(___config, keys, token); ret = out(hadSaved ? 'renew' : 'new', token);

    } catch (catchErr) {
        return setRet(`<TRY CATCH> ${catchErr.message || catchErr}`);
    }

    return setRet(ret);
}

globalThis['getToken'] = getToken;


