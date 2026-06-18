/**
 * placeholderResolver.js - Модальное окно для замены плейсхолдеров {{{...}}}
 *
 * При загрузке JSON-шаблона ищет все плейсхолдеры вида {{{name}}}
 * и показывает модальное окно с полями для их замены
 */

/**
 * Извлекает все уникальные плейсхолдеры из блоков
 * @param {Array} blocks - Массив блоков
 * @returns {Array<string>} Уникальные имена плейсхолдеров
 */
export function extractPlaceholders(blocks) {
    const placeholderRegex = /\{\{{(.*?)\}\}\}/g;
    const placeholders = new Set();


    blocks.forEach(block => {
        const textProps = [
            block.properties?.text,
            block.properties?.caption,
            block.properties?.latex,
            block.properties?.title,
        ];

        if (block.properties?.data && Array.isArray(block.properties.data)) {
            block.properties.data.forEach(row => {
                if (Array.isArray(row)) {
                    row.forEach(cell => {
                        if (typeof cell === 'string') {
                            textProps.push(cell);
                        }
                    });
                }
            });
        }

        textProps.forEach(text => {
            if (!text) return;
            let match;
            while ((match = placeholderRegex.exec(text)) !== null) {
                placeholders.add(match[1].trim());
            }
        });

        placeholderRegex.lastIndex = 0;
    });

    const result = Array.from(placeholders);
    return result;
}

/**
 * Заменяет плейсхолдеры в блоках на значения
 * @param {Array} blocks - Массив блоков
 * @param {Object} replacements - Объект { placeholderName: replacementValue }
 * @returns {Array} Модифицированные блоки
 */
export function replacePlaceholdersInBlocks(blocks, replacements) {
    const placeholderRegex = /\{\{{(.*?)\}\}\}/g;

    blocks.forEach(block => {
        const textProps = ['text', 'caption', 'latex', 'title'];
        
        textProps.forEach(prop => {
            if (!block.properties?.[prop]) return;
            if (typeof block.properties[prop] !== 'string') return;
            
            block.properties[prop] = block.properties[prop].replace(
                placeholderRegex,
                (match, name) => {
                    const trimmedName = name.trim();
                    return replacements.hasOwnProperty(trimmedName) 
                        ? replacements[trimmedName] 
                        : match;
                }
            );
        });

        if (block.properties?.data && Array.isArray(block.properties.data)) {
            block.properties.data.forEach(row => {
                if (Array.isArray(row)) {
                    row.forEach((cell, cellIndex) => {
                        if (typeof cell === 'string') {
                            row[cellIndex] = cell.replace(
                                placeholderRegex,
                                (match, name) => {
                                    const trimmedName = name.trim();
                                    return replacements.hasOwnProperty(trimmedName) 
                                        ? replacements[trimmedName] 
                                        : match;
                                }
                            );
                        }
                    });
                }
            });
        }
    });

    return blocks;
}

/**
 * Открывает модальное окно для замены плейсхолдеров
 * @param {Array} blocks - Массив блоков из JSON
 * @param {Function} onComplete - Callback после замены (blocks) => void
 * @param {Function} onSkip - Callback если пользователь пропустил замену
 */
