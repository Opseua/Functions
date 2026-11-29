// src/resources/file.js

// EXEMPLOS NO FINAL

// Mapeamento rígido de suporte por ambiente para cada action
let SUPPORTED_ENVS = {
    'relative': ['EXTENSION', 'NODE',], 'write': ['EXTENSION', 'NODE', 'HTML',], 'read': ['EXTENSION', 'NODE',], 'md5': ['EXTENSION', 'NODE',], 'isFolder': ['EXTENSION', 'NODE',],
    'copy': ['EXTENSION', 'NODE',], 'change': ['EXTENSION', 'NODE',], 'list': ['EXTENSION', 'NODE',], 'delete': ['EXTENSION', 'NODE',],
};

let nameFun = `file`;
async function file(inf = {}) {
    let ret = { 'ret': false, }, hides = inf.hides || []; function setRet(p1, p2) { ret = setRetRun({ p1, p2, nameFun, hides, }); return ret; } let retHelper;
    try {
        let rulesFiles = {
            'parTypes': ['object',], 'keys': {
                'action': { 'required': true, 'types': ['string',], 'values': Object.keys(SUPPORTED_ENVS), },
            },
        }; let retValidadePar = validatePar({ 'par': inf, 'rules': rulesFiles, nameFun, }); if (!retValidadePar.ret) { return retValidadePar; } let action = retValidadePar.res.action;

        if (!SUPPORTED_ENVS[action].includes(engName)) { return setRet(`INDISPONÍVEL NO AMBIENTE '${action}'`); }
        retHelper = await file_helper(inf); if (!retHelper.ret) { return setRet([`${action}`, `${retHelper.msg}`,]); }

        ret = setRet([`${action}`, false,], { 'ret': true, 'res': retHelper.res, });

    } catch (catchErr) {
        if (inf.ignoreErr) { ret['msg'] = `${nameFun}: ERRO | CHAMADA PELA 'regexE'`; } else {
            console.log(catchErr); // let retRegexE = await regexE({ inf, 'e': catchErr, }); ret['msg'] = retRegexE.res;
            ret['msg'] = catchErr.stack; ret['ret'] = false; delete ret['res'];
        }
    }
    return setRet(ret);
}

// ----------------------------------------------------------------------

