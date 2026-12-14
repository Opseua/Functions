// src\Functions\resources\googleSheets.js

// EXEMPLOS NO FINAL

async function googleSheets(inf = {}) {
    let ret = { 'ret': false, }, hides = inf.hides || [], nameFun = `googleSheets`; function setRet(p1, p2) { ret = setRetRun({ p1, p2, nameFun, hides, }); return ret; } let debug; // debug = true;
    try {
        // ══════════════════════════════ ACTIONS: O QUE CADA UMA EXIGE
        let actionsCfg = {
            'get': { 'range': true, }, 'update': { 'range': true, 'values': true, }, 'addInLastLine': { 'values': true, 'anchor': true, }, 'addInNewLine': { 'values': true, 'anchor': true, },
            'deleteLine': { 'lines': true, }, 'lastLin': { 'range': true, }, 'copy': { 'range': true, 'destinations': true, }, 'search': { 'range': true, 'searchs': true, },
        }; let cfg = actionsCfg[inf.action] || {}; let rulesGoogleSheets = {
            'keepOnly': true, 'keys': {
                'action': { 'required': true, 'types': ['string',], 'values': Object.keys(actionsCfg), }, 'id': { 'required': true, 'types': ['string',], },
                'tab': { 'required': true, 'types': ['string', 'number',], }, 'range': { 'required': !!cfg.range, 'types': ['string', 'array',], }, 'values': { 'required': !!cfg.values, 'types': ['array',], },
                'lineStart': { 'required': !!cfg.lines, 'types': ['number', 'array',], }, 'lineEnd': { 'types': ['number', 'array',], }, 'qtdLines': { 'types': ['number', 'array',], },
                'destinations': { 'required': !!cfg.destinations, 'types': ['array',], }, 'searchs': { 'required': !!cfg.searchs, 'types': ['array',], }, 'raw': { 'types': ['boolean',], 'default': false, },
                'insertApostrophe': { 'types': ['boolean',], 'default': false, }, 'fill': { 'types': ['boolean',], 'default': false, }, 'tabInfo': { 'types': ['boolean',], 'default': false, },
                'tabId': { 'types': ['number', 'string',], }, 'attempts': { 'types': ['number',], 'default': 2, }, 'structure': { 'types': ['boolean', 'array',], 'default': false, },
            },
        }; let rulesDest = {
            'keys': {
                'id': { 'required': true, 'types': ['string',], }, 'tab': { 'required': true, 'types': ['string', 'number',], }, 'range': { 'required': true, 'types': ['string', 'array',], },
                'raw': { 'types': ['boolean',], }, 'insertApostrophe': { 'types': ['boolean',], }, 'structure': { 'types': ['array',], },
            },
        }; let rulesSearch = { 'keys': { 'matchInAnyCritery': { 'types': ['boolean',], 'default': false, }, 'criterys': { 'required': true, 'types': ['array',], }, 'actions': { 'types': ['array',], }, }, };
        let rulesCrit = {
            'keys': {
                'col': { 'required': true, 'types': ['string', 'number',], }, 'critery': { 'required': true, 'types': ['string',], 'values': ['equal', 'regex',], },
                'find': { 'required': true, 'types': ['string', 'number', 'boolean', 'null',], }, 'noCaseSensitive': { 'types': ['boolean',], 'default': false, },
            },
        }; let rulesSub = (act, add = ['addInLastLine', 'addInNewLine',].includes(act)) => ({
            'keys': {
                'action': { 'required': true, 'types': ['string',], 'values': ['get', 'update', 'deleteLine', 'addInLastLine', 'addInNewLine',], }, 'structure': { 'types': ['boolean', 'array',], },
                'onlyCols': { 'types': ['array',], }, 'col': { 'required': act === 'update', 'types': ['string', 'number', 'array',], }, 'valuesArr': { 'required': act === 'update', 'types': ['array',], },
                'raw': { 'types': ['boolean',], }, 'insertApostrophe': { 'types': ['boolean',], }, 'id': { 'required': add, 'types': ['string',], }, 'tab': { 'required': add, 'types': ['string', 'number',], },
            },
        });

        let retValidatePar = validatePar({ 'par': inf, 'rules': rulesGoogleSheets, nameFun, 'action': inf.action, }); if (!retValidatePar.ret) { return retValidatePar; } inf = retValidatePar.res;
        let { action, id, tab, range, values, lineStart, lineEnd, qtdLines, destinations, searchs, raw, insertApostrophe, fill, tabInfo, tabId, attempts, structure, } = inf;
        // 'ranges' É SEMPRE ARRAY ('A1' → ['A1']) | 'isArr' → O RETORNO SEGUE O FORMATO DE QUEM CHAMOU (TEXTO → MATRIZ | ARRAY → LISTA DE MATRIZES)
        let T = { id, tab, }, isArr = Array.isArray(cfg.lines ? lineStart : range), ranges = range === undefined ? [] : [].concat(range), lines = [], dests = [], finds = [], searchCols = [], token;
        let vals = isArr ? values : [values,], shape = list => (isArr ? list : list[0]), good = res => ({ 'ret': true, res, }); // vals → UMA MATRIZ POR RANGE | shape → FORMATO DO RETORNO

        if (inf.token) { token = inf.token; } else { // GERAR TOKEN (SE NECESSÁRIO)
            let retGetToken = await getToken({ 'provider': 'google', 'service': 'cloud.serviceAccount', }); if (!retGetToken.ret) { return retGetToken; } token = retGetToken.res.token;
        } let bad = (msg, ctx = action) => setRet([ctx, msg,]); // DEVOLVE O ERRO → QUEM CHAMA FAZ return
        let check = (par, rls, ctx) => validatePar({ par, 'rules': rls, nameFun, 'action': ctx, }); // { ret, res } OU O ERRO PRONTO

        // ══════════════════════════════ COLUNAS E RANGES
        let colIdx = c => /^\d+$/.test(`${c}`) ? Number(c) - 1 : [...`${c}`.toUpperCase(),].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1; // 'A' → 0 | 'AA' → 26 | 1 → 0 | '1' → 0
        let idxCol = i => { let o = ''; for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) { o = String.fromCharCode(65 + (n - 1) % 26) + o; } return o; }; let addRe = /^([A-Z]+)?(\d+)?$/i, parse = r => {
            let [a, b = '',] = `${r}`.split('!').pop().split(':'), m1 = a.match(addRe) || [], m2 = b.match(addRe) || [];
            let l1 = Number(m1[2] || 0), l2 = Number(m2[2] || 0); if (l1 && l2 && l2 < l1) { l2 = l1; } return { 'c1': (m1[1] || '').toUpperCase(), 'c2': (m2[1] || '').toUpperCase(), 'l1': l1 || 1, l2, };
        }; let normRange = v => { let { c1, c2, l1, l2, } = parse(v); return `${c1}${l1}${c2 || l2 ? `:${c2}${l2 || ''}` : ''}`; }; // 'A:B10' → 'A1:B10'
        let full = (t, r) => `'${`${t.tab}`.replace(/'/g, `''`)}'!${normRange(r)}`; let size = block => ({ 'rows': block.length, 'cols': Math.max(0, ...block.map(row => row.length)), });
        let fmtRange = ({ 'range': raw_, rows = 0, cols = 0, colOnly = false, }) => { // AJUSTAR O RANGE DEVOLVIDO PELA API AO TAMANHO REAL DOS DADOS
            if (!raw_) { return raw_; } let cut = raw_.lastIndexOf('!') + 1, addr = raw_.slice(cut), pre = raw_.slice(0, cut), { c1, c2, l1, l2, } = parse(addr);
            if (colOnly && c1 && !/\d/.test(addr)) { return `${pre}${c1}:${c2 || c1}`; } let end = l1 + (rows || (l2 ? l2 - l1 + 1 : 1)) - 1, width = c1 && c2 ? colIdx(c2) - colIdx(c1) + 1 : 1;
            let last = c1 && cols > width ? idxCol(colIdx(c1) + cols - 1) : (c2 || c1); return `${pre}${c1}${l1}${c1 === last && l1 === end ? '' : `:${last}${end}`}`;
        }; let right = `RANGE CORRETO`; let resolveRange = ({ 'range': rg, block, }) => { // VALIDAR RANGE | SEM 'block' → LEITURA | COM 'block' → ESCRITA (O RANGE PRECISA BATER COM O TAMANHO DOS DADOS)
            let [a, b,] = `${rg}`.trim().split('!').pop().split(':'), m1 = a.match(addRe), m2 = b?.match(addRe), invalid = { 'err': `RANGE INVÁLIDO '${rg}'`, };
            if (!m1 || (b !== undefined && (!b || !m2))) { return invalid; } let c1 = (m1[1] || '').toUpperCase(), l1 = m1[2] || '', c2 = (m2?.[1] || '').toUpperCase(), l2 = m2?.[2] || '';
            if (!block) { return !c1 && !c2 && (!l1 || !l2) ? invalid : { 'range': `${c1}${l1}${b !== undefined ? `:${c2}${l2}` : ''}`, }; }
            let { rows, cols, } = size(block); if (!rows || !cols) { return { 'err': `'values' VAZIO PARA '${rg}'`, }; } if (!c1) { return invalid; }
            let ini = Number(l1 || 1), endC = idxCol(colIdx(c1) + cols - 1), endL = ini + rows - 1, ok = `${c1}${ini}${c1 === endC && ini === endL ? '' : `:${endC}${endL}`}`;
            return (b !== undefined && !c2) || (c2 && c2 !== endC) || (l2 && Number(l2) !== endL) ? { 'err': `${right} '${ok}'`, } : { 'range': ok, };
        }; let joinErrs = list => {
            let ok = list.filter(e => e.startsWith(right)).map(e => e.slice(right.length + 1)); // LEITURA: DEVOLVE O RANGE OU PARA NO ERRO
            return [...(ok.length ? [`${right} ${ok.join(', ')}`,] : []), ...list.filter(e => !e.startsWith(right)),].join(' | ');
        }; let resolveAll = ({ rs, blocks, }) => {
            let out = rs.map((rg, i) => resolveRange({ 'range': rg, 'block': blocks?.[i], })), errs = out.filter(o => o.err).map(o => o.err);
            return errs.length ? { 'err': joinErrs(errs), } : { 'list': out.map(o => o.range), };
        };

        // ══════════════════════════════ DADOS
        let apostrophe = block => block.map(row => row.map(v => {
            let num = getTypeof(v) === 'number' && Number.isInteger(v) && `${v}`.length > 14; let txt = getTypeof(v) === 'string' && v.trim() !== '' && (!isNaN(Number(v))
                || ['true', 'false',].includes(v.toLowerCase())); return num || txt ? `'${v}` : v;
        })); let apoAll = (o, blocks) => ((o.insertApostrophe ?? insertApostrophe) ? blocks.map(apostrophe) : blocks); // 'o' (SUB-ACTION | DESTINO) TEM PRIORIDADE SOBRE O GLOBAL

        // ══════════════════════════════ PLACEHOLDERS
        let seq = (a, b) => Array.from({ 'length': Math.abs(b - a) + 1, }, (_, i) => a + (a <= b ? i : -i)), colRange = /\{\{\{COL_([A-Z]+|\d+):([A-Z]+|\d+)\}\}\}/i, colOne = /\{\{\{COL_([A-Z]+|\d+)\}\}\}/gi;
        let onlyCol = /^\{\{\{COL_([A-Z]+|\d+)\}\}\}$/i, onlyLin = /^\{\{\{LINE?\}\}\}$/i, linRange = /^\{\{\{LINE?_(\d+)(?::(\d+))?\}\}\}$/i; let expand = item => {
            if (getTypeof(item) !== 'string') { return [item,]; } let m = item.match(colRange); if (m) { // ITEM COM INTERVALO VIRA UM ITEM POR COLUNA (OU POR LINHA), MANTENDO O TEXTO E O PADRÃO (LETRA/NÚMERO)
                let num = /\d/.test(`${m[1]}${m[2]}`); return seq(colIdx(m[1]), colIdx(m[2])).flatMap(i => expand(item.replaceAll(m[0], `{{{COL_${num ? i + 1 : idxCol(i)}}}}`)));
            } m = item.match(linRange); return m ? seq(Number(m[1]), Number(m[2] || m[1])) : [item,];
        }; let render = ({ item, get, line, }) => { // PREENCHER UM ITEM JÁ EXPANDIDO | 'get(coluna)' RECEBE A COLUNA COMO NO PLACEHOLDER (LETRA/NÚMERO) E DEVOLVE undefined SE NÃO FOI LIDA → O PLACEHOLDER FICA
            if (getTypeof(item) !== 'string') { return item; } if (onlyLin.test(item)) { return line; } let m = item.match(onlyCol); if (m) { return get(m[1]) ?? item; }
            return item.replaceAll('{{{LIN}}}', `${line}`).replace(colOne, (tag, c) => get(c) ?? tag);
        };

        // ══════════════════════════════ PLANILHA VIRTUAL (FONTE DA VERDADE)
        // ranges + data → { get, has, lines, cols } | CADA DADO FICA NA LINHA E NA COLUNA REAIS, IGUAL À PLANILHA DO GOOGLE
        // get → valor | '' (LIDA E VAZIA) | undefined (NÃO LIDA) | has → A CÉLULA VEIO NO 'data' (null E undefined NÃO CONTAM) | cols → LETRAS DAS COLUNAS LIDAS
        // lines → LINHAS LIDAS DA COLUNA | fillEmpty: false → ATÉ A ÚLTIMA LINHA QUE A API DEVOLVE | true → ATÉ A LINHA FINAL DO RANGE (SÓ SE ELE TIVER UMA)
        let buildTable = ({ 'ranges': rs, data, fillEmpty = false, }) => {
            let values = new Map(), areas = [], cache = new Map(); rs.forEach((rg, i) => {
                let { c1, c2, l1, l2, } = parse(rg), colon = `${rg}`.includes(':'), ini = c1 ? colIdx(c1) : 0, a = { 'c1': ini, l1, 'used': 0, }; // SEM ':' → UMA CÉLULA | SEM LETRA ('5:7') → TODAS AS COLUNAS
                a.c2 = c2 ? colIdx(c2) : (colon && !c1 ? Infinity : ini); a.end = colon ? l2 || null : l1; (data[i] || []).forEach((row, r) => (row || []).forEach((v, k) => {
                    let c = ini + k, line = l1 + r; if (v === null || v === undefined || c > a.c2 || (a.end && line > a.end)) { return; } let col = values.get(c) || values.set(c, new Map()).get(c);
                    if (v === '' && col.has(line)) { return; } col.set(line, v); a.used = Math.max(a.used, r + 1); if (a.c2 === Infinity) { a.maxC = Math.max(a.maxC ?? 0, c); }
                })); if (a.c2 === Infinity) { a.c2 = a.maxC ?? ini - 1; } a.reach = l1 + a.used - 1; a.last = a.end ?? a.reach; areas.push(a); // 'reach' → ÚLTIMA LINHA DEVOLVIDA | 'last' → LINHA FINAL DO RANGE
            }); let get = ({ col, line, }) => {
                let c = colIdx(col), v = values.get(c)?.get(line); if (v !== undefined) { return v; } return areas.some(a => c >= a.c1 && c <= a.c2 && line >= a.l1 && line <= a.last) ? '' : undefined;
            }; let has = ({ col, line, }) => !!values.get(colIdx(col))?.has(line); let lines = ({ col, }) => {
                let c = colIdx(col); if (!cache.has(c)) {
                    let set = new Set(); for (let a of areas) { if (c >= a.c1 && c <= a.c2) { for (let l = a.l1; l <= (fillEmpty ? a.last : a.reach); l++) { set.add(l); } } }
                    cache.set(c, [...set,].sort((x, y) => x - y));
                } return cache.get(c);
            }; let cols = () => { let set = new Set(); for (let a of areas) { for (let c = a.c1; c <= a.c2; c++) { set.add(c); } } return [...set,].sort((x, y) => x - y).map(idxCol); };
            return { get, has, lines, cols, };
        };
        // LINHAS LIDAS DE UMA OU MAIS COLUNAS, EM ORDEM | SEM 'cs' → TODAS AS COLUNAS LIDAS
        let linesOf = ({ table, cs = table.cols(), }) => [...new Set(cs.flatMap(c => table.lines({ 'col': c, }))),].sort((a, b) => a - b);
        // 'structure' → UMA COLUNA POR ITEM, CADA UMA COM [{ line, v }] | LINHAS = AS LIDAS DAS COLUNAS CITADAS (SEM COLUNA LIDA → AS DA MAIOR COLUNA)
        // 'nullEmpty' → null NO LUGAR DO VAZIO DE UM PLACEHOLDER PURO (copy: A CÉLULA VAZIA NÃO EDITA O DESTINO)
        let structCols = ({ table, items, nullEmpty = false, }) => { // ITEM SEM COLUNA LIDA (TEXTO FIXO, {{{LIN}}}) → TODAS AS LINHAS LIDAS DA PLANILHA VIRTUAL
            let read = table.cols(), allLines = linesOf({ table, }); return items.flatMap(expand).map(item => {
                let isStr = getTypeof(item) === 'string', cited = isStr ? [...item.matchAll(colOne),].map(m => m[1]).filter(c => read.includes(idxCol(colIdx(c)))) : [];
                let pure = isStr && onlyCol.test(item); return (cited.length ? linesOf({ table, 'cs': cited, }) : allLines).map(line => {
                    let v = render({ item, line, 'get': c => table.get({ 'col': c, line, }), }); return { line, 'v': pure && nullEmpty && v === '' ? null : v, };
                });
            });
        }; let byLine = cols => {  // COLUNAS DA 'structure' → MATRIZ NA POSIÇÃO REAL (A LINHA REAL DEFINE A POSIÇÃO) | null → NÃO EDITAR A CÉLULA
            let min = cols.reduce((m, col) => col.length ? Math.min(m, col[0].line) : m, Infinity), max = cols.reduce((m, col) => col.length ? Math.max(m, col.at(-1).line) : m, 0);
            let mat = Array.from({ 'length': min === Infinity ? 0 : max - min + 1, }, () => cols.map(() => null)); cols.forEach((col, ci) => col.forEach(x => { mat[x.line - min][ci] = x.v; })); return mat;
        }; let matrixOf = ({ table, }) => { // UM RANGE LIDO → MATRIZ | null → CÉLULA QUE A ORIGEM NÃO TROUXE (NÃO EDITA O DESTINO) | COM 'fill' O VAZIO DENTRO DO RANGE É COPIADO
            let cs = table.cols(); return cs.length ? table.lines({ 'col': cs[0], }).map(line => cs.map(col => fill || table.has({ col, line, }) ? table.get({ col, line, }) : null)) : [];
        }; let joinSide = ({ mats, widths, }) => Array.from({ 'length': Math.max(0, ...mats.map(m => m.length)), }, (_, l) => // JUNTAR MATRIZES LADO A LADO (PELA ORDEM DAS LINHAS)
            mats.flatMap((m, i) => Array.from({ 'length': widths[i], }, (_c, c) => m[l]?.[c] ?? null))); // search: 'structure' SOBRE UMA LINHA → LISTA DE CÉLULAS
        let buildLine = ({ items, table, line, }) => items.flatMap(expand).map(item => render({ item, line, 'get': c => table.get({ 'col': c, line, }), }));
        let applyPos = (block, rg) => { // {{{LIN}}} E {{{COL}}} NA POSIÇÃO REAL DE CADA CÉLULA (update | addInLastLine | addInNewLine)
            let p = parse(rg), c0 = p.c1 ? colIdx(p.c1) : 0;
            return block.map((row, ri) => row.map((v, ci) => getTypeof(v) !== 'string' ? v : v.replaceAll('{{{LIN}}}', `${p.l1 + ri}`).replaceAll('{{{COL}}}', idxCol(c0 + ci))));
        };

        // ══════════════════════════════ VALIDAÇÃO ENTRE CAMPOS (A ORDEM IMPORTA!)
        let isRow = r => Array.isArray(r) && !r.some(Array.isArray), isMatrix = m => Array.isArray(m) && m.every(isRow), isAdd = act => ['addInLastLine', 'addInNewLine',].includes(act);
        // 'structure' DA SUB-ACTION: get → array | update → boolean | addIn... → false ou array
        let stOk = (act, s) => s === undefined || (act === 'get' ? Array.isArray(s) : act === 'update' ? getTypeof(s) === 'boolean' : !isAdd(act) || s === false || Array.isArray(s));
        if (cfg.range && (!ranges.length || ranges.some(r => getTypeof(r) !== 'string' || !r.trim()))) { return bad(`INFORMAR 'range'`); } if (cfg.anchor && !ranges.length) { ranges = ['A:A',]; }
        if (cfg.values && (!Array.isArray(vals) || vals.length !== ranges.length || !vals.every(isMatrix))) {
            return bad(`'values' INVÁLIDO → ${isArr ? `ARRAY COM UMA MATRIZ PARA CADA 'range' [${ranges.length}]` : `MATRIZ [[...],]`}`);
        } if (cfg.lines) {
            let en = [].concat(lineEnd ?? []), qt = [].concat(qtdLines ?? []), pick = (a, i) => a.length > 1 ? a[i] : a[0]; for (let [i, start,] of [].concat(lineStart).entries()) {
                let q = pick(qt, i), end = q > 0 ? start + q - 1 : pick(en, i); if (!(start > 0 && end >= start)) { return bad(`INFORMAR 'lineEnd' OU 'qtdLines' VÁLIDOS`); } lines.push({ start, end, });
            }
        } if (cfg.destinations) {
            if (!destinations.length) { return bad(`INFORMAR 'destinations'`); } for (let [i, par,] of destinations.entries()) {
                let ctx = `${action} → destinations[${i}]`, v = check(par, rulesDest, ctx); if (!v.ret) { return v; } let d = v.res, multi = Array.isArray(d.range), n = [].concat(d.range).length,
                    st = d.structure; if (st && multi && (st.length !== n || !st.every(Array.isArray))) { return bad(`'structure' DEVE TER ${n} ARRAY(s)`, ctx); }
                if (st && !multi && st.some(Array.isArray)) { return bad(`'structure' DEVE SER ARRAY SIMPLES`, ctx); }
                if (!st && multi && n !== ranges.length) { return bad(`'range' DEVE TER ${ranges.length} RANGE(s)`, ctx); } dests.push(d);
            }
        } if (cfg.searchs) {
            let cols = new Set(), xxx = `INFORMAR 'searchs'`; for (let r of ranges) {
                let p = parse(r); if (!p.c1) { return bad(`INFORMAR COLUNA EM 'range' PARA '${action}'`); } for (let c of seq(colIdx(p.c1), colIdx(p.c2 || p.c1))) { cols.add(c); }
            } searchCols = [...cols,].sort((a, b) => a - b); if (!searchs.length) { return bad(xxx); } for (let [i, par,] of searchs.entries()) {
                let ctx = `${action} → searchs[${i}]`, v = check(par, rulesSearch, ctx); if (!v.ret) { return v; } let s = v.res, criterys = [], actions = [];
                if (!s.criterys.length) { return bad(`INFORMAR 'criterys'`, ctx); }
                for (let [j, c,] of s.criterys.entries()) { let vc = check(c, rulesCrit, `${ctx}.criterys[${j}]`); if (!vc.ret) { return vc; } criterys.push(vc.res); }
                for (let [j, a,] of (s.actions || []).entries()) {
                    let sub = `${ctx}.actions[${j}]`, va = check(a, rulesSub(a?.action), sub); if (!va.ret) { return va; } // EX.: SUB-ACTION SEM 'action' CAI AQUI
                    if (!stOk(a.action, a.structure)) { return bad(`'structure' INVÁLIDO`, sub); } if (a.action !== 'update') { actions.push(a); continue; }
                    let multi = Array.isArray(a.col), rows = multi ? a.valuesArr : [a.valuesArr,], specs = []; for (let c of [].concat(a.col)) {
                        let m = `${c}`.trim().match(/^([A-Z]+|\d+)(?::([A-Z]+|\d+))?$/i), i1 = m ? colIdx(m[1]) : -1, i2 = m?.[2] ? colIdx(m[2]) : i1;
                        if (i1 < 0 || i2 < 0) { return bad(`'col' INVÁLIDO`, sub); } specs.push({ 'c0': i1, 'c1': idxCol(i1), 'c2': m[2] ? idxCol(i2) : null, 'width': Math.abs(i2 - i1) + 1, });
                    } if (!specs.length) { return bad(`'col' INVÁLIDO`, sub); }
                    if (!Array.isArray(rows) || rows.length !== specs.length || !rows.every(r => isRow(r) && r.length)) { return bad(`'valuesArr' INVÁLIDO`, sub); }
                    let expands = v => a.structure === true && expand(v).length > 1; let errs = specs.flatMap((sp, k) => !sp.c2 || rows[k].some(expands) || rows[k].length === sp.width ? [] :
                        [`'${sp.c1}{LIN}${rows[k].length > 1 ? `:${idxCol(sp.c0 + rows[k].length - 1)}{LIN}` : ''}'`,]);
                    if (errs.length) { return bad(`${right} ${errs.join(', ')}`, sub); } actions.push({ ...a, specs, rows, });
                } finds.push({ ...s, criterys, actions, });
            }
        } if (cfg.range) { let o = resolveAll({ 'rs': ranges, }); if (o.err) { return bad(o.err); } ranges = o.list; } // LEITURA (SEM 'blocks'): VALIDA E NORMALIZA OS RANGES
        if (action === 'update') { let o = resolveAll({ 'rs': ranges, 'blocks': vals, }); if (o.err) { return bad(o.err); } ranges = o.list; }
        if (action === 'copy') { for (let d of dests) { let o = resolveAll({ 'rs': [].concat(d.range), }); if (o.err) { return bad(o.err); } } }
        if (action === 'get' && Array.isArray(structure) && structure.some(Array.isArray)) { return bad(`'structure' DEVE SER ARRAY SIMPLES`); }

        // ══════════════════════════════ ERROS DA API
        let fail = (msg, extra) => ({ 'ret': false, 'err': { msg, 'retry': false, 'wait': 3000, 'known': true, ...extra, }, }), custom = msg => fail(msg, { 'custom': true, }); let identifyErr = e => {
            let g = e.google || {}, code = e.code || g.code, reasons = (g.errors || []).map(x => x.reason).join(' ');
            let txt = `${g.message || ''} ${g.status || ''} ${reasons} ${e.net || ''} ${getTypeof(e.raw) === 'string' ? e.raw : ''}`, has = (...s) => s.some(k => txt.includes(k));
            if (code === 401 || g.status === 'UNAUTHENTICATED') { return fail(`TOKEN INVÁLIDO`); } if (has(`Cannot delete a row that doesn't exist`)) { return fail(`LINHA NÃO EXISTE`); }
            if (code === 429 || g.status === 'RESOURCE_EXHAUSTED' || has('rateLimitExceeded', 'Quota exceeded')) { return fail(`LIMITE DE REQUISIÇÕES`, { 'retry': true, 'wait': 10000, }); }
            if (code === 403 || g.status === 'PERMISSION_DENIED' || has('not have permission', 'to edit a protected')) { return fail(`SEM PERMISSÃO`); }
            if ([400, 404,].includes(code) || ['INVALID_ARGUMENT', 'NOT_FOUND',].includes(g.status) || has('Unable to parse range', 'entity was not found')) { return fail(`RANGE INVÁLIDO OU INEXISTENTE`); }
            if (code >= 500 || ['UNAVAILABLE', 'INTERNAL',].includes(g.status) || has('The service is currently unavail', 'Internal error encounter', 'temporary error')) {
                return fail(`API INDISPONÍVEL`, { 'retry': true, });
            } if (e.net) { return fail(has('TEMPO') ? `TEMPO ESGOTADO` : `FALHA DE CONEXÃO`, { 'retry': true, }); } return fail(`NÃO IDENTIFICADO`, { 'retry': true, 'known': false, 'detail': e, });
        };

        // ══════════════════════════════ API DO GOOGLE (TODA CHAMADA PASSA AQUI)
        let _req = async ({ t, method = 'GET', path = '', query = [], body, }) => {
            let qs = query.map(([k, v,]) => `${k}=${encodeURIComponent(v)}`).join('&'), url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(t.id)}${path}${qs ? `?${qs}` : ''}`;
            let headers = { 'Authorization': `Bearer ${token.replace('Bearer ', '')}`, ...(body && { 'Content-Type': 'application/json', }), };
            let r = await api({ method, url, headers, ...(body && { body, }), 'code': false, 'maxResponse': 20, });
            if (debug) { console.log('✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅'); } // if (debug && method === 'POST') { console.log('POST', JSON.stringify(body)); }
            if (!r.ret) { return identifyErr({ 'net': r.msg || 'api', }); } // if (debug && method === 'GET') { console.log('GET', JSON.stringify(r.res.body)); }
            let { code, 'body': data, } = r.res; return code >= 200 && code < 300 ? good(data) : identifyErr({ code, 'google': data?.error, 'raw': data, });
        }; let doTabInfo = async t => { // INFO DA ABA: ID NUMÉRICO (sheetId) E TOTAL DE LINHAS
            let r = await _req({ t, 'query': [['fields', 'sheets.properties(sheetId,title,gridProperties(rowCount))',],], }); if (!r.ret) { return r; } let www = `ABA '${t.tab}' NÃO ENCONTRADA`;
            let p = (r.res.sheets || []).map(s => s.properties).find(s => s.title === `${t.tab}`); return p ? good({ 'tabId': p.sheetId, 'maxLines': p.gridProperties?.rowCount, }) : custom(www);
        }; let padRows = ({ 'range': rg, rows, }) => { // COMPLETAR COM '' SÓ QUANDO O RANGE TEM LINHA E COLUNA FINAIS (EM 'A:A' NÃO SABEMOS ONDE A PLANILHA TERMINA)
            let { c1, c2, l1, l2, } = parse(rg), colon = `${rg}`.includes(':'), cEnd = colon ? c2 : c1, lEnd = colon ? l2 : l1; if (!c1 || !cEnd || !lEnd) { return rows; }
            let width = colIdx(cEnd) - colIdx(c1) + 1; return Array.from({ 'length': lEnd - l1 + 1, }, (_r, l) => Array.from({ 'length': width, }, (_c, c) => rows[l]?.[c] ?? ''));
        };  // LER → { data: [matriz por range], ranges, tabId?, maxLines? } | 'filled' COMPLETA COM '' O QUE A API CORTA NO FINAL (SÓ EM RANGE COM LINHA E COLUNA FINAIS)
        let doGet = async ({ rs, filled = false, info = false, unformatted = false, }) => {
            let query = [...rs.map(r => ['ranges', full(T, r),]), ...(unformatted ? [['valueRenderOption', 'UNFORMATTED_VALUE',],] : []),];
            let [rG, rT,] = await Promise.all([_req({ 't': T, 'path': '/values:batchGet', query, }), info ? doTabInfo(T) : { 'ret': true, },]); if (!rG.ret || !rT.ret) { return rG.ret ? rT : rG; }
            let vr = rG.res.valueRanges || []; let data = rs.map((rg, i) => { let rows = vr[i]?.values || []; return filled ? padRows({ 'range': rg, rows, }) : rows; });
            let eff = vr.map((v, i) => v.range ? fmtRange({ 'range': v.range, ...size(data[i]), 'colOnly': !/\d/.test(rs[i]), }) : v.range); return good({ 'range': eff, ...(info && rT.res), data, });
        }; let trimRow = row => row.slice(0, row.findLastIndex(v => v !== null) + 1); // null NO FINAL DA LINHA NÃO PRECISA SER ENVIADO (null NO MEIO → A API PULA A CÉLULA)
        let doUpdate = async ({ t = T, rs, blocks, unformatted = raw, }) => { // ESCREVER EM VÁRIOS RANGES (1 REQUISIÇÃO)
            let o = resolveAll({ rs, blocks, }); if (o.err) { return custom(o.err); }
            let body = { 'valueInputOption': unformatted ? 'RAW' : 'USER_ENTERED', 'data': o.list.map((r, i) => ({ 'range': full(t, r), 'values': blocks[i].map(trimRow), })), };
            let r = await _req({ t, 'method': 'POST', 'path': '/values:batchUpdate', body, }); if (!r.ret) { return r; }
            return good({ 'range': r.res.responses.map((x, i) => fmtRange({ 'range': x.updatedRange, ...size(blocks[i]), })), });
        }; let doAppend = async ({ t = T, rs, blocks, insertRows, unformatted = raw, }) => { // ADICIONAR LINHAS ABAIXO DA TABELA (A API NÃO TEM BATCH DE APPEND → 1 REQUISIÇÃO POR RANGE)
            let done = [], query = [['valueInputOption', unformatted ? 'RAW' : 'USER_ENTERED',], ...(insertRows ? [['insertDataOption', 'INSERT_ROWS',],] : []),]; for (let [i, r,] of rs.entries()) {
                let x = await _req({ t, 'method': 'POST', 'path': `/values/${encodeURIComponent(full(t, r))}:append`, query, 'body': { 'values': blocks[i], }, }); // NÃO REPETIR O QUE JÁ FOI GRAVADO
                if (!x.ret) { if (i > 0) { x.err.retry = false; } return { ...x, 'res': { 'range': done, }, }; } done.push(fmtRange({ 'range': x.res.updates.updatedRange, ...size(blocks[i]), }));
            } return good({ 'range': done, });
        }; let doDelete = async ls => { // DELETAR LINHAS [{ start, end }] EM 1 REQUISIÇÃO → UNE SOBREPOSTAS E APAGA DE BAIXO PARA CIMA
            let isNum = v => /^\d+$/.test(`${v ?? ''}`.trim()), sheetId = isNum(tabId) ? Number(tabId) : (getTypeof(tab) === 'number' ? tab : null), merged = [];
            if (sheetId === null) { let ti = await doTabInfo(T); if (!ti.ret) { return ti; } sheetId = ti.res.tabId; }
            for (let l of [...ls,].sort((a, b) => a.start - b.start)) { let last = merged.at(-1); if (last && l.start <= last.end) { last.end = Math.max(last.end, l.end); } else { merged.push({ ...l, }); } }
            let requests = merged.reverse().map(l => ({ 'deleteDimension': { 'range': { sheetId, 'dimension': 'ROWS', 'startIndex': l.start - 1, 'endIndex': l.end, }, }, }));
            return _req({ 't': T, 'method': 'POST', 'path': ':batchUpdate', 'body': { requests, }, });
        };

        // ══════════════════════════════ DEBUG: console.table DA PLANILHA VIRTUAL (O QUE RECEBEMOS E O QUE MANDAMOS)
        // cells → [{ line, col, v }] ('structure' → COLUNAS A PARTIR DE A) | LINHAS REAIS | CÉLULA QUE NÃO VEIO FICA EM BRANCO (NUNCA null) | 'title' → IDENTIFICA DE QUAL ACTION É A TABELA
        let cellsOf = ({ 'ranges': rs, data, }) => {
            let t = buildTable({ 'ranges': rs, data, }); return t.cols().flatMap(col => t.lines({ col, }).filter(line => t.has({ col, line, })).map(line => ({ line, col, 'v': t.get({ col, line, }), })));
        }; let showCells = (cells, title) => {
            let tbl = {}, cs = [...new Set(cells.map(x => x.col)),].sort((a, b) => colIdx(a) - colIdx(b)); if (title) { console.log(title); }
            cells.forEach(x => { tbl[x.line] = tbl[x.line] || {}; tbl[x.line][x.col] = x.v; }); console.table(tbl, cs);
        }; let showTable = (par, title) => showCells(cellsOf(par), title); let dotCells = ls => ls.map(line => ({ line, 'col': 'A', 'v': '.', }));

        // ══════════════════════════════ ACTIONS
        let write = async ({ append = false, insertRows = false, }) => {
            let blocks = vals; if (structure === true) { blocks = blocks.map((b, i) => applyPos(b, ranges[i])); } blocks = apoAll({}, blocks);
            let r = await (append ? doAppend({ 'rs': ranges, blocks, insertRows, }) : doUpdate({ 'rs': ranges, blocks, }));
            if (debug && r.ret) { showTable({ 'ranges': r.res.range, 'data': blocks, }, `[${action}]`); } return r; // O QUE MANDAMOS, NAS LINHAS QUE A API GRAVOU
        };// LINHA ENCONTRADA → SEM 'structure': AS COLUNAS LIDAS, LADO A LADO (get + 'onlyCols': SÓ AS CITADAS, null NA QUE NÃO FOI LIDA)
        let pickRow = ({ a, line, table, }) => (Array.isArray(a.structure) ? buildLine({ 'items': a.structure, table, line, }) : a.action === 'get' && a.onlyCols
            ? a.onlyCols.map(c => table.get({ 'col': c, line, }) ?? null) : searchCols.map(c => table.get({ 'col': idxCol(c), line, }) ?? ''));
        let buildRow = ({ a, line, table, }) => apoAll(a, [[pickRow({ a, line, table, }),],])[0][0];
        let subAction = async ({ a, line, table, cells, }) => {
            if (a.action === 'get') {  // SUB-ACTION DO search ('deleteLine' E 'addIn...' SÃO FEITAS DEPOIS, JUNTANDO TUDO) | 'cells' → O QUE ESTA SUB-ACTION LEU/ESCREVEU, PARA A TABELA DO DEBUG
                let row = pickRow({ a, line, table, }), names = Array.isArray(a.structure) ? [] : a.onlyCols ? a.onlyCols.map(c => idxCol(colIdx(c))) : searchCols.map(idxCol);
                cells.push(...row.map((v, i) => ({ line, 'col': names[i] ?? idxCol(i), 'v': v ?? '', }))); return { 'ret': true, 'msg': `<GET>: OK`, 'res': { 'data': [row,], }, };
            } let blocks = a.rows.map((row, k) => [a.structure !== true ? row : buildLine({
                table, line, 'items': row.map((v, ci) => getTypeof(v) === 'string' ? v.replaceAll('{{{COL}}}', idxCol(a.specs[k].c0 + ci)) : v),
            }),]); let rs = a.specs.map(sp => sp.c2 ? `${sp.c1}${line}:${sp.c2}${line}` : `${sp.c1}${line}`); blocks = apoAll(a, blocks);
            let u = await doUpdate({ rs, blocks, 'unformatted': a.raw ?? raw, }); if (u.ret) { cells.push(...cellsOf({ 'ranges': u.res.range, 'data': blocks, })); } return u;
        }; let wrap = ({ name, r, res = r.res, }) => ({ 'ret': r.ret, 'msg': `${nameFun} [${name}]: ${r.ret ? 'OK' : `ERRO | ${r.err.msg}`}`, ...(res && { res, }), });

        let runs = {
            'get': async () => {
                let r = await doGet({ 'rs': ranges, 'filled': fill && !Array.isArray(structure), 'info': tabInfo, 'unformatted': raw, });
                if (!r.ret) { return r; } let { data, ...rest } = r.res, out = shape(data); if (Array.isArray(structure)) {
                    let cs = structCols({ 'table': buildTable({ ranges, data, 'fillEmpty': fill, }), 'items': structure, });
                    out = cs.map(col => col.map(x => [x.v,])); if (debug) { showCells(cs.flatMap((col, i) => col.map(x => ({ 'line': x.line, 'col': idxCol(i), 'v': x.v, }))), `[get]`); }
                } else if (debug) { showTable({ ranges, data, }, `[get]`); } return good({ ...rest, 'data': out, });
            },

            'update': () => write({}), 'addInLastLine': () => write({ 'append': true, }), 'addInNewLine': () => write({ 'append': true, 'insertRows': true, }), 'deleteLine': async () => {
                let r = await doDelete(lines); if (!r.ret) { return r; } let l = lines.map(x => ({ 'lineStart': x.start, 'lineEnd': x.end, 'qtdLines': x.end - x.start + 1, }));
                if (debug) { showCells(dotCells(lines.flatMap(x => seq(x.start, x.end))), `[deleteLine]`); } return good(isArr ? { 'lines': l, } : l[0]);
            },

            'lastLin': async () => { // ÚLTIMA LINHA COM DADO | 0 → SEM DADOS
                let r = await doGet({ 'rs': ranges, 'info': tabInfo, }); if (!r.ret) { return r; } let { data, 'tabId': tId, maxLines, } = r.res;
                let last = ranges.map((x, i) => {
                    let t = buildTable({ 'ranges': [x,], 'data': [data[i],], }), col = t.cols()[0], ls = col === undefined ? [] : t.lines({ col, }); return ls.length ? ls.at(-1) : 0;
                }); return good({ 'lastLineWithData': shape(last), ...(tabInfo && { 'tabId': tId, maxLines, }), });
            },

            'copy': async () => { // ORIGEM [N RANGES] → DESTINO ARRAY [N RANGES] OU STRING [JUNTA TUDO LADO A LADO] | SUPORTA structure POR DESTINO
                let r = await doGet({ 'rs': ranges, 'unformatted': raw, }); if (!r.ret) { return r; } let src = r.res.data, done = [];
                let whole = buildTable({ ranges, 'data': src, 'fillEmpty': fill, }), tables = ranges.map((rg, i) => buildTable({ 'ranges': [rg,], 'data': [src[i],], 'fillEmpty': fill, }));
                let mats = tables.map(t => matrixOf({ 'table': t, })), widths = tables.map(t => t.cols().length); let jobs = dests.map(d => {
                    let multi = Array.isArray(d.range), shaped = items => byLine(structCols({ 'table': whole, items, 'nullEmpty': !fill, }));
                    let blocks = d.structure ? (multi ? d.structure : [d.structure,]).map(shaped) : (multi ? mats : [joinSide({ mats, widths, }),]); return { d, 'rs': [].concat(d.range), blocks, };
                }); let errs = jobs.map(j => resolveAll(j).err).filter(Boolean); if (errs.length) { return custom(joinErrs(errs)); } for (let [i, { d, rs, blocks, },] of jobs.entries()) {
                    blocks = apoAll(d, blocks); let u = await doUpdate({ 't': d, rs, blocks, 'unformatted': d.raw ?? raw, }); // VALIDA TUDO ANTES DE GRAVAR
                    if (!u.ret) { return { ...u, 'res': { 'range': done, }, }; } done.push(...u.res.range);
                    if (debug) { showTable({ 'ranges': u.res.range, 'data': blocks, }, `[copy] destinations[${i}] '${d.tab}' → ${u.res.range.join(', ')}`); } // UMA TABELA POR DESTINO
                } return good({ 'range': done, });
            },

            'search': async () => { // O get DO search NÃO MOSTRA TABELA: SÓ AS SUB-ACTIONS
                let r = await doGet({ 'rs': ranges, 'unformatted': raw, }); if (!r.ret) { return r; } let table = buildTable({ ranges, 'data': r.res.data, 'fillEmpty': fill, });
                let rows = linesOf({ table, }), deletes = [], appends = new Map(), failed = null, dbg = new Map(); let results = finds.map((s, si) => {
                    s.actions.forEach((a, ai) => dbg.set(a, { 'label': `[search] searchs[${si}].actions[${ai}] '${a.action}'`, 'cells': [], })); // UMA TABELA POR SUB-ACTION
                    return { 'ret': true, 'msg': `<SEARCH>: OK`, 'res': { 'founds': [], }, };
                }); let matchCrit = ({ line, crit, }) => {
                    let { col, critery, find, noCaseSensitive, } = crit, v = table.get({ col, line, }); if (v === undefined) { return false; } if (critery !== 'regex' && find === null) { return v === ''; }
                    let cell = `${v}`; if (noCaseSensitive) { cell = cell.toLowerCase(); find = getTypeof(find) === 'string' ? find.toLowerCase() : find; }
                    return critery === 'regex' ? regex({ 'pattern': find, 'text': cell, 'simple': true, }) : cell === `${find}`;
                }; let mark = ({ si, res, }) => { if (!res.ret) { results[si].ret = false; results[si].msg = `<SEARCH>: ERRO | FALHA EM ACTIONS`; } }; for (let line of rows) {
                    for (let [si, s,] of finds.entries()) {
                        if (!s.criterys[s.matchInAnyCritery ? 'some' : 'every'](crit => matchCrit({ line, crit, }))) { continue; } let found = { line, 'actions': [], }; results[si].res.founds.push(found);
                        for (let a of s.actions) {
                            if (a.action === 'deleteLine') { let slot = {}; found.actions.push(slot); deletes.push({ line, 'source': line, si, slot, a, }); continue; }
                            if (isAdd(a.action)) { // JUNTA AS LINHAS → 1 REQUISIÇÃO POR SUB-ACTION
                                let slot = {}, job = appends.get(a) || []; found.actions.push(slot); job.push({ line, si, slot, 'row': buildRow({ a, line, table, }), }); appends.set(a, job); continue;
                            } let x = await subAction({ a, line, table, 'cells': dbg.get(a).cells, }); if (a.action === 'update') { if (!x.ret) { failed = x.err; } x = wrap({ 'name': 'update', 'r': x, }); }
                            found.actions.push(x); mark({ si, 'res': x, });
                        }
                    }
                } let notCopied = new Set(); for (let [a, job,] of appends) {
                    let blocks = [job.map(j => j.row),], x = await doAppend({ 't': a, 'rs': ['A:A',], blocks, 'insertRows': a.action === 'addInNewLine', 'unformatted': a.raw ?? raw, });
                    let first = x.ret ? parse(x.res.range[0]).l1 : 0; if (!x.ret) { failed = x.err; } else { dbg.get(a).cells.push(...cellsOf({ 'ranges': x.res.range, 'data': blocks, })); }
                    for (let [k, j,] of job.entries()) {
                        let lin = first + k, res = x.ret ? { 'range': [`A${lin}${j.row.length > 1 ? `:${idxCol(j.row.length - 1)}${lin}` : ''}`,], } : undefined;
                        Object.assign(j.slot, wrap({ 'name': a.action, 'r': x, res, })); mark({ 'si': j.si, 'res': j.slot, }); if (!x.ret) { notCopied.add(j.line); }
                    } // LINHAS INSERIDAS NA PRÓPRIA ABA EMPURRAM AS QUE AINDA VÃO SER APAGADAS
                    if (x.ret && a.action === 'addInNewLine' && a.id === id && `${a.tab}` === `${tab}`) { for (let d of deletes) { if (d.line >= first) { d.line += job.length; } } }
                }  // NÃO APAGAR LINHA CUJA CÓPIA FALHOU
                let lost = d => notCopied.has(d.source); let toDelete = deletes.filter(d => !lost(d));
                for (let d of deletes.filter(lost)) { d.slot.ret = false; d.slot.msg = `${nameFun} [deleteLine]: ERRO | LINHA NÃO APAGADA PORQUE A CÓPIA FALHOU`; mark({ 'si': d.si, 'res': d.slot, }); }
                if (toDelete.length) {
                    let rd = await doDelete([...new Set(toDelete.map(d => d.line)),].map(l => ({ 'start': l, 'end': l, }))); if (!rd.ret) { failed = rd.err; } for (let d of toDelete) {
                        Object.assign(d.slot, wrap({ 'name': 'deleteLine', 'r': rd, 'res': { 'lineStart': d.line, 'lineEnd': d.line, 'qtdLines': 1, }, })); mark({ 'si': d.si, 'res': d.slot, });
                        if (rd.ret) { dbg.get(d.a).cells.push(...dotCells([d.line,])); }
                    }
                } if (debug) { for (let { label, cells, } of dbg.values()) { if (cells.length) { showCells(cells, label); } } } // UMA TABELA PARA CADA SUB-ACTION
                // COM FALHA: NÃO REPETE (PARTE JÁ FOI GRAVADA) E DEVOLVE O RESULTADO DE CADA ACTION
                return { 'ret': !failed, ...(failed && { 'err': { ...failed, 'retry': false, 'custom': false, }, }), 'res': { 'searchs': results, }, };
            },
        };

        // ══════════════════════════════ EXECUTAR + TENTAR NOVAMENTE EM CASO DE ERRO
        for (let left = attempts; ;) {
            let r = await runs[action](); if (r.ret) { ret = { 'ret': true, 'msg': `${nameFun} [${action}]: OK`, 'res': r.res, }; break; }
            let { err, } = r; if (err.custom) { return setRet([action, err.msg,]); } left = err.retry ? left - 1 : 0; let path = `'${id}' '${tab}'${range ? ` '${range}'` : ''}`;
            console.log(`TENTATIVAS RESTANTES [${Math.max(0, left)}] → ${err.msg}\n\n${path}${err.known ? '' : `\n\n*** ERRO SHEETS\n${JSON.stringify(err.detail)}`}`);
            if (left > 0) { await sleepRun(err.wait); continue; } return { 'ret': false, 'msg': `${nameFun} [${action}]: ERRO | ${err.msg} ${path}`, ...(r.res !== undefined && { 'res': r.res, }), };
        }

    } catch (catchErr) {
        return setRet(`<TRY CATCH> ${catchErr.message || catchErr}`);
    }

    return setRet(ret);
}

globalThis['googleSheets'] = googleSheets;



// let token, id = `1Wbum6DZXKIyIiCF-xxPY1FH64ud7esrpBZRBJRWwdsk`, tab = `Página 999`;

// let infGoogleSheets, retGoogleSheets;

// //  ################# [update]
// infGoogleSheets = {
//     token, id, tab, 'raw': true, 'structure': true, 'action': 'update',
//     'range': 'A1', 'values': [
//         [`A1`, `B1`, `C1`,],
//         [`A2`, `B2`, `C2`,],
//         [`A3`, `B3`, `C3`,],
//         [`A4`, null, `C4`,],
//         [`A5`,],
//     ],
//     // 'range': [`E`, `G`,], 'values': [
//     //     [
//     //         [`_E1 [LINHA_{{{LIN}}}] [COLUNA_{{{COL}}}]`,],
//     //         [`_E2`,],
//     //         [`_E3`,],
//     //     ],
//     //     [
//     //         [`_G1`, `_H1`,],
//     //         [`_G2`, `_H2 [COL_{{{COL}}}]`,],
//     //         [`_G3`,],
//     //     ],
//     // ],
// };

// //  ################# [get]
// infGoogleSheets = {
//     token, id, tab, 'raw': false, 'action': 'get', 'fill': false, // PRENCHER COLUNAS VAZIAS NO FINAL
//     'range': 'A1', // 'structure': ['_A1 [LINHA_{{{LIN}}}]', '{{{COL_A}}}', '{{{COL_C}}}', '{{{COL_D}}}', '_E1',],
//     // 'range': 'A1:C1', // 'structure': ['_A1 <{{{COL_3}}}>', '{{{COL_A:B}}}', '{{{COL_4}}}', '_E1',],
//     // 'range': ['A1', 'B1', 'C1',], // 'structure': ['{{{COL_A:C}}}', '_D1', '{{{COL_E}}}', '_F1',],
//     // 'range': 'A1:A3', // 'structure': ['_A [LINHA_{{{LIN}}}]', '{{{COL_1}}}', '{{{COL_C}}}', '_D',],
//     // 'range': ['A1:A3', 'B1:B2', 'C1:C3',], // 'structure': ['{{{COL_1}}}', '{{{COL_B}}}', '{{{COL_C}}}', 'AAA',],
//     // 'range': ['A1:A3', 'B1:B3', 'C1:C3',], // 'structure': ['{{{COL_1}}}', '{{{COL_B}}}', '{{{COL_C}}}', 'AAA',],
//     // 'range': ['A1', 'A2', 'A3',], // 'structure': ['_A [LINHA_{{{LIN}}}]', '{{{COL_A}}}', '_C',],
//     // 'range': ['A1', 'B2', 'C3',], // 'structure': ['{{{COL_A:C}}}', '_D',],
//     // 'range': 'A1:C3', // 'structure': ['_A [LINHA_{{{LIN}}}]', '{{{COL_1}}}', '{{{COL_2:3}}}', null, '{{{COL_A}}}', '{{{COL_B:C}}}', null, '{{{COL_C:A}}}',],
// };

// //  ################# [addInLastLine/addInNewLine]
// infGoogleSheets = {
//     token, id, tab, 'raw': false, 'structure': true, 'action': 'addInLastLine',
//     'values': [
//         ['FORMATO DE ENTRADA', 'FORMATO DE SAÍDA', 'FORMATO DE SAÍDA (raw)', 'VALOR', 'X',],
//         [`número → 1`, 'número', 'número                                                         ', 1, 'X',],
//         [`número → 1234567890`, 'número', 'número                                                ', 1234567890, 'X',],
//         [`número → 123456789012345`, 'número', 'número                                           ', 123456789012345, 'X',], // +14 DÍGITOS
//         [`texto → '1'`, 'número', 'texto                                                         ', `1`, 'X',],
//         [`texto → '01'`, 'número', 'texto                                                        ', `01`, '[LINHA_{{{LIN}}}] [COLUNA_{{{COL}}}]',],
//         [`texto → '=SOMA(1; 2)'`, 'número [fórmula]', 'texto                                     ', `=SOMA(1; 2)`, 'X',],
//         [`texto → '=HOJE()'`, 'data [fórmula]', 'texto                                           ', `=HOJE()`, 'X',],
//         [`texto → '12/12/2026'`, 'data', 'texto                                                  ', `12/12/2026`, 'X',],
//         [`número → 150.5`, 'número (decimal)', 'número (decimal)                                 ', 150.5, 'X',],
//         [`texto → '10,75'`, 'número (decimal)', 'texto                                           ', `10,75`, 'X',],
//         [`texto → '25%'`, 'número (procentagem)', 'texto                                         ', `25%`, 'X',],
//         [`nulo → null`, 'vazio (célula não alterada)', 'vazio (célula não alterada)              ', null, 'X',],
//         [`indefinido → undefined`, 'vazio (célula não alterada)', 'vazio (célula não alterada)   ', undefined, 'X',],
//         [`boolean → true`, 'boolean <TRUE>', 'boolean                                            ', true, 'X',],
//         [`texto → 'false'`, 'boolean <FALSE>', 'texto                                            ', `false`, 'X',],
//         [`texto → 'TRUE'`, 'boolean <TRUE>', 'texto                                              ', `TRUE`, 'X',],
//         [`vazio → ''`, 'vazio (célula limpa)', 'vazio (célula limpa)                             ', ``, 'X',],
//         [`texto → 'null'`, 'texto', 'texto                                                       ', `null`,], // deixei uma coluna a menos
//         [`texto → 'undefined'`, 'texto', 'texto                                                  ', `undefined`, 'X',],
//     ],
// };

// //  ################# [deleteLine]
// infGoogleSheets = {
//     token, id, tab, 'action': 'deleteLine', // 'tab': 913823832, // PASSANDO O ID DA ABA SÓ É FEITA UMA REQUISIÇÃO PELO NOME SÃO DUAS
//     'lineStart': 5, 'lineEnd': 5,
//     // 'lineStart': 2, 'qtdLines': 2,
// };

// //  ################# [lastLin]
// infGoogleSheets = { token, id, tab, 'action': 'lastLin', 'range': 'A:A', };

// //  ################# [copy]
// infGoogleSheets = {
//     token, id, tab, 'action': 'copy', 'range': ['A:A', 'G:H5',], 'raw': true, 'fill': false,
//     'destinations': [
//         {
//             'id': `${id}`, 'tab': `${tab}`, 'raw': false, 'range': 'J', // (A → J | G → K | H → L)
//         },
//         // {
//         //     'id': `${id}`, 'tab': `${tab}`, 'raw': true, 'range': ['N:N', 'P:Q',], // A → N | G:H → P:Q
//         // },
//         // {
//         //     'id': `${id}`, 'tab': `${tab}`, 'raw': false, 'range': 'S', // S PARA DIREITA
//         //     'structure': ['_A1 [LINHA_{{{LIN}}}]', '{{{COL_A}}}', '{{{COL_G}}}', 'LARANJA', '{{{COL_7:8}}}',],
//         // },
//         // {
//         //     'id': `${id}`, 'tab': `${tab}`, 'raw': true, 'range': ['AA2:AA', 'AC3:AC', 'AE4:AI',], // A → AA | G → AE | H → AG
//         //     'structure': [
//         //         ['{{{COL_A}}}',], ['LARANJA',], ['{{{COL_7}}}', 'BANANA', '{{{COL_H}}}', null, '[LINHA_{{{LIN}}}]',],
//         //     ],
//         // },
//     ],
// };

// //  ################# [search]
// infGoogleSheets = {
//     token, 'id': `${id}`, 'tab': `${tab}`, 'raw': false, 'action': 'search', 'range': ['B:B', 'D:F', 'H:H',], // Captura APENAS as colunas: B, D:F, H
//     'searchs': [
//         {
//             'matchInAnyCritery': false,
//             'criterys': [
//                 // { 'col': 'B', 'critery': 'regex', 'noCaseSensitive': false, 'find': `B*`, },
//                 // { 'col': 'B', 'critery': 'equal', 'noCaseSensitive': false, 'find': `B2`, },

//                 // { 'col': 'C', 'critery': 'equal', 'noCaseSensitive': false, 'find': `MAYARA`, },
//                 { 'col': 'H', 'critery': 'regex', 'noCaseSensitive': false, 'find': `*MAGS COMERCIAL*`, },
//             ],
//             'actions': [
//                 {
//                     'action': 'get',
//                     'structure': ['{{{COL_H}}}', '{{{COL_1}}}', 'UVA [COLUNA_{{{COL}}}] [LINHA_{{{LIN}}}]', '{{{COL_E:G}}}', null, '{{{COL_4}}}',], // OPCIONAL (DO CONTRÁRIO USA OS RANGES CAPTURADOS)
//                 },

//                 // {
//                 //     'action': 'update', 'structure': true,
//                 //     // 'col': 'B', 'valuesArr': [ // EDITA AS COLUNAS: B, C
//                 //     //     '→ COL B [LINHA_{{{LIN}}}]', '→ COL C [COLUNA_{{{COL}}}]',
//                 //     // ],
//                 //     'col': ['A', 'B:B', 'C:D', '5', '6:6', '7:9',], 'valuesArr': [ // EDITA AS COLUNAS: A, B, C:D, E, F, G, H, J (EXCETO: I)
//                 //         ['→ COL A [LINHA_{{{LIN}}}]',], ['→ COL B [COLUNA_{{{COL}}}]',], ['→ COL C', '→ COL D',], ['→ COL 5',], ['→ COL 6',], ['→ COL 7', null, '→ COL I',],
//                 //     ],
//                 // },

//                 // {
//                 //     'id': `${id}`, 'tab': `${tab}`, 'raw': true, 'action': 'addInNewLine', // 'action': 'addInNewLine',
//                 //     // 'structure': ['LARANJA [LINHA_{{{LIN}}}]', '{{{COL_B}}}', '{{{COL_D}}}', 'BANANA', '{{{COL_E:G}}}', null, 'UVA', '{{{COL_4}}}',], // OPCIONAL (DO CONTRÁRIO USA OS RANGES CAPTURADOS)
//                 // },

//                 // { 'action': 'deleteLine', }, // SÓ REMOVE APÓS AS OUTRAS SUB-ACTIONS (mesmo que estejam depois da remoção da linha)
//             ],
//         },
//     ],
// };

// retGoogleSheets = await googleSheets(infGoogleSheets); console.log(JSON.stringify(retGoogleSheets, null, 2));


