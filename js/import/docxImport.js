/**
 * docxImport.js — Импорт .docx файлов → JSON-блоки
 *
 * mammoth.js → HTML → JSON-блоки
 * Сохраняет: заголовки, изображения, таблицы, <br>, pageBreak, TOC
 */

export async function importDocx(file) {
    const errors = [];

    if (!window.mammoth) {
        return { blocks: [], errors: ['mammoth.js не загружен'] };
    }

    return new Promise((resolve) => {
        const reader = new FileReader();

        reader.onload = async (e) => {
            try {
                const arrayBuffer = e.target.result;

                const result = await mammoth.convertToHtml({ arrayBuffer }, {
                    convertImage: mammoth.images.imgElement((image) => {
                        return image.read('base64').then((imageBuffer) => ({
                            src: 'data:' + image.contentType + ';base64,' + imageBuffer
                        }));
                    }),
                    styleMap: [
                        "p[style-name='Title'] => h1:fresh",
                        "p[style-name='Heading 1'] => h1:fresh",
                        "p[style-name='Heading 2'] => h2:fresh",
                        "p[style-name='Heading 3'] => h3:fresh",
                        "p[style-name='Caption'] => p.caption:fresh",
                        "p[style-name^='TOC'] => p.toc-entry:fresh",
                    ],
                });

                if (result.messages) {
                    result.messages.forEach(msg => {
                        if (msg.type === 'warning') console.warn('mammoth:', msg.message);
                    });
                }

                // Извлекаем alignment и разрывы страниц из raw XML
                const alignments = extractAlignmentsFromDocx(arrayBuffer);
                const pageBreaks = extractPageBreaksFromDocx(arrayBuffer);

                const html = result.value || '';
                const blocks = htmlToBlocks(html, alignments, pageBreaks);
                resolve({ blocks, errors });
            } catch (err) {
                errors.push('Ошибка чтения DOCX: ' + err.message);
                resolve({ blocks: [], errors });
            }
        };

        reader.onerror = () => {
            errors.push('Ошибка чтения файла');
            resolve({ blocks: [], errors });
        };

        reader.readAsArrayBuffer(file);
    });
}

/**
 * Извлечение alignment из raw XML DOCX
 */
function extractAlignmentsFromDocx(arrayBuffer) {
    const alignments = [];
    try {
        if (typeof window.PizZip === 'undefined') return alignments;
        const zip = new window.PizZip(arrayBuffer);
        const docXml = zip.file('word/document.xml');
        if (!docXml) return alignments;

        const xmlContent = docXml.asText();
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlContent, 'text/xml');
        const ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
        const paragraphs = xmlDoc.getElementsByTagNameNS(ns, 'p');

        for (let i = 0; i < paragraphs.length; i++) {
            const jc = paragraphs[i].getElementsByTagNameNS(ns, 'jc');
            if (jc.length > 0) {
                const val = jc[0].getAttributeNS(ns, 'val');
                const map = { center: 'center', right: 'right', both: 'justify', left: 'left', start: 'left', end: 'right' };
                if (map[val]) alignments.push({ index: i, align: map[val] });
            }
        }
    } catch (e) {
        console.warn('Ошибка извлечения alignment из DOCX:', e);
    }
    return alignments;
}

/**
 * Извлечение page break из raw XML DOCX
 */
function extractPageBreaksFromDocx(arrayBuffer) {
    const pageBreaks = [];
    try {
        if (typeof window.PizZip === 'undefined') return pageBreaks;
        const zip = new window.PizZip(arrayBuffer);
        const docXml = zip.file('word/document.xml');
        if (!docXml) return pageBreaks;

        const xmlContent = docXml.asText();
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlContent, 'text/xml');
        const ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
        const paragraphs = xmlDoc.getElementsByTagNameNS(ns, 'p');

        let paraIndex = 0;
        for (let i = 0; i < paragraphs.length; i++) {
            const brs = paragraphs[i].getElementsByTagNameNS(ns, 'br');
            let hasBreak = false;
            for (let j = 0; j < brs.length; j++) {
                if (brs[j].getAttributeNS(ns, 'type') === 'page') {
                    hasBreak = true;
                    break;
                }
            }
            if (hasBreak) pageBreaks.push(paraIndex);
            paraIndex++;
        }
    } catch (e) {
        console.warn('Ошибка извлечения разрывов страниц из DOCX:', e);
    }
    return pageBreaks;
}