let fsProm, fsSync, TZ_MS = -3 * 3600 * 1000; let toUrl = p => encodeURI(p).replace(/[#?]/g, c => encodeURIComponent(c)); function rawText(obj) {
    let ret = ''; try {
        if (/<!.* html>.*<\/html>/s.test(obj) || getTypeof(obj) !== 'object') { return obj; } let raw = '', concat = `\n\n######################################################################\n\n`;
        for (let c in obj) { if (getTypeof(obj[c]) === 'object') { for (let sC in obj[c]) { raw += obj[c][sC] + concat; } } else { raw += obj[c] + concat; } } ret = `${JSON.stringify(obj)}\n\n\n\n${raw}`;
    } catch { } return ret;
} async function pkgEntry(p) {
    let root = await new Promise(res => chrome.runtime.getPackageDirectoryEntry(res)); let rel = p.replace(/^chrome-extension:\/\/[^/]+\/?/, '').replace(/\/+$/, ''); if (!rel) { return root; }
    return await new Promise((res, rej) => root.getDirectory(rel, { 'create': false, }, res, () => root.getFile(rel, { 'create': false, }, res, rej)));
} async function listPkgDir(p) {
    let dir = await pkgEntry(p); if (!dir.isDirectory) { throw new Error('NÃO É UMA PASTA'); } let reader = dir.createReader(), all = [];
    while (true) { let batch = await new Promise((res, rej) => reader.readEntries(res, rej)); if (!batch.length) { break; } all.push(...batch); } return await Promise.all(all.map(async e => {
        let m = await new Promise((res, rej) => e.getMetadata(res, rej));
        return { 'name': e.name, 'isFolder': e.isDirectory, 'size': e.isDirectory ? 0 : m.size, 'edit': isNaN(m.modificationTime) ? null : toLocalIso(m.modificationTime.getTime()), };
    }));
} let toLocalIso = ms => new Date(ms + TZ_MS).toISOString(); async function mkdirOf(p) { let dir = p.substring(0, p.lastIndexOf('/')); if (dir) { await fsProm.mkdir(dir, { 'recursive': true, }); } }
async function md5Of(d) { let x = _SparkMD5; if (getTypeof(d) === 'string') { return x.hash(d); } return x.ArrayBuffer.hash(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)); } function fixPat(p) {
    p = p.replaceAll('\\', '/'); if (/^[A-Za-z][\w+.-]+:\/\//.test(p)) { try { p = decodeURIComponent(p); } catch { } } p = p.replace(/[<>"|?*]/g, '');
    let pre = p.match(/^(?:[A-Za-z][\w+.-]+:\/\/+)?(?:[A-Za-z]:(?=\/|$))?/)[0], rest = p.slice(pre.length).replaceAll(':', '').replace(/\/{2,}/g, '/');
    if (rest.length > 1) { rest = rest.replace(/\/$/, ''); } return pre + rest;
} async function listDir(p) {
    let t = await (await fetch(`file:///${toUrl(p)}`)).text(); if (!t.includes('function addRow(')) { throw new Error('NÃO É UMA PASTA'); }
    let un = s => s.replace(/\\x([0-9a-f]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\u([0-9a-f]{4})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))).
        replace(/\\(.)/g, '$1'); let re = /addRow\("((?:[^"\\]|\\.)*)","(?:[^"\\]|\\.)*",(\d),(\d+),"(?:[^"\\]|\\.)*",(\d+),"(?:[^"\\]|\\.)*"\)/g;
    return [...t.matchAll(re),].map(m => ({ 'name': un(m[1]), 'isFolder': m[2] === '1', 'size': Number(m[3]), 'edit': toLocalIso(Number(m[4]) * 1000), })).filter(f => f.name !== '.' && f.name !== '..');
} async function readDirEntries(p, max) { // NORMALIZA A LEITURA DA PASTA (NODE / EXTENSION) → [{ name, isFolder, size, edit, }]
    if (engName === 'EXTENSION') { return (p.startsWith('chrome-extension:') ? await listPkgDir(p) : await listDir(p)).slice(0, max); }
    let out = []; for (let e of (await fsProm.readdir(p, { 'withFileTypes': true, })).slice(0, max)) {
        let st = await fsProm.stat(`${p}/${e.name}`); out.push({ 'name': e.name, 'isFolder': e.isDirectory(), 'size': st.size, 'edit': toLocalIso(st.mtime.getTime()), });
    } return out;
} let isAbs = p => p.includes(':') || (engName === 'NODE' && engSystem === 'LINUX' && p.startsWith('/')); async function scanDir(currentPath, state, curLevel, optMd5, subFolders) {
    let r = [], d = [], remaining = state.max - state.count; if (remaining <= 0) { return r; } let entries = await readDirEntries(currentPath, remaining); for (let entry of entries) {
        if (state.count >= state.max) { break; }
        let fullPath = `${currentPath}/${entry.name}`, isFolder = entry.isFolder, sizeBytes = isFolder ? false : entry.size, md5 = false; if (optMd5 !== false && !isFolder) {
            md5 = null; if (sizeBytes <= 1024 * 1024) { let rd = await file_helper({ 'action': 'read', 'path': fullPath, 'encoding': false, }); if (rd.ret) { md5 = await md5Of(rd.res); } }
        } let item = { 'ret': true, isFolder, sizeBytes, 'edit': entry.edit, md5, 'name': entry.name, 'path': fullPath, }; r.push(item); state.count++; if (isFolder) { d.push(item); }
    } if (curLevel < subFolders) { for (let f of d) { if (state.count >= state.max) { break; } r.push(...(await scanDir(f.path, state, curLevel + 1, optMd5, subFolders))); } } return r;
} function relativePath(base, r, lock = true) {
    let parts = base.replace(/\\/g, '/').replace(/\/+$/, '').split('/'), min = lock ? parts.length : 1; r = r.replace(/\\/g, '/'); if (lock) {
        for (let r of ROOT.EXTENSION) { r = r.replace(/\\/g, '/').replace(/\/+$/, '') + '/'; if (r.toLowerCase().startsWith(r.toLowerCase())) { r = r.slice(r.length); break; } } r = r.replace(/:/g, '');
    } for (let seg of r.split('/')) { if (seg === '' || seg === '.') { continue; } if (seg === '..') { if (parts.length > min) { parts.pop(); } } else { parts.push(seg); } } return parts.join('/');
}

