/**
 * heading.js — Рендеринг блока заголовка
 *
 */

import { updateBlockProperties, getState } from '../state.js';

export function renderHeadingBlock(block) {
    const level = block.properties.level || 1;
    const text = block.properties.text || 'Заголовок';
    const align = block.properties.align || 'left';
    const color = block.properties.color || '000000';

    const heading = document.createElement(`h${level}`);
    const state = getState();
    const styleKey = `heading${level}`;
    const style = (state && state.styles && state.styles[styleKey]) || {};
    heading.style.fontFamily = style.font || 'Times New Roman';
    heading.style.fontSize = (style.size || 16) + 'pt';
    if (style.bold) heading.style.fontWeight = 'bold';
    if (style.italic) heading.style.fontStyle = 'italic';
    if (style.underline) heading.style.textDecoration = 'underline';
    heading.className = 'editable-heading';
    heading.contentEditable = 'true';
    heading.innerHTML = text;
    heading.style.textAlign = align;
    heading.style.color = '#' + color;

    heading.addEventListener('input', () => {
        updateBlockProperties(block.id, { text: heading.innerHTML });
    });

    heading.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); heading.blur(); }
        if (e.ctrlKey && e.key === 'b') { e.preventDefault(); document.execCommand('bold'); }
        if (e.ctrlKey && e.key === 'i') { e.preventDefault(); document.execCommand('italic'); }
        if (e.ctrlKey && e.key === 'u') { e.preventDefault(); document.execCommand('underline'); }
    });

    // Inline-тулбар
    const toolbar = document.createElement('div');
    toolbar.className = 'format-toolbar';
    toolbar.style.display = 'none';
    toolbar.innerHTML = `
        <button type="button" data-cmd="bold" title="Жирный (Ctrl+B)"><b>B</b></button>
        <button type="button" data-cmd="italic" title="Курсив (Ctrl+I)"><i>I</i></button>
        <button type="button" data-cmd="underline" title="Подчёркивание (Ctrl+U)"><u>U</u></button>
        <span class="format-separator"></span>
        <input type="color" class="color-picker" value="#${color}" title="Выбрать цвет">
    `;

    toolbar.querySelectorAll('button[data-cmd]').forEach(btn => {
        btn.addEventListener('mousedown', (e) => {
            e.preventDefault();
            document.execCommand(btn.dataset.cmd);
            heading.focus();
        });
    });

    const colorPicker = toolbar.querySelector('.color-picker');
    if (colorPicker) {
        colorPicker.addEventListener('mousedown', (e) => e.stopPropagation());
        colorPicker.addEventListener('input', (e) => {
            heading.style.color = e.target.value;
        });
        colorPicker.addEventListener('change', (e) => {
            const hex = e.target.value.replace('#', '');
            updateBlockProperties(block.id, { color: hex });
        });
    }

    toolbar.addEventListener('mousedown', (e) => e.stopPropagation());
    heading.addEventListener('focus', () => {
        document.querySelectorAll('.format-toolbar').forEach(t => {
            if (t !== toolbar) t.style.display = 'none';
        });
        toolbar.style.display = 'flex';
    });

    const wrapper = document.createElement('div');
    wrapper.style.position = 'relative';
    wrapper.appendChild(toolbar);
    wrapper.appendChild(heading);

    return wrapper;
}
