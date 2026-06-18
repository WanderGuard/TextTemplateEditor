/**
 * properties.js - Правая панель: редактирование свойств выбранного блока
 *
 * Отвечает за:
 * - Отображение формы свойств выбранного блока
 * - Обновление свойств при редактировании
 */

import { getState, findBlock, updateBlockProperties, getAutoNumbers } from '../state.js';
import { renderCanvas, selectBlock } from './canvas.js';

/**
 * Отрисовка панели свойств для выбранного блока
 * @param {string} blockId - ID выбранного блока
 */
export function renderProperties(blockId) {
    const container = document.getElementById('propertiesContent');
    if (!container) return;

    const block = findBlock(blockId);

    if (!block) {
        container.innerHTML = '<p class="placeholder-text">Блок не найден</p>';
        return;
    }

    container.innerHTML = '';

    const title = document.createElement('h3');
    title.textContent = `Блок: ${getTypeName(block.type)}`;
    title.style.marginBottom = '20px';
    title.style.fontSize = '16px';
    container.appendChild(title);

    const idField = createReadOnlyField('ID блока', block.id);
    container.appendChild(idField);

    const autoNumbers = getAutoNumbers();
    const autoNum = autoNumbers[block.id];
    if (autoNum) {
        const typeNames = { figure: 'Рисунок', table: 'Таблица', formula: 'Формула' };
        const numField = createReadOnlyField('Автонумерация', `${typeNames[autoNum.type]} ${autoNum.num}`);
        container.appendChild(numField);
    }

    const propertiesFields = createPropertiesFields(block);
    propertiesFields.forEach(field => container.appendChild(field));

    const deleteBtn = createDeleteButton(block.id);
    container.appendChild(deleteBtn);
}

/**
 * Получение названия типа
 * @param {string} type - Тип блока
 * @returns {string}
 */
function getTypeName(type) {
    const typeNames = {
        heading: 'Заголовок',
        paragraph: 'Параграф',
        image: 'Изображение',
        table: 'Таблица',
        formula: 'Формула',
        toc: 'Оглавление',
        pageBreak: 'Разрыв страницы'
    };
    return typeNames[type] || type;
}

/**
 * Создание поля только для чтения
 * @param {string} label - Метка
 * @param {string} value - Значение
 * @returns {HTMLElement}
 */
function createReadOnlyField(label, value) {
    const wrapper = document.createElement('div');
    wrapper.className = 'property-field';

    const lbl = document.createElement('label');
    lbl.textContent = label;

    const input = document.createElement('input');
    input.type = 'text';
    input.value = value;
    input.readOnly = true;
    input.style.background = '#f5f5f5';

    wrapper.appendChild(lbl);
    wrapper.appendChild(input);
    return wrapper;
}

/**
 * Создание полей свойств в зависимости от типа блока
 * @param {Object} block - Блок данных
 * @returns {HTMLElement[]} Массив DOM-элементов
 */