/**
 * Находим индексы TOC-параграфов в HTML по классу "toc-entry"
 */
function findTocParagraphIndices(topLevelNodes) {
    const indices = [];
    for (let i = 0; i < topLevelNodes.length; i++) {
        const cls = (topLevelNodes[i].className || '').toLowerCase();
        if (cls.includes('toc-entry') || cls.includes('toc_entry')) {
            indices.push(i);
        }
    }
    return new Set(indices);
}

/**
 * Поиск подписи к изображению
 */
function findCaptionAfter(node, skipSet) {
    let sibling = node.nextElementSibling;
    while (sibling) {
        if (!skipSet.has(sibling)) {
            const tag = sibling.tagName.toLowerCase();
            if (tag === 'p') {
                const text = sibling.textContent.trim();
                if (text.length > 0 && text.length < 150 && text.split(/\s+/).length < 20) {
                    skipSet.add(sibling);
                    return text;
                }
            }
            if (['h1','h2','h3','h4','h5','h6','table','ul','ol','hr'].includes(tag)) break;
        }
        sibling = sibling.nextElementSibling;
    }
    return '';
}

/**
 * Конвертация HTML → блоки
 */
function htmlToBlocks(html, alignments = [], pageBreaks = []) {
    if (!html || !html.trim()) return [];

    const container = document.createElement('div');
    container.innerHTML = html;
    const blocks = [];
    const topLevelNodes = Array.from(container.children);
    const skipped = new Set();
    let paraIndex = 0;
    let tocInserted = false;
    const tocSet = findTocParagraphIndices(topLevelNodes);

    for (let i = 0; i < topLevelNodes.length; i++) {
        const node = topLevelNodes[i];
        if (skipped.has(node)) continue;
        const tag = node.tagName.toLowerCase();

        switch (tag) {
            case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6': {
                const level = parseInt(tag.charAt(1));
                let align = getAlignment(node);
                if (!align && alignments[paraIndex]) align = alignments[paraIndex].align;
                paraIndex++;
                blocks.push({
                    type: 'heading',
                    properties: { level: Math.min(level, 3), text: node.innerHTML.trim(), ...(align ? { align } : {}) }
                });
                break;
            }

            case 'p': {
                if (tocSet.has(i)) {
                    if (!tocInserted) {
                        blocks.push({ type: 'toc', properties: { generateAutomatically: true, levels: [1, 2, 3] } });
                        tocInserted = true;
                    }
                    paraIndex++;
                    break;
                }

                const imgs = node.querySelectorAll('img');
                let align = getAlignment(node);
                if (!align && alignments[paraIndex]) align = alignments[paraIndex].align;
                paraIndex++;
                let htmlContent = node.innerHTML;

                if (imgs.length > 0) {
                    imgs.forEach(img => {
                        let caption = findCaptionAfter(img, skipped);
                        if (!caption) caption = findCaptionAfter(node, skipped);
                        if (!caption && img.alt) caption = img.alt;
                        if (!caption) caption = 'Рисунок';
                        blocks.push({
                            type: 'image',
                            properties: { src: img.src || '', caption, align: align || 'center', width: 150 }
                        });
                        htmlContent = htmlContent.replace(img.outerHTML, '');
                    });

                    htmlContent = htmlContent.replace(/<br\s*\/?>/gi, '<br>').trim();
                    const textOnly = htmlContent.replace(/<[^>]*>/g, '').trim();
                    if (textOnly) {
                        blocks.push({ type: 'paragraph', properties: { text: htmlContent, ...(align ? { align } : {}) } });
                    }
                } else {
                    htmlContent = htmlContent.replace(/<br\s*\/?>/gi, '<br>').trim();
                    if (htmlContent) {
                        if (pageBreaks.includes(paraIndex - 1)) {
                            blocks.push({ type: 'pageBreak', properties: {} });
                        }
                        blocks.push({ type: 'paragraph', properties: { text: htmlContent, ...(align ? { align } : {}) } });
                    }
                }
                break;
            }

            case 'table': {
                const rows = [];
                node.querySelectorAll('tr').forEach(tr => {
                    const cells = [];
                    tr.querySelectorAll('td, th').forEach(td => {
                        cells.push(td.innerHTML.replace(/<br\s*\/?>/gi, '<br>').trim());
                    });
                    if (cells.length > 0) rows.push(cells);
                });
                if (rows.length > 0) {
                    blocks.push({
                        type: 'table',
                        properties: { rows: rows.length, cols: rows[0].length, caption: 'Таблица', data: rows }
                    });
                }
                break;
            }

            case 'ul': case 'ol': {
                parseList(node, blocks, 0, tag === 'ol');
                break;
            }

            case 'blockquote': {
                const text = node.innerHTML.replace(/<br\s*\/?>/gi, '<br>').trim();
                if (text) blocks.push({ type: 'paragraph', properties: { text: '«' + text + '»' } });
                break;
            }

            case 'hr': {
                blocks.push({ type: 'pageBreak', properties: {} });
                break;
            }

            case 'img': {
                let caption = findCaptionAfter(node, skipped);
                if (!caption && node.alt) caption = node.alt;
                if (!caption) caption = 'Рисунок';
                blocks.push({
                    type: 'image',
                    properties: { src: node.src || '', caption, align: getAlignment(node) || 'center', width: 150 }
                });
                break;
            }

            case 'div': {
                if (node.children.length > 0) {
                    const innerBlocks = htmlToBlocks(node.innerHTML, alignments, pageBreaks);
                    blocks.push(...innerBlocks);
                } else {
                    const text = node.innerHTML.replace(/<br\s*\/?>/gi, '<br>').trim();
                    if (text && text !== '&nbsp;') {
                        blocks.push({ type: 'paragraph', properties: { text } });
                    }
                }
                break;
            }

            default: {
                if (node.children.length === 0) {
                    const text = node.innerHTML.replace(/<br\s*\/?>/gi, '<br>').trim();
                    if (text && text !== '&nbsp;') {
                        blocks.push({ type: 'paragraph', properties: { text } });
                    }
                } else {
                    blocks.push(...htmlToBlocks(node.innerHTML, alignments, pageBreaks));
                }
            }
        }
    }

    return blocks;
}

