/**
 * formulaConverter.js — Конвертация LaTeX → MathML → OMML
 *
 */

let mml2omml = null;

async function loadMml2omml() {
    if (!mml2omml) {
        const mod = await import('https://cdn.jsdelivr.net/npm/mathml2omml@0.5.0/dist/index.js');
        mml2omml = mod.mml2omml;
    }
    return mml2omml;
}

function extractMathML(html) {
    const container = document.createElement('div');
    container.innerHTML = html;
    const mathEl = container.querySelector('math');
    if (!mathEl) return null;
    const serializer = new XMLSerializer();
    return serializer.serializeToString(mathEl);
}

export async function latexToOMML(latex) {
    try {
        if (!window.temml) {
            console.warn('Temml не загружен');
            return null;
        }
        const html = window.temml.renderToString(latex, { displayMode: true });
        const mathml = extractMathML(html);
        if (!mathml) {
            console.warn('MathML не найден в выводе Temml');
            return null;
        }
        const converter = await loadMml2omml();
        return converter(mathml);
    } catch (e) {
        console.warn('LaTeX → OMML error:', e);
        return null;
    }
}
