/**
 * canvas.js — Отрисовка холста с листами и блоками
 *
 * Отвечает за:
 * - Распределение блоков по страницам
 * - Drag & Drop (из палитры и перемещение)
 * - Делегирование рендеринга блоков в js/blocks/
 */

import { getState, addBlock, getAutoNumbers } from '../state.js';
import {
    renderHeadingBlock, renderParagraphBlock,
    renderImageBlock, renderTableBlock, renderFormulaBlock,
    renderTocBlock, renderPageBreakBlock, renderImportBlock
} from '../blocks/index.js';

// Высота листа A4 в пикселях
const PAGE_HEIGHT_PX = 1122;

// Глобальный флаг: ID перемещаемого блока
let draggingBlockId = null;

/**
 * Инициализация холста
 */
export function initCanvas() {
    const canvas = document.getElementById('canvas');
    if (!canvas) return;
    setupDropZone(canvas);
    renderCanvas();
}

/** Настройка зоны для Drop из палитры */
function setupDropZone(canvas) {
    canvas.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = draggingBlockId ? 'move' : 'copy';
    });

    canvas.addEventListener('drop', (e) => {
        if (draggingBlockId) return;
        const paletteData = e.dataTransfer.getData('application/x-block-new');
        if (paletteData) {
            e.preventDefault();
            try {
                const data = JSON.parse(paletteData);
                const newBlock = addBlock({ type: data.type, properties: data.properties });
                renderCanvas();
                selectBlock(newBlock.id);
            } catch (err) {
                console.error('Ошибка при drop:', err);
            }
        }
    });
}

/**
 * Обновление счётчика блоков
 */
export function updateBlockCounter() {
    const statsEl = document.getElementById('docStats');
    if (!statsEl) return;
    const state = getState();
    statsEl.textContent = `📄 ${state.blocks.length} блоков`;
}

/**
 * Отрисовка всего холста с листами
 */
export function renderCanvas() {
    const canvas = document.getElementById('canvas');
    if (!canvas) return;

    const state = getState();
    canvas.innerHTML = '';

    if (state.blocks.length === 0) {
        canvas.innerHTML = `
            <div class="canvas-placeholder">
                <div class="canvas-placeholder-icon">📄</div>
                <div>Перетащите блоки из левой панели на эту область</div>
            </div>`;
        updateBlockCounter();
        return;
    }

    const pages = distributeBlocksToPages(state.blocks);

    pages.forEach((pageBlocks, pageIndex) => {
        const pageEl = document.createElement('div');
        pageEl.className = 'page';
        pageEl.dataset.pageIndex = pageIndex;

        pageEl.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = draggingBlockId ? 'move' : 'copy';
        });

        pageEl.addEventListener('drop', (e) => {
            if (draggingBlockId) return;
            const paletteData = e.dataTransfer.getData('application/x-block-new');
            if (paletteData) {
                e.preventDefault();
                e.stopPropagation();
                try {
                    const data = JSON.parse(paletteData);
                    const newBlock = addBlock({ type: data.type, properties: data.properties });
                    renderCanvas();
                    selectBlock(newBlock.id);
                } catch (err) {
                    console.error('Ошибка drop:', err);
                }
            }
        });

        pageBlocks.forEach(block => {
            pageEl.appendChild(renderBlock(block));
        });

        if (pageBlocks.length === 0) {
            const emptyMarker = document.createElement('div');
            emptyMarker.className = 'page-break-marker';
            emptyMarker.textContent = '— Разрыв страницы —';
            pageEl.appendChild(emptyMarker);
        }

        canvas.appendChild(pageEl);
    });

    updateBlockCounter();
}

/**
 * Распределение блоков по страницам
 */
function distributeBlocksToPages(blocks) {
    const pages = [[]];
    let currentPage = 0;
    let currentHeight = 0;
    const maxHeight = PAGE_HEIGHT_PX - 100;

    blocks.forEach(block => {
        if (block.type === 'pageBreak') {
            pages[currentPage].push(block);
            currentPage++;
            pages[currentPage] = [];
            currentHeight = 0;
            return;
        }

        const blockHeight = estimateBlockHeight(block);
        if (currentHeight + blockHeight > maxHeight && pages[currentPage].length > 0) {
            currentPage++;
            pages[currentPage] = [];
            currentHeight = 0;
        }

        pages[currentPage].push(block);
        currentHeight += blockHeight;
    });

    while (pages.length > 1 && pages[pages.length - 1].length === 0) {
        pages.pop();
    }

    return pages;
}

/** Оценка высоты блока (px) */
function estimateBlockHeight(block) {
    const spacingBefore = block.properties.spacingBefore || 0;
    const spacingAfter = block.properties.spacingAfter || 0;
    const spacingPx = (spacingBefore + spacingAfter) * 1.33;

    let baseHeight;
    switch (block.type) {
        case 'heading': baseHeight = 40; break;
        case 'paragraph': baseHeight = 60 + (block.properties.text || '').length * 0.3; break;
        case 'image': baseHeight = 200; break;
        case 'table': baseHeight = 100 + (block.properties.rows || 3) * 30; break;
        case 'formula': baseHeight = 80; break;
        case 'toc': baseHeight = 100; break;
        case 'pageBreak': baseHeight = 60; break;
        case 'import': baseHeight = 200; break;
        default: baseHeight = 50;
    }
    return baseHeight + spacingPx;
}

