/**
 * docxBuilder.js — Экспорт appState в .docx файл
 * 
 * Использует docx@8.5.0 UMD build (window.docx)
 */

/** Сокращение для доступа к docx из window */
const DOCX = window.docx;

/** 1 мм = 56.69 twips (1 inch = 1440 twips = 25.4 mm) */
function mmToTwips(mm) {
    return Math.round(mm * 56.69);
}

/** 1 мм = 2.835 points */
function mmToPoints(mm) {
    return Math.round(mm * 2.835);
}

/**
 * Конвертация HTML в текст с сохранением переносов строк
 * Заменяет <br> на \n и удаляет остальные HTML-теги
 */
function stripHtml(html) {
    if (!html) return '';
    
    // Заменаем <br> на \n
    const withBrReplaced = html.replace(/<br\s*\/?>/gi, '\n');
    
    // Удаляем остальные HTML-теги
    const tmp = document.createElement('div');
    tmp.innerHTML = withBrReplaced;
    return tmp.textContent || tmp.innerText || '';
}

/**
 * Конвертация HTML-текста в массив TextRun с форматированием
 * Поддерживает: bold, italic, underline, strike, code, links, br, tab
 */
function htmlToTextRuns(html, font, fontSizeHalfPt, headingColor, forceBold) {
    if (!html) return [new DOCX.TextRun({ text: '', font, size: fontSizeHalfPt })];

    const decodeContainer = document.createElement('div');
    decodeContainer.innerHTML = html;
    const decodedHtml = decodeContainer.innerHTML;

    if (!decodedHtml.includes('<')) {
        const opts = { text: decodeContainer.textContent, font, size: fontSizeHalfPt };
        if (forceBold) opts.bold = true;
        if (headingColor) opts.color = headingColor;
        return [new DOCX.TextRun(opts)];
    }

    const runs = [];
    const container = document.createElement('div');
    container.innerHTML = decodedHtml;

    function processNode(node, inheritedOpts = {}) {
        if (node.nodeType === Node.TEXT_NODE) {
            if (node.textContent) {
                const lines = node.textContent.split('\n');
                lines.forEach((line, lineIdx) => {
                    if (lineIdx > 0) {
                        runs.push(new DOCX.TextRun({ text: '', break: 1 }));
                    }
                    const parts = line.split('\t');
                    parts.forEach((part, partIdx) => {
                        if (partIdx > 0) {
                            runs.push(new DOCX.TextRun({
                                children: [new DOCX.Tab()],
                                font: inheritedOpts.font || font,
                                size: inheritedOpts.size || fontSizeHalfPt,
                            }));
                        }
                        if (part) {
                            const runOpts = {
                                ...inheritedOpts,
                                font: inheritedOpts.font || font,
                                size: inheritedOpts.size || fontSizeHalfPt,
                                text: part,
                            };
                            if (forceBold) runOpts.bold = true;
                            if (headingColor) runOpts.color = headingColor;
                            runs.push(new DOCX.TextRun(runOpts));
                        }
                    });
                });
            }
            return;
        }

        if (node.nodeType !== Node.ELEMENT_NODE) return;

        const tag = node.tagName.toLowerCase();

        if (tag === 'br') {
            runs.push(new DOCX.TextRun({ text: '', break: 1 }));
            return;
        }

        const opts = { ...inheritedOpts, font: inheritedOpts.font || font, size: inheritedOpts.size || fontSizeHalfPt };
        if (forceBold) opts.bold = true;
        if (headingColor) opts.color = headingColor;

        if (tag === 'strong' || tag === 'b') opts.bold = true;
        else if (tag === 'em' || tag === 'i') opts.italics = true;
        else if (tag === 'del' || tag === 's') opts.strike = true;
        else if (tag === 'u') opts.underline = {};
        else if (tag === 'code') {
            opts.font = 'Courier New';
            opts.size = Math.round(fontSizeHalfPt * 0.85);
        }
        else if (tag === 'a') {
            const href = node.getAttribute('href');
            const text = node.textContent || '';
            if (href) {
                runs.push(new DOCX.ExternalHyperlink({
                    children: [new DOCX.TextRun({
                        text: text, font: font, size: fontSizeHalfPt, style: 'Hyperlink',
                    })],
                    link: href,
                }));
                return;
            }
        }

        if (node.childNodes.length > 0) {
            for (const child of node.childNodes) {
                processNode(child, opts);
            }
        } else if (node.textContent) {
            const lines = node.textContent.split('\n');
            lines.forEach((line, lineIdx) => {
                if (lineIdx > 0) {
                    runs.push(new DOCX.TextRun({ text: '', break: 1 }));
                }
                const parts = line.split('\t');
                parts.forEach((part, partIdx) => {
                    if (partIdx > 0) {
                        runs.push(new DOCX.TextRun({
                            children: [new DOCX.Tab()],
                            font: opts.font || font,
                            size: opts.size || fontSizeHalfPt,
                        }));
                    }
                    if (part) {
                        const runOpts = { ...opts, text: part };
                        if (forceBold) runOpts.bold = true;
                        if (headingColor) runOpts.color = headingColor;
                        runs.push(new DOCX.TextRun(runOpts));
                    }
                });
            });
        }
    }

    for (const child of container.childNodes) {
        processNode(child);
    }

    return runs.length > 0 ? runs : [new DOCX.TextRun({ text: decodeContainer.textContent, font, size: fontSizeHalfPt })];
}

