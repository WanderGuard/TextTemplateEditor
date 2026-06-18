/**
 * toc.js — Рендеринг блока оглавления
 */

import { getState } from '../state.js';

export function renderTocBlock(block) {
    const container = document.createElement('div');
    container.className = 'block-toc';
    container.innerHTML = '<div style="font-weight: bold; margin-bottom: 10px;">📑 Оглавление</div>';

    if (block.properties.generateAutomatically !== false) {
        const tocList = generateTocPreview();
        if (tocList.length > 0) {
            const list = document.createElement('div');
            tocList.forEach(item => {
                const row = document.createElement('div');
                row.className = 'toc-item';
                row.style.paddingLeft = (item.level - 1) * 20 + 'px';
                row.innerHTML = `<strong>${item.number}.</strong> ${item.text}`;
                list.appendChild(row);
            });
            container.appendChild(list);
        } else {
            container.innerHTML += '<div style="color: #999; font-size: 12px;">Нет заголовков</div>';
        }
    }

    return container;
}

/** Генерация превью оглавления из заголовков */
function generateTocPreview() {
    const state = getState();
    const toc = [];
    const tocBlock = state.blocks.find(b => b.type === 'toc');
    const allowedLevels = tocBlock ? (tocBlock.properties.levels || [1, 2, 3]) : [1, 2, 3];

    let headingCounter = 0;
    state.blocks.forEach(block => {
        if (block.type === 'heading') {
            const level = block.properties.level || 1;
            if (allowedLevels.includes(level)) {
                headingCounter++;
                toc.push({ level, text: block.properties.text, number: headingCounter });
            }
        }
    });

    return toc;
}
