// ==UserScript==
// @name         Scribd Downloader Ultra
// @namespace    https://github.com/AllLiveSupport
// @version      3.6
// @description  Intelligent multi-mode downloader for Scribd. Supports scanned books (exact page dimensions, landscape/portrait, zero A4 margins), mixed/text PDFs, vector browser print, and individual JPG export across Scribd subdomains.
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

    const LANG_ORDER = ['en', 'tr', 'fr', 'zh'];
    const MESSAGES = {
        download: ['Download', 'İndir', 'Télécharger', '下载'],
        launcherTitle: ['Toggle Scribd Downloader Ultra', 'Scribd Downloader Ultra Aç/Kapat', 'Afficher/Masquer Scribd Downloader Ultra', '打开/关闭 Scribd Downloader Ultra'],
        active: ['✓ Content mode active', '✓ İçerik modu aktif', '✓ Mode contenu actif', '✓ 已启用内容模式'],
        switchMode: ['⚡ Switch to content mode', '⚡ İçerik moduna geç', '⚡ Passer en mode contenu', '⚡ 切换到内容模式'],
        type: ['Detected type', 'Otomatik tespit', 'Détection auto', '文档类型'],
        text: ['Text / DOCX (Vector)', 'Metin / DOCX (Vektörel)', 'Texte / DOCX (Vectoriel)', '文字 / DOCX (矢量)'],
        book: ['Illustrated book (Full page)', 'Resimli kitap (Tam sayfa)', 'Livre imagé (Page entière)', '图文书籍 (整页)'],
        docxTip: ['Tip: Vector Print creates selectable text PDFs for DOCX files.', 'İpucu: Metin seçilebilir DOCX için Vektör Baskı önerilir.', 'Astuce : Impression vectorielle recommandée pour les DOCX.', '提示：DOCX 文档建议使用浏览器打印以保留可选中文字。'],
        mode: ['Download mode (Default: Books)', 'İndirme modu (Varsayılan: Kitaplar)', 'Mode de téléchargement (Défaut : Livres)', '下载模式 (默认：书籍)'],
        pdf: ['AUTO PDF (Full page / Native ratio)', 'AUTO PDF (Tam sayfa / Yatay-Dikey)', 'PDF AUTO (Page entière / Paysage-Portrait)', 'AUTO PDF (整页 / 自适应宽高)'],
        defaultMode: ['Default', 'Varsayılan', 'Par défaut', '默认'],
        print: ['Vector print (DOCX / Tables)', 'Vektör baskı (DOCX / Tablolar)', 'Impression vectorielle (DOCX / Tableaux)', '矢量打印 (DOCX / 表格)'],
        images: ['Images (Individual JPG)', 'Görseller (Tek tek JPG)', 'Images (JPG individuels)', '逐页图片 (单独 JPG)'],
        first: ['Start page', 'Başlangıç', 'Page début', '起始页'],
        last: ['End page', 'Bitiş', 'Page fin', '结束页'],
        doc: ['Doc:', 'Belge:', 'Doc :', '文档：'],
        pipLabel: ['PiP background keep-alive', 'PiP arka plan koruması', 'Maintien PiP en arrière-plan', '画中画后台防休眠'],
        ready: ['Ready', 'Hazır', 'Prêt', '就绪'],
        start: ['START DOWNLOAD', 'İNDİRMEYİ BAŞLAT', 'DÉMARRER LE TÉLÉCHARGEMENT', '开始下载'],
        pause: ['PAUSE', 'DURAKLAT', 'PAUSE', '暂停'],
        resume: ['RESUME', 'DEVAM ET', 'CONTINUER', '继续'],
        done: ['COMPLETED', 'TAMAMLANDI', 'TERMINÉ', '已完成'],
        reprint: ['OPEN PRINT DIALOG', 'BASKI PENCERESİNİ AÇ', "OUVRIR L'IMPRESSION", '打开打印窗口'],
        jspdfHint: ['Builds a full-bleed PDF matching each page size and orientation without A4 margins.', 'Her sayfa kendi orijinal boyutunda (yatay/dikey, A4 boşluksuz) direkt PDF olarak iner.', 'Génère un PDF pleine page fidèle aux dimensions et orientations originales sans marges A4.', '按每页原始尺寸和方向直接生成无边距 PDF（不弹出打印窗口）。'],
        printHint: ['Uses browser print engine for crisp selectable vector text and tables.', 'DOCX ve tablolu belgeler için tarayıcı baskı motoruyla vektörel PDF üretir.', "Utilise l'impression du navigateur pour un PDF vectoriel net (DOCX et tableaux).", '调用浏览器打印引擎导出可选中文字的矢量 PDF。'],
        imagesHint: ['Downloads each page separately as a high-resolution JPG file.', 'Her sayfayı ayrı ayrı yüksek kaliteli JPG olarak indirir.', 'Télécharge chaque page séparément en fichier JPG haute résolution.', '将每一页单独保存为高分辨率 JPG 图片。'],
        page: ['Page {0} / {1}', 'Sayfa {0} / {1}', 'Page {0} / {1}', '第 {0} / {1} 页'],
        missingDocId: ['Could not detect document ID from URL.', 'URL üzerinden belge kimliği tespit edilemedi.', "Impossible de détecter l'ID du document depuis l'URL.", '无法从当前网址识别文档 ID。'],
        invalidRange: ['Please enter a valid page range (Start <= End).', 'Lütfen geçerli bir sayfa aralığı girin (Başlangıç <= Bitiş).', 'Veuillez saisir une plage de pages valide (Début <= Fin).', '请输入有效的页码范围（起始页 <= 结束页）。'],
        noJsPdf: ['Could not load jsPDF library. Check your network or ad-blocker.', 'jsPDF kütüphanesi yüklenemedi. Ağ bağlantınızı veya engelleyiciyi kontrol edin.', 'Impossible de charger la bibliothèque jsPDF. Vérifiez votre réseau ou bloqueur.', '无法加载 jsPDF 库，请检查网络或广告拦截器。'],
        empty: ['No pages could be captured.', 'Hiçbir sayfa yakalanamadı.', "Aucune page n'a pu être collectée.", '未能捕获任何页面。'],
        build: ['Creating PDF ({0} pages)…', 'PDF oluşturuluyor ({0} sayfa)…', 'Création du PDF ({0} pages)…', '正在生成 PDF（共 {0} 页）…'],
        adding: ['Adding page {0} / {1}…', 'PDF ekleniyor: {0} / {1}…', 'Ajout de la page {0} / {1}…', '正在写入第 {0} / {1} 页…'],
        saving: ['Saving PDF…', 'PDF kaydediliyor…', 'Enregistrement du PDF…', '正在保存 PDF…'],
        pdfDoneAlert: ['PDF downloaded with original page dimensions and orientations!', 'PDF orijinal sayfa boyutları ve yönlendirmeleriyle indirildi!', 'Le PDF a été téléchargé avec les dimensions et orientations originales !', 'PDF 已按原始页面尺寸和方向下载完成！'],
        imagesDoneAlert: ['All page images downloaded!', 'Tüm görseller indirildi!', 'Toutes les images ont été téléchargées !', '所有页面图片已下载完成！'],
        printing: ['All pages ready! Opening print dialog…', 'Tüm sayfalar hazır! Baskı penceresi açılıyor…', "Toutes les pages sont prêtes ! Ouverture de l'impression…", '页面已全部加载，正在打开打印窗口…'],
        processing: ['Processing page {0}…', 'Sayfa {0} işleniyor…', 'Traitement de la page {0}…', '正在处理第 {0} 页…'],
        failed: ['Page {0} failed to load. Click Resume to retry.', 'Sayfa {0} yüklenemedi. Tekrar denemek için Devam Et tıklayın.', 'Échec du chargement de la page {0}. Cliquez sur Continuer pour réessayer.', '第 {0} 页加载失败，请点击继续重试。'],
        captured: ['Page {0} captured ({1} ready)', 'Sayfa {0} alındı ({1} hazır)', 'Page {0} capturée ({1} prêtes)', '已获取第 {0} 页（共 {1} 页）'],
        jpg: ['Saving page {0} as JPG…', 'Sayfa {0} JPG kaydediliyor…', 'Enregistrement de la page {0} en JPG…', '正在保存第 {0} 页 JPG…'],
        corsWarn: ['Page {0}: image blocked by CORS. Use Tampermonkey for direct download.', 'Sayfa {0}: görsel CORS engeline takıldı. Doğrudan indirme için Tampermonkey kullanın.', 'Page {0} : image bloquée par CORS. Utilisez Tampermonkey pour le téléchargement direct.', '第 {0} 页图片受 CORS 限制，建议使用 Tampermonkey 脚本直接下载。'],
        paused: ['Paused.', 'Duraklatıldı.', 'Mis en pause.', '已暂停。'],
        promptContentMode: ['Content Mode is recommended to avoid paywall blur. Switch now? (Page will reload)', 'Paywall/bulanıklık engeline takılmamak için İçerik Modu önerilir. Geçilsin mi? (Sayfa yenilenir)', 'Le mode contenu est recommandé pour éviter le flou/paywall. Passer maintenant ? (Rechargement)', '建议切换到内容模式以避免模糊限制。现在切换吗？（页面将刷新）'],
        starting: ['Starting download…', 'İndirme başlatılıyor…', 'Démarrage du téléchargement…', '正在开始下载…'],
        finished: ['Download complete!', 'İndirme tamamlandı!', 'Téléchargement terminé !', '下载完成！']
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
        return String(url)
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
        pollInterval: 100,
        pageTimeout: 20000,
        scrollStep: 600,
        selectors: {
            pageContainer: (num) => `div#page${num}`,
            outerContainer: (num) => `div#outer_page_${num}`,
            image: 'img.absimg, .image_layer img',
            textLayer: '.text_layer',
            pageCount: ['div[data-e2e="total-pages"]', '.pageCount', '.total_pages', '[data-testid="total-pages"]'],
            titleLink: 'a[data-e2e="full-screen-embed"]'
        }
    };

    function getTotalPages() {
        try {
            if (pageWin.docManager) {
                const n = parseInt(pageWin.docManager.numPages || pageWin.docManager.pageCount || pageWin.docManager._numPages, 10);
                if (!isNaN(n) && n > 0) return n;
            }
        } catch (e) {}

        try {
            const outerCount = document.querySelectorAll('.outer_page').length;
            if (outerCount > 0) return outerCount;
        } catch (e) {}

        try {
            for (const selector of config.selectors.pageCount) {
                const el = document.querySelector(selector);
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
            const scripts = document.querySelectorAll('script');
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

        return 9999;
    }

    function hasVisiblePageText(pageEl) {
        const textLayer = pageEl.querySelector(config.selectors.textLayer);
        if (!textLayer) return false;
        const txt = (textLayer.textContent || '').trim();
        if (!txt) return false;
        try {
            const style = window.getComputedStyle(textLayer);
            if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) {
                return false;
            }
            if (style.color === 'transparent' || style.color === 'rgba(0, 0, 0, 0)') {
                const spans = textLayer.querySelectorAll('span');
                for (let i = 0; i < Math.min(spans.length, 10); i++) {
                    const c = window.getComputedStyle(spans[i]).color;
                    if (c && c !== 'transparent' && c !== 'rgba(0, 0, 0, 0)') return true;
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

    function gmFetchBlob(url) {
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
                responseType: 'blob',
                onload: (resp) => {
                    if (resp.status >= 200 && resp.status < 300 && resp.response) {
                        resolve(resp.response);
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
            return await gmFetchBlob(cleanUrl);
        } catch (gmErr) {}

        const res = await fetch(cleanUrl, { credentials: 'omit' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.blob();
    }

    function blobToDataUrl(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('FileReader failed'));
            reader.readAsDataURL(blob);
        });
    }

    function getImageFormat(blob, src) {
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

    async function convertDataUrlToJpeg(dataUrl, width, height) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = width || img.naturalWidth;
                canvas.height = height || img.naturalHeight;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.95));
            };
            img.onerror = () => reject(new Error('Image conversion failed'));
            img.src = dataUrl;
        });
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

    let launcherBtn = null;

    function openPanel() {
        const existingPanel = document.getElementById(panelId);
        if (existingPanel) {
            existingPanel.remove();
            return;
        }

        const originalTitle = document.title;
        const initialMax = getTotalPages();
        const bookInfo = getBookInfo(originalTitle);
        const bookName = bookInfo.slug;
        const inContentMode = isContentMode();
        let docType = detectDocumentType(originalTitle);
        let isDocx = docType === 'docx';

        const panel = document.createElement('div');
        panel.id = panelId;
        panel.style.cssText = 'position:fixed;top:15px;right:15px;width:350px;background:#1a1a1a;color:#f0f0f0;padding:16px;border:2px solid #1abc9c;z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,0.85);font-size:12px;border-radius:10px;';

        panel.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;border-bottom:1px solid #333;padding-bottom:8px;margin-bottom:12px;">
                <h3 style="margin:0;color:#1abc9c;font-size:13px;font-weight:bold;letter-spacing:0.4px;display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                    <span>SCRIBD DOWNLOADER</span>
                    <span style="font-size:10px;background:#1abc9c;color:#111;padding:2px 5px;border-radius:3px;font-weight:bold;">v3.6 ULTRA</span>
                </h3>
                <div style="display:flex;align-items:center;gap:6px;">
                    <select id="sd-language" aria-label="Language" style="background:#2b2b2b;color:#eee;border:1px solid #444;border-radius:4px;padding:2px 4px;font-size:10px;cursor:pointer;">
                        <option value="en">EN</option>
                        <option value="tr">TR</option>
                        <option value="fr">FR</option>
                        <option value="zh">中文</option>
                    </select>
                    <button id="sd-close" style="background:none;border:none;color:#888;cursor:pointer;font-size:18px;font-weight:bold;line-height:1;padding:0 2px;">&times;</button>
                </div>
            </div>

            <button id="sd-content" ${inContentMode ? 'disabled' : ''} style="width:100%;background:${inContentMode ? '#27ae60' : '#e67e22'};color:#fff;border:none;padding:9px;cursor:${inContentMode ? 'not-allowed' : 'pointer'};font-weight:bold;font-size:11px;border-radius:5px;margin-bottom:10px;opacity:${inContentMode ? '0.75' : '1'};transition:opacity 0.2s;"></button>

            <div style="margin-bottom:10px;background:#242424;padding:8px 10px;border-radius:6px;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                    <span data-msg="type" style="color:#aaa;font-size:10px;font-weight:bold;"></span>
                    <span id="sd-doc-badge" style="font-size:10px;font-weight:bold;padding:3px 7px;border-radius:4px;background:${isDocx ? '#9b59b6' : '#27ae60'};color:#fff;"></span>
                </div>
                <div id="sd-docx-tip" style="display:${isDocx ? 'block' : 'none'};margin-top:6px;font-size:10px;color:#d2b4de;line-height:1.3;"></div>
            </div>

            <div style="margin-bottom:10px;background:#242424;padding:10px;border-radius:6px;">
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

            <div style="margin-bottom:10px;background:#242424;padding:10px;border-radius:6px;display:flex;justify-content:space-between;gap:8px;">
                <div style="flex:1;text-align:center;">
                    <span data-msg="first" style="color:#aaa;display:block;margin-bottom:3px;font-size:10px;"></span>
                    <input type="number" id="sd-start" value="1" min="1" max="${initialMax}" style="width:100%;box-sizing:border-box;background:#333;color:#fff;border:1px solid #555;padding:4px;border-radius:4px;text-align:center;font-weight:bold;">
                </div>
                <div style="flex:1;text-align:center;">
                    <span data-msg="last" style="color:#aaa;display:block;margin-bottom:3px;font-size:10px;"></span>
                    <input type="number" id="sd-end" value="${initialMax}" min="1" max="${initialMax}" style="width:100%;box-sizing:border-box;background:#333;color:#fff;border:1px solid #555;padding:4px;border-radius:4px;text-align:center;font-weight:bold;">
                </div>
            </div>

            <div style="margin-bottom:8px;background:#242424;padding:6px 10px;border-radius:4px;color:#888;font-size:10px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                <span data-msg="doc"></span> <span id="sd-doc-name" style="color:#1abc9c;font-weight:bold;"></span>
            </div>

            <label style="margin-bottom:10px;display:flex;align-items:center;justify-content:center;gap:6px;font-size:10px;color:#bbb;cursor:pointer;user-select:none;">
                <input type="checkbox" id="sd-pip-toggle" checked style="accent-color:#1abc9c;cursor:pointer;">
                <span data-msg="pipLabel"></span>
            </label>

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
            <div id="sd-hint" style="font-size:10px;color:#888;text-align:center;margin-top:6px;line-height:1.35;"></div>
        `;
        document.body.appendChild(panel);

        document.getElementById('sd-doc-name').textContent = bookName;

        let isRunning = false;
        let pageCounter = 1;
        let startPageNum = 1;
        let maxPages = initialMax;
        let downloadMode = 'jspdf';
        let action = 'start';
        let statusState = ['ready'];
        let collectedPages = [];
        let pipInterval = null;
        let pipVideo = null;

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
        const docxTipEl = document.getElementById('sd-docx-tip');
        const contentBtn = document.getElementById('sd-content');
        const langSelect = document.getElementById('sd-language');
        const pipToggle = document.getElementById('sd-pip-toggle');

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

        function renderLanguage() {
            if (launcherBtn) {
                launcherBtn.innerHTML = '&#11015; ' + escapeHtml(t('download'));
                launcherBtn.title = t('launcherTitle');
            }
            panel.lang = language;
            panel.querySelectorAll('[data-msg]').forEach(el => {
                el.textContent = t(el.getAttribute('data-msg'));
            });
            contentBtn.textContent = t(inContentMode ? 'active' : 'switchMode');
            updateDocBadge();
            setMode(downloadMode);
            setAction(action);
            statusEl.textContent = t(...statusState);
            if (action === 'start') {
                progressText.textContent = t('ready');
            } else {
                progressText.textContent = t('page', Math.min(pageCounter, maxPages), maxPages);
            }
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
                    alert(t('missingDocId'));
                }
            };
        }

        const wait = (ms) => new Promise(r => setTimeout(r, ms));

        const log = (msgArgs, color = '#1abc9c') => {
            statusState = Array.isArray(msgArgs) ? msgArgs : [msgArgs];
            statusEl.textContent = t(...statusState);
            statusEl.style.color = color;
            if (isRunning && downloadMode !== 'print') {
                document.title = `[${Math.min(pageCounter, maxPages)}/${maxPages}] ${bookName}`;
            }
        };

        const updateProgress = () => {
            const total = maxPages - startPageNum + 1;
            const current = pageCounter - startPageNum;
            const percent = total > 0 ? Math.min(100, Math.max(0, (current / total) * 100)) : 0;
            progressBar.style.width = percent + '%';
            progressPercent.textContent = Math.round(percent) + '%';
            progressText.textContent = t('page', Math.min(pageCounter, maxPages), maxPages);
        };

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
            }
        }

        function activatePiP() {
            if (!pipToggle.checked) return;
            if (pipVideo) return;
            try {
                const canvas = document.createElement('canvas');
                if (typeof canvas.captureStream !== 'function') return;
                canvas.width = 300;
                canvas.height = 100;
                const ctx = canvas.getContext('2d');
                if (!ctx) return;

                const drawFrame = () => {
                    ctx.fillStyle = '#111';
                    ctx.fillRect(0, 0, 300, 100);
                    ctx.fillStyle = '#1abc9c';
                    ctx.font = 'bold 20px monospace';
                    ctx.fillText(`Page: ${Math.min(pageCounter, maxPages)} / ${maxPages}`, 20, 48);
                    ctx.fillStyle = '#ddd';
                    ctx.font = '12px sans-serif';
                    ctx.fillText('Background Active', 20, 76);
                };
                drawFrame();

                pipInterval = setInterval(() => {
                    if (!isRunning) {
                        stopPiP();
                        return;
                    }
                    drawFrame();
                }, 1000);

                const video = document.createElement('video');
                video.muted = true;
                video.playsInline = true;
                video.srcObject = canvas.captureStream(10);
                video.autoplay = true;
                pipVideo = video;

                if (typeof video.requestPictureInPicture === 'function') {
                    video.onloadedmetadata = async () => {
                        try {
                            await video.play();
                            if (isRunning && document.pictureInPictureEnabled) {
                                await video.requestPictureInPicture();
                            }
                        } catch (e) {
                            stopPiP();
                        }
                    };
                }
            } catch (e) {
                stopPiP();
            }
        }

        document.getElementById('sd-close').onclick = () => {
            isRunning = false;
            stopPiP();
            document.title = originalTitle;
            panel.remove();
        };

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

        async function resolvePage(pageNum, timeoutMs = config.pageTimeout) {
            const selector = config.selectors.pageContainer(pageNum);
            const outerSelector = config.selectors.outerContainer(pageNum);
            let pageEl = document.querySelector(selector);
            let outerEl = document.querySelector(outerSelector);
            const scroller = document.querySelector('.document_scroller') || document.documentElement || window;

            const start = Date.now();
            let scrollAttempt = 0;
            let lastSignature = '';
            let stableSince = 0;

            while (Date.now() - start < timeoutMs) {
                if (!isRunning) return null;

                if (!outerEl) outerEl = document.querySelector(outerSelector);
                if (!pageEl) pageEl = document.querySelector(selector);

                if (pageWin.docManager) {
                    try {
                        if (typeof pageWin.docManager.lazyLoad === 'function') pageWin.docManager.lazyLoad();
                        if (typeof pageWin.docManager.scrollToPage === 'function') pageWin.docManager.scrollToPage(pageNum);
                        if (typeof pageWin.docManager.gotoPage === 'function') pageWin.docManager.gotoPage(pageNum);
                    } catch (e) {}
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
                    outerEl.scrollIntoView({ block: 'center', behavior: 'auto' });
                    if (scroller.dispatchEvent) scroller.dispatchEvent(new Event('scroll'));
                    window.dispatchEvent(new Event('scroll'));
                    document.dispatchEvent(new Event('scroll'));
                    await wait(180);

                    pageEl = document.querySelector(selector);
                    if (!pageEl) {
                        scrollAttempt++;
                        const step = scrollAttempt % 2 === 0 ? 80 : -80;
                        if (scroller.scrollBy) scroller.scrollBy(0, step);
                        else window.scrollBy(0, step);

                        if (scroller.dispatchEvent) scroller.dispatchEvent(new Event('scroll'));
                        window.dispatchEvent(new Event('scroll'));
                        await wait(180);
                        continue;
                    }
                }

                const textLayer = pageEl.querySelector(config.selectors.textLayer);
                const wasBlurred = outerEl.classList.contains('blurred_page');
                if (wasBlurred) {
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

                const allImgsLoaded = imgs.length === 0 || imgs.every(img => img.complete && img.naturalWidth > 0);
                const hasText = Boolean(textLayer && (textLayer.textContent || '').trim().length > 0);

                if (hasText && document.fonts && document.fonts.ready) {
                    await document.fonts.ready;
                }

                const background = pageEl.querySelector('[style*="background-image"]');
                if (allImgsLoaded && (imgs.length > 0 || hasText || background || pageEl.children.length > 0)) {
                    const sig = `${imgs.map(i => i.src).join('|')}::${hasText ? (textLayer.textContent || '').length : 0}`;
                    if (sig !== lastSignature) {
                        lastSignature = sig;
                        stableSince = Date.now();
                    }
                    if (Date.now() - stableSince >= 150) {
                        return pageEl;
                    }
                }

                await wait(config.pollInterval);
            }

            return pageEl || null;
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

        async function fetchImageObject(pageEl, pageNum) {
            const found = findBestPageImage(pageEl);
            if (!found.src) return null;

            const blob = await fetchAssetBlob(found.src);
            const dims = await measureBlobImage(blob);
            let width = dims.width;
            let height = dims.height;

            if (!width && found.bestImg && found.bestImg.naturalWidth > 0) {
                width = found.bestImg.naturalWidth;
                height = found.bestImg.naturalHeight;
            }
            if (!width || !height) {
                const style = (found.bestImg && found.bestImg.getAttribute('style')) || (pageEl.getAttribute('style')) || '';
                const wMatch = style.match(/width:\s*(\d+)px/i);
                const hMatch = style.match(/height:\s*(\d+)px/i);
                width = wMatch ? parseInt(wMatch[1], 10) : (pageEl.offsetWidth || 900);
                height = hMatch ? parseInt(hMatch[1], 10) : (pageEl.offsetHeight || 1200);
            }

            return {
                blob,
                width,
                height,
                format: getImageFormat(blob, found.src),
                src: found.src,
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
                return { blob, width: blank.width, height: blank.height, format: 'JPEG', pageNum };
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

            pageEl.scrollIntoView({ block: 'center', behavior: 'auto' });
            const scale = Math.min(3, Math.max(1.5, 2400 / Math.max(baseW, baseH)));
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
            return {
                blob,
                width: canvas.width,
                height: canvas.height,
                format: 'JPEG',
                pageNum
            };
        }

        async function capturePageForPdf(pageEl, pageNum) {
            const found = findBestPageImage(pageEl);
            const hasText = hasVisiblePageText(pageEl);

            if (found.src && found.isFullPage && !hasText) {
                try {
                    return await fetchImageObject(pageEl, pageNum);
                } catch (e) {
                    if (!hasText) throw e;
                }
            }

            if (!hasText && found.src) {
                return await fetchImageObject(pageEl, pageNum);
            }

            try {
                return await renderPageWithCanvas(pageEl, pageNum);
            } catch (canvasErr) {
                if (found.src) {
                    return await fetchImageObject(pageEl, pageNum);
                }
                throw canvasErr;
            }
        }

        async function buildDirectPDF() {
            if (collectedPages.length === 0) {
                alert(t('empty'));
                return;
            }

            const jspdfLib = await ensureJsPDF();
            if (!jspdfLib || !jspdfLib.jsPDF) {
                alert(t('noJsPdf'));
                return;
            }

            log(['build', collectedPages.length], '#9b59b6');
            const { jsPDF } = jspdfLib;

            const first = collectedPages[0];
            const orient0 = first.width > first.height ? 'landscape' : 'portrait';

            const pdf = new jsPDF({
                orientation: orient0,
                unit: 'px',
                format: [first.width, first.height],
                hotfixes: ['px_scaling']
            });

            for (let i = 0; i < collectedPages.length; i++) {
                const p = collectedPages[i];
                const orient = p.width > p.height ? 'landscape' : 'portrait';

                if (i > 0) {
                    pdf.addPage([p.width, p.height], orient);
                }

                let dataUrl = await blobToDataUrl(p.blob);
                let fmt = p.format || 'JPEG';
                if (fmt === 'WEBP') {
                    dataUrl = await convertDataUrlToJpeg(dataUrl, p.width, p.height);
                    fmt = 'JPEG';
                }

                pdf.addImage(dataUrl, fmt, 0, 0, p.width, p.height, undefined, 'FAST');
                log(['adding', i + 1, collectedPages.length], '#9b59b6');
                await wait(5);
            }

            log(['saving'], '#27ae60');
            pdf.save(`${bookName}.pdf`);
            document.title = originalTitle;
            log(['finished'], '#27ae60');
            alert(t('pdfDoneAlert'));
        }

        async function saveSingleImage(captured, pageNum) {
            const ext = captured.format === 'PNG' ? 'png' : 'jpg';
            const url = URL.createObjectURL(captured.blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${bookName}_Page_${String(pageNum).padStart(3, '0')}.${ext}`;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            }, 1000);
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

            await wait(250);
            window.print();
        }

        async function startLoop() {
            while (isRunning) {
                if (pageCounter > maxPages) {
                    goBtn.disabled = true;
                    isRunning = false;
                    stopPiP();
                    progressBar.style.width = '100%';
                    progressPercent.textContent = '100%';
                    progressText.textContent = t('page', maxPages, maxPages);
                    startInput.value = startPageNum;

                    if (downloadMode === 'jspdf') {
                        await buildDirectPDF();
                        setAction('done');
                        goBtn.style.background = '#27ae60';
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
                        await wait(300);

                        setAction('reprint');
                        goBtn.style.background = '#27ae60';
                        await triggerCleanPrint();
                    } else {
                        log(['finished'], '#27ae60');
                        document.title = originalTitle;
                        alert(t('imagesDoneAlert'));
                        setAction('done');
                        goBtn.style.background = '#27ae60';
                    }
                    break;
                }

                updateProgress();
                log(['processing', pageCounter], '#fff');

                const pageEl = await resolvePage(pageCounter);

                if (!pageEl) {
                    if (!isRunning) break;
                    isRunning = false;
                    stopPiP();
                    setAction('resume');
                    goBtn.style.background = '#1abc9c';
                    log(['failed', pageCounter], '#e74c3c');
                    break;
                }

                if (pageCounter === startPageNum) {
                    const verifiedType = detectDocumentType(originalTitle);
                    if (verifiedType !== docType) {
                        docType = verifiedType;
                        isDocx = docType === 'docx';
                        updateDocBadge();
                    }
                }

                try {
                    if (downloadMode === 'jspdf') {
                        const pageObj = await capturePageForPdf(pageEl, pageCounter);
                        if (pageObj) {
                            collectedPages.push(pageObj);
                            log(['captured', pageCounter, collectedPages.length], '#27ae60');
                        }
                    } else if (downloadMode === 'images') {
                        const imgObj = await fetchImageObject(pageEl, pageCounter);
                        if (imgObj) {
                            log(['jpg', pageCounter], '#27ae60');
                            await saveSingleImage(imgObj, pageCounter);
                            await wait(250);
                        }
                    }
                } catch (err) {
                    isRunning = false;
                    stopPiP();
                    setAction('resume');
                    goBtn.style.background = '#1abc9c';
                    const isCors = /cors|network|failed to fetch|load failed|tainted|http/i.test(err && err.message ? err.message : '');
                    log([isCors ? 'corsWarn' : 'failed', pageCounter], '#e74c3c');
                    break;
                }

                if (pageCounter < maxPages) {
                    pageCounter++;
                    startInput.value = pageCounter;
                    await wait(60);
                } else {
                    pageCounter++;
                }
            }
        }

        goBtn.onclick = async () => {
            if (action === 'reprint') {
                await triggerCleanPrint();
                return;
            }

            if (isRunning) {
                goBtn.disabled = true;
                isRunning = false;
                stopPiP();
                setAction('resume');
                goBtn.style.background = '#1abc9c';
                document.title = originalTitle;
                log(['paused'], '#f39c12');
                return;
            }

            if (action !== 'resume' && !isContentMode()) {
                if (confirm(t('promptContentMode'))) {
                    const docId = getDocumentId();
                    if (docId) {
                        window.location.href = `${window.location.origin}/embeds/${docId}/content`;
                        return;
                    }
                }
            }

            const parsedStart = Math.max(1, parseInt(startInput.value, 10) || 1);
            const parsedEnd = Math.max(1, parseInt(endInput.value, 10) || initialMax);
            if (parsedStart > parsedEnd) {
                alert(t('invalidRange'));
                return;
            }

            startInput.value = parsedStart;
            endInput.value = parsedEnd;
            pageCounter = parsedStart;
            if (action !== 'resume') {
                startPageNum = parsedStart;
                collectedPages = [];
            }
            maxPages = parsedEnd;

            isRunning = true;
            activatePiP();

            setAction('pause');
            goBtn.style.background = '#e74c3c';
            log(['starting'], '#fff');
            updateProgress();

            try {
                await startLoop();
            } finally {
                goBtn.disabled = false;
            }
        };
    }

    function createLauncher() {
        if (document.getElementById(launcherId)) return;
        const btn = document.createElement('button');
        btn.id = launcherId;
        btn.innerHTML = '&#11015; ' + escapeHtml(t('download'));
        btn.title = t('launcherTitle');
        btn.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:999999;padding:12px 20px;background-color:#1abc9c;color:white;border:none;border-radius:30px;cursor:pointer;font-size:14px;font-weight:bold;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 4px 15px rgba(0,0,0,0.3);transition:transform 0.2s,background 0.2s;';

        btn.onmouseover = () => {
            btn.style.transform = 'scale(1.05)';
            btn.style.backgroundColor = '#16a085';
        };
        btn.onmouseout = () => {
            btn.style.transform = 'scale(1)';
            btn.style.backgroundColor = '#1abc9c';
        };
        btn.onclick = openPanel;

        launcherBtn = btn;
        document.body.appendChild(btn);
    }

    if (AUTO_OPEN_PANEL) {
        openPanel();
    } else {
        createLauncher();
    }
})();