/** Конвертация base64 data URL в Uint8Array */
function base64ToUint8Array(dataUrl) {
    const base64 = dataUrl.split(',')[1] || dataUrl;
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

/**
 * Главная функция: создаёт Blob .docx из appState
 * @param {Object} state 
 * @returns {Promise<Blob>}
 */
export async function buildDocx(state) {
    const { Document, Packer, Paragraph, TextRun, HeadingLevel,
            AlignmentType, Table, TableRow, TableCell, WidthType,
            ImageRun, PageBreak, Header, Footer, PageNumber, BorderStyle } = DOCX;

    const settings = state.settings;
    const font = settings.font.family;
    const fontSizeHalfPt = Math.round(settings.font.size * 2);
    const margin = state.settings.page.margin;
    const headingColor = '000000';
    const userStyles = state.styles || {};
    function getStyleOrDefault(key, defaults) {
        const s = userStyles[key] || {};
        return {
            font: s.font || defaults.font,
            size: s.size != null ? s.size : defaults.size,
            bold: s.bold !== undefined ? s.bold : defaults.bold,
            italic: s.italic !== undefined ? s.italic : defaults.italic,
            underline: s.underline !== undefined ? s.underline : defaults.underline,
        };
    }

    // Дефолтные параметры для стилей (если пользовательские отсутствуют)
    const defaultParagraphStyle = {
        font: font,
        size: settings.font.size,
        bold: false,
        italic: false,
        underline: false,
    };
    const defaultHeadingStyle = (level) => ({
        font: font,
        size: settings.font.size * [1.5, 1.3, 1.15, 1.1, 1][Math.min(level, 5) - 1] || 1.5,
        bold: true,
        italic: false,
        underline: false,
    });

    const hdr = settings.header || { enabled: false, text: '', firstPageOverride: false, firstPageText: '' };
    const ftr = settings.footer || { enabled: false, text: '{page}', firstPageOverride: false, firstPageText: '' };

    const contentBlocks = state.blocks;

    let formulaCounter = 0;
    let tableCounter = 0;
    let imageCounter = 0;
    const formulaPlaceholders = [];

    const children = [];

    for (const block of contentBlocks) {
        switch (block.type) {
            case 'heading': {
                const level = block.properties.level || 1;
                const html = block.properties.text || '';
                const headings = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3];
                const blockColor = block.properties.color || headingColor;

                const styleKey = `heading${Math.min(level, 3)}`;
                const headingStyle = userStyles[styleKey]
                    ? getStyleOrDefault(styleKey, defaultHeadingStyle(level))
                    : getStyleOrDefault(styleKey, defaultHeadingStyle(level));

                const styleFont = headingStyle.font;
                const styleSizeHalfPt = Math.round(headingStyle.size * 2);

                const runs = htmlToTextRuns(html, styleFont, styleSizeHalfPt, blockColor, true);

                runs.forEach(run => {
                    if (run.font === styleFont) delete run.font;
                    if (run.size === styleSizeHalfPt) delete run.size;
                });

                const spacingBefore = block.properties.spacingBefore || 0;
                const spacingAfter = block.properties.spacingAfter || 0;
                const paraOpts = {
                    heading: headings[level - 1] || HeadingLevel.HEADING_1,
                    children: runs,
                    spacing: {
                        before: Math.round(spacingBefore * 20),
                        after: Math.round(spacingAfter * 20),
                    },
                };
                const align = block.properties.align;
                if (align) {
                    const alignMap = {
                        left: AlignmentType.LEFT,
                        center: AlignmentType.CENTER,
                        right: AlignmentType.RIGHT,
                        justify: AlignmentType.JUSTIFIED,
                    };
                    paraOpts.alignment = alignMap[align];
                }

                children.push(new Paragraph(paraOpts));
                break;
            }

            case 'paragraph': {
                const html = block.properties.text || '';

                const paraStyle = getStyleOrDefault('paragraph', defaultParagraphStyle);
                const paraFont = paraStyle.font;
                const paraSizeHalfPt = Math.round(paraStyle.size * 2);

                const runs = htmlToTextRuns(html, paraFont, paraSizeHalfPt);
                runs.forEach(run => {
                    if (run.font === paraFont) delete run.font;
                    if (run.size === paraSizeHalfPt) delete run.size;
                });

                const align = block.properties.align;
                const spacingBefore = block.properties.spacingBefore || 0;
                const spacingAfter = block.properties.spacingAfter || 0;
                const paraOpts = {
                    children: runs,
                    style: 'Normal',
                    spacing: {
                        before: Math.round(spacingBefore * 20),
                        after: Math.round(spacingAfter * 20),
                    },
                };
                if (align) {
                    const alignMap = {
                        left: AlignmentType.LEFT,
                        center: AlignmentType.CENTER,
                        right: AlignmentType.RIGHT,
                        justify: AlignmentType.JUSTIFIED,
                    };
                    paraOpts.alignment = alignMap[align];
                }
                children.push(new Paragraph(paraOpts));
                break;
            }

            case 'image': {
                if (block.properties.src) {
                    try {
                        const imgData = base64ToUint8Array(block.properties.src);
                        const maxContentWidth = settings.page.width - margin[3] - margin[1];
                        const imgWidthMm = Math.min(block.properties.width || 150, maxContentWidth);
                        const w = mmToPoints(imgWidthMm);
                        let h;
                        if (block.properties.imageNaturalWidth && block.properties.imageNaturalHeight) {
                            const aspectRatio = block.properties.imageNaturalHeight / block.properties.imageNaturalWidth;
                            h = w * aspectRatio;
                        } else if (block.properties.height) {
                            h = mmToPoints(block.properties.height);
                        } else {
                            h = w * 0.6;
                        }
                        const align = block.properties.align;
                        const alignMap = {
                            left: AlignmentType.LEFT,
                            center: AlignmentType.CENTER,
                            right: AlignmentType.RIGHT,
                        };
                        const spacingBefore = block.properties.spacingBefore || 0;
                        const spacingAfter = block.properties.spacingAfter || 0;
                        children.push(new Paragraph({
                            alignment: alignMap[align] || AlignmentType.CENTER,
                            children: [
                                new ImageRun({
                                    data: imgData,
                                    transformation: { width: w, height: h },
                                }),
                            ],
                            spacing: {
                                before: Math.round(spacingBefore * 20),
                                after: Math.round(spacingAfter * 20),
                            },
                        }));

                        const caption = block.properties.caption || '';
                        if (caption.trim()) {
                            imageCounter++;
                            children.push(new Paragraph({
                                alignment: AlignmentType.LEFT,
                                children: [new TextRun({ text: `Рисунок ${imageCounter} - ${caption}`, font, size: fontSizeHalfPt })],
                                spacing: { before: Math.round(12 * 20), after: caption.trim() ? Math.round(6 * 20) : Math.round(12 * 20) }
                            }));
                        }
                    } catch (e) {
                        console.warn('Ошибка добавления изображения:', e);
                    }
                }
                break;
            }

            case 'table': {
                const rows = block.properties.rows || 3;
                const cols = block.properties.cols || 4;
                const data = block.properties.data || [];
                const spacingBefore = block.properties.spacingBefore || 0;
                const spacingAfter = block.properties.spacingAfter || 0;
                const tableRows = [];
                const hideBorders = block.properties.hideBorders || false;
                const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
                const cellBorders = hideBorders ? { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder } : undefined;

                for (let r = 0; r < rows; r++) {
                    const cells = [];
                    for (let c = 0; c < cols; c++) {
                        const cellHtml = (data[r] && data[r][c]) ? data[r][c] : '';
                        const cellText = stripHtml(cellHtml);
                        const cellLines = cellText.split('\n');
                        
                        const cellParagraphs = cellLines.map(line => new Paragraph({
                            children: [new TextRun({ text: line.trim() || '', font, size: fontSizeHalfPt })],
                        }));
                        
                        cells.push(new TableCell({
                            children: cellParagraphs,
                            borders: cellBorders,
                        }));
                    }
                    tableRows.push(new TableRow({ children: cells }));
                }

                children.push(new Paragraph({
                    spacing: { before: Math.round(12 * 20), after: 0 },
                    children: [],
                }));
                const caption = block.properties.caption || '';
                if (caption.trim()) {
                    tableCounter++;
                    children.push(new Paragraph({
                        alignment: AlignmentType.LEFT,
                        children: [new TextRun({ text: `Таблица ${tableCounter} - ${caption}`, font, size: fontSizeHalfPt })],
                        spacing: { before: 100, after: Math.round(spacingAfter * 20) || 200 },
                    }));
                }

                children.push(new Table({
                    rows: tableRows,
                    width: { size: 100, type: WidthType.PERCENTAGE },
                }));

                children.push(new Paragraph({
                    spacing: { before: 0, after: Math.round(6 * 20) },
                    children: [],
                }));
                break;
            }

            case 'formula': {
                const latex = block.properties.latex || '';
                const spacingBefore = block.properties.spacingBefore || 0;
                const spacingAfter = block.properties.spacingAfter || 0;

                formulaCounter++;
                const currentNum = formulaCounter;
                const placeholder = `__FORMULA_${currentNum}__`;

                formulaPlaceholders.push({ placeholder, latex });

                children.push(new DOCX.Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                        new DOCX.TextRun({
                            text: placeholder,
                            font: 'Cambria Math',
                            size: fontSizeHalfPt,
                            color: 'FF0000',
                        }),
                    ],
                    spacing: {
                        before: Math.round(spacingBefore * 20) || 200,
                        after: Math.round(spacingAfter * 20) || 100,
                    },
                }));

                children.push(new DOCX.Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [new DOCX.TextRun({ text: `(${currentNum})`, font, size: fontSizeHalfPt, italics: true })],
                    spacing: { after: Math.round(6 * 20) },
                }));
                break;
            }

            case 'toc': {
                children.push(
                    new DOCX.TableOfContents('Содержание', {
                        hyperlink: true,
                        headingStyleRange: '1-3',
                    })
                );
                break;
            }

            case 'pageBreak': {
                children.push(new Paragraph({
                    children: [new PageBreak()],
                }));
                break;
            }
        }
    }

    // Создаём header из настроек
    function buildHeaderParagraph(text) {
        if (!text) return new Paragraph({ children: [] });
        const runs = htmlToTextRuns(text, font, 18, '666666');
        return new Paragraph({ children: runs, alignment: AlignmentType.CENTER, spacing: { before: 100, after: 100 } });
    }

    const headerChildren = [buildHeaderParagraph(hdr.enabled ? hdr.text : '')];
    const hasFirstHeader = hdr.firstPageOverride;
    const firstHeaderChildren = hasFirstHeader && hdr.firstPageText
        ? [buildHeaderParagraph(hdr.firstPageText)]
        : undefined;

    function buildFooterChildren(text) {
        if (!text) return [new Paragraph({ children: [] })];
        const parts = text.split('{page}');
        const footerRuns = [];
        parts.forEach((part, idx) => {
            if (part) footerRuns.push(new TextRun({ text: part, font, size: 18, color: '666666' }));
            if (idx < parts.length - 1) footerRuns.push(new TextRun({ children: [PageNumber.CURRENT], font, size: 18, color: '666666' }));
        });
        return [new Paragraph({ children: footerRuns, alignment: AlignmentType.CENTER, spacing: { before: 100, after: 100 } })];
    }

    const footerChildren = ftr.enabled ? buildFooterChildren(ftr.text) : [new Paragraph({ children: [] })];
    const hasFirstFooter = ftr.firstPageOverride;
    const firstFooterChildren = hasFirstFooter && ftr.firstPageText
        ? buildFooterChildren(ftr.firstPageText)
        : undefined;

    const docParagraphStyles = [];

    // Normal
    const normalStyle = getStyleOrDefault('paragraph', defaultParagraphStyle);
    docParagraphStyles.push({
        id: 'Normal',
        name: 'Normal',
        run: {
            font: normalStyle.font,
            size: Math.round(normalStyle.size * 2),
            bold: normalStyle.bold,
            italics: normalStyle.italic,
            underline: normalStyle.underline ? {} : undefined,
            color: '000000',
        },
        paragraph: {
            spacing: {
                line: Math.round(276 * settings.font.lineSpacing),
            },
        },
    });

    for (let i = 1; i <= 3; i++) {
        const key = `heading${i}`;
        const h = userStyles[key]
            ? getStyleOrDefault(key, defaultHeadingStyle(i))
            : getStyleOrDefault(key, defaultHeadingStyle(i));
        docParagraphStyles.push({
            id: `Heading${i}`,
            name: `heading ${i}`,
            basedOn: 'Normal',
            next: 'Normal',
            run: {
                font: h.font,
                size: Math.round(h.size * 2),
                bold: h.bold,
                italics: h.italic,
                underline: h.underline ? {} : undefined,
                color: '000000',
            },
            paragraph: {
                spacing: {
                    line: Math.round(276 * settings.font.lineSpacing),
                },
            },
        });
    }

    const tocStyles = [
        {
            id: 'TOC1',
            name: 'toc 1',
            basedOn: 'Normal',
            next: 'Normal',
            run: {
                font: font,
                size: fontSizeHalfPt,
            },
            paragraph: {
                spacing: {
                    before: 120,
                    after: 60,
                    line: Math.round(276 * settings.font.lineSpacing),
                },
                indent: { left: 0 },
            },
        },
        {
            id: 'TOC2',
            name: 'toc 2',
            basedOn: 'Normal',
            next: 'Normal',
            run: {
                font: font,
                size: fontSizeHalfPt,
            },
            paragraph: {
                spacing: {
                    before: 60,
                    after: 60,
                    line: Math.round(276 * settings.font.lineSpacing),
                },
                indent: { left: mmToTwips(10) },
            },
        },
        {
            id: 'TOC3',
            name: 'toc 3',
            basedOn: 'Normal',
            next: 'Normal',
            run: {
                font: font,
                size: fontSizeHalfPt,
            },
            paragraph: {
                spacing: {
                    before: 60,
                    after: 60,
                    line: Math.round(276 * settings.font.lineSpacing),
                },
                indent: { left: mmToTwips(20) },
            },
        },
    ];

    const allParagraphStyles = docParagraphStyles.concat(tocStyles);

    const doc = new Document({
        creator: 'TextTemplateEditor',
        title: state.metadata.name || 'Document',
        styles: {
            paragraphStyles: allParagraphStyles,
        },
        sections: [{
            properties: {
                page: {
                    margin: {
                        top: mmToTwips(margin[0]),
                        right: mmToTwips(margin[1]),
                        bottom: mmToTwips(margin[2]),
                        left: mmToTwips(margin[3]),
                    },
                    width: mmToTwips(settings.page.width),
                    height: mmToTwips(settings.page.height),
                },
                titlePage: hasFirstHeader || hasFirstFooter,
                differentFirstPageHeaderFooter: hasFirstHeader || hasFirstFooter,
            },
            headers: {
                default: new Header({ children: headerChildren }),
                ...(firstHeaderChildren ? { first: new Header({ children: firstHeaderChildren }) } : {}),
            },
            footers: {
                default: new Footer({ children: footerChildren }),
                ...(firstFooterChildren ? { first: new Footer({ children: firstFooterChildren }) } : {}),
            },
            children: children,
        }],
    });

    let blob = await Packer.toBlob(doc);

    if (formulaPlaceholders.length > 0) {
        blob = await patchFormulasInDocx(blob, formulaPlaceholders);
    }

    return blob;
}

