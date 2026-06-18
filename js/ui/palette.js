/**
 * palette.js - Левая панель: палитра блоков и глобальные настройки
 * 
 * Отвечает за:
 * - Отображение доступных типов блоков для перетаскивания
 * - Отображение и редактирование глобальных настроек (поля, шрифты, интервалы)
 */

import { getState, updateState } from '../state.js';
import { renderCanvas } from './canvas.js';

const blockTypes = [
    {
        type: 'heading',
        title: 'Заголовок',
        description: 'Заголовок раздела (уровни 1-3)',
        defaultProperties: { level: 1, text: 'Новый заголовок' }
    },
    {
        type: 'paragraph',
        title: 'Параграф',
        description: 'Обычный текст документа',
        defaultProperties: { text: 'Введите текст параграфа...' }
    },
    {
        type: 'image',
        title: 'Изображение',
        description: 'Рисунок с подписью и выравниванием',
        defaultProperties: { src: '', caption: 'Рисунок', align: 'center', width: 150 }
    },
    {
        type: 'table',
        title: 'Таблица',
        description: 'Таблица с заголовком',
        defaultProperties: { rows: 3, cols: 4, caption: 'Таблица', data: [[], [], []] }
    },
    {
        type: 'formula',
        title: 'Формула',
        description: 'Математическая формула (LaTeX)',
        defaultProperties: { latex: 'E = mc^2', caption: 'Формула' }
    },
    {
        type: 'toc',
        title: 'Оглавление',
        description: 'Автоматическое оглавление',
        defaultProperties: { generateAutomatically: true, levels: [1, 2] }
    },
    {
        type: 'pageBreak',
        title: 'Разрыв страницы',
        description: 'Начать новую страницу',
        defaultProperties: {}
    },
    {
    type: 'import',
    title: 'Импорт',
    description: 'Блок для вставки импортируемого текста',
    defaultProperties: {}
    }
];

// Инициализация палитры блоков
export function initPalette() {
    const paletteContainer = document.getElementById('blockPalette');
    if (!paletteContainer) return;

    paletteContainer.innerHTML = '';

    blockTypes.forEach(blockType => {
        const element = createPaletteItem(blockType);
        paletteContainer.appendChild(element);
    });
}

/**
 * Создание элемента палитры
 * @param {Object} blockType - Тип блока
 * @returns {HTMLElement} DOM-элемент
 */
function createPaletteItem(blockType) {
    const item = document.createElement('div');
    item.className = 'palette-item';
    item.draggable = true;
    item.dataset.type = blockType.type;

    item.innerHTML = `
        <div class="palette-item-title">${blockType.title}</div>
        <div class="palette-item-desc">${blockType.description}</div>
    `;

    // Обработчик начала перетаскивания
    item.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('application/x-block-new', JSON.stringify({
            type: blockType.type,
            properties: { ...blockType.defaultProperties }
        }));
        e.dataTransfer.effectAllowed = 'copy';
    });

    return item;
}