let BASE_KEYS = { 'action': { 'required': true, 'types': ['string',], }, 'functionLocal': { 'types': ['boolean',], 'default': false, }, 'path': { 'required': true, 'types': ['string',], }, }, LIST_KEYS = {
    'max': { 'types': ['number',], 'default': 5000, }, 'subFolders': { 'types': ['number',], 'default': 5, }, 'deepFirst': { 'types': ['boolean',], 'default': true, },
    'folderEditFromContent': { 'types': ['boolean',], 'default': true, }, 'editSec': { 'types': ['number',], 'default': 0, }, 'md5': { 'types': ['boolean',], 'default': false, },
}; let ENC_KEY = { 'encoding': { 'types': ['string', 'boolean',], 'default': 'utf8', }, }, NEW_KEY = { 'pathNew': { 'required': true, 'types': ['string',], }, }, ACTION_KEYS = {
    'relative': {}, 'change': { ...NEW_KEY, }, 'list': { ...LIST_KEYS, }, 'delete': {}, 'copy': { ...NEW_KEY, }, 'md5': { ...ENC_KEY, }, 'read': { ...ENC_KEY, }, 'isFolder': { ...LIST_KEYS, ...ENC_KEY, },
    'write': {
        'add': { 'types': ['boolean',], 'default': false, }, 'content': { 'types': ['string', 'object', 'buffer',], }, 'raw': { 'types': ['boolean',], 'default': false, },
        'deleteFromHistory': { 'types': ['boolean',], 'default': false, }, 'deleteFromDisk': { 'types': ['boolean',], 'default': false, }, ...ENC_KEY,
    },
}; let ROOT = { 'EXTENSION': [], 'NODE': [], 'HTML': ['D:/ARQUIVOS/PROJETOS/Functions', 'D:/Downloads/Google Chrome',], };

async function getPathInfo() {
    if (engName === 'EXTENSION') {
        let x = chrome.downloads, url = 'data:text/plain,x', filename = `${Date.now()}.txt`; let id = await new Promise((res, rej) => x.download({ url, filename, 'conflictAction': 'uniquify', },
            i => chrome.runtime.lastError ? rej(new Error(chrome.runtime.lastError.message)) : res(i))); let arr = ['complete', 'interrupted',]; let item = await new Promise(res => {
                let fn = d => { if (d.id === id && arr.includes(d.state?.current)) { x.onChanged.removeListener(fn); x.search({ id, }, r => res(r[0])); } }; x.onChanged.addListener(fn);
            }); let full = item.filename; await x.removeFile(id); await x.erase({ id, }); let download = full.substring(0, full.length - filename.length - 1).replaceAll('\\', '/');
        ROOT[engName] = [`chrome-extension://${chrome.runtime.id}`, download,];
    } else if (engName === 'NODE') {
        let { stack, } = _new_Error; let m = stack?.split('\n')[1]?.match(/^\s*at\s+(?:.*?\()?(.+?):\d+:\d+\)?$/); let fileOk = '', letra = null, project = null; if (m) {
            fileOk = decodeURIComponent(m[1].replace(/^file:\/\/(\/(?=[A-Za-z]:))?/, '')).replaceAll('\\', '/'); let p = fileOk.match(/\/PROJETOS\/([^/]+)/i);
            letra = /^[A-Za-z]:/.test(fileOk) ? fileOk[0] : null; project = p ? p[1] : null;
        } let path = `${letra ? `${letra.toUpperCase()}:/` : ''}ARQUIVOS/PROJETOS/${project || '___VAZIO___'}`; ROOT[engName] = [path, path,];
    } globalThis['_getPathInfo'] = true;
} if (['EXTENSION', 'NODE',].includes(engName)) { getPathInfo(); }