export function openPlaceholderModal(blocks, onComplete, onSkip) {
    const placeholders = extractPlaceholders(blocks);

    if (placeholders.length === 0) {
        onComplete(blocks);
        return;
    }

    const overlay = document.createElement('div');
    overlay.id = 'placeholderModalOverlay';
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.6);
        z-index: 10001;
        display: flex;
        align-items: center;
        justify-content: center;
        animation: fadeIn 0.2s ease;
    `;

    const modal = document.createElement('div');
    modal.style.cssText = `
        background: white;
        border-radius: 12px;
        padding: 0;
        max-width: 600px;
        width: 90%;
        max-height: 80vh;
        display: flex;
        flex-direction: column;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
        animation: slideUp 0.3s ease;
    `;

    const header = document.createElement('div');
    header.style.cssText = `
        padding: 20px 24px;
        border-bottom: 1px solid #e0e0e0;
        display: flex;
        justify-content: space-between;
        align-items: center;
    `;
    header.innerHTML = `
        <h3 style="margin: 0; font-size: 18px; color: #333;">
            🔍 Найдены плейсхолдеры в шаблоне
        </h3>
    `;
    
    const closeBtn = document.createElement('button');
    closeBtn.textContent = '✕';
    closeBtn.id = 'placeholderModalClose';
    closeBtn.style.cssText = `
        background: none; border: none; font-size: 24px; cursor: pointer; color: #666;
        padding: 0; width: 32px; height: 32px; display: flex; align-items: center;
        justify-content: center; border-radius: 4px;
    `;
    closeBtn.addEventListener('mouseover', () => { closeBtn.style.background = '#f0f0f0'; });
    closeBtn.addEventListener('mouseout', () => { closeBtn.style.background = 'none'; });
    header.appendChild(closeBtn);
    
    modal.appendChild(header);

    const description = document.createElement('div');
    description.style.cssText = `
        padding: 16px 24px;
        background: #f8f9fa;
        border-bottom: 1px solid #e0e0e0;
        font-size: 13px;
        color: #666;
        line-height: 1.5;
    `;
    description.textContent = `В шаблоне найдено плейсхолдеров: ${placeholders.length}. Заполните поля ниже, чтобы заменить их на актуальные значения. Оставьте поле пустым, чтобы сохранить плейсхолдер.`;
    modal.appendChild(description);

    // Тело с полями
    const body = document.createElement('div');
    body.style.cssText = `
        padding: 24px;
        flex: 1;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 16px;
    `;

    const inputs = {};
    placeholders.forEach(placeholder => {
        const wrapper = document.createElement('div');
        wrapper.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 6px;
        `;

        const label = document.createElement('label');
        label.style.cssText = `
            font-size: 13px;
            font-weight: 600;
            color: #444;
            display: flex;
            align-items: center;
            gap: 6px;
        `;
        label.innerHTML = `
            <code style="background: #e3f2fd; padding: 2px 6px; border-radius: 3px; font-size: 12px; color: #1976d2;">
                ${escapeHtml(placeholder)}
            </code>
        `;

        const input = document.createElement('input');
        input.type = 'text';
        input.placeholder = `Введите значение для "${placeholder}"`;
        input.style.cssText = `
            padding: 10px 12px;
            border: 1px solid #ddd;
            border-radius: 6px;
            font-size: 14px;
            transition: border-color 0.2s;
            outline: none;
        `;
        input.addEventListener('focus', () => {
            input.style.borderColor = '#2196F3';
            input.style.boxShadow = '0 0 0 3px rgba(33, 150, 243, 0.1)';
        });
        input.addEventListener('blur', () => {
            input.style.borderColor = '#ddd';
            input.style.boxShadow = 'none';
        });

        wrapper.appendChild(label);
        wrapper.appendChild(input);
        body.appendChild(wrapper);

        inputs[placeholder] = input;
    });

    modal.appendChild(body);

    // Футер с кнопками
    const footer = document.createElement('div');
    footer.style.cssText = `
        padding: 16px 24px;
        border-top: 1px solid #e0e0e0;
        display: flex;
        gap: 12px;
        justify-content: flex-end;
    `;

    const skipBtn = document.createElement('button');
    skipBtn.textContent = '⏭️ Пропустить';
    skipBtn.title = 'Загрузить шаблон без замены плейсхолдеров';
    skipBtn.style.cssText = `
        padding: 10px 20px;
        border: 1px solid #ddd;
        background: white;
        border-radius: 6px;
        cursor: pointer;
        font-size: 14px;
        color: #666;
        transition: all 0.2s;
    `;
    skipBtn.addEventListener('mouseover', () => {
        skipBtn.style.background = '#f5f5f5';
    });
    skipBtn.addEventListener('mouseout', () => {
        skipBtn.style.background = 'white';
    });
    skipBtn.addEventListener('click', () => {
        document.body.removeChild(overlay);
        if (onSkip) onSkip(blocks);
        else onComplete(blocks);
    });
    footer.appendChild(skipBtn);

    const applyBtn = document.createElement('button');
    applyBtn.textContent = '✅ Заменить и загрузить';
    applyBtn.style.cssText = `
        padding: 10px 24px;
        border: none;
        background: #4CAF50;
        color: white;
        border-radius: 6px;
        cursor: pointer;
        font-size: 14px;
        font-weight: 600;
        transition: all 0.2s;
    `;
    applyBtn.addEventListener('mouseover', () => {
        applyBtn.style.background = '#45a049';
    });
    applyBtn.addEventListener('mouseout', () => {
        applyBtn.style.background = '#4CAF50';
    });
    applyBtn.addEventListener('click', () => {
        const replacements = {};
        placeholders.forEach(placeholder => {
            replacements[placeholder] = inputs[placeholder].value;
        });

        replacePlaceholdersInBlocks(blocks, replacements);

        document.body.removeChild(overlay);
        onComplete(blocks);
    });
    footer.appendChild(applyBtn);

    modal.appendChild(footer);
    overlay.appendChild(modal);

    document.body.appendChild(overlay);

    closeBtn.addEventListener('click', () => {
        document.body.removeChild(overlay);
        if (onSkip) onSkip(blocks);
        else onComplete(blocks);
    });

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
            document.body.removeChild(overlay);
            if (onSkip) onSkip(blocks);
            else onComplete(blocks);
        }
    });

    const handleEscape = (e) => {
        if (e.key === 'Escape') {
            document.removeEventListener('keydown', handleEscape);
            document.body.removeChild(overlay);
            if (onSkip) onSkip(blocks);
            else onComplete(blocks);
        }
    };
    document.addEventListener('keydown', handleEscape);

    setTimeout(() => {
        const firstInput = inputs[placeholders[0]];
        if (firstInput) firstInput.focus();
    }, 100);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

const style = document.createElement('style');
style.textContent = `
    @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
    }
    @keyframes slideUp {
        from {
            transform: translateY(20px);
            opacity: 0;
        }
        to {
            transform: translateY(0);
            opacity: 1;
        }
    }
`;
document.head.appendChild(style);