/** Маппинг типов на рендереры */
const renderers = {
    heading: renderHeadingBlock,
    paragraph: renderParagraphBlock,
    image: renderImageBlock,
    table: renderTableBlock,
    formula: renderFormulaBlock,
    toc: renderTocBlock,
    pageBreak: renderPageBreakBlock,
    import: renderImportBlock
};

const typeLabels = {
    heading: 'H', paragraph: '¶', image: '🖼', table: '▦',
    formula: '∑', toc: '☰', pageBreak: '↵', import: '📥'
};

/**
 * Отрисовка одного блока
 */
function renderBlock(block) {
    const element = document.createElement('div');
    element.className = 'canvas-block';
    element.dataset.blockId = block.id;

    const spacingBefore = block.properties.spacingBefore || 0;
    const spacingAfter = block.properties.spacingAfter || 0;
    element.style.paddingTop = (12 + spacingBefore) + 'px';
    element.style.paddingBottom = (12 + spacingAfter) + 'px';
    element.style.paddingLeft = '40px';
    element.style.paddingRight = '12px';

    if (spacingBefore > 0) {
        const beforeBar = document.createElement('div');
        beforeBar.className = 'spacing-indicator spacing-before';
        beforeBar.style.height = (spacingBefore * 1.33) + 'px';
        beforeBar.style.top = '0';
        beforeBar.textContent = spacingBefore + 'pt';
        element.appendChild(beforeBar);
    }
    if (spacingAfter > 0) {
        const afterBar = document.createElement('div');
        afterBar.className = 'spacing-indicator spacing-after';
        afterBar.style.height = (spacingAfter * 1.33) + 'px';
        afterBar.style.bottom = '0';
        afterBar.textContent = spacingAfter + 'pt';
        element.appendChild(afterBar);
    }

    const isDraggable = block.type !== 'pageBreak';
    element.draggable = isDraggable;

    if (isDraggable) {
        element.addEventListener('dragstart', (e) => {
            draggingBlockId = block.id;
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', block.id);
            setTimeout(() => element.classList.add('dragging'), 0);
        });
        element.addEventListener('dragend', () => {
            draggingBlockId = null;
            element.classList.remove('dragging');
        });
    }

    element.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = draggingBlockId ? 'move' : 'copy';
        element.classList.add('drag-over');
    });
    element.addEventListener('dragleave', () => {
        element.classList.remove('drag-over');
    });
    element.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        element.classList.remove('drag-over');

        if (draggingBlockId) {
            if (isDraggable && draggingBlockId !== block.id) {
                moveBlockBefore(draggingBlockId, block.id);
            }
        } else {
            const paletteData = e.dataTransfer.getData('application/x-block-new');
            if (paletteData) {
                try {
                    const data = JSON.parse(paletteData);
                    const state = getState();
                    const targetIndex = state.blocks.findIndex(b => b.id === block.id);
                    const newBlock = addBlock({ type: data.type, properties: data.properties }, targetIndex);
                    renderCanvas();
                    selectBlock(newBlock.id);
                } catch (err) {
                    console.error('Ошибка drop:', err);
                }
            }
        }
    });

    element.addEventListener('click', (e) => {
        if (e.target.contentEditable === 'true' && document.activeElement === e.target) return;
        e.stopPropagation();
        selectBlock(block.id);
    });

    const contentWrapper = document.createElement('div');
    contentWrapper.className = 'block-content';

    const autoNum = getAutoNumbers()[block.id];
    const renderer = renderers[block.type];
    if (renderer) {
        contentWrapper.appendChild(renderer(block, autoNum));
    } else {
        contentWrapper.innerHTML = `<div>Неизвестный тип: ${block.type}</div>`;
    }

    element.appendChild(contentWrapper);

    const typeLabel = document.createElement('div');
    typeLabel.className = 'block-type-label';
    typeLabel.textContent = typeLabels[block.type] || block.type;
    element.appendChild(typeLabel);

    return element;
}

function moveBlockBefore(movedId, targetId) {
    const state = getState();
    const movedIndex = state.blocks.findIndex(b => b.id === movedId);
    const targetIndex = state.blocks.findIndex(b => b.id === targetId);
    if (movedIndex === -1 || targetIndex === -1 || movedIndex === targetIndex) return;

    const [movedBlock] = state.blocks.splice(movedIndex, 1);
    const newTargetIndex = state.blocks.findIndex(b => b.id === targetId);
    state.blocks.splice(newTargetIndex, 0, movedBlock);

    import('../state.js').then(({ saveToLocalStorage }) => {
        saveToLocalStorage();
        renderCanvas();
        selectBlock(movedId);
    });
}

export function selectBlock(blockId) {
    document.querySelectorAll('.canvas-block').forEach(el => el.classList.remove('selected'));
    const blockElement = document.querySelector(`.canvas-block[data-block-id="${blockId}"]`);
    if (blockElement) blockElement.classList.add('selected');

    import('./properties.js').then(({ renderProperties }) => renderProperties(blockId));
}

export function deselectAll() {
    document.querySelectorAll('.canvas-block').forEach(el => el.classList.remove('selected'));
    const propertiesContent = document.getElementById('propertiesContent');
    if (propertiesContent) {
        propertiesContent.innerHTML = '<p class="placeholder-text">Выберите блок для редактирования</p>';
    }
}
