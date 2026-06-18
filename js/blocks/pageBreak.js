/**
 * pageBreak.js — Рендеринг блока разрыва страницы
 */

export function renderPageBreakBlock() {
    const container = document.createElement('div');
    container.className = 'page-break-block';
    container.innerHTML = `
        <hr class="page-break-line">
        <div class="page-break-text">⬇ Разрыв страницы ⬇</div>
    `;
    return container;
}
