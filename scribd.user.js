// ==UserScript==
// @name         Scribd Downloader Ultra
// @namespace    https://github.com/AllLiveSupport
// @version      3.6
// @require      https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js
// @description  Intelligent multi-mode downloader for Scribd. Distinguishes between Scanned/Image Books (exact page aspect ratio, landscape/portrait matching, zero A4 margins) and DOCX/Text Vector documents.
// @author       AllLiveSupport
// @match        https://www.scribd.com/doc/*
// @match        https://www.scribd.com/document/*
// @match        https://www.scribd.com/presentation/*
// @match        https://www.scribd.com/embeds/*/content*
// @require      https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const forbiddenPaths = ['/search', '/browse', '/explore'];
    if (forbiddenPaths.some(path => window.location.pathname.startsWith(path))) {
        return;
    }

    const panelId = 'sd-panel-v3';
    const printStyleId = 'sd-print-style';

    // Create Floating Launcher Button
    const btn = document.createElement('button');
    btn.id = 'sd-launcher-btn';
    const languages = ['en', 'zh', 'tr'];
    const messages = {
        download: ["Download","下载","İndir"],
        active: ["✓ Content mode active","✓ 已启用内容模式","✓ İçerik modu etkin"],
        switchMode: ["⚡ Switch to content mode","⚡ 切换到内容模式","⚡ İçerik moduna geç"],
        type: ["Detected type","文档类型","Belge türü"],
        text: ["Text / DOCX","文字 / DOCX","Metin / DOCX"],
        book: ["Illustrated book","图文书籍","Resimli kitap"],
        mode: ["Download mode","下载模式","İndirme modu"],
        pdf: ["Full-page PDF","整页 PDF","Tam sayfa PDF"],
        defaultMode: ["Default","默认","Varsayılan"],
        print: ["Browser print","浏览器打印","Tarayıcıdan yazdır"],
        images: ["Separate images","逐页图片","Ayrı görseller"],
        first: ["Start page","起始页","Başlangıç sayfası"],
        last: ["End page","结束页","Son sayfa"],
        doc: ["Document","文档","Belge"],
        ready: ["Ready","就绪","Hazır"],
        start: ["Start download","开始下载","İndirmeyi başlat"],
        pause: ["Pause","暂停","Duraklat"],
        resume: ["Resume","继续","Devam et"],
        done: ["Completed","已完成","Tamamlandı"],
        reprint: ["Open print dialog","打开打印窗口","Yazdırma penceresini aç"],
        jspdfHint: ["Save full pages as images in a PDF. Text cannot be selected.","将整页图文保存为 PDF，文字不可选中。","Sayfaları PDF içinde resim olarak kaydeder. Metin seçilemez."],
        printHint: ["Use browser printing for text and tables.","适合文字和表格，可在打印窗口保存为 PDF。","Metin ve tablolar için tarayıcıdan yazdırın."],
        imagesHint: ["Save each page image as a JPG.","逐页保存 JPG 图片。","Her sayfanın görselini JPG olarak kaydedin."],
        page: ["Page {0} / {1}","第 {0} 页，共 {1} 页","Sayfa {0} / {1}"],
        missing: ["Document ID missing.","未找到文档 ID。","Belge kimliği bulunamadı."],
        empty: ["No pages captured.","未获取到任何页面。","Hiçbir sayfa alınamadı."],
        build: ["Creating PDF ({0} pages)…","正在生成 PDF，共 {0} 页…","PDF oluşturuluyor ({0} sayfa)…"],
        adding: ["Adding page {0} / {1}…","正在写入第 {0} 页，共 {1} 页…","Sayfa ekleniyor {0} / {1}…"],
        saving: ["Saving PDF…","正在保存 PDF…","PDF kaydediliyor…"],
        printing: ["Opening print dialog…","正在打开打印窗口…","Yazdırma penceresi açılıyor…"],
        processing: ["Processing page {0}…","正在处理第 {0} 页…","Sayfa {0} işleniyor…"],
        failed: ["Page {0} failed. Resume to retry.","第 {0} 页加载失败，点击继续重试。","Sayfa {0} yüklenemedi. Tekrar denemek için devam edin."],
        render: ["Page {0} could not be rendered. Retry or use Print.","第 {0} 页渲染失败，请重试或使用打印模式。","Sayfa {0} oluşturulamadı. Tekrar deneyin veya yazdırın."],
        captured: ["Page {0} captured ({1} total)","已获取第 {0} 页，累计 {1} 页","Sayfa {0} alındı (toplam {1})"],
        jpg: ["Saving JPG for page {0}…","正在保存第 {0} 页 JPG…","Sayfa {0} JPG olarak kaydediliyor…"],
        paused: ["Paused","已暂停","Duraklatıldı"],
        prompt: ["Switch to content mode? This reloads the page. Cancel to stay here.","切换到内容模式会重新加载页面。是否切换？取消可留在当前页面。","İçerik moduna geçilsin mi? Sayfa yenilenir. Burada kalmak için iptal edin."],
        starting: ["Starting download…","正在开始下载…","İndirme başlatılıyor…"],
    };
    let language = navigator.language.split('-')[0];
    try { language = localStorage.getItem('sd-language') || language; } catch {}
    if (!languages.includes(language)) language = 'en';
    function t(key, ...args) {
        return messages[key][languages.indexOf(language)].replace(/{(d+)}/g, (_, i) => args[i]);
    }
    function renderLauncher() {
        btn.textContent = '⬇ ' + t('download');
        btn.title = t('download');
    }
    renderLauncher();

    btn.style.position = 'fixed';
    btn.style.bottom = '20px';
    btn.style.right = '20px';
    btn.style.zIndex = '999999';
    btn.style.padding = '12px 20px';
    btn.style.backgroundColor = '#1abc9c';
    btn.style.color = 'white';
    btn.style.border = 'none';
    btn.style.borderRadius = '30px';
    btn.style.cursor = 'pointer';
    btn.style.fontSize = '14px';
    btn.style.fontWeight = 'bold';
    btn.style.fontFamily = 'system-ui, -apple-system, sans-serif';
    btn.style.boxShadow = '0 4px 15px rgba(0,0,0,0.3)';
    btn.style.transition = 'transform 0.2s, background 0.2s';

    btn.onmouseover = () => {
        btn.style.transform = 'scale(1.05)';
        btn.style.backgroundColor = '#16a085';
    };
    btn.onmouseout = () => {
        btn.style.transform = 'scale(1)';
        btn.style.backgroundColor = '#1abc9c';
    };

    btn.onclick = async function () {
        const existingPanel = document.getElementById(panelId);
        if (existingPanel) {
            existingPanel.remove();
            return;
        }

        /* --- ENSURE JSPDF IS LOADED --- */
        async function ensureJsPDF() {
            if (!window.jspdf) {
                await new Promise((resolve) => {
                    const s = document.createElement('script');
                    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
                    s.onload = resolve;
                    s.onerror = () => {
                        console.warn("Could not load jsPDF from CDN");
                        resolve();
                    };
                    document.head.appendChild(s);
                });
            }
        }
        await ensureJsPDF();

        const originalTitle = document.title;

        const config = {
            pollInterval: 100,
            pageTimeout: 20000,
            scrollStep: 600,
            selectors: {
                pageContainer: (num) => `div#page${num}`,
                outerContainer: (num) => `div#outer_page_${num}`,
                image: 'img.absimg, .image_layer img',
                textLayer: '.text_layer',
                pageCount: ['div[data-e2e="total-pages"]', '.pageCount'],
                titleLink: 'a[data-e2e="full-screen-embed"]'
            }
        };

        function getBookInfo() {
            let title = "";
            let docUrl = "";

            try {
                const titleMatch = document.body.innerHTML.match(/"title":\s*"([^"]+)"/);
                if (titleMatch && titleMatch[1]) title = titleMatch[1];

                const urlMatch = document.body.innerHTML.match(/"url":\s*"(https:\/\/www\.scribd\.com\/document\/[^"]+)"/);
                if (urlMatch && urlMatch[1]) docUrl = urlMatch[1];
            } catch(e) {}

            if (!docUrl || !title) {
                try {
                    const link = document.querySelector('a[data-mobile-doc-href], a[href*="/document/"], a[data-e2e="full-screen-embed"]');
                    if (link && link.href) {
                        docUrl = link.href;
                        const parts = link.href.split('/');
                        const slug = parts[5] || parts[4] || "";
                        if (!title) title = slug;
                    }
                } catch(e) {}
            }

            if (!docUrl) docUrl = window.location.href;
            if (!title || title.toLowerCase() === "scribd") {
                title = originalTitle;
            }

            let cleanSlug = title
                .replace(/\.(docx?|pdf|pptx?|xlsx?)$/i, '')
                .replace(/[^a-zA-Z0-9\u00C0-\u017F\-_ ]/g, '_')
                .trim()
                .replace(/\s+/g, '_')
                .replace(/_+/g, '_');

            if (!cleanSlug || cleanSlug.toLowerCase() === "scribd" || cleanSlug === "Scribd_Doc") {
                const m = docUrl.match(/document\/\d+\/([a-zA-Z0-9\-_]+)/);
                if (m) cleanSlug = m[1];
            }

            return {
                title: title || cleanSlug || "Scribd_Document",
                slug: cleanSlug || "Scribd_Document",
                url: docUrl
            };
        }

        function getTotalPages() {
            try {
                const match = document.body.innerHTML.match(/"page_count":\s*(\d+)/);
                if (match && match[1]) {
                    const n = parseInt(match[1]);
                    if (!isNaN(n) && n > 0) return n;
                }
            } catch(e) {}

            try {
                const count = document.querySelectorAll('.outer_page').length;
                if (count > 0) return count;
            } catch(e) {}

            try {
                const selectors = Array.isArray(config.selectors.pageCount)
                    ? config.selectors.pageCount
                    : [config.selectors.pageCount];

                for (let selector of selectors) {
                    const el = document.querySelector(selector);
                    if (el && el.innerText) {
                        const txt = el.innerText.trim();
                        const num = parseInt(txt.replace('/', '').trim());
                        if (!isNaN(num) && num > 0) {
                            return num;
                        }
                    }
                }
            } catch (e) {
                console.log("Error detecting total pages:", e);
            }
            return 9999;
        }

        function isContentMode() {
            return window.location.href.includes('/embeds/') && window.location.href.includes('/content');
        }

        function getDocumentId() {
            const url = window.location.href;
            const match = url.match(/(?:document|embeds)\/(\d+)/);
            return match ? match[1] : null;
        }

        function goToContentMode() {
            const docId = getDocumentId();
            if (docId) {
                const embedUrl = `https://www.scribd.com/embeds/${docId}/content`;
                window.location.href = embedUrl;
            } else {
                alert(t('missing'));
            }
        }

        /* --- BULLETPROOF DOCUMENT TYPE DETECTION --- */
        function detectDocumentType() {
            try {
                const info = getBookInfo();
                const str = `${info.title} ${info.slug} ${info.url}`.toLowerCase();

                // 1. Check for genuine full-page raster image in body HTML (Scribd preload URLs)
                if (/["']https?:\/\/[^"']+\/(pages|images)\/\d+-[a-zA-Z0-9]+\.(jpg|png|jpeg)/i.test(document.body.innerHTML)) {
                    return 'image'; // 100% a book!
                }

                // 2. Check for genuine full-page raster image in DOM (Books, KPSS, encyclopedias)
                for (let i = 1; i <= 6; i++) {
                    const page = document.querySelector(config.selectors.pageContainer(i));
                    if (!page) continue;

                    const imgs = Array.from(page.querySelectorAll(config.selectors.image));
                    const hasFullPageImg = imgs.some(img => {
                        const orig = img.getAttribute('orig') || img.src || '';
                        const style = img.getAttribute('style') || '';
                        const wMatch = style.match(/width:\s*(\d+)px/);
                        const w = wMatch ? parseInt(wMatch[1]) : (img.naturalWidth || img.offsetWidth || 0);
                        return (w > 300 || orig.includes('/images/') || orig.includes('/pages/')) && (orig.includes('.jpg') || orig.includes('.png') || orig.includes('.jpeg'));
                    });

                    if (hasFullPageImg) {
                        return 'image'; // 100% a book!
                    }
                }

                // 3. Only if no full-page images exist, check for explicit DOCX/Word extension
                if (/\b(docx|doc|odt|rtf|xlsx|pptx)\b/i.test(str) || /\.(docx|doc|odt|rtf|xlsx|pptx)/i.test(str) || /-(docx|doc|odt|rtf|xlsx|pptx)/i.test(str)) {
                    return 'docx';
                }

                // 4. Check for HTML text with font classes and no raster page image
                const p1 = document.getElementById('page1') || document.getElementById('page2');
                if (p1) {
                    const textLayer = p1.querySelector(config.selectors.textLayer);
                    const imgs = Array.from(p1.querySelectorAll(config.selectors.image));
                    if (textLayer && textLayer.querySelector('span[class*="ff"]') && imgs.length === 0) {
                        return 'docx';
                    }
                }
            } catch (e) {
                console.warn("Detection error:", e);
            }
            return 'image'; // ALWAYS default to Book
        }

        const initialMax = getTotalPages();
        const bookInfo = getBookInfo();
        const bookName = bookInfo.slug;
        const inContentMode = isContentMode();
        let docType = detectDocumentType();
        let isDocx = docType === 'docx';

        const panel = document.createElement('div');
        panel.id = panelId;
        panel.style.cssText = "position:fixed;top:15px;right:15px;width:340px;background:#1a1a1a;color:#f0f0f0;padding:16px;border:2px solid #1abc9c;z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,0.85);font-size:12px;border-radius:10px;";

        panel.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #333;padding-bottom:8px;margin-bottom:12px;">
                <h3 style="margin:0;color:#1abc9c;font-size:14px;font-weight:bold;letter-spacing:0.5px;">SCRIBD DOWNLOADER<br><span style="display:inline-block;white-space:nowrap;margin-top:4px;font-size:10px;background:#1abc9c;color:#111;padding:2px 5px;border-radius:3px;font-weight:bold;">v3.6 ULTRA</span></h3>
                <select id="sd-language" aria-label="Language" style="background:#333;color:white"><option value="zh">简体中文</option><option value="en">English</option><option value="tr">Türkçe</option></select>
                <button id="sd-close" style="background:none;border:none;color:#888;cursor:pointer;font-size:16px;font-weight:bold;line-height:1;">&times;</button>
            </div>
            
            <button id="sd-content" ${inContentMode ? 'disabled' : ''} style="width:100%;background:${inContentMode ? '#27ae60' : '#e67e22'};color:#fff;border:none;padding:9px;cursor:${inContentMode ? 'not-allowed' : 'pointer'};font-weight:bold;font-size:11px;border-radius:5px;margin-bottom:10px;opacity:${inContentMode ? '0.75' : '1'};transition:opacity 0.2s;">

            </button>

            <div style="margin-bottom:10px;background:#242424;padding:8px 10px;border-radius:6px;display:flex;align-items:center;justify-content:space-between;">
                <span style="color:#aaa;font-size:10px;font-weight:bold;" data-msg="type"></span>
                <span id="sd-doc-badge" style="font-size:10px;font-weight:bold;padding:3px 7px;border-radius:4px;background:${isDocx ? '#9b59b6' : '#27ae60'};color:#fff;">

                </span>
            </div>

            <div style="margin-bottom:10px;background:#242424;padding:10px;border-radius:6px;">
                <div style="color:#aaa;font-size:10px;margin-bottom:6px;text-align:center;font-weight:bold;letter-spacing:0.5px;" data-msg="mode"></div>
                <div style="display:flex;gap:5px;flex-direction:column;">
                    <button id="sd-mode-jspdf" style="width:100%;background:#27ae60;color:#fff;border:none;padding:8px 10px;cursor:pointer;font-weight:bold;border-radius:4px;font-size:11px;text-align:left;display:flex;align-items:center;justify-content:space-between;">
                        <span data-msg="pdf"></span>
                        <span style="font-size:9px;background:#fff;color:#27ae60;padding:2px 4px;border-radius:3px;font-weight:bold;" data-msg="defaultMode"></span>
                    </button>
                    <button id="sd-mode-print" style="width:100%;background:#444;color:#aaa;border:none;padding:8px 10px;cursor:pointer;font-weight:bold;border-radius:4px;font-size:11px;text-align:left;display:flex;align-items:center;justify-content:space-between;">
                        <span data-msg="print"></span>
                        <span style="font-size:9px;background:#666;color:#fff;padding:2px 4px;border-radius:3px;">DOCX</span>
                    </button>
                    <button id="sd-mode-images" style="width:100%;background:#444;color:#aaa;border:none;padding:8px 10px;cursor:pointer;font-weight:bold;border-radius:4px;font-size:11px;text-align:left;display:flex;align-items:center;justify-content:space-between;">
                        <span data-msg="images"></span>
                        <span style="font-size:9px;background:#666;color:#fff;padding:2px 4px;border-radius:3px;">JPG</span>
                    </button>
                </div>
            </div>
            
            <div style="margin-bottom:10px;background:#242424;padding:10px;border-radius:6px;display:flex;justify-content:space-between;gap:8px;">
                <div style="flex:1;text-align:center;">
                    <span style="color:#aaa;display:block;margin-bottom:3px;font-size:10px;" data-msg="first"></span>
                    <input type="number" id="sd-start" value="1" min="1" max="${initialMax}" style="width:100%;box-sizing:border-box;background:#333;color:#fff;border:1px solid #555;padding:4px;border-radius:4px;text-align:center;font-weight:bold;">
                </div>
                <div style="flex:1;text-align:center;">
                    <span style="color:#aaa;display:block;margin-bottom:3px;font-size:10px;" data-msg="last"></span>
                    <input type="number" id="sd-end" value="${initialMax}" min="1" max="${initialMax}" style="width:100%;box-sizing:border-box;background:#333;color:#fff;border:1px solid #555;padding:4px;border-radius:4px;text-align:center;font-weight:bold;">
                </div>
            </div>

            <div style="margin-bottom:10px;background:#242424;padding:6px 10px;border-radius:4px;color:#888;font-size:10px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                <span data-msg="doc"></span> <span style="color:#1abc9c;font-weight:bold;">${bookName}</span>
            </div>

            <div style="margin-bottom:12px;">
                <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                    <span id="sd-progress-text" style="color:#bbb;font-size:10px;"></span>
                    <span id="sd-progress-percent" style="color:#1abc9c;font-size:10px;font-weight:bold;">0%</span>
                </div>
                <div style="background:#333;height:8px;border-radius:4px;overflow:hidden;">
                    <div id="sd-progress-bar" style="background:linear-gradient(90deg, #1abc9c, #16a085);height:100%;width:0%;transition:width 0.25s ease;"></div>
                </div>
            </div>

            <div id="sd-status" style="margin-bottom:12px;color:#1abc9c;padding:7px 10px;background:#111;border:1px solid #333;border-radius:4px;min-height:18px;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></div>
            
            <button id="sd-go" style="width:100%;background:#1abc9c;color:#fff;border:none;padding:12px;cursor:pointer;font-weight:bold;font-size:13px;border-radius:5px;letter-spacing:0.5px;transition:background 0.2s;"></button>
            <div id="sd-hint" style="font-size:10px;color:#888;text-align:center;margin-top:6px;"></div>
        `;
        document.body.appendChild(panel);

        document.getElementById('sd-close').onclick = () => panel.remove();

        const contentBtn = document.getElementById('sd-content');
        if (contentBtn && !inContentMode) {
            contentBtn.onclick = goToContentMode;
        }

        /* --- STATE VARIABLES --- */
        let isRunning = false;
        let pageCounter = 1;
        let startPageNum = 1;
        let maxPages = initialMax;
        // User requested: Always default to Kitaplar (jspdf)
        let downloadMode = 'jspdf';
        let collectedImages = []; // [{ dataUrl, width, height, src, pageNum }]

        const statusEl = document.getElementById('sd-status');
        const goBtn = document.getElementById('sd-go');
        const startInput = document.getElementById('sd-start');
        const endInput = document.getElementById('sd-end');
        const progressBar = document.getElementById('sd-progress-bar');
        const progressText = document.getElementById('sd-progress-text');
        const progressPercent = document.getElementById('sd-progress-percent');
        const modeJsPdfBtn = document.getElementById('sd-mode-jspdf');
        const modePrintBtn = document.getElementById('sd-mode-print');
        const modeImagesBtn = document.getElementById('sd-mode-images');
        const hintEl = document.getElementById('sd-hint');
        const docBadge = document.getElementById('sd-doc-badge');

        function setMode(mode) {
            hintEl.innerText = t(mode + 'Hint');
            downloadMode = mode;
            [modeJsPdfBtn, modePrintBtn, modeImagesBtn].forEach(b => {
                b.style.background = '#444';
                b.style.color = '#aaa';
            });

            if (mode === 'jspdf') {
                modeJsPdfBtn.style.background = '#27ae60';
                modeJsPdfBtn.style.color = '#fff';

            } else if (mode === 'print') {
                modePrintBtn.style.background = '#9b59b6';
                modePrintBtn.style.color = '#fff';

            } else {
                modeImagesBtn.style.background = '#3498db';
                modeImagesBtn.style.color = '#fff';

            }
        }

        modeJsPdfBtn.onclick = () => setMode('jspdf');
        modePrintBtn.onclick = () => setMode('print');
        modeImagesBtn.onclick = () => setMode('images');

        const wait = (ms) => new Promise(r => setTimeout(r, ms));
        let action = 'start';
        let status = ['ready'];
        function setAction(next) {
            action = next;
            goBtn.innerText = t(action);
        }
        function renderLanguage() {
            renderLauncher();
            panel.lang = language;
            panel.querySelectorAll('[data-msg]').forEach(el => el.textContent = t(el.dataset.msg));
            contentBtn.textContent = t(inContentMode ? 'active' : 'switchMode');
            docBadge.innerText = t(isDocx ? 'text' : 'book');
            setMode(downloadMode);
            setAction(action);
            statusEl.innerText = t(...status);
            progressText.innerText = action === 'start' ? t('ready') : t('page', Math.min(pageCounter, maxPages), maxPages);
        }
        const picker = panel.querySelector('#sd-language');
        picker.value = language;
        picker.onchange = () => {
            language = picker.value;
            try { localStorage.setItem('sd-language', language); } catch {}
            renderLanguage();
        };
        renderLanguage();
        const log = (msg, color = "#1abc9c") => {
            status = msg;
            statusEl.innerText = t(...msg);
            statusEl.style.color = color;
            if (isRunning && downloadMode !== 'print') {
                document.title = `[${pageCounter}/${maxPages}] ${bookName}`;
            }
        };

        const updateProgress = () => {
            const total = maxPages - startPageNum + 1;
            const current = pageCounter - startPageNum;
            const percent = total > 0 ? Math.min(100, Math.max(0, (current / total) * 100)) : 0;
            progressBar.style.width = percent + '%';
            progressPercent.innerText = Math.round(percent) + '%';
            progressText.innerText = t('page', Math.min(pageCounter, maxPages), maxPages);
        };

        /* --- BULLETPROOF PRINT STYLESHEET --- */
        function ensurePrintStyles() {
            if (document.getElementById(printStyleId)) return;
            const style = document.createElement('style');
            style.id = printStyleId;
            style.innerHTML = `
                @media print {
                    @page {
                        size: auto;
                        margin: 0mm;
                    }

                    /* Hide Downloader UI and Scribd toolbars/overlays */
                    #sd-panel-v3, [id^="sd-panel"], #sd-launcher-btn, 
                    .toolbar_drop, .mobile_overlay, .mobile_banner, 
                    .ad_container, #fullscreen_button, 
                    iframe, .page_missing, .modal_dialog {
                        display: none !important;
                        visibility: hidden !important;
                    }

                    /* Hide any direct child of .auto__embeds_new_show EXCEPT .document_scroller */
                    .auto__embeds_new_show > *:not(.document_scroller) {
                        display: none !important;
                        visibility: hidden !important;
                    }

                    html, body {
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #ffffff !important;
                        width: 100% !important;
                        height: auto !important;
                        min-height: 100% !important;
                        overflow: visible !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }

                    .auto__embeds_new_show,
                    .document_scroller, 
                    .document_container, 
                    .outer_page_container {
                        margin: 0 !important;
                        padding: 0 !important;
                        overflow: visible !important;
                        position: static !important;
                        width: 100% !important;
                        height: auto !important;
                        min-height: 100% !important;
                        display: block !important;
                        visibility: visible !important;
                        opacity: 1 !important;
                        transform: none !important;
                    }

                    .outer_page {
                        page-break-after: always !important;
                        break-after: page !important;
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                        margin: 0 auto !important;
                        padding: 0 !important;
                        border: none !important;
                        box-shadow: none !important;
                        position: relative !important;
                        display: block !important;
                        visibility: visible !important;
                        opacity: 1 !important;
                    }

                    .outer_page.sd-print-excluded {
                        display: none !important;
                    }

                    .outer_page.blurred_page {
                        filter: none !important;
                    }
                    .text_layer {
                        visibility: visible !important;
                        opacity: 1 !important;
                        color: #000000 !important;
                        text-shadow: none !important;
                    }
                    .text_layer [style] {
                        color: inherit !important;
                    }
                    .image_layer, .image_layer img {
                        visibility: visible !important;
                        opacity: 1 !important;
                    }
                }
            `;
            document.head.appendChild(style);
        }

        /* --- LOAD AND RESOLVE PAGE --- */
        async function resolvePage(pageNum, timeoutMs = config.pageTimeout) {
            const selector = config.selectors.pageContainer(pageNum);
            const outerSelector = config.selectors.outerContainer(pageNum);
            let pageEl = document.querySelector(selector);
            let outerEl = document.querySelector(outerSelector);
            const scroller = document.querySelector('.document_scroller') || document.documentElement || window;

            const start = Date.now();
            let scrollAttempt = 0;
            let previous, stableSince;

            while (Date.now() - start < timeoutMs) {
                if (!isRunning) return null;

                if (!outerEl) outerEl = document.querySelector(outerSelector);
                if (!pageEl) pageEl = document.querySelector(selector);

                // Wake up Scribd's lazy loader if available
                if (window.docManager) {
                    try {
                        if (typeof window.docManager.lazyLoad === 'function') window.docManager.lazyLoad();
                        if (typeof window.docManager.scrollToPage === 'function') window.docManager.scrollToPage(pageNum);
                        if (typeof window.docManager.gotoPage === 'function') window.docManager.gotoPage(pageNum);
                    } catch(e) {}
                }

                if (!outerEl) {
                    if (scroller.scrollBy) scroller.scrollBy(0, config.scrollStep);
                    else window.scrollBy(0, config.scrollStep);

                    if (scroller.dispatchEvent) scroller.dispatchEvent(new Event('scroll'));
                    window.dispatchEvent(new Event('scroll'));
                    await wait(150);
                    continue;
                }

                if (!pageEl) {
                    outerEl.scrollIntoView({ block: "center", behavior: "auto" });
                    if (scroller.dispatchEvent) scroller.dispatchEvent(new Event('scroll'));
                    window.dispatchEvent(new Event('scroll'));
                    document.dispatchEvent(new Event('scroll'));
                    await wait(200);

                    pageEl = document.querySelector(selector);
                    if (!pageEl) {
                        scrollAttempt++;
                        const step = scrollAttempt % 2 === 0 ? 80 : -80;
                        if (scroller.scrollBy) scroller.scrollBy(0, step);
                        else window.scrollBy(0, step);

                        if (scroller.dispatchEvent) scroller.dispatchEvent(new Event('scroll'));
                        window.dispatchEvent(new Event('scroll'));
                        await wait(200);
                        continue;
                    }
                }

                if (outerEl.classList.contains('blurred_page')) {
                    outerEl.classList.remove('blurred_page');
                }
                const textLayer = pageEl.querySelector(config.selectors.textLayer);
                if (textLayer) {
                    textLayer.style.textShadow = 'none';
                    textLayer.style.color = '#000000';
                }

                const imgs = Array.from(pageEl.querySelectorAll(config.selectors.image));
                imgs.forEach(img => {
                    const orig = img.getAttribute('orig') || img.getAttribute('data-src');
                    if (orig && (!img.src || img.src.includes('loading') || img.src.startsWith('data:'))) {
                        img.src = orig.replace(/^http:\/\/html\.scribd\.com/, 'https://html.scribdassets.com');
                    }
                });

                const allImgsLoaded = imgs.length === 0 || imgs.every(img => img.complete && img.naturalWidth > 0);
                const hasText = textLayer && (textLayer.innerText || textLayer.textContent || '').trim().length > 0;

                if (hasText && document.fonts && document.fonts.ready) {
                    await document.fonts.ready;
                }

                if (downloadMode === 'jspdf') {
                    if (!stableSince) pageEl.scrollIntoView({block: 'center'});
                    const signature = JSON.stringify([textLayer?.textContent, imgs.map(i => i.src), allImgsLoaded]);
                    if (signature !== previous) {
                        previous = signature;
                        stableSince = Date.now();
                    }
                    const background = pageEl.querySelector('[style*="background-image"]');
                    if (allImgsLoaded && (imgs.length || hasText || background) && Date.now() - stableSince >= 800) return pageEl;
                } else if (allImgsLoaded && (imgs.length > 0 || hasText || pageEl.children.length > 0)) {
                    return pageEl;
                }

                await wait(config.pollInterval);
            }

            return downloadMode === 'jspdf' ? null : pageEl || null;
        }

        /* --- CAPTURE HIGH-RES IMAGE WITH EXACT PIXEL DIMENSIONS --- */
        async function fetchImageObject(pageEl, pageNum) {
            const imgs = Array.from(pageEl.querySelectorAll(config.selectors.image));
            let bestImg = null;
            let src = '';
            let bestWidth = 0;

            for (const img of imgs) {
                const orig = img.getAttribute('orig') || img.getAttribute('data-src') || img.src || '';
                const style = img.getAttribute('style') || '';
                const wMatch = style.match(/width:\s*(\d+)px/);
                const w = wMatch ? parseInt(wMatch[1]) : (img.naturalWidth || img.offsetWidth || 0);

                if (orig.includes('/pages/') || orig.includes('/images/') || orig.includes('.jpg') || orig.includes('.jpeg') || w > bestWidth) {
                    if (w >= bestWidth || orig.includes('/pages/')) {
                        bestWidth = w;
                        bestImg = img;
                        src = orig;
                    }
                }
            }

            if (!src && imgs.length > 0) {
                bestImg = imgs[0];
                src = bestImg.getAttribute('orig') || bestImg.getAttribute('data-src') || bestImg.src || '';
            }

            if (!src) {
                const bgDiv = pageEl.querySelector('.image_layer, [style*="background-image"]');
                if (bgDiv) {
                    const match = (bgDiv.getAttribute('style') || '').match(/url\(["']?([^"']+)["']?\)/);
                    if (match) src = match[1];
                }
            }

            if (!src) return null;

            src = src.replace(/^http:\/\/html\.scribd\.com/, 'https://html.scribdassets.com');

            let dataUrl = '';
            let width = 0;
            let height = 0;

            try {
                const res = await fetch(src);
                const blob = await res.blob();
                dataUrl = await new Promise((resolve) => {
                    const reader = new FileReader();
                    reader.onloadend = () => resolve(reader.result);
                    reader.readAsDataURL(blob);
                });

                await new Promise((resolve) => {
                    const testImg = new Image();
                    testImg.onload = () => {
                        width = testImg.naturalWidth;
                        height = testImg.naturalHeight;
                        resolve();
                    };
                    testImg.onerror = resolve;
                    testImg.src = dataUrl;
                });
            } catch (e) {
                console.warn("Direct blob load fallback:", e);
                if (bestImg && bestImg.naturalWidth > 0) {
                    width = bestImg.naturalWidth;
                    height = bestImg.naturalHeight;
                    dataUrl = bestImg.src;
                }
            }

            if (!width && bestImg && bestImg.naturalWidth > 0) {
                width = bestImg.naturalWidth;
                height = bestImg.naturalHeight;
            }

            if (!width || !height) {
                const style = (bestImg && bestImg.getAttribute('style')) || (pageEl.getAttribute('style')) || '';
                const wMatch = style.match(/width:\s*(\d+)px/);
                const hMatch = style.match(/height:\s*(\d+)px/);
                width = wMatch ? parseInt(wMatch[1]) : (pageEl.offsetWidth || 900);
                height = hMatch ? parseInt(hMatch[1]) : (pageEl.offsetHeight || 1200);
            }

            return {
                dataUrl: dataUrl || src,
                width: width,
                height: height,
                src: src,
                pageNum: pageNum
            };
        }

        /* --- BUILD NATIVE VARIABLE-DIMENSION & LANDSCAPE/PORTRAIT PDF --- */
        async function buildDirectPDF() {
            if (collectedImages.length === 0) {
                alert(t('empty'));
                return;
            }

            log(['build', collectedImages.length], "#9b59b6");
            const { jsPDF } = window.jspdf;

            const first = collectedImages[0];
            const w0 = first.width;
            const h0 = first.height;
            const orient0 = w0 > h0 ? 'landscape' : 'portrait';

            const pdf = new jsPDF({
                orientation: orient0,
                unit: 'px',
                format: [w0, h0],
                hotfixes: ['px_scaling']
            });

            for (let i = 0; i < collectedImages.length; i++) {
                const p = collectedImages[i];
                const w = p.width;
                const h = p.height;
                const orient = w > h ? 'landscape' : 'portrait';

                if (i > 0) {
                    pdf.addPage([w, h], orient);
                }

                pdf.addImage(p.dataUrl, 'JPEG', 0, 0, w, h, undefined, 'FAST');
                log(['adding', i + 1, collectedImages.length], "#9b59b6");
                await wait(10);
            }

            log(['saving'], "#27ae60");
            pdf.save(`${bookName}.pdf`);
            document.title = originalTitle;
            log(['done'], "#27ae60");
            alert(t('done'));
        }

        /* --- DIRECT IMAGE SAVER --- */
        async function saveSingleImage(captured, pageNum) {
            try {
                const res = await fetch(captured.src);
                const blob = await res.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${bookName}_Page_${String(pageNum).padStart(3, '0')}.jpg`;
                document.body.appendChild(a);
                a.click();
                setTimeout(() => {
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                }, 1000);
            } catch (e) {
                console.error("Direct image download error:", e);
            }
        }

        /* --- CLEAN PRINT MODAL TRIGGER (ACCURATE TITLE & NO PANEL) --- */
        async function triggerCleanPrint() {
            ensurePrintStyles();

            // Set document.title to clean bookName so the browser uses it as default PDF filename!
            document.title = bookName;

            // Completely detach panel and launcher button from DOM
            const parent = panel.parentNode;
            const nextSib = panel.nextSibling;
            panel.remove();
            if (btn && btn.parentNode) btn.remove();

            const restore = () => {
                if (parent && !document.getElementById(panelId)) {
                    parent.insertBefore(panel, nextSib);
                }
                if (btn && !document.getElementById('sd-launcher-btn')) {
                    document.body.appendChild(btn);
                }
                document.title = originalTitle;
            };

            window.addEventListener('afterprint', restore, { once: true });
            window.addEventListener('focus', restore, { once: true });

            await wait(250);
            window.print();
        }

        /* --- MAIN ACQUISITION LOOP --- */
        async function startLoop() {
            while (isRunning) {
                if (pageCounter > maxPages) {
                    goBtn.disabled = true;
                    isRunning = false;
                    progressBar.style.width = "100%";
                    progressPercent.innerText = "100%";

                    if (downloadMode === 'jspdf') {
                        await buildDirectPDF();
                        setAction('done');
                        goBtn.style.background = "#27ae60";
                    } else if (downloadMode === 'print') {
                        log(['printing'], "#27ae60");
                        ensurePrintStyles();

                        for (let p = 1; p <= initialMax; p++) {
                            const outer = document.querySelector(config.selectors.outerContainer(p));
                            if (outer) {
                                if (p < startPageNum || p > maxPages) {
                                    outer.classList.add('sd-print-excluded');
                                } else {
                                    outer.classList.remove('sd-print-excluded');
                                }
                            }
                        }

                        window.scrollTo(0, 0);
                        await wait(300);

                        setAction('reprint');
                        goBtn.style.background = "#27ae60";

                        await triggerCleanPrint();
                    } else {
                        log(['done'], "#27ae60");
                        alert(t('done'));
                        setAction('done');
                        goBtn.style.background = "#27ae60";
                    }
                    break;
                }

                updateProgress();
                log(['processing', pageCounter], "#fff");

                const pageEl = await resolvePage(pageCounter);

                if (!pageEl) {
                    if (!isRunning) break;
                    setAction('resume');
                    log(['failed', pageCounter], "#e74c3c");
                    isRunning = false;
                    break;
                }

                // If on initial page, re-verify document type from rendered page
                if (pageCounter === startPageNum) {
                    const verifiedType = detectDocumentType();
                    if (verifiedType !== docType) {
                        docType = verifiedType;
                        isDocx = docType === 'docx';
                        docBadge.innerText = t(isDocx ? 'text' : 'book');
                        docBadge.style.background = isDocx ? '#9b59b6' : '#27ae60';
                    }
                }

                if (downloadMode === 'jspdf') {
                    try {
                        const rect = pageEl.getBoundingClientRect();
                        const canvas = await window.html2canvas(pageEl, {
                            scale: Math.min(3, 2600 / Math.max(rect.width, rect.height)),
                            useCORS: true, logging: false, backgroundColor: '#fff'
                        });
                        const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
                        if (!dataUrl.startsWith('data:image/')) throw new Error(t('render', pageCounter));
                        collectedImages.push({dataUrl, width: canvas.width, height: canvas.height});
                        log(['captured', pageCounter, collectedImages.length], "#27ae60");
                    } catch (error) {
                        isRunning = false;
                        setAction('resume');
                        alert(t('render', pageCounter));
                        break;
                    }
                } else if (downloadMode === 'images') {
                    const imgObj = await fetchImageObject(pageEl, pageCounter);
                    if (imgObj) {
                        log(['jpg', pageCounter], "#27ae60");
                        await saveSingleImage(imgObj, pageCounter);
                        await wait(250);
                    }
                }

                pageCounter++;
                startInput.value = pageCounter;
                await wait(60);
            }
        }

        /* --- START / RESUME HANDLER --- */
        goBtn.onclick = async () => {
            if (action === 'reprint') {
                await triggerCleanPrint();
                return;
            }

            if (isRunning) {
                goBtn.disabled = true;
                isRunning = false;
                setAction('resume');
                goBtn.style.background = "#1abc9c";
                log(['paused'], "#f39c12");
                return;
            }

            if (action !== 'resume' && !isContentMode()) {
                if (confirm(t('prompt'))) {
                    goToContentMode();
                    return;
                }
            }

            isRunning = true;
            pageCounter = parseInt(startInput.value);
            if (action !== 'resume') startPageNum = pageCounter;
            maxPages = parseInt(endInput.value);

            if (action !== 'resume') {
                collectedImages = [];
            }

            setAction('pause');
            goBtn.style.background = "#e74c3c";
            log(['starting'], "#fff");
            updateProgress();

            try {
                await startLoop();
            } finally {
                goBtn.disabled = false;
            }
        };
    };

    document.body.appendChild(btn);

})();
