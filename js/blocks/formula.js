/**
 * formula.js — Рендеринг блока формулы
 *
 * Temml: LaTeX → MathML для отображения в браузере.
 */

import { updateBlockProperties } from '../state.js';

export function renderFormulaBlock(block, autoNum) {
    const container = document.createElement('div');
    container.className = 'block-formula';

    const preview = document.createElement('div');
    preview.className = 'formula-preview';
    preview.style.textAlign = 'center';
    renderPreview(block.properties.latex || 'E = mc^2', preview);
    container.appendChild(preview);

    if (autoNum) {
        const numDiv = document.createElement('div');
        numDiv.className = 'formula-number';
        numDiv.style.textAlign = 'right';
        numDiv.textContent = `(${autoNum.num})`;
        container.appendChild(numDiv);
    }

    return container;
}

function renderPreview(latex, container) {
    try {
        if (!window.temml) {
            container.textContent = latex;
            return;
        }
        const mathml = window.temml.renderToString(latex, {
            displayMode: true,
            throwOnError: false
        });
        container.innerHTML = mathml;
    } catch (e) {
        container.textContent = latex;
        console.warn('Temml render error:', e);
    }
}