// ----------------------------------------------------------------------

async function file_helper(inf = {}) {
    let action = inf.action;

    // IMPORTAR LIBS ([APENAS NODE] SE NECESSÁRIO)
    if (['NODE',].includes(engName) && !fsProm) {
        let fs = await import('fs'); fsProm = fs.promises; fsSync = fs;
    }

    try {
        if (!inf._val) { // VALIDAÇÃO ÚNICA PARA TODAS AS ACTIONS
            let rules = { 'keepOnly': true, 'keys': { ...BASE_KEYS, ...ACTION_KEYS[action], }, }; let rV = validatePar({ 'par': inf, rules, 'nameFun': `${nameFun} [${action}]`, });
            if (!rV.ret) { return rV; } inf = { ...rV.res, '_val': true, }; inf.path = fixPat(inf.path); if (inf.pathNew) { inf.pathNew = fixPat(inf.pathNew); }
            if (action !== 'relative' && !['HTML',].includes(engName)) { // RESOLVE O CAMINHO RELATIVO (COM ':' JÁ É COMPLETO, E O 'functionLocal' É IGNORADO)
                let functionLocal = inf.functionLocal; for (let k of ['path', 'pathNew',]) {
                    if (inf[k] && !isAbs(inf[k])) { let r = await file_helper({ 'action': 'relative', 'path': inf[k], functionLocal, }); if (!r.ret) { return r; } inf[k] = r.res; }
                }
            } if (action === 'write') {
                if (!inf.content && inf.content !== '') { return { 'ret': false, 'msg': `INFORMAR O 'content'`, }; } if (inf.raw) { inf.content = rawText(inf.content); }
                else if (inf.encoding && ['object', 'array',].includes(getTypeof(inf.content))) { inf.content = JSON.stringify(inf.content); }
                if (engName === 'EXTENSION' && !inf.path.includes(':')) {
                    let r = await file_helper({ 'action': 'relative', 'path': inf.path, 'functionLocal': false, }); if (!r.ret) { return r; } inf.path = r.res;
                }
            }
        }

        if (action === 'relative') {
            let r = isAbs(inf.path) ? 1 : !ROOT[engName] ? 2 : 0; if (r > 0) { return { 'ret': false, 'msg': r === 1 ? 'ACEITO APENAS CAMINHO RELATIVO' : `SEM 'ROOT' PARA O AMBIENTE`, }; }
            return { 'ret': true, 'res': relativePath(ROOT[engName][inf.functionLocal ? 0 : 1], inf.path, ['EXTENSION',].includes(engName)), };
        }

        if (action === 'write') {
            if (engName === 'EXTENSION') {
                let src = inf.path, filename = fixPat(inf.path.substring(0, 250).replace(`${ROOT.EXTENSION[0]}/`, '').replace(`${ROOT.EXTENSION[1]}/`, ''));
                inf.path = `${ROOT.EXTENSION[1]}/${filename}`; if (inf.add && getTypeof(inf.content) === 'string') {
                    let old = await file_helper({ 'action': 'read', 'path': src, }); if (old.ret && getTypeof(old.res) === 'string') { inf.content = old.res + inf.content; }
                } let url = 'data:text/plain;charset=utf-8,' + encodeURIComponent(inf.content); // NOVO
                let xxx = chrome.downloads, id = await new Promise((res, rej) => xxx.download({ url, filename, 'saveAs': false, 'conflictAction': 'overwrite', }, i => chrome.runtime.lastError ?
                    rej(new Error(chrome.runtime.lastError.message)) : res(i))); let st = await new Promise(res => {
                        let fn = d => { if (d.id === id && ['complete', 'interrupted',].includes(d.state?.current)) { xxx.onChanged.removeListener(fn); res(d.state.current); } };
                        xxx.onChanged.addListener(fn); xxx.search({ id, }, r => { if (['complete', 'interrupted',].includes(r[0]?.state)) { xxx.onChanged.removeListener(fn); res(r[0].state); } });
                    }); if (st === 'interrupted') { throw new Error('DOWNLOAD INTERROMPIDO'); } if (inf.deleteFromDisk) { await xxx.removeFile(id); } if (inf.deleteFromHistory) { await xxx.erase({ id, }); }
            } else if (engName === 'HTML') {
                let url = URL.createObjectURL(new Blob([inf.content,], { 'type': 'text/plain', }));
                let filename = inf.path.split('/').pop(); inf.path = `${ROOT.EXTENSION[1]}/${filename}`;
                let a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
            } else {
                await mkdirOf(inf.path); let opt = { 'flag': inf.add ? 'a' : 'w', }; if (inf.encoding !== false) { opt.encoding = inf.encoding === true ? 'utf8' : inf.encoding; }
                await fsProm.writeFile(inf.path, inf.content, opt);
            } return { 'ret': true, 'res': inf.path, };
        }

        if (action === 'read') {
            let resRead; if (['EXTENSION', 'HTML',].includes(engName)) {
                let url = (engName === 'EXTENSION' && !/^(https?|file|chrome-extension):/i.test(inf.path)) ? `file:///${toUrl(inf.path)}` : inf.path; let req = await fetch(url);
                if (!req.ok) { throw new Error('FALHA AO LER'); } let res = inf.encoding === false ? new Uint8Array(await req.arrayBuffer()) : await req.text(); resRead = res;
            } else { resRead = await fsProm.readFile(inf.path, inf.encoding === false ? undefined : { 'encoding': inf.encoding === true ? 'utf8' : inf.encoding, }); } return { 'ret': true, 'res': resRead, };
        }

        if (action === 'isFolder') {
            let isFolder; if (engName === 'EXTENSION' && inf.path.startsWith('chrome-extension:')) { isFolder = (await pkgEntry(inf.path)).isDirectory; } else if (['EXTENSION', 'HTML',].includes(engName)) {
                let url = (engName === 'EXTENSION' && !/^(https?|file|chrome-extension):/i.test(inf.path)) ? `file:///${toUrl(inf.path)}` : inf.path;
                let rd = (await fetch(url)).body.getReader(); let { value, } = await rd.read(); rd.cancel(); isFolder = new TextDecoder().decode(value).includes('function addRow(');
            } else { isFolder = fsSync.statSync(inf.path).isDirectory(); } return { 'ret': true, 'res': isFolder, };
        }

        if (action === 'md5') {
            let r = await file_helper({ ...inf, 'action': 'read', 'encoding': false, }); if (!r.ret) { return r; } return { 'ret': true, 'res': await md5Of(r.res), };
        }

        if (['copy', 'change',].includes(action)) {
            let pathNew; if (engName === 'EXTENSION') {
                let r = await file_helper({ 'action': 'read', 'path': inf.path, 'encoding': false, }); if (!r.ret) { return r; }
                let w = await file_helper({ 'action': 'write', 'path': inf.pathNew, 'content': r.res, }); if (!w.ret) { return w; } pathNew = w.res;
                if (action === 'change' && inf.path !== inf.pathNew) { let d = await file_helper({ 'action': 'delete', 'path': inf.path, }); if (!d.ret) { return d; } }
            } else { await mkdirOf(inf.pathNew); await fsProm[action === 'change' ? 'rename' : 'copyFile'](inf.path, inf.pathNew); pathNew = inf.pathNew; } return { 'ret': true, 'res': pathNew, };
        }

        if (action === 'delete') {
            if (engName === 'EXTENSION') {
                let f = await file_helper({ 'action': 'isFolder', 'path': inf.path, }); if (!f.ret) { return f; } if (f.res) { throw new Error('PASTA NÃO SUPORTADA NA EXTENSÃO'); }
                let w = await file_helper({ 'action': 'write', 'path': inf.path, 'content': '_', 'deleteFromHistory': true, 'deleteFromDisk': true, }); if (!w.ret) { return w; }
            } else { await fsProm.rm(inf.path, { 'recursive': true, }); } return { 'ret': true, 'res': true, };
        }

        if (action === 'list') {
            let { path, max, subFolders, deepFirst, folderEditFromContent, editSec, 'md5': optMd5, } = inf; let all = await scanDir(path, { max, 'count': 0, }, 0, optMd5, subFolders);
            if (folderEditFromContent) {
                let files = all.filter(f => !f.isFolder && f.edit); for (let folder of all.filter(f => f.isFolder)) {
                    let inFolder = files.filter(f => f.path.startsWith(folder.path + '/')); if (inFolder.length) { folder.edit = inFolder.map(f => f.edit).sort().pop(); }
                }
            } let depth = f => f.path.split('/').length; if (deepFirst === true) { all.sort((a, b) => depth(b) - depth(a)); } else if (deepFirst === false) { all.sort((a, b) => depth(a) - depth(b)); }
            else { all.sort((a, b) => a.isFolder !== b.isFolder ? (a.isFolder ? -1 : 1) : a.name.localeCompare(b.name)); } let x = editSec; if (x !== 0) {
                let l = (Date.now() + TZ_MS) / 1000; all = all.filter(f => { if (!f.edit) { return false; } let t = new Date(f.edit).getTime() / 1000; return x >= 0 ? t < l - x : t > l + x; });
            } return { 'ret': true, 'res': all, };
        }

    } catch (e) {
        return { 'ret': false, 'msg': `AO EXECUTAR EM '${inf.path}'`, };
    }
}

