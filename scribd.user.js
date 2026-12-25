// ==UserScript==
// @name         Scribd Downloader Ultra
// @namespace    https://github.com/AllLiveSupport
// @version      4.1
// @description  Ultra-fast, zero-freeze downloader for Scribd. Singleton panel, direct embed HTML/JSONP manifest extraction (no reload, no heavy iframe), 4x parallel GM_xmlhttpRequest fetching, binary JPEG/PNG/WEBP header parsing, instant non-blocking PDF save, Web Worker + Web Lock + PiP background survival, hybrid html2canvas text fallback, and vector print.
// @author       AllLiveSupport
// @license      MIT
// @homepageURL  https://github.com/AllLiveSupport/Scribd-Downloader-js
// @supportURL   https://github.com/AllLiveSupport/Scribd-Downloader-js/issues
// @updateURL    https://raw.githubusercontent.com/AllLiveSupport/Scribd-Downloader-js/main/scribd.user.js
// @downloadURL  https://raw.githubusercontent.com/AllLiveSupport/Scribd-Downloader-js/main/scribd.user.js
// @match        https://*.scribd.com/doc/*
// @match        https://*.scribd.com/document/*
// @match        https://*.scribd.com/presentation/*
// @match        https://*.scribd.com/embeds/*/content*
// @require      https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js
// @require      https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js
// @grant        GM_xmlhttpRequest
// @grant        GM.xmlHttpRequest
// @grant        unsafeWindow
// @connect      scribdassets.com
// @connect      scribd.com
// @connect      cdnjs.cloudflare.com
// ==/UserScript==

