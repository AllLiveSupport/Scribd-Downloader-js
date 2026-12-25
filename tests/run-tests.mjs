import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { generateArtifacts } from '../scripts/build.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const userscriptSource = fs.readFileSync(path.join(rootDir, 'scribd.user.js'), 'utf8');
const consoleSource = fs.readFileSync(path.join(rootDir, 'Scribd Downloader.txt'), 'utf8');
const bookmarkletSource = fs.readFileSync(path.join(rootDir, 'Scribd Downloader Bookmark.txt'), 'utf8');

function createMockDOM(options = {}) {
    const elementsById = new Map();
    const outerPages = [];
    const pageEls = new Map();
    const outerEls = new Map();
    const scripts = [];
    const metaTags = [];
    const links = [];
    const windowListeners = new Map();
    const storage = new Map(Object.entries(options.storage || {}));
    const alerts = [];
    const confirms = [];
    let printCalls = 0;
    let docTitle = options.title || 'Sample Document | Scribd';
    const currentUrl = options.url || 'https://fr.scribd.com/embeds/123456/content';

    class MockClassList {
        constructor(el) {
            this.el = el;
            this.set = new Set();
        }
        add(...cls) { cls.forEach(c => this.set.add(c)); }
        remove(...cls) { cls.forEach(c => this.set.delete(c)); }
        contains(c) { return this.set.has(c); }
    }

    class MockElement {
        constructor(tagName) {
            this.tagName = String(tagName || 'div').toUpperCase();
            this._id = '';
            this.className = '';
            this.classList = new MockClassList(this);
            this.attributes = new Map();
            this.children = [];
            this.parentNode = null;
            this._innerHTML = '';
            this._textContent = '';
            this._value = '';
            this.checked = true;
            this.disabled = false;
            this.style = { cssText: '', color: '', background: '', width: '', display: '' };
            this.offsetWidth = 800;
            this.offsetHeight = 1100;
            this.naturalWidth = 0;
            this.naturalHeight = 0;
            this.complete = true;
            this.src = '';
            this.href = '';
        }

        get value() { return this._value; }
        set value(v) { this._value = String(v); }

        get id() { return this._id; }
        set id(val) {
            if (this._id && elementsById.get(this._id) === this) {
                elementsById.delete(this._id);
            }
            this._id = val;
            if (val) elementsById.set(val, this);
        }

        get nextSibling() {
            if (!this.parentNode) return null;
            const idx = this.parentNode.children.indexOf(this);
            return idx >= 0 && idx + 1 < this.parentNode.children.length ? this.parentNode.children[idx + 1] : null;
        }

        setAttribute(k, v) {
            this.attributes.set(k, String(v));
            if (k === 'id') this.id = String(v);
            if (k === 'src') this.src = String(v);
            if (k === 'href') this.href = String(v);
            if (k === 'value') this.value = String(v);
        }
        getAttribute(k) { return this.attributes.has(k) ? this.attributes.get(k) : null; }

        get textContent() {
            if (this.children.length === 0) return this._textContent;
            return this._textContent + this.children.map(c => c.textContent).join('');
        }
        set textContent(v) { this._textContent = String(v); }

        get innerText() { return this.textContent; }
        set innerText(v) { this.textContent = v; }

        get innerHTML() { return this._innerHTML; }
        set innerHTML(html) {
            this._innerHTML = String(html);
            this.children = [];
            // Parse elements with id="..." or data-msg="..." inside panel template
            const tagRegex = /<(button|div|span|input|select|option|label|h3)\b([^>]*)>/gi;
            let match;
            while ((match = tagRegex.exec(this._innerHTML)) !== null) {
                const el = new MockElement(match[1]);
                const attrs = match[2];
                const idM = attrs.match(/\bid=["']([^"']+)["']/i);
                const msgM = attrs.match(/\bdata-msg=["']([^"']+)["']/i);
                const valM = attrs.match(/\bvalue=["']([^"']*)["']/i);
                const disM = /\bdisabled\b/i.test(attrs);
                const chkM = /\bchecked\b/i.test(attrs);
                if (idM) el.id = idM[1];
                if (msgM) el.setAttribute('data-msg', msgM[1]);
                if (valM) el.value = valM[1];
                el.disabled = disM;
                el.checked = chkM;
                this.children.push(el);
                el.parentNode = this;
            }
        }

        appendChild(child) {
            if (child.parentNode) child.remove();
            child.parentNode = this;
            this.children.push(child);
            if (child.id) elementsById.set(child.id, child);
            if (typeof child.onload === 'function') setTimeout(() => child.onload(), 0);
            return child;
        }

        insertBefore(child, ref) {
            if (child.parentNode) child.remove();
            child.parentNode = this;
            const idx = ref ? this.children.indexOf(ref) : -1;
            if (idx >= 0) this.children.splice(idx, 0, child);
            else this.children.push(child);
            if (child.id) elementsById.set(child.id, child);
            return child;
        }

        removeChild(child) {
            if (child && child.parentNode === this) {
                child.remove();
            }
            return child;
        }

        remove() {
            if (this.parentNode) {
                const idx = this.parentNode.children.indexOf(this);
                if (idx >= 0) this.parentNode.children.splice(idx, 1);
                this.parentNode = null;
            }
            if (this._id && elementsById.get(this._id) === this) {
                elementsById.delete(this._id);
            }
        }

        querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }

        querySelectorAll(sel) {
            const results = [];
            const parts = sel.split(',').map(s => s.trim());
            const walk = (node) => {
                for (const p of parts) {
                    if (matchesSelector(node, p)) {
                        if (!results.includes(node)) results.push(node);
                    }
                }
                for (const c of node.children) walk(c);
            };
            for (const c of this.children) walk(c);
            return results;
        }

        getBoundingClientRect() {
            if (!options.blobDimsByUrl) options.blobDimsByUrl = blobUrlDims;
    return { width: this.offsetWidth || 800, height: this.offsetHeight || 1100 };
        }
        scrollIntoView() {}
        click() { if (typeof this.onclick === 'function') this.onclick(); }
    }

    function matchesSelector(el, sel) {
        if (!el || !(el instanceof MockElement)) return false;
        if (sel.startsWith('#')) return el.id === sel.slice(1);
        if (sel === '[data-msg]') return el.attributes.has('data-msg');
        if (sel === '.outer_page') return el.className.split(/\s+/).includes('outer_page');
        if (sel === '.outer_page.sd-print-excluded') {
            return el.className.split(/\s+/).includes('outer_page') && el.classList.contains('sd-print-excluded');
        }
        if (sel === '.text_layer') return el.className.split(/\s+/).includes('text_layer');
        if (sel === 'img') return el.tagName === 'IMG';
        if (sel === 'img.absimg') return el.tagName === 'IMG' && el.className.split(/\s+/).includes('absimg');
        if (sel === '.image_layer img') return el.tagName === 'IMG' && el.parentNode?.className?.includes('image_layer');
        if (sel === 'span[class*="ff"]') return el.tagName === 'SPAN' && el.className.includes('ff');
        if (sel === '[style*="background-image"]') return (el.getAttribute('style') || '').includes('background-image');
        if (sel === 'svg, canvas, [style*="background-image"]' || sel === 'svg') return el.tagName === 'SVG';
        if (sel === 'script') return el.tagName === 'SCRIPT';
        return false;
    }

    const head = new MockElement('head');
    const body = new MockElement('body');

    for (const sText of (options.scripts || [])) {
        const s = new MockElement('script');
        s.textContent = sText;
        scripts.push(s);
        body.appendChild(s);
    }

    for (const m of (options.metas || [])) {
        const meta = new MockElement('meta');
        if (m.property) meta.setAttribute('property', m.property);
        if (m.name) meta.setAttribute('name', m.name);
        meta.content = m.content;
        metaTags.push(meta);
        head.appendChild(meta);
    }

    for (const l of (options.links || [])) {
        const a = new MockElement('a');
        a.href = l.href;
        if (l.attr) Object.entries(l.attr).forEach(([k, v]) => a.setAttribute(k, v));
        links.push(a);
        body.appendChild(a);
    }

    for (const p of (options.pages || [])) {
        const outer = new MockElement('div');
        outer.id = `outer_page_${p.num}`;
        outer.className = 'outer_page' + (p.blurred ? ' blurred_page' : '');
        if (p.blurred) outer.classList.add('blurred_page');

        const page = new MockElement('div');
        page.id = `page${p.num}`;
        page.offsetWidth = p.width || 800;
        page.offsetHeight = p.height || 1100;

        if (p.imgSrc) {
            const img = new MockElement('img');
            img.className = 'absimg';
            img.src = p.imgSrc;
            img.setAttribute('orig', p.imgSrc);
            img.setAttribute('style', `width:${p.imgWidth || p.width || 800}px;height:${p.imgHeight || p.height || 1100}px;`);
            img.naturalWidth = p.imgWidth || p.width || 800;
            img.naturalHeight = p.imgHeight || p.height || 1100;
            img.complete = true;
            page.appendChild(img);
        }

        if (p.text) {
            const tl = new MockElement('div');
            tl.className = 'text_layer';
            tl.style.color = p.textColor || '#111111';
            const sp = new MockElement('span');
            sp.className = 'ff1';
            sp.textContent = p.text;
            tl.appendChild(sp);
            page.appendChild(tl);
        }

        outer.appendChild(page);
        outerPages.push(outer);
        outerEls.set(p.num, outer);
        pageEls.set(p.num, page);
        body.appendChild(outer);
    }

    const pdfCalls = [];
    class MockJsPDF {
        constructor(opts) {
            this.opts = opts;
            this.pages = [{ ...opts }];
            pdfCalls.push({ type: 'init', opts });
        }
        addPage(format, orientation) {
            this.pages.push({ format, orientation });
            pdfCalls.push({ type: 'addPage', format, orientation });
        }
        addImage(data, fmt, x, y, w, h) {
            pdfCalls.push({ type: 'addImage', fmt, w, h, dataPrefix: String(data).slice(0, 22) });
        }
        save(filename) {
            pdfCalls.push({ type: 'save', filename });
        }
    }

    const html2canvasCalls = [];
    async function mockHtml2Canvas(el, opts) {
        if (typeof opts?.onclone === 'function') {
            opts.onclone({ getElementById: () => el });
        }
        html2canvasCalls.push({ id: el.id, scale: opts.scale });
        if (!options.blobDimsByUrl) options.blobDimsByUrl = blobUrlDims;
    return {
            width: 1600,
            height: 2200,
            toBlob(cb) {
                cb(new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' }));
            },
            toDataURL() {
                return 'data:image/jpeg;base64,/9j/4AAQ';
            }
        };
    }

    class MockImage {
        constructor() { this.naturalWidth = 0; this.naturalHeight = 0; }
        set src(v) {
            this._src = v;
            const dims = options.blobDimsByUrl?.get(v) || [options.imgNaturalWidth || 1000, options.imgNaturalHeight || 1400];
            setTimeout(() => {
                this.naturalWidth = dims[0];
                this.naturalHeight = dims[1];
                if (typeof this.onload === 'function') this.onload();
            }, 0);
        }
        get src() { return this._src; }
    }

    class MockFileReader {
        readAsDataURL(blob) {
            setTimeout(() => {
                const mime = blob?.type || 'image/jpeg';
                this.result = `data:${mime};base64,ZmFrZQ==`;
                if (typeof this.onloadend === 'function') this.onloadend();
            }, 0);
        }
    }

    const document = {
        head,
        body,
        fonts: { ready: Promise.resolve() },
        pictureInPictureElement: null,
        pictureInPictureEnabled: false,
        get title() { return docTitle; },
        set title(v) { docTitle = String(v); },
        createElement(tag) {
            if (tag.toLowerCase() === 'canvas') {
                if (!options.blobDimsByUrl) options.blobDimsByUrl = blobUrlDims;
    return {
                    width: 300,
                    height: 100,
                    getContext: () => ({ fillStyle: '', font: '', fillRect() {}, fillText() {}, drawImage() {} }),
                    toBlob: (cb) => cb(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' })),
                    toDataURL: () => 'data:image/jpeg;base64,AAAA',
                    captureStream: null
                };
            }
            return new MockElement(tag);
        },
        getElementById(id) {
            if (elementsById.has(id)) return elementsById.get(id);
            const mPage = id.match(/^page(\d+)$/);
            if (mPage) return pageEls.get(Number(mPage[1])) || null;
            const mOuter = id.match(/^outer_page_(\d+)$/);
            if (mOuter) return outerEls.get(Number(mOuter[1])) || null;
            return null;
        },
        querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
        querySelectorAll(sel) {
            if (sel.includes('meta[')) {
                return metaTags.filter(m =>
                    (sel.includes('og:title') && m.getAttribute('property') === 'og:title') ||
                    (sel.includes('name="title"') && m.getAttribute('name') === 'title')
                );
            }
            if (sel.includes('a[data-e2e')) return links;
            if (sel === 'script') return scripts;
            if (sel === '.outer_page') return outerPages;
            if (sel === '.outer_page.sd-print-excluded') return outerPages.filter(o => o.classList.contains('sd-print-excluded'));
            if (sel === '.document_scroller') return [];
            if (sel === 'div[data-e2e="total-pages"]') return options.totalPagesEl ? [options.totalPagesEl] : [];
            const pageMatch = sel.match(/^div#page(\d+)$/);
            if (pageMatch) {
                const el = pageEls.get(Number(pageMatch[1]));
                return el ? [el] : [];
            }
            const outerMatch = sel.match(/^div#outer_page_(\d+)$/);
            if (outerMatch) {
                const el = outerEls.get(Number(outerMatch[1]));
                return el ? [el] : [];
            }
            return body.querySelectorAll(sel);
        },
        dispatchEvent() {}
    };

    const parsedUrl = new URL(currentUrl);
    const window = {
        location: {
            href: currentUrl,
            pathname: parsedUrl.pathname,
            origin: parsedUrl.origin
        },
        navigator: { language: options.browserLang || 'en-US' },
        jspdf: options.noGlobalJsPdf ? undefined : { jsPDF: MockJsPDF },
        html2canvas: options.noGlobalHtml2Canvas ? undefined : mockHtml2Canvas,
        getComputedStyle(el) {
            if (!options.blobDimsByUrl) options.blobDimsByUrl = blobUrlDims;
    return {
                display: 'block',
                visibility: 'visible',
                opacity: '1',
                color: el.style?.color || '#111111'
            };
        },
        scrollBy() {},
        scrollTo() {},
        dispatchEvent() {},
        addEventListener(type, fn) {
            if (!windowListeners.has(type)) windowListeners.set(type, []);
            windowListeners.get(type).push(fn);
        },
        triggerEvent(type) {
            const list = windowListeners.get(type) || [];
            windowListeners.set(type, []);
            list.forEach(fn => fn());
        },
        print() { printCalls++; }
    };

    const gmRequests = [];
    const blobUrlDims = new Map();
    let blobSeq = 0;
    const context = {
        window,
        unsafeWindow: window,
        document,
        navigator: window.navigator,
        URL: class extends URL {
            static createObjectURL(blob) {
                const u = `blob:mock-${++blobSeq}`;
                if (blob && blob._mockDims) blobUrlDims.set(u, blob._mockDims);
                return u;
            }
            static revokeObjectURL() {}
        },
        Event: class { constructor(type) { this.type = type; } },
        Image: MockImage,
        FileReader: MockFileReader,
        Blob,
        localStorage: {
            getItem: (k) => (storage.has(k) ? storage.get(k) : null),
            setItem: (k, v) => storage.set(k, String(v))
        },
        alert: (msg) => alerts.push(msg),
        confirm: (msg) => { confirms.push(msg); return Boolean(options.confirmResult); },
        fetch: options.fetchFn || (async () => ({
            ok: true,
            status: 200,
            blob: async () => new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' })
        })),
        GM_xmlhttpRequest: options.disableGM ? undefined : (opts) => {
            gmRequests.push(opts.url);
            setTimeout(() => {
                const blob = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' });
                if (options.gmDimsByUrl && options.gmDimsByUrl[opts.url]) {
                    blob._mockDims = options.gmDimsByUrl[opts.url];
                }
                opts.onload({
                    status: 200,
                    response: blob
                });
            }, 0);
        },
        setTimeout,
        clearTimeout,
        setInterval,
        clearInterval,
        console
    };

    if (!options.blobDimsByUrl) options.blobDimsByUrl = blobUrlDims;
    return {
        context,
        document,
        window,
        alerts,
        confirms,
        pdfCalls,
        html2canvasCalls,
        gmRequests,
        storage,
        getPrintCalls: () => printCalls,
        pageEls,
        outerEls
    };
}

async function waitFor(predicate, timeoutMs = 4000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        if (predicate()) return;
        await new Promise(r => setTimeout(r, 15));
    }
    throw new Error('Timed out waiting for condition');
}

test('build artifacts are synchronized and syntactically valid', () => {
    const { consoleScript, bookmarklet } = generateArtifacts(userscriptSource);
    assert.equal(consoleScript, consoleSource);
    assert.equal(bookmarklet, bookmarkletSource);
    assert.ok(!bookmarklet.includes('\n'), 'Bookmarklet must be single-line');
    assert.ok(!bookmarklet.includes('%25'), 'Bookmarklet must not percent-encode CSS/JS %');
    assert.doesNotThrow(() => new Function(consoleSource.replace(/^javascript:/, '')));
    assert.doesNotThrow(() => new Function(bookmarkletSource.replace(/^javascript:/, '')));
});

test('all languages have complete translations and properly formatted placeholders', async () => {
    const env = createMockDOM({
        browserLang: 'tr-TR',
        pages: [{ num: 1, imgSrc: 'https://html.scribdassets.com/pages/1-abc.jpg', width: 800, height: 1100 }]
    });
    vm.runInNewContext(userscriptSource, env.context);
    env.document.getElementById('sd-launcher-btn').click();

    const langSelect = env.document.getElementById('sd-language');
    const goBtn = env.document.getElementById('sd-go');
    const statusEl = env.document.getElementById('sd-status');

    for (const lang of ['en', 'tr', 'fr', 'zh']) {
        langSelect.value = lang;
        langSelect.onchange();
        assert.ok(goBtn.textContent.length > 0);
        assert.ok(!goBtn.textContent.includes('{'), `Unresolved placeholder in ${lang}`);
        assert.ok(!statusEl.textContent.includes('{'), `Unresolved placeholder in ${lang}`);
    }
    assert.equal(env.storage.get('sd-language'), 'zh');
});

test('getBookInfo avoids "copy" bug, supports Unicode, and getTotalPages parses "1 / 42"', () => {
    const env = createMockDOM({
        url: 'https://tr.scribd.com/embeds/987654/content',
        title: 'Scribd',
        scripts: ['{"title":"copy","page_count":5}'],
        links: [{ href: 'https://tr.scribd.com/document/987654/T%C3%BCrk%C3%A7e-Kitap-%C3%96rne%C4%9Fi/copy' }],
        pages: [
            { num: 1, imgSrc: 'https://html.scribdassets.com/pages/1-a.jpg', width: 1200, height: 900 },
            { num: 2, imgSrc: 'https://html.scribdassets.com/pages/2-b.jpg', width: 800, height: 1100 }
        ]
    });
    vm.runInNewContext(userscriptSource, env.context);
    env.document.getElementById('sd-launcher-btn').click();

    const docName = env.document.getElementById('sd-doc-name').textContent;
    assert.equal(docName, 'Türkçe_Kitap_Örneği');
    assert.notEqual(docName, 'copy');
    assert.equal(env.document.getElementById('sd-end').value, '2');

    // Also verify "1 / 42" total-pages parsing when no .outer_page divs exist yet
    const envSlash = createMockDOM({
        url: 'https://www.scribd.com/document/111/Test-Slash',
        totalPagesEl: { textContent: '1 / 42' },
        pages: []
    });
    vm.runInNewContext(userscriptSource, envSlash.context);
    envSlash.document.getElementById('sd-launcher-btn').click();
    assert.equal(envSlash.document.getElementById('sd-end').value, '42');
});

test('detectDocumentType does not misclassify DOCX with small inline figure as scanned book', () => {
    const env = createMockDOM({
        pages: [
            {
                num: 1,
                width: 800,
                height: 1100,
                imgSrc: 'https://html.scribdassets.com/images/1-logo.png',
                imgWidth: 120,
                imgHeight: 60,
                text: 'Quarterly Financial Report Table 1'
            }
        ]
    });
    vm.runInNewContext(userscriptSource, env.context);
    env.document.getElementById('sd-launcher-btn').click();

    const badge = env.document.getElementById('sd-doc-badge').textContent;
    assert.ok(badge.includes('DOCX'), `Expected DOCX badge, got: ${badge}`);
    assert.equal(env.document.getElementById('sd-docx-tip').style.display, 'block');
});

test('AUTO PDF fast-path downloads scanned book via GM_xmlhttpRequest without html2canvas and resets startInput cleanly', async () => {
    const env = createMockDOM({
        url: 'https://www.scribd.com/embeds/555/content',
        metas: [{ property: 'og:title', content: 'Matematik_Kitabı.pdf' }],
        gmDimsByUrl: {
            'https://html.scribdassets.com/pages/1-cover.jpg': [1200, 800],
            'https://html.scribdassets.com/pages/2-body.jpg': [800, 1200]
        },
        pages: [
            { num: 1, imgSrc: 'http://html.scribd.com/pages/1-cover.jpg', width: 1200, height: 800, imgWidth: 1200, imgHeight: 800 },
            { num: 2, imgSrc: 'https://html.scribdassets.com/pages/2-body.jpg', width: 800, height: 1200, imgWidth: 800, imgHeight: 1200 }
        ]
    });
    vm.runInNewContext(userscriptSource, env.context);
    env.document.getElementById('sd-launcher-btn').click();
    env.document.getElementById('sd-go').click();

    await waitFor(() => env.pdfCalls.some(c => c.type === 'save'));

    assert.equal(env.html2canvasCalls.length, 0, 'Scanned book should not invoke html2canvas');
    assert.equal(env.gmRequests.length, 2);
    assert.ok(env.gmRequests[0].startsWith('https://html.scribdassets.com/pages/1-cover.jpg'));

    const initCall = env.pdfCalls.find(c => c.type === 'init');
    assert.equal(initCall.opts.orientation, 'landscape');
    const addPageCall = env.pdfCalls.find(c => c.type === 'addPage');
    assert.equal(addPageCall.orientation, 'portrait');
    const saveCall = env.pdfCalls.find(c => c.type === 'save');
    assert.equal(saveCall.filename, 'Matematik_Kitabı.pdf');
    assert.equal(env.document.getElementById('sd-start').value, '1', 'Start page must not remain stuck at End+1');
});

test('AUTO PDF captures mixed/text-only pages with html2canvas fallback without skipping', async () => {
    const env = createMockDOM({
        metas: [{ property: 'og:title', content: 'Mixed_Doc' }],
        pages: [
            { num: 1, text: 'Chapter 1 Pure Text Page', width: 800, height: 1100 },
            { num: 2, imgSrc: 'https://html.scribdassets.com/pages/2-scan.jpg', width: 800, height: 1100 }
        ]
    });
    vm.runInNewContext(userscriptSource, env.context);
    env.document.getElementById('sd-launcher-btn').click();
    env.document.getElementById('sd-go').click();

    await waitFor(() => env.pdfCalls.some(c => c.type === 'save'));

    assert.equal(env.html2canvasCalls.length, 1, 'Only the text page should use html2canvas');
    const addImages = env.pdfCalls.filter(c => c.type === 'addImage');
    assert.equal(addImages.length, 2, 'Both text and image pages must be in the final PDF');
});

test('failure retry preserves previously captured pages and bookmarklet executes cleanly', async () => {
    const env = createMockDOM({
        disableGM: true,
        metas: [{ property: 'og:title', content: 'Retry_Test' }],
        pages: [
            { num: 1, imgSrc: 'https://html.scribdassets.com/pages/1-ok.jpg', width: 800, height: 1100 }
        ]
    });
    // Set end page to 2 where page 2 does not exist initially
    vm.runInNewContext(bookmarkletSource.replace(/^javascript:/, ''), env.context);

    const endInput = env.document.getElementById('sd-end');
    endInput.value = '2';

    // Temporarily speed up pageTimeout by checking failure transition when fetch fails on page 2
    let callCount = 0;
    env.context.fetch = async () => {
        callCount++;
        if (callCount === 2) throw new Error('CORS blocked');
        return {
            ok: true,
            status: 200,
            blob: async () => new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' })
        };
    };

    // Add page 2 so resolvePage returns quickly and fetch throws on page 2
    const p2Outer = env.document.createElement('div');
    p2Outer.id = 'outer_page_2';
    p2Outer.className = 'outer_page';
    const p2 = env.document.createElement('div');
    p2.id = 'page2';
    const img2 = env.document.createElement('img');
    img2.className = 'absimg';
    img2.src = 'https://html.scribdassets.com/pages/2-fail.jpg';
    img2.naturalWidth = 800;
    img2.naturalHeight = 1100;
    p2.appendChild(img2);
    p2Outer.appendChild(p2);
    env.document.body.appendChild(p2Outer);
    env.outerEls.set(2, p2Outer);
    env.pageEls.set(2, p2);

    const goBtn = env.document.getElementById('sd-go');
    goBtn.click();

    await waitFor(() => env.document.getElementById('sd-status').textContent.includes('CORS'));
    assert.equal(goBtn.textContent, 'RESUME');
    assert.equal(env.document.getElementById('sd-start').value, '2');

    // Switch language while paused & retry page 2
    const langSelect = env.document.getElementById('sd-language');
    langSelect.value = 'tr';
    langSelect.onchange();
    assert.equal(goBtn.textContent, 'DEVAM ET');

    goBtn.click();
    await waitFor(() => env.pdfCalls.some(c => c.type === 'save'));

    const addImages = env.pdfCalls.filter(c => c.type === 'addImage');
    assert.equal(addImages.length, 2, 'Page 1 captured before error must be preserved on resume');
});

test('vector print mode excludes out-of-range pages, sets clean title, and restores UI afterprint', async () => {
    const env = createMockDOM({
        metas: [{ property: 'og:title', content: 'Docx_Report' }],
        pages: [
            { num: 1, text: 'Page 1', width: 800, height: 1100 },
            { num: 2, text: 'Page 2', width: 800, height: 1100 },
            { num: 3, text: 'Page 3', width: 800, height: 1100 }
        ]
    });
    vm.runInNewContext(userscriptSource, env.context);
    env.document.getElementById('sd-launcher-btn').click();

    env.document.getElementById('sd-mode-print').click();
    env.document.getElementById('sd-start').value = '2';
    env.document.getElementById('sd-end').value = '2';
    env.document.getElementById('sd-go').click();

    await waitFor(() => env.getPrintCalls() === 1);

    assert.equal(env.document.title, 'Docx_Report');
    assert.equal(env.document.getElementById('sd-panel-v3'), null, 'Panel should be detached during print');
    assert.ok(env.outerEls.get(1).classList.contains('sd-print-excluded'));
    assert.ok(!env.outerEls.get(2).classList.contains('sd-print-excluded'));
    assert.ok(env.outerEls.get(3).classList.contains('sd-print-excluded'));

    env.window.triggerEvent('afterprint');
    assert.ok(env.document.getElementById('sd-panel-v3') !== null, 'Panel must be restored afterprint');
    assert.ok(!env.outerEls.get(1).classList.contains('sd-print-excluded'), 'Print exclusion classes must be cleaned up');
});

test('console script auto-opens panel, validates page range, and downloads individual images', async () => {
    const env = createMockDOM({
        metas: [{ property: 'og:title', content: 'Image_Pack' }],
        pages: [
            { num: 1, imgSrc: 'https://html.scribdassets.com/pages/1-photo.png', width: 800, height: 1100 }
        ]
    });
    vm.runInNewContext(consoleSource.replace(/^javascript:/, ''), env.context);

    const panel = env.document.getElementById('sd-panel-v3');
    assert.ok(panel !== null, 'Console script should auto-open the panel');

    // Invalid range check
    env.document.getElementById('sd-start').value = '5';
    env.document.getElementById('sd-end').value = '1';
    env.document.getElementById('sd-go').click();
    assert.equal(env.alerts.length, 1);

    // Valid individual images mode
    env.document.getElementById('sd-start').value = '1';
    env.document.getElementById('sd-end').value = '1';
    env.document.getElementById('sd-mode-images').click();
    env.document.getElementById('sd-go').click();

    await waitFor(() => env.alerts.length === 2);
    await waitFor(() => env.document.body.children.every(c => c.tagName !== 'A'), 2000);
    assert.equal(env.gmRequests.length, 1);
    assert.ok(env.alerts[1].includes('downloaded') || env.alerts[1].includes('indirildi'));
});