/**
 * Извлечение выравнивания из HTML-элемента
 */
function getAlignment(el) {
    if (!el) return null;
    if (el.style && el.style.textAlign) {
        const ta = el.style.textAlign;
        if (['center', 'right', 'justify', 'left'].includes(ta)) return ta;
    }
    const cls = (el.className || '').toLowerCase();
    if (cls.includes('center')) return 'center';
    if (cls.includes('right')) return 'right';
    if (cls.includes('justify')) return 'justify';
    const attr = el.getAttribute('align');
    if (attr) return attr;
    return null;
}

/**
 * Рекурсивный парсинг списков
 */
function parseList(listEl, blocks, depth, ordered) {
    const prefixFn = ordered ? (i) => `${i + 1}. ` : () => '• ';
    const indent = '  '.repeat(depth);

    listEl.querySelectorAll(':scope > li').forEach((li, i) => {
        let directText = '';
        const childLists = [];

        for (const child of li.childNodes) {
            if (child.nodeType === Node.TEXT_NODE) {
                directText += child.textContent;
            } else if (child.nodeType === Node.ELEMENT_NODE) {
                const tag = child.tagName.toLowerCase();
                if (tag === 'ul' || tag === 'ol') {
                    childLists.push(child);
                } else {
                    directText += child.textContent;
                }
            }
        }

        const trimmed = directText.trim().replace(/<br\s*\/?>/gi, '<br>');
        if (trimmed) {
            blocks.push({ type: 'paragraph', properties: { text: indent + prefixFn(i) + trimmed } });
        }

        childLists.forEach(nestedList => {
            parseList(nestedList, blocks, depth + 1, nestedList.tagName.toLowerCase() === 'ol');
        });
    });
}
