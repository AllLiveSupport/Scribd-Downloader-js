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

function makeJpegBytes(width, height) {
    // Minimal valid SOI + SOF0 marker containing exact big-endian height and width
    return new Uint8Array([
        0xFF, 0xD8,
        0xFF, 0xC0,
        0x00, 0x11, 0x08,
        (height >> 8) & 0xFF, height & 0xFF,
        (width >> 8) & 0xFF, width & 0xFF,
        0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
        0xFF, 0xD9
    ]);
}

function makePngBytes(width, height) {
    return new Uint8Array([
        0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
        0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
        (width >>> 24) & 0xFF, (width >>> 16) & 0xFF, (width >>> 8) & 0xFF, width & 0xFF,
        (height >>> 24) & 0xFF, (height >>> 16) & 0xFF, (height >>> 8) & 0xFF, height & 0xFF,
        0x08, 0x02, 0x00, 0x00, 0x00
    ]);
}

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
    const downloadedFiles = [];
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
            this.download = '';
            this.contentDocument = null;
            this.contentWindow = null;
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

        get isConnected() {
            let cur = this;
            while (cur) {
                if (cur === body || cur === head) return true;
                cur = cur.parentNode;
            }
            return false;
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
            if (child.tagName === 'IFRAME' && options.onEmbedIframe) {
                setTimeout(() => options.onEmbedIframe(child), 0);
            } else if (typeof child.onload === 'function') {
                setTimeout(() => child.onload(), 0);
            }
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
            return { width: this.offsetWidth || 800, height: this.offsetHeight || 1100 };
        }
        scrollIntoView() {}
        click() {
            if (this.tagName === 'A' && this.download) {
                downloadedFiles.push({ filename: this.download, href: this.href });
            }
            if (typeof this.onclick === 'function') this.onclick();
        }
    }

    function matchesSelector(el, sel) {
        if (!el || !(el instanceof MockElement)) return false;
        if (sel.startsWith('#')) return el.id === sel.slice(1);
        if (sel === '[data-msg]') return el.attributes.has('data-msg');
        if (sel === '.outer_page') return el.className.split(/\s+/).includes('outer_page');
        if (sel === '.outer_page.blurred_page') {
            return el.className.split(/\s+/).includes('outer_page') && el.classList.contains('blurred_page');
        }
        if (sel === '.outer_page.sd-print-excluded') {
            return el.className.split(/\s+/).includes('outer_page') && el.classList.contains('sd-print-excluded');
        }
        if (sel === '.promo_div' || sel === '.page_missing') {
            return el.className.split(/\s+/).includes(sel.slice(1));
        }
        if (sel === '.text_layer') return el.className.split(/\s+/).includes('text_layer');
        if (sel === 'img') return el.tagName === 'IMG';
        if (sel === 'img.absimg') return el.tagName === 'IMG' && el.className.split(/\s+/).includes('absimg');
        if (sel === '.image_layer img') return el.tagName === 'IMG' && el.parentNode?.className?.includes('image_layer');
        if (sel === 'span[class*="ff"]') return el.tagName === 'SPAN' && el.className.includes('ff');
        if (sel === '[style*="background-image"]') return (el.getAttribute('style') || '').includes('background-image');
        if (sel === 'svg, canvas, [style*="background-image"]' || sel === 'svg') return el.tagName === 'SVG';
        if (sel === 'div[id^="page"]') return Array.from(pageEls.values());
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
            pdfCalls.push({
                type: 'addImage',
                fmt,
                w,
                h,
                isUint8: ArrayBuffer.isView(data),
                byteLen: data?.length || 0
            });
        }
        output(kind) {
            pdfCalls.push({ type: 'output', kind });
            return new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46])], { type: 'application/pdf' });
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
        return {
            width: 1600,
            height: 2200,
            toBlob(cb) {
                cb(new Blob([makeJpegBytes(1600, 2200)], { type: 'image/jpeg' }));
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
            const dims = blobUrlDims.get(v) || [options.imgNaturalWidth || 1000, options.imgNaturalHeight || 1400];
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
        documentElement: body,
        fonts: { ready: Promise.resolve() },
        pictureInPictureElement: null,
        pictureInPictureEnabled: false,
        get title() { return docTitle; },
        set title(v) { docTitle = String(v); },
        createElement(tag) {
            if (tag.toLowerCase() === 'canvas') {
                return {
                    width: 300,
                    height: 100,
                    getContext: () => ({ fillStyle: '', font: '', fillRect() {}, fillText() {}, drawImage() {} }),
                    toBlob: (cb) => cb(new Blob([makeJpegBytes(300, 100)], { type: 'image/jpeg' })),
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
            if (sel === '.outer_page.blurred_page, .promo_div, .page_missing') {
                return outerPages.filter(o => o.classList.contains('blurred_page'));
            }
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
            blob: async () => new Blob([makeJpegBytes(800, 1100)], { type: 'image/jpeg' })
        })),
        GM_xmlhttpRequest: options.disableGM ? undefined : (opts) => {
            gmRequests.push({ url: opts.url, responseType: opts.responseType });
            const delay = options.gmDelayByUrl ? options.gmDelayByUrl(opts.url) : 0;
            if (opts.responseType === 'text') {
                const txt = options.gmTextByUrl ? options.gmTextByUrl(opts.url) : '';
                setTimeout(() => {
                    opts.onload({
                        status: txt ? 200 : 404,
                        responseText: txt
                    });
                }, delay);
                return;
            }
            const bytes = options.gmBytesByUrl ? options.gmBytesByUrl(opts.url) : makeJpegBytes(800, 1100);
            const mime = bytes[0] === 0x89 ? 'image/png' : 'image/jpeg';
            setTimeout(() => {
                const blob = new Blob([bytes], { type: mime });
                if (options.gmDimsByUrl && options.gmDimsByUrl[opts.url]) {
                    blob._mockDims = options.gmDimsByUrl[opts.url];
                }
                opts.onload({
                    status: 200,
                    response: blob
                });
            }, delay);
        },
        setTimeout: (fn, ms, ...args) => {
            const id = setTimeout(fn, ms, ...args);
            if (ms >= 5000 && typeof id.unref === 'function') id.unref();
            return id;
        },
        clearTimeout,
        setInterval,
        clearInterval,
        console
    };

    return {
        context,
        document,
        window,
        alerts,
        confirms,
        downloadedFiles,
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

test('getBookInfo avoids "copy" bug, supports Unicode, and getTotalPages prioritizes real total over preview pages', () => {
    const env = createMockDOM({
        url: 'https://tr.scribd.com/document/987654/T%C3%BCrk%C3%A7e-Kitap-%C3%96rne%C4%9Fi/copy',
        title: 'Scribd',
        scripts: ['{"title":"copy","page_count":165}'],
        totalPagesEl: { textContent: '1 / 165' },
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
    assert.equal(env.document.getElementById('sd-end').value, '165', 'Must read 165 instead of 2 preview divs');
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

test('parallel AUTO PDF parses binary JPEG/PNG dimensions, preserves order out-of-order, downloads without blocking alert, and turns button green', async () => {
    const env = createMockDOM({
        url: 'https://www.scribd.com/embeds/555/content',
        metas: [{ property: 'og:title', content: 'Amerika_Askeri_Muze_Rehberi.pdf' }],
        // Page 1 is slowest (45ms) landscape JPEG, Page 2 is fast (5ms) portrait PNG, Page 3 is fast (5ms) JPEG
        gmDelayByUrl: (url) => (url.includes('1-cover') ? 45 : 5),
        gmBytesByUrl: (url) => {
            if (url.includes('1-cover')) return makeJpegBytes(1400, 900);
            if (url.includes('2-png')) return makePngBytes(820, 1200);
            return makeJpegBytes(800, 1100);
        },
        pages: [
            { num: 1, imgSrc: 'http://html.scribd.com/pages/1-cover.jpg', width: 1400, height: 900 },
            { num: 2, imgSrc: 'https://html.scribdassets.com/pages/2-png.png', width: 820, height: 1200 },
            { num: 3, imgSrc: 'https://html.scribdassets.com/pages/3-body.jpg', width: 800, height: 1100 }
        ]
    });
    vm.runInNewContext(userscriptSource, env.context);
    env.document.getElementById('sd-launcher-btn').click();
    env.document.getElementById('sd-go').click();

    await waitFor(() => env.downloadedFiles.length === 1);

    assert.equal(env.alerts.length, 0, 'Must NOT show blocking alert() after PDF download');
    assert.equal(env.confirms.length, 0, 'Must NOT show blocking confirm()');
    assert.equal(env.html2canvasCalls.length, 0, 'Scanned book must bypass html2canvas');
    assert.equal(env.gmRequests.length, 3);

    const goBtn = env.document.getElementById('sd-go');
    assert.equal(goBtn.textContent, 'COMPLETED');
    assert.equal(goBtn.style.background, '#27ae60');
    assert.equal(env.downloadedFiles[0].filename, 'Amerika_Askeri_Muze_Rehberi.pdf');
    assert.equal(env.document.getElementById('sd-start').value, '1');

    const initCall = env.pdfCalls.find(c => c.type === 'init');
    assert.deepEqual(Array.from(initCall.opts.format), [1400, 900]);
    assert.equal(initCall.opts.orientation, 'landscape');

    const addPages = env.pdfCalls.filter(c => c.type === 'addPage');
    assert.deepEqual(Array.from(addPages[0].format), [820, 1200]);
    assert.equal(addPages[0].orientation, 'portrait');
    assert.deepEqual(Array.from(addPages[1].format), [800, 1100]);

    const addImgs = env.pdfCalls.filter(c => c.type === 'addImage');
    assert.equal(addImgs.length, 3);
    assert.equal(addImgs[0].fmt, 'JPEG');
    assert.equal(addImgs[1].fmt, 'PNG');
    assert.ok(addImgs.every(a => a.isUint8), 'Must pass raw Uint8Array directly to jsPDF');
});

test('zero-iframe manifest + JSONP pipeline downloads from /document/ URL without reloading or spawning iframes', async () => {
    const embedHtml = `
        <html><body>
        <div id="outer_page_1"><div id="page1"><div class="image_layer"><img class="absimg" orig="https://html.scribdassets.com/pages/1-inline.jpg" style="width:900px;height:1200px;"></div></div></div>
        <script>
            var pageParams = {"origHeight":1300,"origWidth":920,"pageNum":2};
            pageParams.containerElem = document.getElementById("outer_page_2");
            pageParams.contentUrl = "https://html2.scribdassets.com/doc777/pages/2-deadbeef.jsonp";
            docManager.addPage(pageParams);
        </script>
        </body></html>
    `;

    const mainDom = createMockDOM({
        url: 'https://www.scribd.com/document/777/Test-Book',
        metas: [{ property: 'og:title', content: 'Test_Book' }],
        totalPagesEl: { textContent: '1 / 2' },
        pages: [
            { num: 1, blurred: true, imgSrc: 'https://html.scribdassets.com/pages/1-blur.jpg', width: 900, height: 1200 }
        ],
        fetchFn: async (url) => {
            if (String(url).includes('/embeds/777/content')) {
                return { ok: true, status: 200, text: async () => embedHtml };
            }
            throw new Error('Unexpected fetch: ' + url);
        },
        gmTextByUrl: (url) => {
            if (String(url).includes('2-deadbeef.jsonp')) {
                return 'window.page2_callback(["<div class=\\"image_layer\\"><img class=\\"absimg\\" orig=\\"https://html2.scribdassets.com/doc777/images/2-clean.jpg\\" style=\\"width:920px;height:1300px;\\"></div>"]);';
            }
            return '';
        },
        gmBytesByUrl: (url) => {
            if (String(url).includes('1-inline')) return makeJpegBytes(900, 1200);
            return makeJpegBytes(920, 1300);
        }
    });

    vm.runInNewContext(userscriptSource, mainDom.context);
    mainDom.document.getElementById('sd-launcher-btn').click();
    mainDom.document.getElementById('sd-go').click();

    await waitFor(() => mainDom.downloadedFiles.length === 1);

    assert.equal(mainDom.confirms.length, 0, 'Should never prompt to reload page');
    assert.equal(mainDom.document.getElementById('sd-hidden-embed-frame'), null, 'Must NOT create heavy hidden iframe');
    assert.equal(mainDom.downloadedFiles[0].filename, 'Test_Book.pdf');
    assert.ok(mainDom.gmRequests.some(r => r.url.includes('1-inline.jpg')));
    assert.ok(mainDom.gmRequests.some(r => r.url.includes('2-deadbeef.jsonp') && r.responseType === 'text'));
    assert.ok(mainDom.gmRequests.some(r => r.url.includes('2-clean.jpg') && r.responseType === 'blob'));
});

test('singleton panel hides/restores instantly without resetting progress or spawning duplicate background runs', async () => {
    const env = createMockDOM({
        url: 'https://www.scribd.com/embeds/888/content',
        metas: [{ property: 'og:title', content: 'Singleton_Test' }],
        gmDelayByUrl: () => 40,
        pages: [
            { num: 1, imgSrc: 'https://html.scribdassets.com/pages/1-a.jpg', width: 800, height: 1100 },
            { num: 2, imgSrc: 'https://html.scribdassets.com/pages/2-b.jpg', width: 800, height: 1100 }
        ]
    });

    vm.runInNewContext(userscriptSource, env.context);
    const launcher = env.document.getElementById('sd-launcher-btn');
    launcher.click();
    const panel = env.document.getElementById('sd-panel-v3');
    env.document.getElementById('sd-go').click();

    // Hide via launcher button mid-run
    launcher.click();
    assert.equal(panel.style.display, 'none', 'Toggle must hide panel without removing it');
    assert.ok(panel.isConnected, 'Panel must remain connected in DOM');

    // Re-open via launcher button -> same panel instance, not reset to 0!
    launcher.click();
    assert.equal(panel.style.display, 'block');
    assert.equal(env.document.getElementById('sd-panel-v3'), panel, 'Must reuse exact singleton panel');

    await waitFor(() => env.downloadedFiles.length === 1);
    assert.equal(env.gmRequests.length, 2, 'Must not spawn duplicate background download');
    assert.equal(env.document.getElementById('sd-go').textContent, 'COMPLETED');
});

test('DOCX JSONP containing small inline logo does not drop text and flags Content Mode cleanly', async () => {
    const embedHtml = `
        <html><body><script>
            var pageParams = {"origHeight":1100,"origWidth":800,"pageNum":1};
            pageParams.contentUrl = "https://html2.scribdassets.com/doc999/pages/1-docx.jsonp";
            docManager.addPage(pageParams);
        </script></body></html>
    `;
    const env = createMockDOM({
        url: 'https://www.scribd.com/document/999/Word-Report',
        metas: [{ property: 'og:title', content: 'Word_Report' }],
        totalPagesEl: { textContent: '1 / 1' },
        pages: [],
        fetchFn: async () => ({ ok: true, status: 200, text: async () => embedHtml }),
        gmTextByUrl: () => 'window.page1_callback(["<div class=\\"text_layer\\"><span class=\\"ff1\\">Financial Table</span></div><div class=\\"image_layer\\"><img class=\\"absimg\\" orig=\\"https://html2.scribdassets.com/doc999/images/1-logo.png\\" style=\\"width:80px;height:40px;\\"></div>"]);'
    });

    vm.runInNewContext(userscriptSource, env.context);
    env.document.getElementById('sd-launcher-btn').click();
    env.document.getElementById('sd-go').click();

    await waitFor(() => env.document.getElementById('sd-go').textContent === 'RESUME');
    const st = env.document.getElementById('sd-status').textContent;
    assert.ok(st.includes('Content Mode'), `Expected Content Mode prompt in status, got: ${st}`);
    assert.equal(env.downloadedFiles.length, 0, 'Must not output a PDF with only a tiny logo');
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

    await waitFor(() => env.downloadedFiles.length === 1);

    assert.equal(env.html2canvasCalls.length, 1, 'Only the text page should use html2canvas');
    const addImages = env.pdfCalls.filter(c => c.type === 'addImage');
    assert.equal(addImages.length, 2, 'Both text and image pages must be in the final PDF');
});

test('failure retry preserves previously captured pages and bookmarklet executes cleanly', async () => {
    const env = createMockDOM({
        disableGM: true,
        metas: [{ property: 'og:title', content: 'Retry_Test' }],
        pages: [
            { num: 1, imgSrc: 'https://html.scribdassets.com/pages/1-ok.jpg', width: 800, height: 1100 },
            { num: 2, imgSrc: 'https://html.scribdassets.com/pages/2-fail.jpg', width: 800, height: 1100 }
        ]
    });
    vm.runInNewContext(bookmarkletSource.replace(/^javascript:/, ''), env.context);

    env.context.fetch = async (url) => {
        if (String(url).includes('2-fail') && !env._allowPage2) {
            throw new Error('CORS blocked');
        }
        return {
            ok: true,
            status: 200,
            blob: async () => new Blob([makeJpegBytes(800, 1100)], { type: 'image/jpeg' })
        };
    };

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

    env._allowPage2 = true;
    goBtn.click();
    await waitFor(() => env.downloadedFiles.length === 1);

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

test('console script auto-opens panel, handles invalid range inline, and downloads individual images without alerts', async () => {
    const env = createMockDOM({
        metas: [{ property: 'og:title', content: 'Image_Pack' }],
        gmBytesByUrl: () => makePngBytes(800, 1100),
        pages: [
            { num: 1, imgSrc: 'https://html.scribdassets.com/pages/1-photo.png', width: 800, height: 1100 }
        ]
    });
    vm.runInNewContext(consoleSource.replace(/^javascript:/, ''), env.context);

    const panel = env.document.getElementById('sd-panel-v3');
    assert.ok(panel !== null, 'Console script should auto-open the panel');

    // Invalid range shows inline error (no alert)
    env.document.getElementById('sd-start').value = '5';
    env.document.getElementById('sd-end').value = '1';
    env.document.getElementById('sd-go').click();
    assert.equal(env.alerts.length, 0);
    assert.ok(env.document.getElementById('sd-status').textContent.toLowerCase().includes('invalid'));

    // Valid individual images mode
    env.document.getElementById('sd-start').value = '1';
    env.document.getElementById('sd-end').value = '1';
    env.document.getElementById('sd-mode-images').click();
    env.document.getElementById('sd-go').click();

    await waitFor(() => env.downloadedFiles.length === 1);
    await waitFor(() => env.document.getElementById('sd-go').textContent === 'COMPLETED');
    assert.equal(env.alerts.length, 0);
    assert.equal(env.gmRequests.length, 1);
    assert.equal(env.downloadedFiles[0].filename, 'Image_Pack_Page_001.png');
});