export function initGlobalSettings() {
    const settingsContainer = document.getElementById('globalSettings');
    if (!settingsContainer) {
        console.error('Контейнер globalSettings не найден');
        return;
    }

    settingsContainer.innerHTML = '';
    const state = getState();
    
    if (!state || !state.settings) {
        console.error('state.settings не инициализирован!');
        settingsContainer.innerHTML = '<p style="color:red;">Ошибка инициализации. Очистите localStorage (F12 → localStorage.clear()) и обновите страницу.</p>';
        return;
    }
    
    const page = state.settings.page || { width: 210, height: 297, margin: [25, 20, 25, 30] };
    const font = state.settings.font || { family: 'Times New Roman', size: 12, lineSpacing: 1.5 };
    if (!page.margin) page.margin = [25, 20, 25, 30];


    // Настройки страницы
    const pageGroup = document.createElement('div');
    pageGroup.className = 'setting-group';
    pageGroup.innerHTML = '<label style="font-weight: bold; display: block; margin-bottom: 10px;">Размеры страницы</label>';
    pageGroup.appendChild(createInputField('Ширина (мм)', 'settings.page.width', page.width, 'number'));
    pageGroup.appendChild(createInputField('Высота (мм)', 'settings.page.height', page.height, 'number'));
    settingsContainer.appendChild(pageGroup);

    // Настройки полей
    const marginGroup = document.createElement('div');
    marginGroup.className = 'setting-group';
    marginGroup.innerHTML = '<label style="font-weight: bold; display: block; margin-bottom: 10px;">Поля страницы (мм)</label>';
    marginGroup.appendChild(createInputField('Верхнее', 'margin.0', page.margin[0], 'number'));
    marginGroup.appendChild(createInputField('Правое', 'margin.1', page.margin[1], 'number'));
    marginGroup.appendChild(createInputField('Нижнее', 'margin.2', page.margin[2], 'number'));
    marginGroup.appendChild(createInputField('Левое', 'margin.3', page.margin[3], 'number'));
    settingsContainer.appendChild(marginGroup);

    // Настройки межстрочного интервала
    const spacingGroup = document.createElement('div');
    spacingGroup.className = 'setting-group';
    spacingGroup.innerHTML = '<label style="font-weight: bold; display: block; margin-bottom: 10px;">Межстрочный интервал</label>';
    spacingGroup.appendChild(createInputField('Интервал', 'settings.font.lineSpacing', font.lineSpacing, 'number', 0.1));
    settingsContainer.appendChild(spacingGroup);

    // Глобальные стили для блоков
    const stylesGroup = document.createElement('div');
    stylesGroup.className = 'setting-group';
    stylesGroup.innerHTML = '<label style="font-weight: bold; display: block; margin-bottom: 10px;">Стили блоков</label>';
    const styleTypes = [
        { id: 'paragraph', label: 'Параграф' },
        { id: 'heading1', label: 'Заголовок 1' },
        { id: 'heading2', label: 'Заголовок 2' },
        { id: 'heading3', label: 'Заголовок 3' }
    ];
    const currentStyles = state.styles || {};
    styleTypes.forEach(st => {
        const s = currentStyles[st.id] || { font: 'Times New Roman', size: 12, bold: false, italic: false, underline: false };
        const container = document.createElement('div');
        container.style.border = '1px solid #ddd';
        container.style.padding = '6px';
        container.style.marginBottom = '8px';
        container.innerHTML = `<div style="font-weight:600; margin-bottom:4px;">${st.label}</div>`;
        container.appendChild(createSelectField('Шрифт', `styles.${st.id}.font`, s.font, ['Times New Roman','Arial','Calibri','Verdana','Georgia']));
        container.appendChild(createInputField('Размер (pt)', `styles.${st.id}.size`, s.size, 'number'));
        const chkContainer = document.createElement('div');
        chkContainer.style.display = 'flex';
        chkContainer.style.gap = '6px';
        chkContainer.style.marginTop = '4px';
        const createChk = (label, path, checked) => {
            const lbl = document.createElement('label');
            const chk = document.createElement('input');
            chk.type = 'checkbox';
            chk.checked = checked;
            chk.addEventListener('change', e => { updateState(path, e.target.checked); renderCanvas(); });
            lbl.appendChild(chk);
            lbl.appendChild(document.createTextNode(' '+label));
            chkContainer.appendChild(lbl);
        };
        createChk('Bold', `styles.${st.id}.bold`, s.bold);
        createChk('Italic', `styles.${st.id}.italic`, s.italic);
        createChk('Underline', `styles.${st.id}.underline`, s.underline);
        container.appendChild(chkContainer);
        stylesGroup.appendChild(container);
    });
    settingsContainer.appendChild(stylesGroup);

    // Настройки колонтитулов
    const hdr = state.settings.header || { enabled: false, text: '', firstPageOverride: false, firstPageText: '' };
    const ftr = state.settings.footer || { enabled: false, text: '{page}', firstPageOverride: false, firstPageText: '' };

    const headerGroup = document.createElement('div');
    headerGroup.className = 'setting-group';
    headerGroup.innerHTML = '<label style="font-weight: bold; display: block; margin-bottom: 10px;">Колонтитулы</label>';

    const hdrRow = document.createElement('div');
    hdrRow.style.cssText = 'display:flex;align-items:center;gap:6px;margin-bottom:5px;';
    const hdrCheck = document.createElement('input');
    hdrCheck.type = 'checkbox';
    hdrCheck.checked = hdr.enabled;
    hdrCheck.id = 'hdrCheck';
    hdrCheck.addEventListener('change', (e) => {
        updateState('settings.header.enabled', e.target.checked);
        initGlobalSettings();
    });
    const hdrLabel = document.createElement('label');
    hdrLabel.textContent = 'Верхний колонтитул';
    hdrLabel.setAttribute('for', 'hdrCheck');
    hdrLabel.style.marginBottom = '0';
    hdrLabel.style.fontSize = '13px';
    hdrRow.appendChild(hdrCheck);
    hdrRow.appendChild(hdrLabel);
    headerGroup.appendChild(hdrRow);

    if (hdr.enabled) {
        const hdrInput = document.createElement('input');
        hdrInput.type = 'text';
        hdrInput.value = hdr.text;
        hdrInput.placeholder = 'Текст колонтитула';
        hdrInput.style.cssText = 'width:100%;padding:6px;border:1px solid #ddd;border-radius:4px;font-size:13px;margin-bottom:5px;';
        hdrInput.addEventListener('change', (e) => updateState('settings.header.text', e.target.value));
        headerGroup.appendChild(hdrInput);

        const hdrFpRow = document.createElement('div');
        hdrFpRow.style.cssText = 'display:flex;align-items:center;gap:6px;margin-bottom:5px;';
        const hdrFp = document.createElement('input');
        hdrFp.type = 'checkbox';
        hdrFp.checked = hdr.firstPageOverride;
        hdrFp.id = 'hdrFp';
        hdrFp.addEventListener('change', (e) => {
            updateState('settings.header.firstPageOverride', e.target.checked);
            initGlobalSettings();
        });
        const hdrFpLabel = document.createElement('label');
        hdrFpLabel.textContent = 'Первая страница отдельно';
        hdrFpLabel.setAttribute('for', 'hdrFp');
        hdrFpLabel.style.marginBottom = '0';
        hdrFpLabel.style.fontSize = '13px';
        hdrFpRow.appendChild(hdrFp);
        hdrFpRow.appendChild(hdrFpLabel);
        headerGroup.appendChild(hdrFpRow);

        if (hdr.firstPageOverride) {
            const hdrFpInput = document.createElement('input');
            hdrFpInput.type = 'text';
            hdrFpInput.value = hdr.firstPageText;
            hdrFpInput.placeholder = 'Пусто = без колонтитула';
            hdrFpInput.style.cssText = 'width:100%;padding:6px;border:1px solid #ddd;border-radius:4px;font-size:13px;margin-bottom:5px;';
            hdrFpInput.addEventListener('change', (e) => updateState('settings.header.firstPageText', e.target.value));
            headerGroup.appendChild(hdrFpInput);
        }
    }
    settingsContainer.appendChild(headerGroup);

    const footerGroup = document.createElement('div');
    footerGroup.className = 'setting-group';
    footerGroup.innerHTML = '<label style="font-weight: bold; display: block; margin-bottom: 10px;">Нумерация</label>';

    const ftrRow = document.createElement('div');
    ftrRow.style.cssText = 'display:flex;align-items:center;gap:6px;margin-bottom:5px;';
    const ftrCheck = document.createElement('input');
    ftrCheck.type = 'checkbox';
    ftrCheck.checked = ftr.enabled;
    ftrCheck.id = 'ftrCheck';
    ftrCheck.addEventListener('change', (e) => {
        updateState('settings.footer.enabled', e.target.checked);
        initGlobalSettings();
    });
    const ftrLabel = document.createElement('label');
    ftrLabel.textContent = 'Нижний колонтитул';
    ftrLabel.setAttribute('for', 'ftrCheck');
    ftrLabel.style.marginBottom = '0';
    ftrLabel.style.fontSize = '13px';
    ftrRow.appendChild(ftrCheck);
    ftrRow.appendChild(ftrLabel);
    footerGroup.appendChild(ftrRow);

    if (ftr.enabled) {
        const ftrInput = document.createElement('input');
        ftrInput.type = 'text';
        ftrInput.value = ftr.text;
        ftrInput.placeholder = '{page} = номер страницы';
        ftrInput.style.cssText = 'width:100%;padding:6px;border:1px solid #ddd;border-radius:4px;font-size:13px;margin-bottom:5px;';
        ftrInput.addEventListener('change', (e) => updateState('settings.footer.text', e.target.value));
        footerGroup.appendChild(ftrInput);

        const ftrFpRow = document.createElement('div');
        ftrFpRow.style.cssText = 'display:flex;align-items:center;gap:6px;margin-bottom:5px;';
        const ftrFp = document.createElement('input');
        ftrFp.type = 'checkbox';
        ftrFp.checked = ftr.firstPageOverride;
        ftrFp.id = 'ftrFp';
        ftrFp.addEventListener('change', (e) => {
            updateState('settings.footer.firstPageOverride', e.target.checked);
            initGlobalSettings();
        });
        const ftrFpLabel = document.createElement('label');
        ftrFpLabel.textContent = 'Первая страница отдельно';
        ftrFpLabel.setAttribute('for', 'ftrFp');
        ftrFpLabel.style.marginBottom = '0';
        ftrFpLabel.style.fontSize = '13px';
        ftrFpRow.appendChild(ftrFp);
        ftrFpRow.appendChild(ftrFpLabel);
        footerGroup.appendChild(ftrFpRow);

        if (ftr.firstPageOverride) {
            const ftrFpInput = document.createElement('input');
            ftrFpInput.type = 'text';
            ftrFpInput.value = ftr.firstPageText;
            ftrFpInput.placeholder = 'Пусто = без колонтитула';
            ftrFpInput.style.cssText = 'width:100%;padding:6px;border:1px solid #ddd;border-radius:4px;font-size:13px;margin-bottom:5px;';
            ftrFpInput.addEventListener('change', (e) => updateState('settings.footer.firstPageText', e.target.value));
            footerGroup.appendChild(ftrFpInput);
        }
    }
    settingsContainer.appendChild(footerGroup);
}

