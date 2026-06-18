/**
 * textImport.js — Импорт текста: Markdown и Plain Text → JSON-блоки
 * 
 */

export function normalizeText(raw) {
    return raw
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .replace(/\t/g, '    ')
        .replace(/[^\S\n]+/g, ' ')
        .trim();
}

export function detectFormat(text) {
    if (/^#{1,6}\s/m.test(text)) return 'markdown';
    if (/^\s*[-*+]\s+/m.test(text)) return 'markdown';
    if (/^\s*\d+\.\s+/m.test(text)) return 'markdown';
    if (/^!\[.*?\]\(.*?\)/m.test(text)) return 'markdown';
    if (/^\|.+?\|.+?\|/m.test(text)) return 'markdown';
    if (/^---\s*$/m.test(text)) return 'markdown';
    if (/^```/m.test(text)) return 'markdown';
    if (/^>\s/m.test(text)) return 'markdown';
    return 'plaintext';
}

export function unwrapMarkdown(text) {
    // Проверяем: весь файл — это ```markdown ... ``` и ничего кроме
    const fullMatch = text.match(/^```(?:markdown|md)\s*\n([\s\S]*?)\n\s*```\s*$/);
    if (fullMatch) {
        return { content: fullMatch[1], unwrapped: true };
    }
    return { content: text, unwrapped: false };
}

function inlineHtml(tokens) {
    if (!tokens || !tokens.length) return '';
    return tokens.map(t => {
        switch (t.type) {
            case 'strong': return '<strong>' + inlineHtml(t.tokens || []) + '</strong>';
            case 'em': return '<em>' + inlineHtml(t.tokens || []) + '</em>';
            case 'del': return '<del>' + inlineHtml(t.tokens || []) + '</del>';
            case 'codespan': return '<code>' + escHtml(t.text) + '</code>';
            case 'link': return '<a href="' + escHtml(t.href) + '">' + inlineHtml(t.tokens || []) + '</a>';
            case 'image': return null;
            case 'text': return escHtml(t.raw !== undefined ? t.raw : t.text);
            case 'br': return '<br>';
            case 'escape': return escHtml(t.text);
            default: return escHtml(t.text || '');
        }
    }).filter(Boolean).join('');
}

function escHtml(text) {
    return (text || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}


function processToken(token, blocks) {
    switch (token.type) {

        case 'heading': {
            const text = token.tokens ? inlineHtml(token.tokens) : (token.text || '');
            blocks.push({
                type: 'heading',
                properties: { level: Math.min(token.depth, 3), text: text.trim() }
            });
            break;
        }

        case 'paragraph': {
            processParagraph(token, blocks);
            break;
        }

        case 'list': {
            const prefixFn = token.ordered
                ? (i) => `${(token.start || 1) + i}. `
                : () => '• ';
            if (token.items) {
                processListItems(token.items, blocks, prefixFn, 0);
            }
            break;
        }

        case 'code': {
            const lang = (token.lang || '').trim();
            const code = (token.text || '').trim();
            if (lang === 'latex' || lang === 'math' || lang === 'tex') {
                blocks.push({
                    type: 'formula',
                    properties: { latex: code, caption: 'Формула' }
                });
            } else if (code) {
                blocks.push({
                    type: 'paragraph',
                    properties: { text: '```' + lang + '\n' + code + '\n```' }
                });
            }
            break;
        }

        case 'blockquote': {
            if (token.tokens) {
                token.tokens.forEach(t => processToken(t, blocks));
            } else if (token.text) {
                blocks.push({
                    type: 'paragraph',
                    properties: { text: '«' + token.text.trim() + '»' }
                });
            }
            break;
        }

        case 'hr':
            blocks.push({ type: 'pageBreak', properties: {} });
            break;

        case 'table': {
            const headerCells = (token.header || []).map(c => inlineHtml(c.tokens));
            const dataRows = (token.rows || []).map(row => row.map(c => inlineHtml(c.tokens)));
            const allRows = [headerCells, ...dataRows];
            blocks.push({
                type: 'table',
                properties: {
                    rows: allRows.length,
                    cols: (token.header || []).length,
                    caption: 'Таблица',
                    data: allRows
                }
            });
            break;
        }

        case 'html': {
            const raw = token.text || '';
            const imgMatch = raw.match(/<img[^>]+src=["']([^"']+)["'][^>]*>/i);
            if (imgMatch) {
                const altMatch = raw.match(/alt=["']([^"']*)["']/);
                blocks.push({
                    type: 'image',
                    properties: {
                        src: imgMatch[1],
                        caption: altMatch ? altMatch[1] : 'Рисунок',
                        align: 'center', width: 150
                    }
                });
            } else if (raw.trim()) {
                blocks.push({
                    type: 'paragraph',
                    properties: { text: raw.trim() }
                });
            }
            break;
        }

        case 'def':
        case 'space':
            break;

        default:
            if (token.text && token.text.trim()) {
                blocks.push({
                    type: 'paragraph',
                    properties: { text: token.text.trim() }
                });
            }
    }
}

function processParagraph(token, blocks) {
    const tokens = token.tokens || [];
    if (!tokens.length) return;

    const items = [];
    let textTokens = [];

    for (const t of tokens) {
        if (t.type === 'image') {
            if (textTokens.length > 0) {
                const html = inlineHtml(textTokens);
                if (html.trim()) items.push({ type: 'text', data: html.trim() });
                textTokens = [];
            }
            items.push({ type: 'image', data: t });
        } else {
            textTokens.push(t);
        }
    }

    if (textTokens.length > 0) {
        const html = inlineHtml(textTokens);
        if (html.trim()) items.push({ type: 'text', data: html.trim() });
    }

    const imageItems = items.filter(i => i.type === 'image');
    const textItems = items.filter(i => i.type === 'text');

    if (imageItems.length === 0) {
        textItems.forEach(ti => {
            blocks.push({ type: 'paragraph', properties: { text: ti.data } });
        });
    } else {
        items.forEach(item => {
            if (item.type === 'image') {
                blocks.push({
                    type: 'image',
                    properties: {
                        src: item.data.href || '',
                        caption: item.data.text || item.data.title || 'Рисунок',
                        title: item.data.title || '',
                        align: 'center', width: 150
                    }
                });
            } else {
                blocks.push({ type: 'paragraph', properties: { text: item.data } });
            }
        });
    }
}

function processListItems(items, blocks, prefixFn, depth) {
    const indent = '  '.repeat(depth);
    items.forEach((item, i) => {
        if (item.task) {
            const itemText = item.tokens
                ? inlineHtml(item.tokens.filter(t => t.type !== 'checkbox'))
                : (item.text || '');
            blocks.push({
                type: 'paragraph',
                properties: { text: indent + prefixFn(i) + '[' + (item.checked ? 'x' : ' ') + '] ' + itemText.trim() }
            });
        } else if (item.tokens && item.tokens.length > 0) {
            item.tokens.forEach(subToken => {
                if (subToken.type === 'list') {
                    const innerPrefix = subToken.ordered
                        ? (j) => `${(subToken.start || 1) + j}. `
                        : () => '• ';
                    processListItems(subToken.items, blocks, innerPrefix, depth + 1);
                } else if (subToken.type === 'paragraph') {
                    const html = inlineHtml(subToken.tokens);
                    if (html.trim()) {
                        blocks.push({
                            type: 'paragraph',
                            properties: { text: indent + prefixFn(i) + html.trim() }
                        });
                    }
                } else if (subToken.type === 'text' && subToken.text.trim()) {
                    const html = marked.parseInline(subToken.text);
                    blocks.push({
                        type: 'paragraph',
                        properties: { text: indent + prefixFn(i) + (html || subToken.text.trim()) }
                    });
                } else if (subToken.type === 'code') {
                    blocks.push({
                        type: 'paragraph',
                        properties: { text: '```\n' + (subToken.text || '').trim() + '\n```' }
                    });
                }
            });
        } else {
            const rawText = (item.text || '').trim();
            if (rawText) {
                const html = marked.parseInline(rawText);
                blocks.push({
                    type: 'paragraph',
                    properties: { text: indent + prefixFn(i) + (html || rawText) }
                });
            }
        }
    });
}

export function parseMarkdownToBlocks(md) {
    if (!window.marked) throw new Error('marked.js не загружен');

    const blocks = [];
    const tokens = marked.lexer(md);
        
    tokens.forEach(token => processToken(token, blocks));
    return blocks;
}


function detectHeadingLevel(text) {
    if (/^(Введение|Заключение|Список литературы|Содержание|Оглавление)/i.test(text)) return 1;
    if (/^Глава\s+\d+/i.test(text)) return 1;
    if (/^Раздел\s+\d+/i.test(text)) return 1;
    if (/^\d+\.\s/.test(text)) return 1;
    if (/^§/.test(text)) return 2;
    return 3;
}

export function parsePlainTextToBlocks(text) {
    const lines = text.split('\n');
    const blocks = [];
    let currentParagraph = [];

    const headingPatterns = [
        /^(Введение|Заключение|Список литературы|Приложение|Содержание|Оглавление)$/i,
        /^(Глава\s+\d+|Раздел\s+\d+|§\s*\d+)/i,
        /^\d+\.\s+[А-ЯА-Я]/,
    ];

    const flush = () => {
        if (currentParagraph.length > 0) {
            const t = currentParagraph.join(' ').trim();
            if (t) blocks.push({ type: 'paragraph', properties: { text: t } });
            currentParagraph = [];
        }
    };

    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) { flush(); continue; }

        const isHeading = headingPatterns.some(re => re.test(trimmed));

        if (isHeading) {
            flush();
            blocks.push({
                type: 'heading',
                properties: { level: detectHeadingLevel(trimmed), text: trimmed }
            });
        } else {
            currentParagraph.push(trimmed);
        }
    }

    flush();
    return blocks;
}
export function textToBlocks(rawText) {
    const errors = [];
    try {
        const normalized = normalizeText(rawText);
        if (!normalized) {
            return { blocks: [], format: 'unknown', errors: ['Пустой ввод'] };
        }

        const { content, unwrapped } = unwrapMarkdown(normalized);
        const textToParse = unwrapped ? content : normalized;
        const format = unwrapped ? 'markdown (unwrapped)' : detectFormat(textToParse);

        let blocks;
        if (format.startsWith('markdown')) {
            try {
                blocks = parseMarkdownToBlocks(textToParse);
            } catch (e) {
                console.error('Markdown парсинг упал:', e);
                errors.push('Markdown: ' + e.message);
                blocks = parsePlainTextToBlocks(textToParse);
            }
        } else {
            blocks = parsePlainTextToBlocks(textToParse);
        }

        return { blocks, format, errors };
    } catch (e) {
        errors.push('Общая: ' + e.message);
        return { blocks: [], format: 'unknown', errors };
    }
}
