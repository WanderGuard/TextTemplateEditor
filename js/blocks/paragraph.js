
import { updateBlockProperties, getState } from '../state.js';
import { renderCanvas } from '../ui/canvas.js';

export function renderParagraphBlock(block) {
    const text = block.properties.text || 'Текст параграфа';
    const align = block.properties.align || 'left';

    const paragraph = document.createElement('p');
    paragraph.className = 'editable-paragraph';
    paragraph.contentEditable = 'true';
    paragraph.innerHTML = text;
    paragraph.style.textAlign = align;
    const state = getState();
    const style = (state && state.styles && state.styles.paragraph) || {};
    if (style.font) paragraph.style.fontFamily = style.font;
    if (style.size) paragraph.style.fontSize = style.size + 'pt';
    if (style.bold) paragraph.style.fontWeight = 'bold';
    if (style.italic) paragraph.style.fontStyle = 'italic';
    if (style.underline) paragraph.style.textDecoration = 'underline';

    paragraph.addEventListener('input', () => {
        updateBlockProperties(block.id, { text: paragraph.innerHTML });
    });

    paragraph.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.key === 'b') { e.preventDefault(); document.execCommand('bold'); }
        if (e.ctrlKey && e.key === 'i') { e.preventDefault(); document.execCommand('italic'); }
        if (e.ctrlKey && e.key === 'u') { e.preventDefault(); document.execCommand('underline'); }
    });

    paragraph.addEventListener('blur', () => {
        // Небольшая задержка для завершения внутреннего процесса редактирования
        setTimeout(() => {
            if (document.activeElement !== paragraph) {
                renderCanvas();
            }
        }, 50);
    });

    paragraph.addEventListener('focus', () => {
        paragraph.focus();
    });

    // Inline-тулбар форматирования
    const toolbar = document.createElement('div');
    toolbar.className = 'format-toolbar';
    toolbar.style.display = 'none';
    toolbar.innerHTML = `
        <button type="button" data-cmd="bold" title="Жирный (Ctrl+B)"><b>B</b></button>
        <button type="button" data-cmd="italic" title="Курсив (Ctrl+I)"><i>I</i></button>
        <button type="button" data-cmd="underline" title="Подчёркивание (Ctrl+U)"><u>U</u></button>
        <span class="format-separator"></span>
        <input type="color" class="color-picker" value="#000000" title="Цвет текста">
    `;

    toolbar.querySelectorAll('button[data-cmd]').forEach(btn => {
        btn.addEventListener('mousedown', (e) => {
            e.preventDefault();
            document.execCommand(btn.dataset.cmd);
            paragraph.focus();
        });
    });

    const colorPicker = toolbar.querySelector('.color-picker');
    if (colorPicker) {
        colorPicker.addEventListener('mousedown', (e) => e.stopPropagation());
        colorPicker.addEventListener('input', (e) => {
            document.execCommand('foreColor', false, e.target.value);
            renderCanvas();
        });
    }

    // Показ тулбара при фокусе, скрытие остальных
    toolbar.addEventListener('mousedown', (e) => e.stopPropagation());
    paragraph.addEventListener('focus', () => {
        document.querySelectorAll('.format-toolbar').forEach(t => {
            if (t !== toolbar) t.style.display = 'none';
        });
        toolbar.style.display = 'flex';
    });

    // Скрытие тулбара при клике мимо
    document.addEventListener('click', (e) => {
        if (!toolbar.contains(e.target) && e.target !== paragraph) {
            toolbar.style.display = 'none';
        }
    });

    // Предотвращаем скрытие тулбара при клике на параграф
    paragraph.addEventListener('click', (e) => {
        e.stopPropagation();
    });

    const wrapper = document.createElement('div');
    wrapper.style.position = 'relative';
    wrapper.appendChild(toolbar);
    wrapper.appendChild(paragraph);

    return wrapper;
}