/**
 * Обновление вложенных свойств состояния
 * @param {string} path - Путь (например, "margin.0")
 * @param {*} value - Новое значение
 */
function updateNestedState(path, value) {
    const state = getState();
    
    // Для массивов полей
    if (path.startsWith('margin.')) {
        const arrayIndex = parseInt(path.split('.')[1]);
        state.settings.page.margin[arrayIndex] = value;
        import('../state.js').then(({ saveToLocalStorage }) => {
            saveToLocalStorage();
        });
    }
}

function createInputField(labelText, statePath, value, type = 'text', step = 1) {
    const wrapper = document.createElement('div');
    wrapper.className = 'property-field';

    const label = document.createElement('label');
    label.textContent = labelText;

    const input = document.createElement('input');
    input.type = type;
    input.value = value;
    if (type === 'number') {
        input.step = step;
    }

    input.addEventListener('change', (e) => {
        let newValue = e.target.value;
        if (type === 'number') {
            newValue = parseFloat(newValue);
        }

        if (statePath.startsWith('margin.')) {
            updateNestedState(statePath, newValue);
        } else {
            updateState(statePath, newValue);
        }

        updateCSSVariables();
        renderCanvas();
    });

    wrapper.appendChild(label);
    wrapper.appendChild(input);
    return wrapper;
}

