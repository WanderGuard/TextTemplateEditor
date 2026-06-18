/**
 * state.js - Управление состоянием приложения
 * 
 * Основной объект appState - единственный источник истины.
 */

// Значение состояния по умолчанию (пустой шаблон)
const defaultState = {
    styles: {
        paragraph: { font: "Times New Roman", size: 14, bold: false, italic: false, underline: false },
        heading1: { font: "Times New Roman", size: 16, bold: true, italic: false, underline: false },
        heading2: { font: "Times New Roman", size: 14, bold: true, italic: false, underline: false },
        heading3: { font: "Times New Roman", size: 12, bold: true, italic: false, underline: false }
    },
    metadata: { 
        name: "Новый шаблон", 
        version: "1.0" 
    },
    settings: {
        page: { 
            width: 210, 
            height: 297, 
            margin: [25, 20, 25, 30] // top, right, bottom, left (в мм)
        },
        font: {
            family: "Times New Roman",
            size: 14,
            lineSpacing: 1.5
        },
        headingLevels: [1, 2, 3],
        header: {
            enabled: false,
            text: "",
            firstPageOverride: false,
            firstPageText: ""
        },
        footer: {
            enabled: false,
            text: "{page}",
            firstPageOverride: false,
            firstPageText: ""
        }
    },
    counters: { 
        figure: 1, 
        table: 1, 
        formula: 1 
    },
    blocks: []
};

let appState = null;

const STORAGE_KEY = 'textTemplateEditorState';

export function initState() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            appState = deepMerge(JSON.parse(JSON.stringify(defaultState)), parsed);
        } catch (e) {
            console.error('Ошибка загрузки из localStorage, используется состояние по умолчанию:', e);
            appState = JSON.parse(JSON.stringify(defaultState));
        }
    } else {
        appState = JSON.parse(JSON.stringify(defaultState));
    }
    return appState;
}

function deepMerge(target, source) {
    for (const key of Object.keys(source)) {
        if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
            if (!target[key]) target[key] = {};
            deepMerge(target[key], source[key]);
        } else {
            target[key] = source[key];
        }
    }
    return target;
}

/**
 * Получение текущего состояния
 * @returns {Object} appState
 */
export function getState() {
    return appState;
}

/**
 * Полная замена состояния
 * @param {Object} newState - Новый объект состояния
 */
export function setState(newState) {
    appState = newState;
    saveToLocalStorage();
    console.log('Состояние обновлено');
}

/**
 * Обновление вложенного свойства в appState
 * @param {string} path - Путь к свойству (например, "settings.font.size")
 * @param {*} value - Новое значение
 */
export function updateState(path, value) {
    const keys = path.split('.');
    let current = appState;
    
    for (let i = 0; i < keys.length - 1; i++) {
        current = current[keys[i]];
    }
    
    current[keys[keys.length - 1]] = value;
    saveToLocalStorage();
}

export function saveToLocalStorage() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    } catch (e) {
        console.error('Ошибка сохранения в localStorage:', e);
    }
}

export function exportToFile() {
    const json = JSON.stringify(appState, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `${appState.metadata.name.replace(/\s+/g, '_')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
}

export function importFromFile(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        
        reader.onload = (e) => {
            try {
                const importedState = JSON.parse(e.target.result);
                setState(importedState);
                resolve(importedState);
            } catch (err) {
                reject(new Error('Ошибка парсинга JSON: ' + err.message));
            }
        };
        
        reader.onerror = () => {
            reject(new Error('Ошибка чтения файла'));
        };
        
        reader.readAsText(file);
    });
}

/**
 * Генерация уникального ID для блока
 * @returns {string} UUID
 */
export function generateId() {
    return 'block_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

/**
 * Добавление блока в appState
 * @param {Object} blockData - Данные блока (type, properties)
 * @param {number} [index] - Индекс для вставки (если не указан, добавляет в конец)
 * @returns {Object} Созданный блок с ID
 */
export function addBlock(blockData, index = null) {
    const newBlock = {
        id: generateId(),
        type: blockData.type,
        properties: blockData.properties || {}
    };
    
    // Добавляем content если есть
    if (blockData.content) {
        newBlock.content = blockData.content;
    }
    
    if (index !== null && index >= 0) {
        appState.blocks.splice(index, 0, newBlock);
    } else {
        appState.blocks.push(newBlock);
    }
    
    saveToLocalStorage();
    return newBlock;
}

/**
 * Удаление блока по ID
 * @param {string} blockId - ID блока для удаления
 */
export function removeBlock(blockId) {
    const index = appState.blocks.findIndex(b => b.id === blockId);
    if (index !== -1) {
        appState.blocks.splice(index, 1);
        saveToLocalStorage();
    }
}

/**
 * Обновление свойств блока
 * @param {string} blockId - ID блока
 * @param {Object} newProperties - Новые свойства
 */
export function updateBlockProperties(blockId, newProperties) {
    const block = appState.blocks.find(b => b.id === blockId);
    if (block) {
        block.properties = { ...block.properties, ...newProperties };
        saveToLocalStorage();
    }
}

export function resetState() {
    localStorage.removeItem(STORAGE_KEY);
    appState = JSON.parse(JSON.stringify(defaultState));
    return appState;
}

export function getAutoNumbers() {
    const counters = { figure: 1, table: 1, formula: 1 };
    const numbers = {};

    appState.blocks.forEach(block => {
        const hasCaption = block.properties.caption && block.properties.caption.trim() !== '';
        const excluded = block.properties.excludeFromNumbering;

        if (excluded || !hasCaption) return;

        if (block.type === 'image') {
            numbers[block.id] = { type: 'figure', num: counters.figure++ };
        } else if (block.type === 'table') {
            numbers[block.id] = { type: 'table', num: counters.table++ };
        } else if (block.type === 'formula') {
            numbers[block.id] = { type: 'formula', num: counters.formula++ };
        }
    });

    return numbers;
}

/**
 * Поиск блока по ID
 * @param {string} blockId - ID блока
 * @returns {Object|null} Найденный блок или null
 */
export function findBlock(blockId) {
    return appState.blocks.find(b => b.id === blockId) || null;
}