globalThis['file'] = file;



// // 'functionLocal': true, 'encoding': false (CONTEUDO BUFFER) | 'latin1' [PADRÃO 'utf8'] | 'editSec': (60) SEGUNDOS: 60 / (2 * (60 * 60)) HORAS: 2 / (5 * (24 * 60 * 60)) DIAS: 5[- OU +]
// // 'ignoreEditDeep': true (NÃO USAR DATA DE EDIÇÃO PROFUNDA NAS PASTAS) | 'deepFirst': true / false (ORDENAR OS ARQUIVOS PROFUNDOS PRIMEIRO)
// let infFile, retFile;
// infFile = { 'action': 'relative', 'path': `./PASTA/arquivo.txt`, };
// infFile = { 'action': 'write', 'add': true, 'content': `@123\n`, 'path': `./PASTA/arquivo.txt`, };
// infFile = { 'action': 'read', 'path': `./PASTA/arquivo.txt`, };
// infFile = { 'action': 'copy', 'path': `./PASTA/arquivo.txt`, 'pathNew': `./PASTA/arquivoCopy.txt`, };
// infFile = { 'action': 'change', 'path': `./PASTA/arquivoCopy.txt`, 'pathNew': `./PASTA/arquivoChange.txt`, };
// infFile = { 'action': 'md5', 'path': `./PASTA/arquivoChange.txt`, };
// infFile = { 'action': 'isFolder', 'path': `./PASTA`, };
// infFile = { 'action': 'list', 'max': 50, 'subFolders': 2, 'deepFirst': true, 'folderEditFromContent': true, 'md5': true, 'editSecA': -3600, 'path': `./PASTA`, };
// infFile = { 'action': 'delete', 'path': `./PASTA/arquivoChange.txt`, };
// retFile = await file(infFile); console.log(retFile);