/**
 * Патчинг DOCX: замена плейсхолдеров формул на OMML XML
 */
async function patchFormulasInDocx(docxBlob, formulas) {
    if (typeof window.PizZip === 'undefined') {
        console.warn('PizZip не загружен, формулы останутся как текст');
        return docxBlob;
    }
    
    const arrayBuffer = await docxBlob.arrayBuffer();
    const zip = new window.PizZip(arrayBuffer);
    
    const docXml = zip.file('word/document.xml');
    if (!docXml) return docxBlob;
    
    let xmlContent = docXml.asText();
    
    if (!xmlContent.includes('xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"')) {
        xmlContent = xmlContent.replace(
            '<w:document',
            '<w:document xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"'
        );
    }
    
    for (const { placeholder, latex } of formulas) {
        try {
            const { latexToOMML } = await import(`${window.location.origin}/js/export/formulaConverter.js`);
            const omml = await latexToOMML(latex);
            
            if (!omml) continue;
            
            const cleanOMML = omml.replace(/<\?xml[^?]*\?>/g, '').trim();
            
            let oMathContent = cleanOMML;
            const oMathParaMatch = cleanOMML.match(/<(?:om|m):oMathPara[^>]*>([\s\S]*?)<\/(?:om|m):oMathPara>/);
            if (oMathParaMatch) {
                let inner = oMathParaMatch[1];
                inner = inner.replace(/<(\/?)om:/g, '<$1m:');
                inner = inner.replace(/\s(om):([a-zA-Z]+)=/g, ' m:$2=');
                oMathContent = `<m:oMath xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math">${inner}</m:oMath>`;
            } else {
                oMathContent = cleanOMML.replace(/<(\/?)om:/g, '<$1m:').replace(/\s(om):([a-zA-Z]+)=/g, ' m:$2=');
                if (!oMathContent.includes('<m:oMath')) {
                    oMathContent = `<m:oMath xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math">${oMathContent}</m:oMath>`;
                }
            }
            
            const ommlParagraph = `<w:p><w:pPr><w:jc w:val="center"/></w:pPr>${oMathContent}</w:p>`;
            
            const pos = xmlContent.indexOf(placeholder);
            if (pos === -1) {
                console.warn(`Плейсхолдер ${placeholder} не найден в XML`);
                continue;
            }
            
            const endTagPos = xmlContent.indexOf('</w:p>', pos);
            if (endTagPos === -1) {
                console.warn(`Не найден </w:p> после ${placeholder}`);
                continue;
            }
            const afterEndPos = endTagPos + 6;
            
            let prevEndTagPos = -1;
            let searchFrom = 0;
            while (true) {
                const found = xmlContent.indexOf('</w:p>', searchFrom, pos);
                if (found === -1 || found >= pos) break;
                prevEndTagPos = found;
                searchFrom = found + 6;
            }
            
            let searchStart = prevEndTagPos === -1 ? 0 : prevEndTagPos + 6;
            
            let startTagPos = -1;
            let searchIdx = searchStart;
            while (searchIdx < pos) {
                const openBracket = xmlContent.indexOf('<w:p', searchIdx);
                if (openBracket === -1 || openBracket >= pos) break;
                
                const afterP = openBracket + 4;
                const nextChar = xmlContent[afterP];
                if (nextChar === '>' || nextChar === ' ' || nextChar === '/') {
                    startTagPos = openBracket;
                    break;
                }
                searchIdx = openBracket + 1;
            }
            
            if (startTagPos === -1) {
                console.warn(`Не найден <w:p> для ${placeholder}`);
                continue;
            }
            
            xmlContent = xmlContent.substring(0, startTagPos) + ommlParagraph + xmlContent.substring(afterEndPos);
        } catch (e) {
            console.warn(`Ошибка патчинга формулы ${placeholder}:`, e.message);
        }
    }
    
    zip.file('word/document.xml', xmlContent);
    const newBlob = zip.generate({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    return newBlob;
}