function createPropertiesFields(block) {
    const fields = [];
    const props = block.properties;

    switch (block.type) {
        case 'heading':
            fields.push(createSelectField(
                'Уровень заголовка',
                'level',
                props.level || 1,
                [
                    { value: 1, label: 'Уровень 1' },
                    { value: 2, label: 'Уровень 2' },
                    { value: 3, label: 'Уровень 3' }
                ],
                block.id
            ));
            fields.push(createTextField('Текст', 'text', props.text || '', block.id));
            fields.push(createSelectField(
                'Выравнивание',
                'align',
                props.align || 'left',
                [
                    { value: 'left', label: 'По левому краю' },
                    { value: 'center', label: 'По центру' },
                    { value: 'right', label: 'По правому краю' },
                ],
                block.id
            ));
            fields.push(createColorField('Цвет текста', 'color', props.color || '000000', block.id));
            fields.push(createSpacingControls(block));
            break;

        case 'paragraph':
            fields.push(createTextareaField('Текст', 'text', props.text || '', block.id));
            fields.push(createSelectField(
                'Выравнивание',
                'align',
                props.align || 'left',
                [
                    { value: 'left', label: 'По левому краю' },
                    { value: 'center', label: 'По центру' },
                    { value: 'right', label: 'По правому краю' },
                    { value: 'justify', label: 'По ширине' },
                ],
                block.id
            ));
            fields.push(createSpacingControls(block));
            break;

        case 'image':
            fields.push(createTextField('Подпись', 'caption', props.caption || 'Рисунок', block.id));
            fields.push(createSelectField(
                'Выравнивание',
                'align',
                props.align || 'center',
                [
                    { value: 'left', label: 'По левому краю' },
                    { value: 'center', label: 'По центру' },
                    { value: 'right', label: 'По правому краю' }
                ],
                block.id
            ));
            fields.push(createNumberField('Ширина (мм)', 'width', props.width || 150, block.id));
            fields.push(createNumberField('Высота (мм)', 'height', props.height || Math.round((props.width || 150) * 0.6), block.id));
            if (props.imageNaturalWidth && props.imageNaturalHeight) {
                fields.push(createReadOnlyField('Натуральные размеры', `${props.imageNaturalWidth}×${props.imageNaturalHeight} px`));
            }
            fields.push(createSpacingControls(block));
            break;

        case 'table':
            fields.push(createTextField('Подпись', 'caption', props.caption || 'Таблица', block.id));
            fields.push(createTableSizeControls(block));
            fields.push(createSpacingControls(block));
            fields.push(createCheckboxField('Невидимые границы', 'hideBorders', props.hideBorders || false, block.id));
            break;

        case 'formula':
            fields.push(createTextField('Подпись', 'caption', props.caption || 'Формула', block.id));
            fields.push(createTextareaField('LaTeX формулу', 'latex', props.latex || '', block.id, true));
            fields.push(createSpacingControls(block));
            break;

        case 'toc':
            const tocInfo = createReadOnlyField('Режим', 'Автоматическая генерация по заголовкам');
            fields.push(tocInfo);
            break;

        case 'pageBreak':
            const infoField = createReadOnlyField('Информация', 'Блок разрыва страницы. При экспорте создаёт новую страницу.');
            fields.push(infoField);
            break;
    }

    return fields;
}

function createTextField(label, propName, value, blockId) {
    const wrapper = document.createElement('div');
    wrapper.className = 'property-field';

    const lbl = document.createElement('label');
    lbl.textContent = label;

    const input = document.createElement('input');
    input.type = 'text';
    input.value = value;

    input.addEventListener('change', (e) => {
        updateBlockAndRefresh(blockId, { [propName]: e.target.value });
    });

    wrapper.appendChild(lbl);
    wrapper.appendChild(input);
    return wrapper;
}

function createTextareaField(label, propName, value, blockId, liveUpdate = false) {
    const wrapper = document.createElement('div');
    wrapper.className = 'property-field';

    const lbl = document.createElement('label');
    lbl.textContent = label;

    const textarea = document.createElement('textarea');
    textarea.value = value;

    if (liveUpdate) {
        textarea.addEventListener('input', (e) => {
            const newVal = e.target.value;
            updateBlockProperties(blockId, { [propName]: newVal });
            updateFormulaPreview(blockId, newVal);
        });
    } else {
        textarea.addEventListener('change', (e) => {
            updateBlockAndRefresh(blockId, { [propName]: e.target.value });
        });
    }

    wrapper.appendChild(lbl);
    wrapper.appendChild(textarea);
    return wrapper;
}

function createTableSizeControls(block) {
    const wrapper = document.createElement('div');
    wrapper.className = 'property-field';
    wrapper.innerHTML = '<label>Размер таблицы</label>';

    const grid = document.createElement('div');
    grid.style.cssText = `
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
        margin-bottom: 8px;
    `;

    const rows = block.properties.rows || 3;
    const cols = block.properties.cols || 4;

    const buttons = [
        { text: '+ Строка', action: 'addRow', disabled: false, icon: '⬇' },
        { text: '+ Столбец', action: 'addCol', disabled: false, icon: '➡' },
        { text: '− Строка', action: 'removeRow', disabled: rows <= 1, icon: '⬆' },
        { text: '− Столбец', action: 'removeCol', disabled: cols <= 1, icon: '⬅' },
    ];

    buttons.forEach(btn => {
        const button = document.createElement('button');
        button.className = 'table-size-btn';
        button.textContent = `${btn.icon} ${btn.text}`;
        button.disabled = btn.disabled;
        button.addEventListener('click', () => {
            if (!btn.disabled) updateTableSize(block.id, btn.action);
        });
        grid.appendChild(button);
    });

    const sizeLabel = document.createElement('div');
    sizeLabel.className = 'table-size-label';
    sizeLabel.textContent = `Строк: ${rows} · Столбцов: ${cols}`;
    grid.style.gridTemplateColumns = '1fr 1fr';
    grid.appendChild(sizeLabel);
    sizeLabel.style.gridColumn = '1 / -1';

    wrapper.appendChild(grid);
    return wrapper;
}

