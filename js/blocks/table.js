/**
 * table.js — Рендеринг блока таблицы
 *
 * Редактируемые ячейки, автонумерация (если есть caption).
 */

import { getState, updateBlockProperties } from '../state.js';

export function renderTableBlock(block, autoNum) {
    const container = document.createElement('div');
    container.className = 'block-table';

    const hasCaption = block.properties.caption && block.properties.caption.trim() !== '';

    // Подпись — только если есть caption
    if (hasCaption || autoNum) {
        const caption = document.createElement('div');
        caption.className = 'table-caption';
        caption.contentEditable = 'true';
        if (autoNum && hasCaption) {
            caption.innerHTML = `<strong>Таблица ${autoNum.num}</strong> — ${block.properties.caption}`;
        } else if (hasCaption) {
            caption.textContent = block.properties.caption;
        } else {
            caption.textContent = 'Таблица';
        }
        caption.addEventListener('blur', () => {
            let text = caption.textContent;
            if (autoNum) text = text.replace(/^Таблица\s*\d+\s*[—-]?\s*/, '');
            updateBlockProperties(block.id, { caption: text.trim() });
        });
        container.appendChild(caption);
    }

    const table = document.createElement('table');
    table.className = 'editable-table';
    if (block.properties.hideBorders) table.classList.add('hide-borders');

    const rows = block.properties.rows || 3;
    const cols = block.properties.cols || 4;

    for (let i = 0; i < rows; i++) {
        const tr = document.createElement('tr');
        for (let j = 0; j < cols; j++) {
            const td = document.createElement('td');
            td.contentEditable = 'true';
            const cellData = block.properties.data && block.properties.data[i] && block.properties.data[i][j];
            td.innerHTML = cellData || '';

            td.addEventListener('blur', () => {
                updateTableCell(block.id, i, j, td.innerHTML);
            });

            tr.appendChild(td);
        }
        table.appendChild(tr);
    }

    container.appendChild(table);
    return container;
}

/** Обновление ячейки таблицы */
function updateTableCell(blockId, row, col, value) {
    const state = getState();
    const block = state.blocks.find(b => b.id === blockId);
    if (!block) return;

    if (!block.properties.data) block.properties.data = [];
    if (!block.properties.data[row]) block.properties.data[row] = [];
    block.properties.data[row][col] = value;

    import('../state.js').then(({ saveToLocalStorage }) => {
        saveToLocalStorage();
    });
}
