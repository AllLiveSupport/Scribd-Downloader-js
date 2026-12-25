import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const USERSCRIPT_PATH = path.join(rootDir, 'scribd.user.js');
const CONSOLE_PATH = path.join(rootDir, 'Scribd Downloader.txt');
const BOOKMARKLET_PATH = path.join(rootDir, 'Scribd Downloader Bookmark.txt');

const REGEX_PRECEDING_KEYWORDS = new Set([
    'return', 'throw', 'case', 'in', 'of', 'instanceof', 'typeof',
    'void', 'delete', 'await', 'yield', 'new', 'else', 'do'
]);

function isIdentStart(ch) {
    return /[A-Za-z_$]/.test(ch);
}

function isIdentPart(ch) {
    return /[A-Za-z0-9_$]/.test(ch);
}

function needsSpaceBetween(prevChar, nextChar) {
    if (!prevChar || !nextChar) return false;
    if (isIdentPart(prevChar) && isIdentPart(nextChar)) return true;
    if ((prevChar === '+' && nextChar === '+') || (prevChar === '-' && nextChar === '-')) return true;
    if (prevChar === '/' && (nextChar === '/' || nextChar === '*')) return true;
    return false;
}

/**
 * Token-aware single-line JS minifier for browser bookmarklets.
 * Preserves strings, regex literals (including `/` inside `[...]`),
 * template literals (collapsing HTML/CSS whitespace safely), and `%` characters.
 */
export function minifyBookmarkletJS(source) {
    const out = [];
    let i = 0;
    const len = source.length;
    let lastToken = '';
    let lastTokenKind = 'punct'; // 'ident', 'number', 'close', 'punct', 'literal'

    function lastOutChar() {
        for (let k = out.length - 1; k >= 0; k--) {
            const s = out[k];
            if (s.length > 0) return s[s.length - 1];
        }
        return '';
    }

    function pushChunk(chunk, tokenKind, tokenText) {
        if (!chunk) return;
        const prev = lastOutChar();
        if (needsSpaceBetween(prev, chunk[0])) {
            out.push(' ');
        }
        out.push(chunk);
        lastTokenKind = tokenKind;
        lastToken = tokenText ?? chunk;
    }

    function canStartRegex() {
        if (lastTokenKind === 'punct') return true;
        if (lastTokenKind === 'ident' && REGEX_PRECEDING_KEYWORDS.has(lastToken)) return true;
        return false;
    }

    function readTemplateLiteral() {
        let res = '`';
        i++; // skip opening `
        while (i < len) {
            const ch = source[i];
            if (ch === '\\') {
                res += ch + (source[i + 1] || '');
                i += 2;
                continue;
            }
            if (ch === '`') {
                res += '`';
                i++;
                break;
            }
            if (ch === '$' && source[i + 1] === '{') {
                res += '${';
                i += 2;
                let depth = 1;
                const exprStart = i;
                // Extract balanced expression accounting for strings/regex/comments/nested templates
                let expr = '';
                while (i < len && depth > 0) {
                    const c = source[i];
                    const n = source[i + 1] || '';
                    if (c === "'" || c === '"') {
                        expr += readQuotedString(c);
                    } else if (c === '`') {
                        expr += readTemplateLiteral();
                    } else if (c === '/' && n === '/') {
                        i += 2;
                        while (i < len && source[i] !== '\n') i++;
                    } else if (c === '/' && n === '*') {
                        i += 2;
                        while (i < len - 1 && !(source[i] === '*' && source[i + 1] === '/')) i++;
                        i += 2;
                    } else if (c === '{') {
                        depth++;
                        expr += c;
                        i++;
                    } else if (c === '}') {
                        depth--;
                        if (depth === 0) {
                            i++;
                            break;
                        }
                        expr += c;
                        i++;
                    } else {
                        expr += c;
                        i++;
                    }
                }
                void exprStart;
                res += minifyBookmarkletJS(expr) + '}';
                continue;
            }
            if (ch === '\r' || ch === '\n') {
                while (i < len && (source[i] === '\r' || source[i] === '\n' || source[i] === ' ' || source[i] === '\t')) {
                    i++;
                }
                if (res.length > 1 && res[res.length - 1] !== ' ') {
                    res += ' ';
                }
                continue;
            }
            if (ch === ' ' || ch === '\t') {
                while (i < len && (source[i] === ' ' || source[i] === '\t')) {
                    i++;
                }
                if (res[res.length - 1] !== ' ') res += ' ';
                continue;
            }
            res += ch;
            i++;
        }
        return res;
    }

    function readQuotedString(quote) {
        let res = quote;
        i++;
        while (i < len) {
            const ch = source[i];
            if (ch === '\\') {
                res += ch + (source[i + 1] || '');
                i += 2;
                continue;
            }
            res += ch;
            i++;
            if (ch === quote) break;
        }
        return res;
    }

    while (i < len) {
        const ch = source[i];
        const next = source[i + 1] || '';

        // Whitespace
        if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
            i++;
            continue;
        }

        // Line comment
        if (ch === '/' && next === '/') {
            i += 2;
            while (i < len && source[i] !== '\n') i++;
            continue;
        }

        // Block comment
        if (ch === '/' && next === '*') {
            i += 2;
            while (i < len - 1 && !(source[i] === '*' && source[i + 1] === '/')) i++;
            i += 2;
            continue;
        }

        // String literals
        if (ch === "'" || ch === '"') {
            const str = readQuotedString(ch);
            pushChunk(str, 'literal', str);
            continue;
        }

        // Template literal
        if (ch === '`') {
            const tpl = readTemplateLiteral();
            pushChunk(tpl, 'literal', tpl);
            continue;
        }

        // Regex literal
        if (ch === '/' && canStartRegex()) {
            let regex = '/';
            i++;
            let inCharClass = false;
            while (i < len) {
                const c = source[i];
                if (c === '\\') {
                    regex += c + (source[i + 1] || '');
                    i += 2;
                    continue;
                }
                if (c === '[') inCharClass = true;
                else if (c === ']' && inCharClass) inCharClass = false;
                regex += c;
                i++;
                if (c === '/' && !inCharClass) break;
            }
            while (i < len && /[a-z]/i.test(source[i])) {
                regex += source[i];
                i++;
            }
            pushChunk(regex, 'literal', regex);
            continue;
        }

        // Identifiers / keywords
        if (isIdentStart(ch)) {
            let ident = '';
            while (i < len && isIdentPart(source[i])) {
                ident += source[i];
                i++;
            }
            pushChunk(ident, 'ident', ident);
            continue;
        }

        // Numbers
        if (/[0-9]/.test(ch)) {
            let num = '';
            while (i < len && /[0-9a-fA-FxXoObBeE._]/.test(source[i])) {
                num += source[i];
                i++;
            }
            pushChunk(num, 'number', num);
            continue;
        }

        // Multi-char operators that affect ++ / -- or regex detection
        if ((ch === '+' && next === '+') || (ch === '-' && next === '-')) {
            pushChunk(ch + next, 'close', ch + next);
            i += 2;
            continue;
        }

        // Punctuation / operators
        if (ch === ')' || ch === ']') {
            pushChunk(ch, 'close', ch);
            i++;
            continue;
        }

        pushChunk(ch, 'punct', ch);
        i++;
    }

    return out.join('');
}