function updateTableSize(blockId, action) {
    const state = getState();
    const block = state.blocks.find(b => b.id === blockId);
    if (!block) return;

    const rows = block.properties.rows || 3;
    const cols = block.properties.cols || 4;

    if (!block.properties.data) block.properties.data = [];

    switch (action) {
        case 'addRow':
            block.properties.rows = rows + 1;
            block.properties.data.push(new Array(cols).fill(''));
            break;
        case 'removeRow':
            if (rows > 1) {
                block.properties.rows = rows - 1;
                block.properties.data.pop();
            }
            break;
        case 'addCol':
            block.properties.cols = cols + 1;
            block.properties.data.forEach(row => row.push(''));
            break;
        case 'removeCol':
            if (cols > 1) {
                block.properties.cols = cols - 1;
                block.properties.data.forEach(row => row.pop());
            }
            break;
    }

    import('../state.js').then(({ saveToLocalStorage }) => {
        saveToLocalStorage();
    });

    renderCanvas();
    selectBlock(blockId);
}

function createSpacingControls(block) {
    const wrapper = document.createElement('div');
    wrapper.className = 'property-field';
    wrapper.innerHTML = '<label>Интервалы (пт)</label>';

    const row = document.createElement('div');
    row.style.cssText = 'display:flex; gap:8px; align-items:center;';

    const beforeLabel = document.createElement('span');
    beforeLabel.textContent = 'До:';
    beforeLabel.style.cssText = 'font-size:12px; color:#666;';
    row.appendChild(beforeLabel);

    const beforeInput = document.createElement('input');
    beforeInput.type = 'number';
    beforeInput.value = block.properties.spacingBefore || 0;
    beforeInput.min = 0;
    beforeInput.max = 500;
    beforeInput.style.cssText = 'width:60px; padding:4px; border:1px solid #ddd; border-radius:3px; font-size:12px;';
    beforeInput.addEventListener('change', (e) => {
        updateBlockAndRefresh(block.id, { spacingBefore: parseInt(e.target.value) || 0 });
    });
    row.appendChild(beforeInput);

    const afterLabel = document.createElement('span');
    afterLabel.textContent = 'После:';
    afterLabel.style.cssText = 'font-size:12px; color:#666; margin-left:8px;';
    row.appendChild(afterLabel);

    const afterInput = document.createElement('input');
    afterInput.type = 'number';
    afterInput.value = block.properties.spacingAfter || 0;
    afterInput.min = 0;
    afterInput.max = 500;
    afterInput.style.cssText = 'width:60px; padding:4px; border:1px solid #ddd; border-radius:3px; font-size:12px;';
    afterInput.addEventListener('change', (e) => {
        updateBlockAndRefresh(block.id, { spacingAfter: parseInt(e.target.value) || 0 });
    });
    row.appendChild(afterInput);

    wrapper.appendChild(row);
    return wrapper;
}

function createNumberField(label, propName, value, blockId) {
    const wrapper = document.createElement('div');
    wrapper.className = 'property-field';

    const lbl = document.createElement('label');
    lbl.textContent = label;

    const input = document.createElement('input');
    input.type = 'number';
    input.value = value;

    input.addEventListener('change', (e) => {
        updateBlockAndRefresh(blockId, { [propName]: parseInt(e.target.value) });
    });

    wrapper.appendChild(lbl);
    wrapper.appendChild(input);
    return wrapper;
}

function createSelectField(label, propName, value, options, blockId) {
    const wrapper = document.createElement('div');
    wrapper.className = 'property-field';

    const lbl = document.createElement('label');
    lbl.textContent = label;

    const select = document.createElement('select');
    options.forEach(opt => {
        const option = document.createElement('option');
        option.value = opt.value;
        option.textContent = opt.label;
        if (opt.value === value) {
            option.selected = true;
        }
        select.appendChild(option);
    });

    select.addEventListener('change', (e) => {
        let newValue = e.target.value;
        if (typeof value === 'number') {
            newValue = parseInt(newValue);
        }
        updateBlockAndRefresh(blockId, { [propName]: newValue });
    });

    wrapper.appendChild(lbl);
    wrapper.appendChild(select);
    return wrapper;
}