(function () {
    'use strict';

    const AUTO_OPEN_PANEL = false;

    const forbiddenPaths = ['/search', '/browse', '/explore'];
    if (forbiddenPaths.some(path => window.location.pathname.startsWith(path))) {
        return;
    }

    const panelId = 'sd-panel-v3';
    const launcherId = 'sd-launcher-btn';
    const printStyleId = 'sd-print-style';
    const pageWin = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

    const hasGM = typeof GM_xmlhttpRequest === 'function'
        || (typeof GM !== 'undefined' && typeof GM.xmlHttpRequest === 'function');

    const LANG_ORDER = ['en', 'tr', 'fr', 'zh'];
    const MESSAGES = {
        download: ['Download', 'İndir', 'Télécharger', '下载'],
        launcherTitle: ['Show/Hide Scribd Downloader Ultra', 'Scribd Downloader Ultra Göster/Gizle', 'Afficher/Masquer Scribd Downloader Ultra', '显示/隐藏 Scribd Downloader Ultra'],
        minimizeTitle: ['Hide panel (keeps download running)', 'Paneli gizle (indirme devam eder)', 'Masquer le panneau (téléchargement actif)', '隐藏面板（后台继续下载）'],
        closeTitle: ['Stop & close', 'Durdur ve kapat', 'Arrêter et fermer', '停止并关闭'],
        active: ['✓ Content mode active', '✓ İçerik modu aktif', '✓ Mode contenu actif', '✓ 已启用内容模式'],
        switchMode: ['⚡ Open content mode tab', '⚡ İçerik moduna geç', '⚡ Ouvrir le mode contenu', '⚡ 切换到内容模式'],
        type: ['Detected type', 'Otomatik tespit', 'Détection auto', '文档类型'],
        text: ['Text / DOCX (Vector)', 'Metin / DOCX (Vektörel)', 'Texte / DOCX (Vectoriel)', '文字 / DOCX (矢量)'],
        book: ['Illustrated book (Full page)', 'Resimli kitap (Tam sayfa)', 'Livre imagé (Page entière)', '图文书籍 (整页)'],
        docxTip: ['Tip: For text/DOCX, Vector Print in Content Mode gives crisp selectable PDFs.', 'İpucu: Metin/DOCX için İçerik Modunda Vektör Baskı en temiz sonucu verir.', 'Astuce : Pour DOCX, utilisez Impression vectorielle en Mode Contenu.', '提示：文字/DOCX 文档建议在内容模式下使用矢量打印导出可选文字 PDF。'],
        mode: ['Download mode (Default: Books)', 'İndirme modu (Varsayılan: Kitaplar)', 'Mode de téléchargement (Défaut : Livres)', '下载模式 (默认：书籍)'],
        pdf: ['AUTO PDF (Fast Direct / Native ratio)', 'AUTO PDF (Hızlı Direkt / Tam sayfa)', 'PDF AUTO (Rapide direct / Pleine page)', 'AUTO PDF (极速直出 / 原始比例)'],
        defaultMode: ['Default', 'Varsayılan', 'Par défaut', '默认'],
        print: ['Vector print (DOCX / Tables)', 'Vektör baskı (DOCX / Tablolar)', 'Impression vectorielle (DOCX / Tableaux)', '矢量打印 (DOCX / 表格)'],
        images: ['Images (Individual JPG)', 'Görseller (Tek tek JPG)', 'Images (JPG individuels)', '逐页图片 (单独 JPG)'],
        first: ['Start page', 'Başlangıç', 'Page début', '起始页'],
        last: ['End page', 'Bitiş', 'Page fin', '结束页'],
        speedLabel: ['Speed', 'Hız', 'Vitesse', '并发'],
        doc: ['Doc:', 'Belge:', 'Doc :', '文档：'],
        autoEmbedLabel: ['Fast direct fetch without reloading tab', 'Sayfa yenilemeden hızlı direkt indirme', 'Téléchargement direct sans rechargement', '不刷新页面直接高速获取'],
        pipLabel: ['PiP background keep-alive', 'PiP arka plan koruması (oyun/başka sekme)', 'Maintien PiP en arrière-plan', '画中画后台防休眠'],
        ready: ['Ready', 'Hazır', 'Prêt', '就绪'],
        start: ['START DOWNLOAD', 'İNDİRMEYİ BAŞLAT', 'DÉMARRER LE TÉLÉCHARGEMENT', '开始下载'],
        pause: ['PAUSE', 'DURAKLAT', 'PAUSE', '暂停'],
        resume: ['RESUME', 'DEVAM ET', 'CONTINUER', '继续'],
        done: ['COMPLETED', 'TAMAMLANDI', 'TERMINÉ', '已完成'],
        reprint: ['OPEN PRINT DIALOG', 'BASKI PENCERESİNİ AÇ', "OUVRIR L'IMPRESSION", '打开打印窗口'],
        jspdfHint: ['Fetches pages directly in parallel and saves PDF immediately with zero popups.', 'Sayfaları paralel olarak doğrudan çeker ve onay penceresi olmadan PDF kaydeder.', 'Récupère les pages en parallèle et enregistre le PDF sans popup.', '直接并行获取页面并立即保存 PDF，无需任何弹窗确认。'],
        printHint: ['Uses browser print engine for crisp selectable vector text and tables.', 'DOCX ve tablolu belgeler için tarayıcı baskı motoruyla vektörel PDF üretir.', "Utilise l'impression du navigateur pour un PDF vectoriel net (DOCX et tableaux).", '调用浏览器打印引擎导出可选中文字的矢量 PDF。'],
        imagesHint: ['Downloads each page in parallel as individual high-resolution JPG/PNG files.', 'Sayfaları paralel olarak tek tek yüksek kaliteli JPG/PNG indirir.', 'Télécharge chaque page en parallèle en fichier JPG/PNG haute résolution.', '高速并行将每一页保存为单独的高清 JPG/PNG 图片。'],
        page: ['Page {0} / {1}', 'Sayfa {0} / {1}', 'Page {0} / {1}', '第 {0} / {1} 页'],
        pageWithSpeed: ['Page {0} / {1} ({2} p/s)', 'Sayfa {0} / {1} ({2} s/sn)', 'Page {0} / {1} ({2} p/s)', '第 {0} / {1} 页 ({2} 页/秒)'],
        missingDocId: ['Could not detect document ID from URL.', 'URL üzerinden belge kimliği tespit edilemedi.', "Impossible de détecter l'ID du document depuis l'URL.", '无法从当前网址识别文档 ID。'],
        invalidRange: ['Invalid page range (Start must be <= End).', 'Geçersiz sayfa aralığı (Başlangıç <= Bitiş olmalı).', 'Plage de pages invalide (Début <= Fin).', '页码范围无效（起始页必须 <= 结束页）。'],
        noJsPdf: ['Could not load jsPDF library. Check network or blocker.', 'jsPDF kütüphanesi yüklenemedi. Ağı veya engelleyiciyi kontrol edin.', 'Impossible de charger jsPDF. Vérifiez le réseau ou bloqueur.', '无法加载 jsPDF 库，请检查网络或拦截器。'],
        empty: ['No pages could be captured.', 'Hiçbir sayfa yakalanamadı.', "Aucune page n'a pu être collectée.", '未能捕获任何页面。'],
        fetchingManifest: ['Reading document page list…', 'Belge sayfa listesi okunuyor…', 'Lecture de la liste des pages…', '正在读取文档页面列表…'],
        downloading: ['Downloading pages ({0}/{1})…', 'Sayfalar indiriliyor ({0}/{1})…', 'Téléchargement des pages ({0}/{1})…', '正在下载页面 ({0}/{1})…'],
        scanning: ['Scanning page {0} / {1}…', 'Sayfa taranıyor {0} / {1}…', 'Analyse page {0} / {1}…', '正在扫描第 {0} / {1} 页…'],
        needContentModeDocx: ['Text/DOCX needs Content Mode for crisp rendering. Click "Open content mode tab".', 'Metin/DOCX için "İçerik moduna geç" butonuna tıklayıp devam edin.', 'Les DOCX nécessitent le Mode Contenu. Cliquez sur "Ouvrir le mode contenu".', '文字/DOCX 文档需点击上方“切换到内容模式”以完整渲染。'],
        build: ['Compiling PDF ({0} pages)…', 'PDF derleniyor ({0} sayfa)…', 'Compilation du PDF ({0} pages)…', '正在打包 PDF（{0} 页）…'],
        adding: ['Adding page {0} / {1}…', 'PDF yazılıyor: {0} / {1}…', 'Ajout page {0} / {1}…', '写入第 {0} / {1} 页…'],
        saving: ['Saving {0}.pdf…', '{0}.pdf kaydediliyor…', 'Enregistrement de {0}.pdf…', '正在保存 {0}.pdf…'],
        savedPdf: ['✓ Saved {0}.pdf ({1} pages in {2}s)', '✓ İndirildi: {0}.pdf ({1} sayfa, {2} sn)', '✓ Enregistré : {0}.pdf ({1} pages en {2}s)', '✓ 已保存 {0}.pdf（{1} 页，耗时 {2} 秒）'],
        savedImages: ['✓ Downloaded {0} images in {1}s', '✓ {0} görsel {1} sn içinde indirildi', '✓ {0} images téléchargées en {1}s', '✓ 已在 {1} 秒内下载 {0} 张图片'],
        printing: ['All pages ready! Opening print dialog…', 'Tüm sayfalar hazır! Baskı penceresi açılıyor…', "Pages prêtes ! Ouverture de l'impression…", '页面已全部就绪，正在打开打印窗口…'],
        failed: ['Page {0} failed. Click Resume to retry.', 'Sayfa {0} yüklenemedi. Devam Et ile yeniden deneyin.', 'Page {0} échouée. Cliquez sur Continuer pour réessayer.', '第 {0} 页加载失败，点击继续重试。'],
        corsWarn: ['Page {0} blocked by CORS. Use Tampermonkey or Content Mode.', 'Sayfa {0} CORS engeline takıldı. Tampermonkey veya İçerik Modu kullanın.', 'Page {0} bloquée par CORS. Utilisez Tampermonkey ou Mode Contenu.', '第 {0} 页受 CORS 限制，建议使用 Tampermonkey 或内容模式。'],
        paused: ['Paused at page {0}.', 'Sayfa {0} konumunda duraklatıldı.', 'En pause à la page {0}.', '已在第 {0} 页暂停。'],
        starting: ['Starting turbo engine…', 'Turbo motor başlatılıyor…', 'Démarrage du moteur turbo…', '正在启动极速引擎…']
    };

    let language = (navigator.language || 'en').split('-')[0].toLowerCase();
    try {
        const savedLang = localStorage.getItem('sd-language');
        if (savedLang) language = savedLang;
    } catch (e) {}
    if (!LANG_ORDER.includes(language)) language = 'en';

    function t(key, ...args) {
        const entry = MESSAGES[key] || MESSAGES.ready;
        const idx = LANG_ORDER.indexOf(language);
        const template = entry[idx >= 0 ? idx : 0] || entry[0];
        return template.replace(/\{(\d+)\}/g, (_, i) => (args[i] !== undefined ? String(args[i]) : ''));
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // Inline Web Worker timer so background tabs / minimized windows do not throttle waits
    const TIMER_WORKER_SRC = 'self.onmessage=function(e){setTimeout(function(){self.postMessage(e.data);},e.data.ms);};';
    let timerWorker = null;
    let timerSeq = 0;
    const timerCallbacks = new Map();

    function ensureTimerWorker() {
        if (timerWorker || typeof Worker !== 'function' || typeof URL.createObjectURL !== 'function') {
            return timerWorker;
        }
        try {
            const blob = new Blob([TIMER_WORKER_SRC], { type: 'application/javascript' });
            const wUrl = URL.createObjectURL(blob);
            const w = new Worker(wUrl);
            URL.revokeObjectURL(wUrl);
            w.onmessage = (ev) => {
                const cb = timerCallbacks.get(ev.data && ev.data.id);
                if (cb) {
                    timerCallbacks.delete(ev.data.id);
                    cb();
                }
            };
            w.onerror = () => {
                timerWorker = null;
                for (const [, cb] of timerCallbacks) cb();
                timerCallbacks.clear();
            };
            timerWorker = w;
        } catch (e) {
            timerWorker = null;
        }
        return timerWorker;
    }

    function stopTimerWorker() {
        if (timerWorker) {
            try { timerWorker.terminate(); } catch (e) {}
            timerWorker = null;
        }
        timerCallbacks.clear();
    }

    function fastWait(ms) {
        if (ms <= 0) return Promise.resolve();
        const w = ensureTimerWorker();
        if (w) {
            return new Promise((resolve) => {
                const id = ++timerSeq;
                timerCallbacks.set(id, resolve);
                try {
                    w.postMessage({ id, ms });
                } catch (e) {
                    timerCallbacks.delete(id);
                    setTimeout(resolve, ms);
                }
            });
        }
        return new Promise(r => setTimeout(r, ms));
    }

    function getDocumentId(url = window.location.href) {
        const match = String(url).match(/\/(?:doc|document|presentation|embeds)\/(\d+)/);
        return match ? match[1] : null;
    }

    function isContentMode(url = window.location.href) {
        return String(url).includes('/embeds/') && String(url).includes('/content');
    }

    function cleanFilename(raw) {
        const stripped = String(raw || '')
            .replace(/\.(docx?|pdf|pptx?|xlsx?|odt|rtf)$/i, '')
            .replace(/[<>:"/\\|?*\x00-\x1F]+/g, '_')
            .trim()
            .replace(/\s+/g, '_')
            .replace(/_+/g, '_')
            .replace(/^_+|_+$/g, '');
        if (!stripped || stripped.toLowerCase() === 'scribd' || stripped.toLowerCase() === 'copy') {
            return '';
        }
        return stripped;
    }

    function normalizeAssetUrl(url) {
        if (!url) return '';
        let out = String(url).trim();
        if (out.startsWith('//')) out = 'https:' + out;
        return out
            .replace(/^http:\/\/html\.scribd\.com/i, 'https://html.scribdassets.com')
            .replace(/^http:\/\//i, 'https://');
    }

    function isGenericTitle(val) {
        if (!val) return true;
        const low = String(val).trim().toLowerCase();
        return !low || low === 'scribd' || low === 'copy' || low === 'content' || low === 'scribd_document' || low === 'scribd_doc';
    }

    function getBookInfo(originalTitle) {
        let title = '';
        let docUrl = '';

        try {
            const scribdDoc = pageWin.Scribd && pageWin.Scribd.current_doc;
            if (scribdDoc && scribdDoc.title) title = String(scribdDoc.title);
            if (scribdDoc && scribdDoc.url) docUrl = String(scribdDoc.url);
            if (!title && pageWin.docManager && pageWin.docManager.title) {
                title = String(pageWin.docManager.title);
            }
        } catch (e) {}

        if (!title) {
            try {
                const ogTitle = document.querySelector('meta[property="og:title"], meta[name="twitter:title"], meta[name="title"]');
                if (ogTitle && ogTitle.content && !isGenericTitle(ogTitle.content)) {
                    title = ogTitle.content;
                }
            } catch (e) {}
        }

        if (!docUrl || !title) {
            try {
                const links = document.querySelectorAll('a[data-e2e="full-screen-embed"], a[data-mobile-doc-href], a[href*="/document/"], a[href*="/doc/"], a[href*="/presentation/"]');
                for (const link of links) {
                    const href = link.getAttribute('data-mobile-doc-href') || link.href || '';
                    if (!href) continue;
                    const parsed = new URL(href, window.location.origin);
                    const m = parsed.pathname.match(/^\/(?:doc|document|presentation)\/(\d+)(?:\/([^/?#]+))?/);
                    if (m) {
                        if (!docUrl) docUrl = parsed.href;
                        if (!title && m[2] && !isGenericTitle(m[2])) {
                            try {
                                title = decodeURIComponent(m[2]).replace(/[-_]+/g, ' ');
                            } catch (err) {
                                title = m[2];
                            }
                        }
                        break;
                    }
                }
            } catch (e) {}
        }

        if (!title) {
            try {
                const scripts = document.querySelectorAll('script');
                for (const s of scripts) {
                    const txt = s.textContent || '';
                    if (!txt.includes('"title"') || txt.length > 500000) continue;
                    const m = txt.match(/"doc_title"\s*:\s*"([^"]+)"/) || txt.match(/"title"\s*:\s*"([^"]+)"/);
                    if (m && m[1] && !isGenericTitle(m[1])) {
                        title = m[1];
                        break;
                    }
                }
            } catch (e) {}
        }

        if (!docUrl) docUrl = window.location.href;
        if (isGenericTitle(title)) {
            title = String(originalTitle || '')
                .replace(/\s*[|\-–]\s*Scribd.*$/i, '')
                .replace(/\s*-\s*PDF.*$/i, '')
                .trim();
        }

        let cleanSlug = cleanFilename(title);
        if (!cleanSlug) {
            const urlMatch = docUrl.match(/\/(?:doc|document|presentation)\/\d+\/([^/?#]+)/);
            if (urlMatch && urlMatch[1]) {
                try {
                    cleanSlug = cleanFilename(decodeURIComponent(urlMatch[1]));
                } catch (e) {
                    cleanSlug = cleanFilename(urlMatch[1]);
                }
            }
        }
        if (!cleanSlug) {
            const docId = getDocumentId(docUrl);
            cleanSlug = docId ? `Scribd_${docId}` : 'Scribd_Document';
        }

        return {
            title: title || cleanSlug,
            slug: cleanSlug,
            url: docUrl
        };
    }

    const config = {
        pollInterval: 120,
        pageTimeout: 15000,
        scrollStep: 900,
        selectors: {
            pageContainer: (num) => `div#page${num}`,
            outerContainer: (num) => `div#outer_page_${num}`,
            image: 'img.absimg, .image_layer img',
            textLayer: '.text_layer',
            pageCount: ['div[data-e2e="total-pages"]', '.pageCount', '.total_pages', '[data-testid="total-pages"]'],
            titleLink: 'a[data-e2e="full-screen-embed"]'
        }
    };

    function getTotalPages(targetDoc = document, targetWin = pageWin) {
        try {
            if (targetWin && targetWin.docManager) {
                const dm = targetWin.docManager;
                const n = parseInt(dm.numPages || dm.pageCount || dm._numPages, 10);
                if (!isNaN(n) && n > 0) return n;
                if (dm.pages && typeof dm.pages === 'object') {
                    const keys = Object.keys(dm.pages).length;
                    if (keys > 0) return keys;
                }
            }
        } catch (e) {}

        try {
            for (const selector of config.selectors.pageCount) {
                const el = targetDoc.querySelector(selector);
                if (el && el.textContent) {
                    const txt = el.textContent.trim();
                    const slashMatch = txt.match(/\/\s*(\d+)/);
                    if (slashMatch) {
                        const n = parseInt(slashMatch[1], 10);
                        if (!isNaN(n) && n > 0) return n;
                    }
                    const nums = txt.match(/\d+/g);
                    if (nums && nums.length > 0) {
                        const n = parseInt(nums[nums.length - 1], 10);
                        if (!isNaN(n) && n > 0) return n;
                    }
                }
            }
        } catch (e) {}

        try {
            const scripts = targetDoc.querySelectorAll('script');
            for (const s of scripts) {
                const txt = s.textContent || '';
                if (!txt.includes('page_count') || txt.length > 500000) continue;
                const match = txt.match(/"page_count"\s*:\s*(\d+)/);
                if (match && match[1]) {
                    const n = parseInt(match[1], 10);
                    if (!isNaN(n) && n > 0) return n;
                }
            }
        } catch (e) {}

        try {
            const outerCount = targetDoc.querySelectorAll('.outer_page').length;
            if (outerCount > 0) return outerCount;
        } catch (e) {}

        return 9999;
    }

    function hasVisiblePageText(pageEl) {
        const textLayer = pageEl.querySelector(config.selectors.textLayer);
        if (!textLayer) return false;
        const txt = (textLayer.textContent || '').trim();
        if (!txt) return false;
        try {
            const win = (pageEl.ownerDocument && pageEl.ownerDocument.defaultView) || window;
            const style = win.getComputedStyle(textLayer);
            if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) <= 0.05) {
                return false;
            }
            if (style.color === 'transparent' || style.color === 'rgba(0, 0, 0, 0)' || style.webkitTextFillColor === 'transparent') {
                const spans = textLayer.querySelectorAll('span');
                for (let i = 0; i < Math.min(spans.length, 10); i++) {
                    const st = win.getComputedStyle(spans[i]);
                    const c = st.color;
                    if (c && c !== 'transparent' && c !== 'rgba(0, 0, 0, 0)' && parseFloat(st.opacity || '1') > 0.05) {
                        return true;
                    }
                }
                return false;
            }
        } catch (e) {}
        return true;
    }

    function isFullPageRasterImage(img, pageEl) {
        const orig = img.getAttribute('orig') || img.getAttribute('data-src') || img.src || '';
        const style = img.getAttribute('style') || '';
        const wMatch = style.match(/width:\s*(\d+)px/i);
        const imgW = wMatch ? parseInt(wMatch[1], 10) : (img.naturalWidth || img.offsetWidth || 0);
        const pageW = pageEl ? (pageEl.offsetWidth || parseInt((pageEl.getAttribute('style') || '').match(/width:\s*(\d+)px/i)?.[1] || '0', 10) || 0) : 0;
        const isPageAsset = /\/(pages|images)\//i.test(orig) && /\.(jpg|jpeg|png|webp)(\?|$)/i.test(orig);
        if (pageW > 0 && imgW > 0) {
            return imgW >= pageW * 0.65 || (orig.includes('/pages/') && imgW >= 250);
        }
        return (imgW > 300 || orig.includes('/pages/')) && (isPageAsset || imgW > 450);
    }

    function detectDocumentType(originalTitle) {
        try {
            let sawDocxPage = false;
            let sawImagePage = false;

            for (let i = 1; i <= 6; i++) {
                const page = document.querySelector(config.selectors.pageContainer(i));
                if (!page) continue;

                const imgs = Array.from(page.querySelectorAll(config.selectors.image));
                const hasFullImg = imgs.some(img => isFullPageRasterImage(img, page));
                const textLayer = page.querySelector(config.selectors.textLayer);
                const hasFontSpans = Boolean(textLayer && textLayer.querySelector('span[class*="ff"]'));
                const hasText = hasVisiblePageText(page) || hasFontSpans;

                if (hasFullImg && !hasFontSpans) {
                    sawImagePage = true;
                } else if (hasText && !hasFullImg) {
                    sawDocxPage = true;
                }
            }

            if (sawDocxPage && !sawImagePage) return 'docx';
            if (sawImagePage && !sawDocxPage) return 'image';

            const info = getBookInfo(originalTitle);
            const str = `${info.title} ${info.slug} ${info.url}`.toLowerCase();
            if (/\.(docx|doc|odt|rtf|xlsx|pptx)\b/i.test(str) || /\b(docx|odt|rtf|xlsx|pptx)\b/i.test(str)) {
                return 'docx';
            }

            const scripts = document.querySelectorAll('script');
            for (const s of scripts) {
                const txt = s.textContent || '';
                if (txt.length > 500000) continue;
                if (/["']https?:\/\/[^"']+\/pages\/\d+-[a-zA-Z0-9]+\.(jpg|png|jpeg)/i.test(txt)) {
                    return 'image';
                }
            }
        } catch (e) {}
        return 'image';
    }

    // Fast binary header parser for JPEG, PNG, and WEBP dimensions
    function parseImageDimensions(u8) {
        if (!u8 || u8.length < 11) return { width: 0, height: 0 };

        if (u8.length >= 24 && u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4E && u8[3] === 0x47) {
            const width = ((u8[16] << 24) | (u8[17] << 16) | (u8[18] << 8) | u8[19]) >>> 0;
            const height = ((u8[20] << 24) | (u8[21] << 16) | (u8[22] << 8) | u8[23]) >>> 0;
            return { width, height };
        }

        if (u8[0] === 0xFF && u8[1] === 0xD8) {
            let i = 2;
            while (i + 3 < u8.length) {
                if (u8[i] !== 0xFF) {
                    i++;
                    continue;
                }
                while (i < u8.length && u8[i] === 0xFF) i++;
                if (i >= u8.length) break;
                const marker = u8[i++];
                if (marker === 0xD9 || marker === 0xDA) break;
                if (marker === 0x00 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) continue;
                if (i + 1 >= u8.length) break;
                const segLen = (u8[i] << 8) | u8[i + 1];
                if (segLen < 2) break;
                if ((marker >= 0xC0 && marker <= 0xC3) || (marker >= 0xC5 && marker <= 0xC7) ||
                    (marker >= 0xC9 && marker <= 0xCB) || (marker >= 0xCD && marker <= 0xCF)) {
                    if (i + 6 < u8.length) {
                        const height = (u8[i + 3] << 8) | u8[i + 4];
                        const width = (u8[i + 5] << 8) | u8[i + 6];
                        return { width, height };
                    }
                    break;
                }
                i += segLen;
            }
        }

        if (u8.length >= 30 && u8[0] === 0x52 && u8[1] === 0x49 && u8[2] === 0x46 && u8[3] === 0x46 &&
            u8[8] === 0x57 && u8[9] === 0x45 && u8[10] === 0x42 && u8[11] === 0x50) {
            if (u8[12] === 0x56 && u8[13] === 0x50 && u8[14] === 0x38 && u8[15] === 0x58) {
                const width = 1 + (u8[24] | (u8[25] << 8) | (u8[26] << 16));
                const height = 1 + (u8[27] | (u8[28] << 8) | (u8[29] << 16));
                return { width, height };
            }
            if (u8[12] === 0x56 && u8[13] === 0x50 && u8[14] === 0x38 && u8[15] === 0x4C) {
                const b0 = u8[21], b1 = u8[22], b2 = u8[23], b3 = u8[24];
                const width = 1 + (b0 | ((b1 & 0x3F) << 8));
                const height = 1 + (((b1 & 0xC0) >> 6) | (b2 << 2) | ((b3 & 0x0F) << 10));
                return { width, height };
            }
            if (u8[12] === 0x56 && u8[13] === 0x50 && u8[14] === 0x38 && u8[15] === 0x20) {
                const width = (u8[26] | (u8[27] << 8)) & 0x3FFF;
                const height = (u8[28] | (u8[29] << 8)) & 0x3FFF;
                return { width, height };
            }
        }

        return { width: 0, height: 0 };
    }

    function loadExternalScript(url) {
        return new Promise((resolve) => {
            const s = document.createElement('script');
            s.src = url;
            s.onload = () => resolve(true);
            s.onerror = () => resolve(false);
            document.head.appendChild(s);
        });
    }

    async function ensureJsPDF() {
        if (window.jspdf || pageWin.jspdf) return window.jspdf || pageWin.jspdf;
        await loadExternalScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
        return window.jspdf || pageWin.jspdf || null;
    }

    async function ensureHtml2Canvas() {
        if (window.html2canvas || pageWin.html2canvas) return window.html2canvas || pageWin.html2canvas;
        await loadExternalScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
        return window.html2canvas || pageWin.html2canvas || null;
    }

    function gmRequest(url, responseType = 'blob') {
        return new Promise((resolve, reject) => {
            const gmReq = typeof GM_xmlhttpRequest === 'function'
                ? GM_xmlhttpRequest
                : (typeof GM !== 'undefined' && typeof GM.xmlHttpRequest === 'function' ? GM.xmlHttpRequest : null);
            if (!gmReq) {
                reject(new Error('GM_xmlhttpRequest unavailable'));
                return;
            }
            gmReq({
                method: 'GET',
                url: url,
                responseType: responseType,
                timeout: 20000,
                onload: (resp) => {
                    if (resp.status >= 200 && resp.status < 300) {
                        resolve(responseType === 'text' ? resp.responseText : resp.response);
                    } else {
                        reject(new Error(`GM HTTP ${resp.status}`));
                    }
                },
                onerror: () => reject(new Error('GM network error')),
                ontimeout: () => reject(new Error('GM timeout'))
            });
        });
    }

    async function fetchAssetBlob(src) {
        const cleanUrl = normalizeAssetUrl(src);
        if (!cleanUrl) throw new Error('Empty URL');

        try {
            const b = await gmRequest(cleanUrl, 'blob');
            if (b) return b;
        } catch (gmErr) {}

        const res = await fetch(cleanUrl, { credentials: 'omit' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.blob();
    }

    async function fetchTextAsset(src) {
        const cleanUrl = normalizeAssetUrl(src);
        if (!cleanUrl) throw new Error('Empty URL');

        try {
            const txt = await gmRequest(cleanUrl, 'text');
            if (typeof txt === 'string' && txt.length > 0) return txt;
        } catch (gmErr) {}

        const res = await fetch(cleanUrl, { credentials: 'omit' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.text();
    }

    async function blobToUint8(blob) {
        if (typeof blob.arrayBuffer === 'function') {
            const buf = await blob.arrayBuffer();
            return new Uint8Array(buf);
        }
        const dataUrl = await blobToDataUrl(blob);
        const b64 = String(dataUrl).split(',')[1] || '';
        const bin = atob(b64);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        return arr;
    }

    function blobToDataUrl(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('FileReader failed'));
            reader.readAsDataURL(blob);
        });
    }

    function getImageFormat(blob, u8, src) {
        if (u8 && u8.length >= 4) {
            if (u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4E && u8[3] === 0x47) return 'PNG';
            if (u8[0] === 0xFF && u8[1] === 0xD8) return 'JPEG';
            if (u8[0] === 0x52 && u8[1] === 0x49 && u8[2] === 0x46 && u8[3] === 0x46) return 'WEBP';
        }
        const mime = (blob && blob.type ? blob.type : '').toLowerCase();
        if (mime.includes('png')) return 'PNG';
        if (mime.includes('webp')) return 'WEBP';
        if (mime.includes('jpeg') || mime.includes('jpg')) return 'JPEG';
        const lower = String(src || '').toLowerCase();
        if (lower.includes('.png')) return 'PNG';
        if (lower.includes('.webp')) return 'WEBP';
        return 'JPEG';
    }

    function measureBlobImage(blob) {
        return new Promise((resolve) => {
            const objUrl = URL.createObjectURL(blob);
            const img = new Image();
            img.onload = () => {
                const dims = { width: img.naturalWidth, height: img.naturalHeight };
                URL.revokeObjectURL(objUrl);
                resolve(dims);
            };
            img.onerror = () => {
                URL.revokeObjectURL(objUrl);
                resolve({ width: 0, height: 0 });
            };
            img.src = objUrl;
        });
    }

    async function convertUint8ToJpegBytes(u8, format, width, height) {
        const mime = format === 'PNG' ? 'image/png' : 'image/webp';
        const blob = new Blob([u8], { type: mime });
        const objUrl = URL.createObjectURL(blob);
        try {
            return await new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = async () => {
                    try {
                        const canvas = document.createElement('canvas');
                        canvas.width = width || img.naturalWidth;
                        canvas.height = height || img.naturalHeight;
                        const ctx = canvas.getContext('2d');
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(0, 0, canvas.width, canvas.height);
                        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                        const jpgBlob = await canvasToBlob(canvas, 'image/jpeg', 0.95);
                        resolve(await blobToUint8(jpgBlob));
                    } catch (err) {
                        reject(err);
                    }
                };
                img.onerror = () => reject(new Error('Image conversion failed'));
                img.src = objUrl;
            });
        } finally {
            URL.revokeObjectURL(objUrl);
        }
    }

    function canvasToBlob(canvas, type = 'image/jpeg', quality = 0.95) {
        return new Promise((resolve, reject) => {
            if (typeof canvas.toBlob === 'function') {
                canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas empty'))), type, quality);
            } else {
                try {
                    const dataUrl = canvas.toDataURL(type, quality);
                    fetch(dataUrl).then(r => r.blob()).then(resolve, reject);
                } catch (e) {
                    reject(e);
                }
            }
        });
    }

    function triggerBlobDownload(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            if (a.parentNode) a.parentNode.removeChild(a);
            URL.revokeObjectURL(url);
        }, 60000);
    }

    // Extract HTML string from Scribd .jsonp payload (e.g. window.page7_callback(["..."]);)
    function extractHtmlFromJsonp(text) {
        const trimmed = String(text || '').trim();
        if (!trimmed) return '';
        const firstBracket = trimmed.indexOf('[');
        const lastBracket = trimmed.lastIndexOf(']');
        if (firstBracket !== -1 && lastBracket > firstBracket) {
            try {
                const parsed = JSON.parse(trimmed.slice(firstBracket, lastBracket + 1));
                if (Array.isArray(parsed)) return parsed.join('');
            } catch (e) {}
        }
        const firstBrace = trimmed.indexOf('{');
        const lastBrace = trimmed.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
            try {
                const obj = JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
                if (obj && typeof obj.html === 'string') return obj.html;
                if (obj && typeof obj.content === 'string') return obj.content;
            } catch (e) {}
        }
        return trimmed.includes('<div') || trimmed.includes('<img') ? trimmed : '';
    }

    // Parse image URL, dimensions, and text layer status from an HTML fragment without triggering image loads
    function parsePageFragment(htmlFragment, pageWidth = 0) {
        const html = String(htmlFragment || '');
        if (!html) return { imgSrc: '', isFullPageImg: false, hasTextSpans: false };

        let imgSrc = '';
        let imgWidth = 0;
        let hasTextSpans = false;

        if (typeof DOMParser === 'function') {
            try {
                const doc = new DOMParser().parseFromString(html, 'text/html');
                const imgs = Array.from(doc.querySelectorAll('img.absimg, .image_layer img, img'));
                let bestW = 0;
                for (const img of imgs) {
                    const raw = img.getAttribute('orig') || img.getAttribute('data-src') || img.getAttribute('src') || '';
                    if (!raw || raw.startsWith('data:') || raw.includes('loading')) continue;
                    const style = img.getAttribute('style') || '';
                    const wM = style.match(/width:\s*(\d+)px/i);
                    const w = wM ? parseInt(wM[1], 10) : 0;
                    if (!imgSrc || raw.includes('/pages/') || raw.includes('/images/') || w > bestW) {
                        bestW = w;
                        imgWidth = w;
                        imgSrc = raw;
                    }
                }
                const tl = doc.querySelector('.text_layer');
                if (tl && (tl.textContent || '').trim().length > 0 && tl.querySelector('span[class*="ff"]')) {
                    const st = tl.getAttribute('style') || '';
                    if (!/color:\s*(?:transparent|rgba\(\s*0,\s*0,\s*0,\s*0\s*\))|opacity:\s*0(?:\D|$)/i.test(st)) {
                        hasTextSpans = true;
                    }
                }
                const normSrc = normalizeAssetUrl(imgSrc);
                const isFullPageImg = Boolean(normSrc) && (
                    pageWidth > 0 && imgWidth > 0
                        ? imgWidth >= pageWidth * 0.6
                        : (normSrc.includes('/pages/') || imgWidth >= 300 || imgWidth === 0)
                );
                return { imgSrc: normSrc, isFullPageImg, hasTextSpans };
            } catch (e) {}
        }

        // Regex fallback for environments without DOMParser
        const imgMatches = [...html.matchAll(/<img\b[^>]*>/gi)];
        let bestW = 0;
        for (const m of imgMatches) {
            const tag = m[0];
            const srcM = tag.match(/(?:orig|data-src|src)=["']([^"']+)["']/i);
            const raw = srcM ? srcM[1] : '';
            if (!raw || raw.startsWith('data:') || raw.includes('loading')) continue;
            const wM = tag.match(/width:\s*(\d+)px/i);
            const w = wM ? parseInt(wM[1], 10) : 0;
            if (!imgSrc || raw.includes('/pages/') || raw.includes('/images/') || w > bestW) {
                bestW = w;
                imgWidth = w;
                imgSrc = raw;
            }
        }
        hasTextSpans = /class=["'][^"']*text_layer[^"']*["'][^>]*>[\s\S]*?<span\b[^>]*class=["'][^"']*ff/i.test(html);
        const normSrc = normalizeAssetUrl(imgSrc);
        const isFullPageImg = Boolean(normSrc) && (
            pageWidth > 0 && imgWidth > 0
                ? imgWidth >= pageWidth * 0.6
                : (normSrc.includes('/pages/') || imgWidth >= 300 || imgWidth === 0)
        );
        return { imgSrc: normSrc, isFullPageImg, hasTextSpans };
    }

    // Parse manifest (pageNum -> { contentUrl?, imgSrc?, width?, height?, hasTextSpans? }) from Scribd HTML or live DOM
    function parseEmbedManifest(htmlSource, liveDoc = null, liveWin = null) {
        const pages = new Map();
        let totalPages = 0;

        const mergeEntry = (pageNum, data) => {
            if (!pageNum || isNaN(pageNum) || pageNum < 1) return;
            const prev = pages.get(pageNum) || {};
            pages.set(pageNum, {
                pageNum,
                contentUrl: data.contentUrl || prev.contentUrl || '',
                imgSrc: data.imgSrc || prev.imgSrc || '',
                isFullPageImg: data.isFullPageImg ?? prev.isFullPageImg ?? false,
                width: data.width || prev.width || 0,
                height: data.height || prev.height || 0,
                hasTextSpans: data.hasTextSpans ?? prev.hasTextSpans ?? false
            });
            if (pageNum > totalPages) totalPages = pageNum;
        };

        // 1. Inspect live docManager.pages if available
        try {
            const dm = liveWin && liveWin.docManager;
            if (dm) {
                const dmTotal = parseInt(dm.numPages || dm.pageCount || dm._numPages, 10);
                if (!isNaN(dmTotal) && dmTotal > totalPages) totalPages = dmTotal;
                if (dm.pages && typeof dm.pages === 'object') {
                    for (const p of Object.values(dm.pages)) {
                        if (!p || !p.pageNum) continue;
                        mergeEntry(parseInt(p.pageNum, 10), {
                            contentUrl: p.contentUrl ? normalizeAssetUrl(p.contentUrl) : '',
                            width: parseInt(p.origWidth || 0, 10),
                            height: parseInt(p.origHeight || 0, 10)
                        });
                    }
                }
            }
        } catch (e) {}

        // 2. Scan raw script strings (either from fetched embed HTML or live <script> tags)
        const textChunks = [];
        if (typeof htmlSource === 'string' && htmlSource.length > 0) {
            textChunks.push(htmlSource);
        } else if (liveDoc) {
            try {
                liveDoc.querySelectorAll('script').forEach(s => {
                    const txt = s.textContent || '';
                    if (txt.includes('contentUrl') || txt.includes('addPage')) textChunks.push(txt);
                });
            } catch (e) {}
        }

        for (const chunk of textChunks) {
            // Match each contentUrl pointing to /pages/<num>-<hash>.jsonp
            const urlRegex = /contentUrl\s*[:=]\s*["']([^"']+?\/pages\/(\d+)-[^"']+\.jsonp(?:\?[^"']*)?)["']/gi;
            let m;
            while ((m = urlRegex.exec(chunk)) !== null) {
                const contentUrl = normalizeAssetUrl(m[1]);
                const pNum = parseInt(m[2], 10);
                const ctx = chunk.slice(Math.max(0, m.index - 400), m.index + 200);
                const wM = ctx.match(/["']origWidth["']\s*:\s*(\d+)/);
                const hM = ctx.match(/["']origHeight["']\s*:\s*(\d+)/);
                mergeEntry(pNum, {
                    contentUrl,
                    width: wM ? parseInt(wM[1], 10) : 0,
                    height: hM ? parseInt(hM[1], 10) : 0
                });
            }

            // Also match JSON-keyed "contentUrl":"..." with nearby "pageNum":N
            const jsonUrlRegex = /["']contentUrl["']\s*:\s*["']([^"']+\.jsonp(?:\?[^"']*)?)["']/gi;
            while ((m = jsonUrlRegex.exec(chunk)) !== null) {
                const contentUrl = normalizeAssetUrl(m[1]);
                const ctx = chunk.slice(Math.max(0, m.index - 450), m.index + 350);
                const pM = contentUrl.match(/\/pages\/(\d+)-/) || ctx.match(/["']pageNum["']\s*:\s*(\d+)/) || ctx.match(/outer_page_(\d+)/);
                if (!pM) continue;
                const pNum = parseInt(pM[1], 10);
                const wM = ctx.match(/["']origWidth["']\s*:\s*(\d+)/);
                const hM = ctx.match(/["']origHeight["']\s*:\s*(\d+)/);
                mergeEntry(pNum, {
                    contentUrl,
                    width: wM ? parseInt(wM[1], 10) : 0,
                    height: hM ? parseInt(hM[1], 10) : 0
                });
            }
        }

        // 3. Extract any inline pages already in fetched embed HTML (e.g., pages 1..3)
        if (typeof htmlSource === 'string' && htmlSource.length > 0) {
            if (typeof DOMParser === 'function') {
                try {
                    const parsedDoc = new DOMParser().parseFromString(htmlSource, 'text/html');
                    parsedDoc.querySelectorAll('div[id^="page"]').forEach(el => {
                        const pm = (el.id || '').match(/^page(\d+)$/);
                        if (!pm) return;
                        const pNum = parseInt(pm[1], 10);
                        const frag = parsePageFragment(el.innerHTML);
                        if (frag.imgSrc) {
                            mergeEntry(pNum, { imgSrc: frag.imgSrc, isFullPageImg: frag.isFullPageImg, hasTextSpans: frag.hasTextSpans });
                        }
                    });
                } catch (e) {}
            } else {
                const pageBlockRegex = /<div\b[^>]*id=["']page(\d+)["'][^>]*>([\s\S]*?)<\/div>\s*<\/div>/gi;
                let pm;
                while ((pm = pageBlockRegex.exec(htmlSource)) !== null) {
                    const pNum = parseInt(pm[1], 10);
                    const frag = parsePageFragment(pm[2]);
                    if (frag.imgSrc) {
                        mergeEntry(pNum, { imgSrc: frag.imgSrc, isFullPageImg: frag.isFullPageImg, hasTextSpans: frag.hasTextSpans });
                    }
                }
            }
        }

        return { pages, totalPages };
    }

    // Zero-polling async queue
    function createAsyncQueue() {
        const items = [];
        const waiters = [];
        let closed = false;

        return {
            push(item) {
                if (closed) return;
                if (waiters.length > 0) {
                    const resolve = waiters.shift();
                    resolve({ value: item, done: false });
                } else {
                    items.push(item);
                }
            },
            close() {
                closed = true;
                while (waiters.length > 0) {
                    const resolve = waiters.shift();
                    resolve({ value: undefined, done: true });
                }
            },
            pop() {
                if (items.length > 0) {
                    return Promise.resolve({ value: items.shift(), done: false });
                }
                if (closed) {
                    return Promise.resolve({ value: undefined, done: true });
                }
                return new Promise((resolve) => waiters.push(resolve));
            }
        };
    }

    let launcherBtn = null;
    let panelSingleton = null;
    let panelDocId = null;
    let activeAbortHandler = null;

    function createPanelSession() {
        const originalTitle = document.title;
        const initialMax = getTotalPages(document, pageWin);
        const bookInfo = getBookInfo(originalTitle);
        const bookName = bookInfo.slug;
        const inContentMode = isContentMode();
        let docType = detectDocumentType(originalTitle);
        let isDocx = docType === 'docx';

        const defaultConcurrency = hasGM ? 4 : 3;

        const panel = document.createElement('div');
        panel.id = panelId;
        panel.style.cssText = 'position:fixed;top:15px;right:15px;width:360px;background:#1a1a1a;color:#f0f0f0;padding:16px;border:2px solid #1abc9c;z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,0.85);font-size:12px;border-radius:10px;';

        panel.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;border-bottom:1px solid #333;padding-bottom:8px;margin-bottom:10px;">
                <h3 style="margin:0;color:#1abc9c;font-size:13px;font-weight:bold;letter-spacing:0.4px;display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                    <span>SCRIBD DOWNLOADER</span>
                    <span style="font-size:10px;background:#1abc9c;color:#111;padding:2px 5px;border-radius:3px;font-weight:bold;">v4.1 TURBO</span>
                </h3>
                <div style="display:flex;align-items:center;gap:5px;">
                    <select id="sd-language" aria-label="Language" style="background:#2b2b2b;color:#eee;border:1px solid #444;border-radius:4px;padding:2px 4px;font-size:10px;cursor:pointer;">
                        <option value="en">EN</option>
                        <option value="tr">TR</option>
                        <option value="fr">FR</option>
                        <option value="zh">中文</option>
                    </select>
                    <button id="sd-minimize" style="background:none;border:none;color:#888;cursor:pointer;font-size:16px;font-weight:bold;line-height:1;padding:0 3px;">&minus;</button>
                    <button id="sd-close" style="background:none;border:none;color:#888;cursor:pointer;font-size:18px;font-weight:bold;line-height:1;padding:0 2px;">&times;</button>
                </div>
            </div>

            <button id="sd-content" ${inContentMode ? 'disabled' : ''} style="width:100%;background:${inContentMode ? '#27ae60' : '#e67e22'};color:#fff;border:none;padding:8px;cursor:${inContentMode ? 'not-allowed' : 'pointer'};font-weight:bold;font-size:11px;border-radius:5px;margin-bottom:8px;opacity:${inContentMode ? '0.75' : '1'};transition:opacity 0.2s;"></button>

            <div style="margin-bottom:8px;background:#242424;padding:8px 10px;border-radius:6px;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                    <span data-msg="type" style="color:#aaa;font-size:10px;font-weight:bold;"></span>
                    <span id="sd-doc-badge" style="font-size:10px;font-weight:bold;padding:3px 7px;border-radius:4px;background:${isDocx ? '#9b59b6' : '#27ae60'};color:#fff;"></span>
                </div>
                <div id="sd-docx-tip" style="display:${isDocx ? 'block' : 'none'};margin-top:6px;font-size:10px;color:#d2b4de;line-height:1.3;"></div>
            </div>

            <div style="margin-bottom:8px;background:#242424;padding:9px;border-radius:6px;">
                <div data-msg="mode" style="color:#aaa;font-size:10px;margin-bottom:6px;text-align:center;font-weight:bold;letter-spacing:0.5px;"></div>
                <div style="display:flex;gap:5px;flex-direction:column;">
                    <button id="sd-mode-jspdf" style="width:100%;background:#27ae60;color:#fff;border:none;padding:8px 10px;cursor:pointer;font-weight:bold;border-radius:4px;font-size:11px;text-align:left;display:flex;align-items:center;justify-content:space-between;">
                        <span>📚 <span data-msg="pdf"></span></span>
                        <span data-msg="defaultMode" style="font-size:9px;background:#fff;color:#27ae60;padding:2px 4px;border-radius:3px;font-weight:bold;"></span>
                    </button>
                    <button id="sd-mode-print" style="width:100%;background:#444;color:#aaa;border:none;padding:8px 10px;cursor:pointer;font-weight:bold;border-radius:4px;font-size:11px;text-align:left;display:flex;align-items:center;justify-content:space-between;">
                        <span>📝 <span data-msg="print"></span></span>
                        <span style="font-size:9px;background:#666;color:#fff;padding:2px 4px;border-radius:3px;">DOCX</span>
                    </button>
                    <button id="sd-mode-images" style="width:100%;background:#444;color:#aaa;border:none;padding:8px 10px;cursor:pointer;font-weight:bold;border-radius:4px;font-size:11px;text-align:left;display:flex;align-items:center;justify-content:space-between;">
                        <span>🖼️ <span data-msg="images"></span></span>
                        <span style="font-size:9px;background:#666;color:#fff;padding:2px 4px;border-radius:3px;">JPG</span>
                    </button>
                </div>
            </div>

            <div style="margin-bottom:8px;background:#242424;padding:9px;border-radius:6px;display:flex;justify-content:space-between;gap:6px;">
                <div style="flex:1;text-align:center;">
                    <span data-msg="first" style="color:#aaa;display:block;margin-bottom:3px;font-size:10px;"></span>
                    <input type="number" id="sd-start" value="1" min="1" max="${initialMax}" style="width:100%;box-sizing:border-box;background:#333;color:#fff;border:1px solid #555;padding:4px;border-radius:4px;text-align:center;font-weight:bold;">
                </div>
                <div style="flex:1;text-align:center;">
                    <span data-msg="last" style="color:#aaa;display:block;margin-bottom:3px;font-size:10px;"></span>
                    <input type="number" id="sd-end" value="${initialMax}" min="1" max="${initialMax}" style="width:100%;box-sizing:border-box;background:#333;color:#fff;border:1px solid #555;padding:4px;border-radius:4px;text-align:center;font-weight:bold;">
                </div>
                <div style="width:68px;text-align:center;">
                    <span data-msg="speedLabel" style="color:#aaa;display:block;margin-bottom:3px;font-size:10px;"></span>
                    <select id="sd-concurrency" style="width:100%;box-sizing:border-box;background:#333;color:#1abc9c;border:1px solid #555;padding:4px;border-radius:4px;text-align:center;font-weight:bold;cursor:pointer;">
                        <option value="2">2x</option>
                        <option value="4">4x</option>
                        <option value="6">6x</option>
                    </select>
                </div>
            </div>

            <div style="margin-bottom:8px;background:#242424;padding:6px 10px;border-radius:4px;color:#888;font-size:10px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                <span data-msg="doc"></span> <span id="sd-doc-name" style="color:#1abc9c;font-weight:bold;"></span>
            </div>

            <div style="margin-bottom:9px;display:flex;flex-direction:column;gap:4px;padding:0 4px;">
                <label style="display:${inContentMode ? 'none' : 'flex'};align-items:center;gap:6px;font-size:10px;color:#ccc;cursor:pointer;user-select:none;">
                    <input type="checkbox" id="sd-auto-embed" checked style="accent-color:#1abc9c;cursor:pointer;">
                    <span data-msg="autoEmbedLabel"></span>
                </label>
                <label style="display:flex;align-items:center;gap:6px;font-size:10px;color:#ccc;cursor:pointer;user-select:none;">
                    <input type="checkbox" id="sd-pip-toggle" checked style="accent-color:#1abc9c;cursor:pointer;">
                    <span data-msg="pipLabel"></span>
                </label>
            </div>

            <div style="margin-bottom:10px;">
                <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                    <span id="sd-progress-text" style="color:#bbb;font-size:10px;"></span>
                    <span id="sd-progress-percent" style="color:#1abc9c;font-size:10px;font-weight:bold;">0%</span>
                </div>
                <div style="background:#333;height:8px;border-radius:4px;overflow:hidden;">
                    <div id="sd-progress-bar" style="background:linear-gradient(90deg, #1abc9c, #16a085);height:100%;width:0%;transition:width 0.15s ease;"></div>
                </div>
            </div>

            <div id="sd-status" style="margin-bottom:10px;color:#1abc9c;padding:7px 10px;background:#111;border:1px solid #333;border-radius:4px;min-height:18px;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></div>

            <button id="sd-go" style="width:100%;background:#1abc9c;color:#fff;border:none;padding:12px;cursor:pointer;font-weight:bold;font-size:13px;border-radius:5px;letter-spacing:0.5px;transition:background 0.2s;"></button>
            <div id="sd-hint" style="font-size:10px;color:#888;text-align:center;margin-top:6px;line-height:1.35;"></div>
        `;
        document.body.appendChild(panel);

        document.getElementById('sd-doc-name').textContent = bookName;

        let isRunning = false;
        let runToken = 0;
        let startPageNum = 1;
        let maxPages = initialMax;
        let completedCount = 0;
        let currentPageNum = 1;
        let runStartTime = 0;
        let downloadMode = 'jspdf';
        let action = 'start';
        let statusState = ['ready'];
        let collectedPages = new Map();
        let processedImagesSet = new Set();
        let failedPage = null;

        let pipInterval = null;
        let pipCanvas = null;
        let pipCtx = null;
        let pipVideo = null;
        let lockReleaser = null;

        const statusEl = document.getElementById('sd-status');
        const goBtn = document.getElementById('sd-go');
        const startInput = document.getElementById('sd-start');
        const endInput = document.getElementById('sd-end');
        const concurrencySelect = document.getElementById('sd-concurrency');
        const progressBar = document.getElementById('sd-progress-bar');
        const progressText = document.getElementById('sd-progress-text');
        const progressPercent = document.getElementById('sd-progress-percent');
        const modeJsPdfBtn = document.getElementById('sd-mode-jspdf');
        const modePrintBtn = document.getElementById('sd-mode-print');
        const modeImagesBtn = document.getElementById('sd-mode-images');
        const hintEl = document.getElementById('sd-hint');
        const docBadge = document.getElementById('sd-doc-badge');
        const docxTipEl = document.getElementById('sd-docx-tip');
        const contentBtn = document.getElementById('sd-content');
        const langSelect = document.getElementById('sd-language');
        const pipToggle = document.getElementById('sd-pip-toggle');
        const autoEmbedToggle = document.getElementById('sd-auto-embed');
        const minimizeBtn = document.getElementById('sd-minimize');
        const closeBtn = document.getElementById('sd-close');

        concurrencySelect.value = String(defaultConcurrency);
        minimizeBtn.title = t('minimizeTitle');
        closeBtn.title = t('closeTitle');

        function setAction(nextAction) {
            action = nextAction;
            goBtn.textContent = t(action);
        }

        function setMode(mode) {
            downloadMode = mode;
            [modeJsPdfBtn, modePrintBtn, modeImagesBtn].forEach(b => {
                b.style.background = '#444';
                b.style.color = '#aaa';
            });

            if (mode === 'jspdf') {
                modeJsPdfBtn.style.background = '#27ae60';
                modeJsPdfBtn.style.color = '#fff';
                hintEl.textContent = t('jspdfHint');
            } else if (mode === 'print') {
                modePrintBtn.style.background = '#9b59b6';
                modePrintBtn.style.color = '#fff';
                hintEl.textContent = t('printHint');
            } else {
                modeImagesBtn.style.background = '#3498db';
                modeImagesBtn.style.color = '#fff';
                hintEl.textContent = t('imagesHint');
            }
        }

        function updateDocBadge() {
            docBadge.textContent = (isDocx ? '📝 ' : '📚 ') + t(isDocx ? 'text' : 'book');
            docBadge.style.background = isDocx ? '#9b59b6' : '#27ae60';
            docxTipEl.style.display = isDocx ? 'block' : 'none';
            docxTipEl.textContent = t('docxTip');
        }

        function updateLauncherLabel() {
            if (!launcherBtn) return;
            if (isRunning) {
                const total = Math.max(1, maxPages - startPageNum + 1);
                launcherBtn.innerHTML = `&#11015; ${Math.min(completedCount, total)} / ${total}`;
            } else {
                launcherBtn.innerHTML = '&#11015; ' + escapeHtml(t('download'));
            }
            launcherBtn.title = t('launcherTitle');
        }

        function renderProgressLabel() {
            if (action === 'start') {
                progressText.textContent = t('ready');
                return;
            }
            const total = Math.max(1, maxPages - startPageNum + 1);
            const done = Math.min(total, completedCount);
            const elapsedSec = runStartTime ? (Date.now() - runStartTime) / 1000 : 0;
            if (isRunning && elapsedSec >= 0.8 && done > 0) {
                const rate = (done / elapsedSec).toFixed(1);
                progressText.textContent = t('pageWithSpeed', Math.min(startPageNum + done, maxPages), maxPages, rate);
            } else {
                progressText.textContent = t('page', Math.min(startPageNum + done, maxPages), maxPages);
            }
        }

        function renderLanguage() {
            updateLauncherLabel();
            minimizeBtn.title = t('minimizeTitle');
            closeBtn.title = t('closeTitle');
            panel.lang = language;
            panel.querySelectorAll('[data-msg]').forEach(el => {
                el.textContent = t(el.getAttribute('data-msg'));
            });
            contentBtn.textContent = t(inContentMode ? 'active' : 'switchMode');
            updateDocBadge();
            setMode(downloadMode);
            setAction(action);
            statusEl.textContent = t(...statusState);
            renderProgressLabel();
        }

        langSelect.value = language;
        langSelect.onchange = () => {
            language = langSelect.value;
            try { localStorage.setItem('sd-language', language); } catch (e) {}
            renderLanguage();
        };

        modeJsPdfBtn.onclick = () => setMode('jspdf');
        modePrintBtn.onclick = () => setMode('print');
        modeImagesBtn.onclick = () => setMode('images');

        if (contentBtn && !inContentMode) {
            contentBtn.onclick = () => {
                const docId = getDocumentId();
                if (docId) {
                    window.location.href = `${window.location.origin}/embeds/${docId}/content`;
                } else {
                    statusEl.textContent = t('missingDocId');
                    statusEl.style.color = '#e74c3c';
                }
            };
        }

        const log = (msgArgs, color = '#1abc9c') => {
            statusState = Array.isArray(msgArgs) ? msgArgs : [msgArgs];
            statusEl.textContent = t(...statusState);
            statusEl.style.color = color;
            if (isRunning && downloadMode !== 'print') {
                const total = Math.max(1, maxPages - startPageNum + 1);
                document.title = `[${Math.min(completedCount, total)}/${total}] ${bookName}`;
            }
            updateLauncherLabel();
        };

        const updateProgress = () => {
            const total = Math.max(1, maxPages - startPageNum + 1);
            const percent = Math.min(100, Math.max(0, (completedCount / total) * 100));
            progressBar.style.width = percent + '%';
            progressPercent.textContent = Math.round(percent) + '%';
            renderProgressLabel();
            updateLauncherLabel();
        };

        function drawPiPFrame() {
            if (!pipCtx) return;
            const total = Math.max(1, maxPages - startPageNum + 1);
            const done = Math.min(total, completedCount);
            const elapsedSec = runStartTime ? (Date.now() - runStartTime) / 1000 : 0;
            const rate = elapsedSec >= 0.5 && done > 0 ? `${(done / elapsedSec).toFixed(1)} p/s` : 'Turbo';
            const pct = Math.min(100, Math.round((done / total) * 100));

            pipCtx.fillStyle = '#111';
            pipCtx.fillRect(0, 0, 300, 100);
            pipCtx.fillStyle = '#1abc9c';
            pipCtx.font = 'bold 20px monospace';
            pipCtx.fillText(`Page: ${done} / ${total}`, 16, 40);
            pipCtx.fillStyle = '#ddd';
            pipCtx.font = '12px sans-serif';
            pipCtx.fillText(`Background Active • ${rate} • ${pct}%`, 16, 66);
            pipCtx.fillStyle = '#333';
            pipCtx.fillRect(16, 80, 268, 6);
            pipCtx.fillStyle = '#1abc9c';
            pipCtx.fillRect(16, 80, Math.round((268 * pct) / 100), 6);
        }

        function activatePiP() {
            if (!pipToggle.checked || pipVideo) return;
            try {
                const canvas = document.createElement('canvas');
                if (typeof canvas.captureStream !== 'function') return;
                canvas.width = 300;
                canvas.height = 100;
                const ctx = canvas.getContext('2d');
                if (!ctx) return;

                pipCanvas = canvas;
                pipCtx = ctx;
                drawPiPFrame();

                pipInterval = setInterval(() => {
                    if (!isRunning) {
                        stopPiP();
                        return;
                    }
                    drawPiPFrame();
                }, 800);

                const video = document.createElement('video');
                video.muted = true;
                video.playsInline = true;
                video.srcObject = canvas.captureStream(5);
                video.autoplay = true;
                pipVideo = video;

                video.onloadedmetadata = () => {
                    video.play().then(() => {
                        if (isRunning && typeof video.requestPictureInPicture === 'function' && !document.pictureInPictureElement) {
                            video.requestPictureInPicture().catch(() => {});
                        }
                    }).catch(() => {});
                };
            } catch (e) {
                stopPiP();
            }
        }

        function stopPiP() {
            if (pipInterval) {
                clearInterval(pipInterval);
                pipInterval = null;
            }
            try {
                if (document.pictureInPictureElement) {
                    document.exitPictureInPicture().catch(() => {});
                }
            } catch (e) {}
            if (pipVideo) {
                try {
                    const stream = pipVideo.srcObject;
                    if (stream && typeof stream.getTracks === 'function') {
                        stream.getTracks().forEach(track => track.stop());
                    }
                    pipVideo.srcObject = null;
                } catch (e) {}
                pipVideo = null;
                pipCanvas = null;
                pipCtx = null;
            }
        }

        function acquireBackgroundLock() {
            if (lockReleaser || typeof navigator === 'undefined' || !navigator.locks || typeof navigator.locks.request !== 'function') {
                return;
            }
            try {
                navigator.locks.request('scribd-downloader-keepalive', () => new Promise((resolve) => {
                    lockReleaser = resolve;
                })).catch(() => {});
            } catch (e) {}
        }

        function releaseBackgroundLock() {
            if (lockReleaser) {
                try { lockReleaser(); } catch (e) {}
                lockReleaser = null;
            }
        }

        function destroyPanelSession() {
            isRunning = false;
            runToken++;
            stopPiP();
            releaseBackgroundLock();
            stopTimerWorker();
            collectedPages.clear();
            processedImagesSet.clear();
            document.title = originalTitle;
            if (panel.parentNode) panel.parentNode.removeChild(panel);
            if (panelSingleton === panel) panelSingleton = null;
            updateLauncherLabel();
        }

        activeAbortHandler = destroyPanelSession;
        minimizeBtn.onclick = () => { panel.style.display = 'none'; };
        closeBtn.onclick = destroyPanelSession;

        renderLanguage();

        function ensurePrintStyles() {
            if (document.getElementById(printStyleId)) return;
            const style = document.createElement('style');
            style.id = printStyleId;
            style.textContent = `
                @media print {
                    @page {
                        size: auto;
                        margin: 0mm;
                    }
                    #sd-panel-v3, [id^="sd-panel"], #sd-launcher-btn,
                    .toolbar_drop, .mobile_overlay, .mobile_banner,
                    .ad_container, #fullscreen_button,
                    iframe, .page_missing, .modal_dialog {
                        display: none !important;
                        visibility: hidden !important;
                    }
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

        function findBestPageImage(pageEl) {
            const imgs = Array.from(pageEl.querySelectorAll(config.selectors.image));
            let bestImg = null;
            let src = '';
            let bestWidth = 0;

            for (const img of imgs) {
                const orig = img.getAttribute('orig') || img.getAttribute('data-src') || img.src || '';
                const style = img.getAttribute('style') || '';
                const wMatch = style.match(/width:\s*(\d+)px/i);
                const w = wMatch ? parseInt(wMatch[1], 10) : (img.naturalWidth || img.offsetWidth || 0);

                if (orig.includes('/pages/') || orig.includes('/images/') || /\.(jpe?g|png|webp)/i.test(orig) || w > bestWidth) {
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

            return {
                bestImg,
                src: normalizeAssetUrl(src),
                isFullPage: bestImg ? isFullPageRasterImage(bestImg, pageEl) : Boolean(src)
            };
        }

        async function fetchImageEntry(src, fallbackW = 0, fallbackH = 0, pageEl = null, pageNum = 0) {
            const blob = await fetchAssetBlob(src);
            const u8 = await blobToUint8(blob);
            const format = getImageFormat(blob, u8, src);

            let { width, height } = parseImageDimensions(u8);
            if (!width || !height) {
                const measured = await measureBlobImage(blob);
                width = measured.width;
                height = measured.height;
            }
            if (!width || !height) {
                width = fallbackW || (pageEl && pageEl.offsetWidth) || 900;
                height = fallbackH || (pageEl && pageEl.offsetHeight) || 1200;
            }

            return {
                uint8: u8,
                width,
                height,
                format,
                src,
                pageNum
            };
        }

        async function renderPageWithCanvas(pageEl, pageNum) {
            const rect = pageEl.getBoundingClientRect();
            const baseW = rect.width || pageEl.offsetWidth || 900;
            const baseH = rect.height || pageEl.offsetHeight || 1200;

            const visibleText = hasVisiblePageText(pageEl);
            const imgs = Array.from(pageEl.querySelectorAll('img'));
            const hasContent = visibleText || imgs.length > 0 || Boolean(pageEl.querySelector('svg, canvas, [style*="background-image"]'));

            if (!hasContent) {
                const blank = document.createElement('canvas');
                blank.width = Math.max(1, Math.round(baseW));
                blank.height = Math.max(1, Math.round(baseH));
                const bctx = blank.getContext('2d');
                bctx.fillStyle = '#ffffff';
                bctx.fillRect(0, 0, blank.width, blank.height);
                const blob = await canvasToBlob(blank, 'image/jpeg', 0.92);
                const uint8 = await blobToUint8(blob);
                return { uint8, width: blank.width, height: blank.height, format: 'JPEG', pageNum };
            }

            const html2canvasFn = await ensureHtml2Canvas();
            if (!html2canvasFn) {
                throw new Error('html2canvas unavailable');
            }

            const inlineMap = new Map();
            await Promise.all(imgs.map(async (img) => {
                const rawSrc = img.getAttribute('orig') || img.getAttribute('data-src') || img.src || '';
                const cleanUrl = normalizeAssetUrl(rawSrc);
                if (!cleanUrl || cleanUrl.startsWith('data:') || inlineMap.has(cleanUrl)) return;
                try {
                    const blob = await fetchAssetBlob(cleanUrl);
                    const dataUrl = await blobToDataUrl(blob);
                    inlineMap.set(cleanUrl, dataUrl);
                    if (img.src) inlineMap.set(img.src, dataUrl);
                } catch (e) {}
            }));

            const scale = Math.min(2.4, Math.max(1.5, 2200 / Math.max(baseW, baseH)));
            const canvas = await html2canvasFn(pageEl, {
                scale,
                useCORS: true,
                logging: false,
                backgroundColor: '#ffffff',
                onclone: (clonedDoc) => {
                    const clonedPage = clonedDoc.getElementById(pageEl.id);
                    if (!clonedPage) return;
                    clonedPage.querySelectorAll('img').forEach(cImg => {
                        const key = cImg.src || normalizeAssetUrl(cImg.getAttribute('orig') || cImg.getAttribute('data-src') || '');
                        const mapped = inlineMap.get(key) || inlineMap.get(normalizeAssetUrl(key));
                        if (mapped) cImg.src = mapped;
                    });
                }
            });

            const blob = await canvasToBlob(canvas, 'image/jpeg', 0.95);
            const uint8 = await blobToUint8(blob);
            return {
                uint8,
                width: canvas.width,
                height: canvas.height,
                format: 'JPEG',
                pageNum
            };
        }

        async function captureDomPageObject(pageEl, pageNum) {
            const found = findBestPageImage(pageEl);
            const hasText = hasVisiblePageText(pageEl);

            if (found.src && found.isFullPage && !hasText) {
                try {
                    return await fetchImageEntry(found.src, 0, 0, pageEl, pageNum);
                } catch (e) {
                    if (!hasText) throw e;
                }
            }

            if (!hasText && found.src) {
                return await fetchImageEntry(found.src, 0, 0, pageEl, pageNum);
            }

            try {
                return await renderPageWithCanvas(pageEl, pageNum);
            } catch (canvasErr) {
                if (found.src) {
                    return await fetchImageEntry(found.src, 0, 0, pageEl, pageNum);
                }
                throw canvasErr;
            }
        }

        // Gentle DOM page resolver (never spams scroll events; used only when manifest/JSONP has no direct URL)
        async function resolveDomPageGently(pageNum, token, timeoutMs = config.pageTimeout) {
            const selector = config.selectors.pageContainer(pageNum);
            const outerSelector = config.selectors.outerContainer(pageNum);
            let pageEl = document.querySelector(selector);
            let outerEl = document.querySelector(outerSelector);
            const scroller = document.querySelector('.document_scroller') || document.documentElement || window;

            const start = Date.now();
            let scrolledToOuter = false;

            while (Date.now() - start < timeoutMs) {
                if (!isRunning || token !== runToken) return null;

                if (!outerEl) outerEl = document.querySelector(outerSelector);
                if (!pageEl) pageEl = document.querySelector(selector);

                if (!outerEl) {
                    if (pageWin.docManager) {
                        try {
                            if (typeof pageWin.docManager.scrollToPage === 'function') pageWin.docManager.scrollToPage(pageNum);
                            else if (typeof pageWin.docManager.gotoPage === 'function') pageWin.docManager.gotoPage(pageNum);
                        } catch (e) {}
                    }
                    if (scroller.scrollBy) scroller.scrollBy(0, config.scrollStep);
                    else window.scrollBy(0, config.scrollStep);
                    await fastWait(180);
                    continue;
                }

                if (!pageEl) {
                    if (!scrolledToOuter) {
                        scrolledToOuter = true;
                        outerEl.scrollIntoView({ block: 'center', behavior: 'auto' });
                        if (pageWin.docManager && typeof pageWin.docManager.lazyLoad === 'function') {
                            try { pageWin.docManager.lazyLoad(); } catch (e) {}
                        }
                    } else if (scroller.scrollBy) {
                        scroller.scrollBy(0, 120);
                    }
                    await fastWait(200);
                    pageEl = document.querySelector(selector);
                    if (!pageEl) continue;
                }

                const textLayer = pageEl.querySelector(config.selectors.textLayer);
                if (outerEl.classList.contains('blurred_page')) {
                    outerEl.classList.remove('blurred_page');
                    if (textLayer) {
                        textLayer.style.textShadow = 'none';
                        textLayer.style.color = '#000000';
                    }
                } else if (textLayer && textLayer.style.textShadow && textLayer.style.textShadow !== 'none') {
                    textLayer.style.textShadow = 'none';
                }

                const imgs = Array.from(pageEl.querySelectorAll(config.selectors.image));
                imgs.forEach(img => {
                    const orig = img.getAttribute('orig') || img.getAttribute('data-src');
                    if (orig && (!img.src || img.src.includes('loading') || img.src.startsWith('data:'))) {
                        img.src = normalizeAssetUrl(orig);
                    }
                });

                const found = findBestPageImage(pageEl);
                const hasText = hasVisiblePageText(pageEl);

                if (downloadMode !== 'print' && found.src && !found.src.includes('loading') && !found.src.startsWith('data:') && !hasText && found.isFullPage) {
                    return pageEl;
                }

                const allImgsLoaded = imgs.length === 0 || imgs.every(img => img.complete && img.naturalWidth > 0);
                if (hasText && document.fonts && document.fonts.ready) {
                    await document.fonts.ready;
                }

                const background = pageEl.querySelector('[style*="background-image"]');
                if (allImgsLoaded && (imgs.length > 0 || hasText || background || pageEl.children.length > 0)) {
                    return pageEl;
                }

                await fastWait(config.pollInterval);
            }

            return pageEl || null;
        }

        function notifyDone(title, body) {
            try {
                if (typeof Notification === 'function' && Notification.permission === 'granted') {
                    new Notification(title, { body });
                }
            } catch (e) {}
        }

        async function saveSingleImage(captured, pageNum) {
            const ext = captured.format === 'PNG' ? 'png' : 'jpg';
            const mime = captured.format === 'PNG' ? 'image/png' : 'image/jpeg';
            const blob = new Blob([captured.uint8], { type: mime });
            triggerBlobDownload(blob, `${bookName}_Page_${String(pageNum).padStart(3, '0')}.${ext}`);
        }

        async function buildDirectPDF() {
            const orderedNums = [];
            for (let p = startPageNum; p <= maxPages; p++) {
                if (collectedPages.has(p)) orderedNums.push(p);
            }
            if (orderedNums.length === 0) {
                log(['empty'], '#e74c3c');
                return false;
            }

            const jspdfLib = await ensureJsPDF();
            if (!jspdfLib || !jspdfLib.jsPDF) {
                log(['noJsPdf'], '#e74c3c');
                return false;
            }

            log(['build', orderedNums.length], '#9b59b6');
            const { jsPDF } = jspdfLib;

            const first = collectedPages.get(orderedNums[0]);
            const orient0 = first.width > first.height ? 'landscape' : 'portrait';

            const pdf = new jsPDF({
                orientation: orient0,
                unit: 'px',
                format: [first.width, first.height],
                hotfixes: ['px_scaling']
            });

            for (let i = 0; i < orderedNums.length; i++) {
                const pNum = orderedNums[i];
                const p = collectedPages.get(pNum);
                const orient = p.width > p.height ? 'landscape' : 'portrait';

                if (i > 0) {
                    pdf.addPage([p.width, p.height], orient);
                }

                let imgBytes = p.uint8;
                let fmt = p.format || 'JPEG';
                if (fmt === 'WEBP') {
                    imgBytes = await convertUint8ToJpegBytes(imgBytes, fmt, p.width, p.height);
                    fmt = 'JPEG';
                }

                pdf.addImage(imgBytes, fmt, 0, 0, p.width, p.height, undefined, 'FAST');
                collectedPages.set(pNum, null);

                // Yield smoothly every 5 pages so UI stays 100% responsive while compiling PDF
                if (i % 5 === 0 || i === orderedNums.length - 1) {
                    log(['adding', i + 1, orderedNums.length], '#9b59b6');
                    await fastWait(1);
                }
            }

            collectedPages.clear();
            log(['saving', bookName], '#27ae60');

            if (typeof pdf.output === 'function') {
                const pdfBlob = pdf.output('blob');
                triggerBlobDownload(pdfBlob, `${bookName}.pdf`);
            } else {
                pdf.save(`${bookName}.pdf`);
            }

            document.title = originalTitle;
            const elapsed = ((Date.now() - runStartTime) / 1000).toFixed(1);
            log(['savedPdf', bookName, orderedNums.length, elapsed], '#27ae60');
            notifyDone(`${bookName}.pdf`, t('savedPdf', bookName, orderedNums.length, elapsed));
            return true;
        }

        async function triggerCleanPrint() {
            ensurePrintStyles();
            document.title = bookName;

            const parent = panel.parentNode;
            const nextSib = panel.nextSibling;
            panel.remove();
            if (launcherBtn && launcherBtn.parentNode) launcherBtn.remove();

            const restore = () => {
                if (parent && !document.getElementById(panelId)) {
                    parent.insertBefore(panel, nextSib);
                }
                if (launcherBtn && !document.getElementById(launcherId)) {
                    document.body.appendChild(launcherBtn);
                }
                document.querySelectorAll('.outer_page.sd-print-excluded').forEach(el => {
                    el.classList.remove('sd-print-excluded');
                });
                document.title = originalTitle;
            };

            window.addEventListener('afterprint', restore, { once: true });
            await fastWait(150);
            window.print();
        }

        // Check whether current live DOM has invisible OCR vs genuine visible HTML text
        function isOcrTransparentInDom() {
            try {
                const p1 = document.querySelector(config.selectors.pageContainer(1)) || document.querySelector(config.selectors.pageContainer(2));
                if (!p1) return false;
                const tl = p1.querySelector(config.selectors.textLayer);
                return Boolean(tl && !hasVisiblePageText(p1));
            } catch (e) {
                return false;
            }
        }

        async function runAcquisition(token) {
            const concurrency = Math.max(1, Math.min(6, parseInt(concurrencySelect.value, 10) || defaultConcurrency));
            const docId = getDocumentId();
            const wantManifest = downloadMode !== 'print' && (inContentMode || (autoEmbedToggle && autoEmbedToggle.checked));

            // Step 1: Build zero-DOM manifest from current document or lightweight HTTP fetch of /embeds/{docId}/content
            let manifest = { pages: new Map(), totalPages: 0 };
            if (wantManifest && docId) {
                log(['fetchingManifest'], '#f39c12');
                if (inContentMode) {
                    manifest = parseEmbedManifest('', document, pageWin);
                } else {
                    try {
                        const res = await fetch(`${window.location.origin}/embeds/${docId}/content`, { credentials: 'omit' });
                        if (res.ok) {
                            const html = await res.text();
                            manifest = parseEmbedManifest(html, null, null);
                        }
                    } catch (e) {}
                    if (manifest.pages.size === 0) {
                        manifest = parseEmbedManifest('', document, pageWin);
                    }
                }
            }

            if (!isRunning || token !== runToken) return;

            if (manifest.totalPages > 0 && manifest.totalPages < 9999 && parseInt(endInput.value, 10) === initialMax && maxPages === initialMax) {
                maxPages = manifest.totalPages;
                endInput.value = String(maxPages);
            }

            const totalTarget = Math.max(1, maxPages - startPageNum + 1);
            const ocrIsTransparent = isOcrTransparentInDom();
            const taskQueue = createAsyncQueue();
            let fatalError = null;
            let imageClickLock = Promise.resolve();
            let canvasCaptureLock = Promise.resolve();
            let verifiedDocType = false;

            const isAlreadyDone = (p) => collectedPages.has(p) || processedImagesSet.has(p);

            // Step 2: Classify pages into direct network tasks vs DOM fallback tasks
            const domFallbackPages = [];
            for (let p = startPageNum; p <= maxPages; p++) {
                if (isAlreadyDone(p)) continue;

                const mEntry = manifest.pages.get(p);
                if (downloadMode !== 'print' && mEntry && (mEntry.imgSrc || mEntry.contentUrl)) {
                    taskQueue.push({ type: 'manifest', pageNum: p, entry: mEntry });
                    continue;
                }

                // Check if page is already directly in current unblurred DOM
                const domPage = document.querySelector(config.selectors.pageContainer(p));
                const domOuter = document.querySelector(config.selectors.outerContainer(p));
                const isBlurred = Boolean(domOuter && domOuter.classList.contains('blurred_page'));
                if (downloadMode !== 'print' && domPage && !isBlurred) {
                    const found = findBestPageImage(domPage);
                    const hasText = hasVisiblePageText(domPage);
                    if (found.src && !found.src.startsWith('data:') && !found.src.includes('loading') && !hasText && found.isFullPage) {
                        taskQueue.push({ type: 'image-url', pageNum: p, src: found.src, pageEl: domPage });
                        continue;
                    }
                }

                domFallbackPages.push(p);
            }

            // Step 3: Gentle DOM scanner ONLY for pages without direct manifest URLs
            const domScannerPromise = (async () => {
                for (const p of domFallbackPages) {
                    if (!isRunning || token !== runToken || fatalError) break;
                    currentPageNum = p;

                    if (downloadMode === 'print') {
                        log(['scanning', completedCount + 1, totalTarget], '#fff');
                    }

                    const pageEl = await resolveDomPageGently(p, token);
                    if (!pageEl) {
                        if (isRunning && token === runToken && !fatalError) {
                            failedPage = p;
                            fatalError = { key: 'failed', pageNum: p };
                        }
                        break;
                    }

                    if (!verifiedDocType) {
                        verifiedDocType = true;
                        const vt = detectDocumentType(originalTitle);
                        if (vt !== docType) {
                            docType = vt;
                            isDocx = docType === 'docx';
                            updateDocBadge();
                        }
                    }

                    if (downloadMode === 'print') {
                        completedCount++;
                        updateProgress();
                        continue;
                    }

                    const found = findBestPageImage(pageEl);
                    const hasText = hasVisiblePageText(pageEl);
                    if (found.src && !found.src.startsWith('data:') && !found.src.includes('loading') && !hasText && found.isFullPage) {
                        taskQueue.push({ type: 'image-url', pageNum: p, src: found.src, pageEl });
                    } else {
                        taskQueue.push({ type: 'dom-capture', pageNum: p, pageEl });
                    }
                }
                taskQueue.close();
            })();

            // Step 4: Parallel worker pool (0% CPU when waiting)
            const workerLoop = async () => {
                while (isRunning && token === runToken && !fatalError) {
                    const { value: task, done } = await taskQueue.pop();
                    if (done || !task) break;
                    if (!isRunning || token !== runToken || fatalError) break;

                    try {
                        let pageObj = null;
                        if (task.type === 'manifest') {
                            let imgSrc = task.entry.imgSrc;
                            let isFullPageImg = Boolean(task.entry.isFullPageImg);
                            let hasTextSpans = Boolean(task.entry.hasTextSpans);

                            if (!imgSrc && task.entry.contentUrl) {
                                const jsonpText = await fetchTextAsset(task.entry.contentUrl);
                                const fragHtml = extractHtmlFromJsonp(jsonpText);
                                const parsed = parsePageFragment(fragHtml, task.entry.width);
                                imgSrc = parsed.imgSrc;
                                isFullPageImg = parsed.isFullPageImg;
                                hasTextSpans = parsed.hasTextSpans;
                            }

                            if (imgSrc && isFullPageImg && (!hasTextSpans || ocrIsTransparent || !inContentMode)) {
                                if (hasTextSpans && !inContentMode && task.pageNum === startPageNum) {
                                    isDocx = true;
                                    docType = 'docx';
                                    updateDocBadge();
                                }
                                pageObj = await fetchImageEntry(imgSrc, task.entry.width, task.entry.height, null, task.pageNum);
                            } else {
                                // Text-only or visible mixed page without full raster image -> fall back to DOM capture
                                const pRun = canvasCaptureLock.then(async () => {
                                    if (!isRunning || token !== runToken) return null;
                                    const domWaitMs = inContentMode
                                        ? config.pageTimeout
                                        : (document.querySelector(config.selectors.outerContainer(task.pageNum)) ? 1200 : 100);
                                    const pageEl = await resolveDomPageGently(task.pageNum, token, domWaitMs);
                                    if (!pageEl) {
                                        if (!inContentMode && hasTextSpans) {
                                            throw new Error('NEED_CONTENT_MODE_DOCX');
                                        }
                                        throw new Error(`Page ${task.pageNum} unavailable`);
                                    }
                                    return await captureDomPageObject(pageEl, task.pageNum);
                                });
                                canvasCaptureLock = pRun.catch(() => {});
                                pageObj = await pRun;
                            }
                        } else if (task.type === 'image-url') {
                            pageObj = await fetchImageEntry(task.src, 0, 0, task.pageEl, task.pageNum);
                        } else {
                            const pRun = canvasCaptureLock.then(() => captureDomPageObject(task.pageEl, task.pageNum));
                            canvasCaptureLock = pRun.catch(() => {});
                            pageObj = await pRun;
                        }

                        if (!isRunning || token !== runToken) break;

                        if (downloadMode === 'jspdf' && pageObj) {
                            collectedPages.set(task.pageNum, pageObj);
                        } else if (downloadMode === 'images' && pageObj) {
                            imageClickLock = imageClickLock.then(async () => {
                                if (!isRunning || token !== runToken) return;
                                await saveSingleImage(pageObj, task.pageNum);
                                processedImagesSet.add(task.pageNum);
                                await fastWait(80);
                            });
                            await imageClickLock;
                        }

                        completedCount++;
                        updateProgress();
                        log(['downloading', completedCount, totalTarget], '#27ae60');
                    } catch (err) {
                        if (!fatalError) {
                            failedPage = task.pageNum;
                            const msg = err && err.message ? err.message : '';
                            if (msg === 'NEED_CONTENT_MODE_DOCX') {
                                fatalError = { key: 'needContentModeDocx', pageNum: task.pageNum };
                            } else {
                                const isCors = /cors|network|failed to fetch|load failed|tainted|http/i.test(msg);
                                fatalError = { key: isCors ? 'corsWarn' : 'failed', pageNum: task.pageNum };
                            }
                            taskQueue.close();
                        }
                        break;
                    }
                }
            };

            const workers = [];
            if (downloadMode !== 'print') {
                for (let w = 0; w < concurrency; w++) {
                    workers.push(workerLoop());
                }
            }

            await Promise.all([domScannerPromise, ...workers]);
            await imageClickLock;

            if (!isRunning || token !== runToken) return;

            if (fatalError) {
                isRunning = false;
                stopPiP();
                releaseBackgroundLock();
                setAction('resume');
                goBtn.style.background = '#1abc9c';
                startInput.value = String(failedPage || startPageNum);
                log([fatalError.key, fatalError.pageNum], '#e74c3c');
                updateLauncherLabel();
                return;
            }

            goBtn.disabled = true;
            isRunning = false;
            stopPiP();
            releaseBackgroundLock();
            progressBar.style.width = '100%';
            progressPercent.textContent = '100%';
            startInput.value = String(startPageNum);

            if (downloadMode === 'jspdf') {
                const ok = await buildDirectPDF();
                setAction(ok ? 'done' : 'resume');
                goBtn.style.background = ok ? '#27ae60' : '#e67e22';
            } else if (downloadMode === 'print') {
                log(['printing'], '#27ae60');
                ensurePrintStyles();

                document.querySelectorAll('.outer_page').forEach(outer => {
                    const m = (outer.id || '').match(/outer_page_(\d+)/);
                    if (m) {
                        const p = parseInt(m[1], 10);
                        if (p < startPageNum || p > maxPages) {
                            outer.classList.add('sd-print-excluded');
                        } else {
                            outer.classList.remove('sd-print-excluded');
                        }
                    }
                });

                window.scrollTo(0, 0);
                await fastWait(150);

                setAction('reprint');
                goBtn.style.background = '#27ae60';
                await triggerCleanPrint();
            } else {
                const elapsed = ((Date.now() - runStartTime) / 1000).toFixed(1);
                document.title = originalTitle;
                log(['savedImages', totalTarget, elapsed], '#27ae60');
                notifyDone(bookName, t('savedImages', totalTarget, elapsed));
                setAction('done');
                goBtn.style.background = '#27ae60';
            }
            updateLauncherLabel();
        }

        goBtn.onclick = async () => {
            if (action === 'reprint') {
                await triggerCleanPrint();
                return;
            }

            if (isRunning) {
                goBtn.disabled = true;
                isRunning = false;
                runToken++;
                stopPiP();
                releaseBackgroundLock();
                setAction('resume');
                goBtn.style.background = '#1abc9c';
                document.title = originalTitle;
                startInput.value = String(Math.min(maxPages, currentPageNum || startPageNum));
                log(['paused', currentPageNum], '#f39c12');
                updateLauncherLabel();
                goBtn.disabled = false;
                return;
            }

            const parsedStart = Math.max(1, parseInt(startInput.value, 10) || 1);
            const parsedEnd = Math.max(1, parseInt(endInput.value, 10) || initialMax);
            if (parsedStart > parsedEnd) {
                log(['invalidRange'], '#e74c3c');
                return;
            }

            startInput.value = String(parsedStart);
            endInput.value = String(parsedEnd);

            if (action !== 'resume') {
                startPageNum = parsedStart;
                maxPages = parsedEnd;
                collectedPages = new Map();
                processedImagesSet = new Set();
                completedCount = 0;
                failedPage = null;
                runStartTime = Date.now();
            } else {
                maxPages = parsedEnd;
                completedCount = Math.max(collectedPages.size, processedImagesSet.size);
                failedPage = null;
                if (!runStartTime) runStartTime = Date.now();
            }

            currentPageNum = startPageNum;
            isRunning = true;
            const myToken = ++runToken;

            ensureJsPDF();
            activatePiP();
            acquireBackgroundLock();

            setAction('pause');
            goBtn.style.background = '#e74c3c';
            log(['starting'], '#fff');
            updateProgress();

            try {
                await runAcquisition(myToken);
            } finally {
                goBtn.disabled = false;
            }
        };

        return panel;
    }

    function togglePanel() {
        const curDocId = getDocumentId();
        if (panelSingleton && panelDocId !== curDocId && typeof activeAbortHandler === 'function') {
            activeAbortHandler();
        }
        if (panelSingleton && !panelSingleton.isConnected && document.body) {
            document.body.appendChild(panelSingleton);
        }
        if (panelSingleton) {
            panelSingleton.style.display = panelSingleton.style.display === 'none' ? 'block' : 'none';
            return;
        }
        panelDocId = curDocId;
        panelSingleton = createPanelSession();
    }

    function createLauncher() {
        const existing = document.getElementById(launcherId);
        if (existing) {
            launcherBtn = existing;
            return;
        }
        const btn = document.createElement('button');
        btn.id = launcherId;
        btn.innerHTML = '&#11015; ' + escapeHtml(t('download'));
        btn.title = t('launcherTitle');
        btn.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:2147483647;padding:12px 20px;background-color:#1abc9c;color:white;border:none;border-radius:30px;cursor:pointer;font-size:14px;font-weight:bold;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 4px 15px rgba(0,0,0,0.3);transition:transform 0.2s,background 0.2s;';

        btn.onmouseover = () => {
            btn.style.transform = 'scale(1.05)';
            btn.style.backgroundColor = '#16a085';
        };
        btn.onmouseout = () => {
            btn.style.transform = 'scale(1)';
            btn.style.backgroundColor = '#1abc9c';
        };
        btn.onclick = togglePanel;

        launcherBtn = btn;
        document.body.appendChild(btn);

        // Keep launcher attached if Scribd's React SPA re-renders document.body
        if (typeof MutationObserver === 'function' && document.body) {
            const obs = new MutationObserver(() => {
                if (forbiddenPaths.some(path => window.location.pathname.startsWith(path))) return;
                if (launcherBtn && !launcherBtn.isConnected && document.body) {
                    document.body.appendChild(launcherBtn);
                }
            });
            obs.observe(document.body, { childList: true });
        }
    }

    if (AUTO_OPEN_PANEL) {
        const prevPanel = document.getElementById(panelId);
        if (prevPanel && prevPanel.parentNode) prevPanel.parentNode.removeChild(prevPanel);
        togglePanel();
    } else {
        createLauncher();
    }
})();
