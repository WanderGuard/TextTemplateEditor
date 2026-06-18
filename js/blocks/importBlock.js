/**
 * importBlock.js — Рендеринг блока импорта (плейсхолдер-триггер)
 * После импорта блок заменяется полученными блоками.
 */
export function renderImportBlock(block) {
    const container = document.createElement('div');
    container.className = 'block-import-placeholder';

    const placeholder = document.createElement('div');
    placeholder.className = 'import-placeholder';
    placeholder.innerHTML = `
        <div class="import-placeholder-icon">📥</div>
        <div class="import-placeholder-text">Нажмите для импорта текста</div>
    `;

    // Генерируем кастомное событие, чтобы main.js открыл окно импорта
    placeholder.addEventListener('click', () => {
        document.dispatchEvent(new CustomEvent('open-import-modal', {
            detail: { blockId: block.id }
        }));
    });

    container.appendChild(placeholder);
    return container;
}