export function generateArtifacts(userscriptSource) {
    const headerEnd = userscriptSource.indexOf('// ==/UserScript==');
    if (headerEnd === -1) {
        throw new Error('Could not find // ==/UserScript== header marker in scribd.user.js');
    }

    let core = userscriptSource.slice(headerEnd + '// ==/UserScript=='.length).trimStart();

    if (!core.includes('const AUTO_OPEN_PANEL = false;')) {
        throw new Error('Could not find const AUTO_OPEN_PANEL = false; in scribd.user.js');
    }

    core = core
        .replace('const AUTO_OPEN_PANEL = false;', 'const AUTO_OPEN_PANEL = true;')
        .replace(/^\(function \(\) \{\s*'use strict';\s*\n/, '(async function () {\n    \'use strict\';\n')
        .replace(/\n\}\)\(\);\s*$/, '\n})();\n');

    const consoleScript = `javascript:${core}`;
    // Validate console script syntax
    new Function(consoleScript.replace(/^javascript:/, ''));

    const minifiedBody = minifyBookmarkletJS(core);
    const bookmarklet = `javascript:${minifiedBody}`;
    // Validate bookmarklet syntax
    new Function(bookmarklet.replace(/^javascript:/, ''));

    return { consoleScript, bookmarklet };
}

function main() {
    const checkOnly = process.argv.includes('--check');
    const userscriptSource = fs.readFileSync(USERSCRIPT_PATH, 'utf8');
    const { consoleScript, bookmarklet } = generateArtifacts(userscriptSource);

    if (checkOnly) {
        const currentConsole = fs.existsSync(CONSOLE_PATH) ? fs.readFileSync(CONSOLE_PATH, 'utf8') : '';
        const currentBookmarklet = fs.existsSync(BOOKMARKLET_PATH) ? fs.readFileSync(BOOKMARKLET_PATH, 'utf8') : '';
        if (currentConsole !== consoleScript || currentBookmarklet !== bookmarklet) {
            console.error('ERROR: Generated scripts are out of sync with scribd.user.js. Run: node scripts/build.mjs');
            process.exit(1);
        }
        console.log('Sync check OK: Scribd Downloader.txt and Scribd Downloader Bookmark.txt match scribd.user.js');
        return;
    }

    fs.writeFileSync(CONSOLE_PATH, consoleScript, 'utf8');
    fs.writeFileSync(BOOKMARKLET_PATH, bookmarklet, 'utf8');
    console.log(`Built ${path.basename(CONSOLE_PATH)} (${consoleScript.length} bytes) and ${path.basename(BOOKMARKLET_PATH)} (${bookmarklet.length} bytes)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    main();
}
