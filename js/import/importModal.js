/**
 * importModal.js — Модальное окно предпросмотра импорта
 */

import { getState, generateId } from '../state.js';

/**
 * Открыть модальное окно импорта
 */
export function openImportModal(draftBlocks, targetBlockId = null) {
    // Для изображений: определяем натуральные размеры
    const imagePromises = draftBlocks
        .filter(b => b.type === 'image' && b.properties.src)
        .map(block => loadImageDimensions(block.properties.src).then(dimensions => {
            block.properties.imageNaturalWidth = dimensions.width;
            block.properties.imageNaturalHeight = dimensions.height;
            block.properties.width = Math.round(dimensions.width / 3.78); // px → mm
            block.properties.height = Math.round(dimensions.height / 3.78);
        }));

    Promise.all(imagePromises).then(() => {
        renderImportModal(draftBlocks, targetBlockId);
    });
}

/**
 * Получить натуральные размеры изображения из data URL
 */
function loadImageDimensions(src) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            resolve({ width: img.width, height: img.height });
        };
        img.onerror = () => {
            resolve({ width: 400, height: 300 });
        };
        img.src = src;
    });
}

/**
 * Отрисовка модального окна импорта
 */
function renderImportModal(draftBlocks, targetBlockId = null) {
    const overlay = document.createElement('div');
    overlay.id = 'importModalOverlay';
    overlay.style.cssText = `
        position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background: rgba(0,0,0,0.5); z-index: 10000;
        display: flex; align-items: center; justify-content: center;
    `;

    const modal = document.createElement('div');
    modal.id = 'importModal';
    modal.style.cssText = `
        background: white; border-radius: 8px;
        max-width: 650px; width: 90%; max-height: 80vh;
        display: flex; flex-direction: column;
        box-shadow: 0 4px 20px rgba(0,0,0,0.3);
    `;

    // Заголовок
    const header = document.createElement('div');
    header.style.cssText = `
        padding: 16px 20px; border-bottom: 1px solid #eee;
        display: flex; justify-content: space-between; align-items: center;
    `;
    header.innerHTML = `
        <h3 style="margin:0;">📥 Импорт текста</h3>
        <button id="importModalClose" style="background:none;border:none;font-size:20px;cursor:pointer;">✕</button>
    `;
    modal.appendChild(header);

    // Тело
    const body = document.createElement('div');
    body.style.cssText = 'padding: 16px 20px; overflow-y: auto; flex: 1;';

    // Статистика
    const headingCount = draftBlocks.filter(b => b.type === 'heading').length;
    const paraCount = draftBlocks.filter(b => b.type === 'paragraph').length;
    const otherCount = draftBlocks.filter(b => !['heading', 'paragraph'].includes(b.type)).length;

    const stats = document.createElement('div');
    stats.style.cssText = 'margin-bottom: 12px; font-size: 13px; color: #666;';
    stats.textContent = `Найдено: ${headingCount} заголовков, ${paraCount} абзацев, ${otherCount} других блоков`;
    body.appendChild(stats);

    // Список блоков
    const list = document.createElement('div');
    list.style.cssText = 'border: 1px solid #eee; border-radius: 4px; overflow: hidden;';

    draftBlocks.forEach((block, i) => {
        const row = document.createElement('div');
        row.style.cssText = `
            display: flex; align-items: center; gap: 8px;
            padding: 6px 10px; border-bottom: 1px solid #f0f0f0;
        `;
        if (i % 2 === 0) row.style.background = '#fafafa';

        const colors = {
            heading: '#2196F3', paragraph: '#999', image: '#4CAF50',
            table: '#FF9800', formula: '#9C27B0', pageBreak: '#607D8B', skip: '#f44336'
        };
        const dot = document.createElement('div');
        dot.style.cssText = `
            width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0;
            background: ${colors[block.type] || '#999'};
        `;
        row.appendChild(dot);

        const typeSelect = document.createElement('select');
        typeSelect.style.cssText = 'font-size: 12px; padding: 2px 4px; border: 1px solid #ddd; border-radius: 3px; width: 90px; flex-shrink: 0;';
        [
            { v: 'heading', l: 'Заголовок' }, { v: 'paragraph', l: 'Параграф' },
            { v: 'image', l: 'Изображение' }, { v: 'table', l: 'Таблица' },
            { v: 'formula', l: 'Формула' }, { v: 'pageBreak', l: 'Разрыв' },
            { v: 'skip', l: 'Пропустить' },
        ].forEach(t => {
            const opt = document.createElement('option');
            opt.value = t.v; opt.textContent = t.l;
            if (t.v === block.type) opt.selected = true;
            typeSelect.appendChild(opt);
        });
        typeSelect.addEventListener('change', () => { block.type = typeSelect.value; });
        row.appendChild(typeSelect);

        const textSpan = document.createElement('span');
        textSpan.style.cssText = 'flex: 1; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #333;';
        const content = block.properties.text || block.properties.latex || block.properties.caption || '';
        textSpan.textContent = content;
        row.appendChild(textSpan);

        list.appendChild(row);
    });

    body.appendChild(list);
    modal.appendChild(body);

    // Футер
    const footer = document.createElement('div');
    footer.style.cssText = `
        padding: 12px 20px; border-top: 1px solid #eee;
        display: flex; gap: 10px; justify-content: flex-end; align-items: center;
    `;

    // Режим вставки
    const insertModeContainer = document.createElement('div');
    if (targetBlockId) {
        insertModeContainer.textContent = '📌 Блоки заменят блок импорта';
        insertModeContainer.style.cssText = 'font-size: 12px; color: #666; margin-right: auto;';
    } else {
        const insertMode = document.createElement('select');
        insertMode.id = 'importInsertMode';
    insertMode.style.cssText = 'font-size: 12px; padding: 4px 8px; border: 1px solid #ddd; border-radius: 4px; margin-right: auto;';
    insertMode.innerHTML = `
        <option value="append">В конец</option>
        <option value="prepend">В начало</option>
        <option value="beforeSelected">Перед выбранным</option>
    `;
    insertModeContainer.appendChild(insertMode);
    }
    footer.appendChild(insertModeContainer);

    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = 'Отмена';
    cancelBtn.style.cssText = 'padding: 8px 16px; border: 1px solid #ddd; background: white; border-radius: 4px; cursor: pointer;';
    cancelBtn.addEventListener('click', () => document.body.removeChild(overlay));
    footer.appendChild(cancelBtn);

    const applyBtn = document.createElement('button');
    applyBtn.textContent = '✅ Применить';
    applyBtn.style.cssText = 'padding: 8px 16px; border: none; background: #4CAF50; color: white; border-radius: 4px; cursor: pointer; font-weight: bold;';
    applyBtn.addEventListener('click', () => {
        const filtered = draftBlocks.filter(b => b.type !== 'skip');
        filtered.forEach(b => { b.id = generateId(); });
        const mode = targetBlockId ? 'replaceImport' : document.getElementById('importInsertMode').value;
        commitImport(filtered, mode, targetBlockId);
        document.body.removeChild(overlay);
    });
    footer.appendChild(applyBtn);

    modal.appendChild(footer);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    document.getElementById('importModalClose').addEventListener('click', () => document.body.removeChild(overlay));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) document.body.removeChild(overlay); });
}

function commitImport(blocks, mode, targetBlockId = null) {
    const state = getState();

    if (mode === 'replaceImport' && targetBlockId) {
        const idx = state.blocks.findIndex(b => b.id === targetBlockId);
        if (idx !== -1) {
            state.blocks.splice(idx, 1, ...blocks);
        } else {
            state.blocks.push(...blocks);
        }
    } else if (mode === 'prepend') {
        state.blocks.unshift(...blocks);
    } else if (mode === 'beforeSelected') {
        const selectedEl = document.querySelector('.canvas-block.selected');
        if (selectedEl) {
            const targetId = selectedEl.dataset.blockId;
            const idx = state.blocks.findIndex(b => b.id === targetId);
            if (idx !== -1) {
                state.blocks.splice(idx, 0, ...blocks);
            } else {
                state.blocks.push(...blocks);
            }
        } else {
            state.blocks.push(...blocks);
        }
    } else {
        state.blocks.push(...blocks);
    }

    import('../state.js').then(({ saveToLocalStorage }) => saveToLocalStorage());
    import('../ui/canvas.js').then(({ renderCanvas }) => renderCanvas());
}