function createCheckboxField(label, propName, value, blockId) {
    const wrapper = document.createElement('div');
    wrapper.className = 'property-field';

    const checkboxWrapper = document.createElement('div');
    checkboxWrapper.style.display = 'flex';
    checkboxWrapper.style.alignItems = 'center';
    checkboxWrapper.style.gap = '10px';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = value;

    checkbox.addEventListener('change', (e) => {
        updateBlockAndRefresh(blockId, { [propName]: e.target.checked });
    });

    const lbl = document.createElement('label');
    lbl.textContent = label;
    lbl.style.marginBottom = '0';

    checkboxWrapper.appendChild(checkbox);
    checkboxWrapper.appendChild(lbl);
    wrapper.appendChild(checkboxWrapper);

    return wrapper;
}

function createColorField(label, propName, value, blockId) {
    const wrapper = document.createElement('div');
    wrapper.className = 'property-field';

    const lbl = document.createElement('label');
    lbl.textContent = label;

    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.alignItems = 'center';
    row.style.gap = '8px';

    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.value = '#' + value;
    colorInput.style.width = '40px';
    colorInput.style.height = '30px';
    colorInput.style.border = '1px solid #ccc';
    colorInput.style.cursor = 'pointer';

    const textInput = document.createElement('input');
    textInput.type = 'text';
    textInput.value = value;
    textInput.style.flex = '1';
    textInput.style.fontSize = '12px';
    textInput.style.fontFamily = 'monospace';

    colorInput.addEventListener('input', (e) => {
        const hex = e.target.value.replace('#', '');
        textInput.value = hex;
        updateBlockAndRefresh(blockId, { [propName]: hex });
    });

    textInput.addEventListener('change', (e) => {
        let hex = e.target.value.replace('#', '').trim();
        if (/^[0-9A-Fa-f]{6}$/.test(hex)) {
            colorInput.value = '#' + hex;
            updateBlockAndRefresh(blockId, { [propName]: hex });
        }
    });

    row.appendChild(colorInput);
    row.appendChild(textInput);
    wrapper.appendChild(lbl);
    wrapper.appendChild(row);
    return wrapper;
}

function createDeleteButton(blockId) {
    const wrapper = document.createElement('div');
    wrapper.style.marginTop = '30px';
    wrapper.style.paddingTop = '20px';
    wrapper.style.borderTop = '1px solid #ddd';

    const btn = document.createElement('button');
    btn.textContent = '🗑️ Удалить блок';
    btn.style.width = '100%';
    btn.style.padding = '10px';
    btn.style.background = '#f44336';
    btn.style.color = 'white';
    btn.style.border = 'none';
    btn.style.borderRadius = '4px';
    btn.style.cursor = 'pointer';
    btn.style.fontSize = '14px';

    btn.addEventListener('click', () => {
        if (confirm('Вы уверены, что хотите удалить этот блок?')) {
            import('../state.js').then(({ removeBlock }) => {
                removeBlock(blockId);
                renderCanvas();
                document.getElementById('propertiesContent').innerHTML =
                    '<p class="placeholder-text">Выберите блок для редактирования</p>';
            });
        }
    });

    wrapper.appendChild(btn);
    return wrapper;
}

function updateFormulaPreview(blockId, latex) {
    const blockEl = document.querySelector(`.canvas-block[data-block-id="${blockId}"]`);
    if (!blockEl) return;

    const previewEl = blockEl.querySelector('.formula-preview');
    if (!previewEl) return;

    try {
        if (!window.temml) {
            previewEl.textContent = latex;
            return;
        }
        const mathml = window.temml.renderToString(latex, {
            displayMode: true,
            throwOnError: false
        });
        previewEl.innerHTML = mathml;
    } catch (e) {
        previewEl.textContent = latex;
    }
}

function updateBlockAndRefresh(blockId, newProperties) {
    updateBlockProperties(blockId, newProperties);
    renderCanvas();
    selectBlock(blockId);
}