function createSelectField(labelText, statePath, value, options) {
    const wrapper = document.createElement('div');
    wrapper.className = 'property-field';

    const label = document.createElement('label');
    label.textContent = labelText;

    const select = document.createElement('select');
    options.forEach(opt => {
        const option = document.createElement('option');
        option.value = opt;
        option.textContent = opt;
        if (opt === value) {
            option.selected = true;
        }
        select.appendChild(option);
    });

    select.addEventListener('change', (e) => {
        updateState(statePath, e.target.value);
        updateCSSVariables();
        renderCanvas();
    });

    wrapper.appendChild(label);
    wrapper.appendChild(select);
    return wrapper;
}

function updateCSSVariables() {
    const state = getState();
    const root = document.documentElement;

    // переменные страницы
    root.style.setProperty('--page-width', state.settings.page.width + 'mm');
    root.style.setProperty('--page-height', state.settings.page.height + 'mm');
    root.style.setProperty('--page-margin-top', state.settings.page.margin[0] + 'mm');
    root.style.setProperty('--page-margin-right', state.settings.page.margin[1] + 'mm');
    root.style.setProperty('--page-margin-bottom', state.settings.page.margin[2] + 'mm');
    root.style.setProperty('--page-margin-left', state.settings.page.margin[3] + 'mm');

    // переменные шрифта
    root.style.setProperty('--font-family', state.settings.font.family + ', serif');
    root.style.setProperty('--font-size', state.settings.font.size + 'pt');
    root.style.setProperty('--line-spacing', state.settings.font.lineSpacing);
}
