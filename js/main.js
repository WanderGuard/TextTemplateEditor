/**
 * main.js - Точка входа в приложение
 * 
 * Инициализирует все модули и настраивает обработчики событий
 */

import { initState, exportToFile } from './state.js';
import { initPalette, initGlobalSettings } from './ui/palette.js';
import { initCanvas, deselectAll, updateBlockCounter } from './ui/canvas.js';
import { openPlaceholderModal } from './ui/placeholderResolver.js';

async function init() {
  
    initState();

    await initPalette();
    await initGlobalSettings();
    await initCanvas();

    setupToolbar();
    setupImportFileHandler();

    //console.log('Приложение инициализировано');
}

/**
 * Настройка панели инструментов
 */
function setupToolbar() {
    const btnNew = document.getElementById('btnNew');
    if (btnNew) {
        btnNew.addEventListener('click', () => {
            if (confirm('Создать новый файл? Все несохранённые изменения будут потеряны.')) {
                import('./state.js').then(({ resetState }) => {
                    resetState();
                    import('./ui/canvas.js').then(({ renderCanvas, updateBlockCounter }) => {
                        renderCanvas();
                        updateBlockCounter();
                    });
                    import('./ui/palette.js').then(({ initGlobalSettings }) => initGlobalSettings());
                    showNotification('Новый файл создан', 'success');
                });
            }
        });
    }

    const btnSave = document.getElementById('btnSave');
    if (btnSave) {
        btnSave.addEventListener('click', () => {
            exportToFile();
            showNotification('Шаблон сохранён!', 'success');
        });
    }

    const btnLoad = document.getElementById('btnLoad');
    if (btnLoad) {
        btnLoad.addEventListener('click', () => {
            document.getElementById('fileInput').click();
        });
    }

    const fileInput = document.getElementById('fileInput');
    if (fileInput) {
        fileInput.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (file) {
                try {
                    // Читаем файл
                    const reader = new FileReader();
                    reader.onload = async (ev) => {
                        try {
                            const importedState = JSON.parse(ev.target.result);

                            openPlaceholderModal(
                                importedState.blocks || [],
                                (blocks) => {
                                    import('./state.js').then(({ setState, getState }) => {
                                        importedState.blocks = blocks;
                                        setState(importedState);
                                        
                                        initPalette();
                                        initGlobalSettings();
                                        import('./ui/canvas.js').then(({ renderCanvas, updateBlockCounter }) => {
                                            renderCanvas();
                                            updateBlockCounter();
                                        });
                                        
                                        showNotification('Шаблон загружен!', 'success');
                                    });
                                },
                                (blocks) => {
                                    import('./state.js').then(({ setState }) => {
                                        importedState.blocks = blocks;
                                        setState(importedState);
                                        
                                        initPalette();
                                        initGlobalSettings();
                                        import('./ui/canvas.js').then(({ renderCanvas, updateBlockCounter }) => {
                                            renderCanvas();
                                            updateBlockCounter();
                                        });
                                        
                                        showNotification('Шаблон загружен (плейсхолдеры сохранены)', 'info');
                                    });
                                }
                            );
                        } catch (err) {
                            showNotification('Ошибка парсинга JSON: ' + err.message, 'error');
                        }
                    };
                    
                    reader.onerror = () => {
                        showNotification('Ошибка чтения файла', 'error');
                    };
                    
                    reader.readAsText(file);
                } catch (err) {
                    showNotification('Ошибка загрузки: ' + err.message, 'error');
                }
            }
            fileInput.value = '';
        });
    }
/*
    // Кнопка импорта
    const btnImport = document.getElementById('btnImport');
    if (btnImport) {
        btnImport.addEventListener('click', () => {
            showImportOptions();
        });
    }
*/
    const btnExport = document.getElementById('btnExport');
    if (btnExport) {
        btnExport.addEventListener('click', async () => {
            try {
                showNotification('Генерация DOCX...', 'info');
                const { getState } = await import('./state.js');
                const { buildDocx } = await import('./export/docxBuilder.js');
                
                const state = getState();
                const blob = await buildDocx(state);
                
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${state.metadata.name.replace(/\s+/g, '_')}.docx`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                
                showNotification('DOCX сохранён!', 'success');
            } catch (err) {
                console.error('Ошибка экспорта:', err);
                showNotification('Ошибка: ' + err.message, 'error');
            }
        });
    }

    const canvas = document.getElementById('canvas');
    if (canvas) {
        canvas.addEventListener('click', (e) => {
            if (e.target === canvas) {
                deselectAll();
            }
        });
        canvas.addEventListener('mousedown', (e) => {
            if (e.target === canvas) {
                document.querySelectorAll('.format-toolbar').forEach(t => {
                    t.style.display = 'none';
                });
            }
        });
    }
}

function showImportOptions(targetBlockId = null) {
    const overlay = document.createElement('div');
    overlay.id = 'importOptionsOverlay';
    overlay.style.cssText = `
        position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background: rgba(0,0,0,0.5); z-index: 10000;
        display: flex; align-items: center; justify-content: center;
    `;

    const modal = document.createElement('div');
    modal.style.cssText = `
        background: white; border-radius: 8px; padding: 0;
        max-width: 700px; width: 90%; max-height: 85vh;
        display: flex; flex-direction: column;
        box-shadow: 0 4px 20px rgba(0,0,0,0.3);
    `;

    const header = document.createElement('div');
    header.style.cssText = `
        padding: 16px 20px; border-bottom: 1px solid #eee;
        display: flex; justify-content: space-between; align-items: center;
    `;
    header.innerHTML = `
        <h3 style="margin:0;">📥 Импорт текста</h3>
        <button id="importOptClose" style="background:none;border:none;font-size:20px;cursor:pointer;">✕</button>
    `;
    modal.appendChild(header);

    const body = document.createElement('div');
    body.style.cssText = 'padding: 20px; flex: 1; overflow-y: auto; display:flex; flex-direction:column; gap:12px;';

    const toolbar = document.createElement('div');
    toolbar.style.cssText = 'display:flex; gap:8px; flex-wrap:wrap;';

    const btnFile = document.createElement('button');
    btnFile.textContent = '📂 Загрузить файл (.md/.txt)';
    btnFile.style.cssText = 'padding:8px 14px; border:1px solid #ddd; background:#f9f9f9; border-radius:6px; cursor:pointer; font-size:13px;';
    btnFile.addEventListener('click', () => {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.md,.txt,.text';
    fileInput.onchange = (e) => {
        const file = e.target.files[0];
        if (file) {
            document.body.removeChild(overlay);
            const reader = new FileReader();
            reader.onload = (ev) => {
                handleImportText(ev.target.result, targetBlockId);
            };
            reader.onerror = () => {
                showNotification('Ошибка чтения файла', 'error');
            };
            reader.readAsText(file);
        }
    };
    fileInput.click();
    });

    toolbar.appendChild(btnFile);

    const btnDocx = document.createElement('button');
    btnDocx.textContent = '📄 Загрузить DOCX';
    btnDocx.style.cssText = 'padding:8px 14px; border:1px solid #ddd; background:#f9f9f9; border-radius:6px; cursor:pointer; font-size:13px;';
    btnDocx.addEventListener('click', () => {
        const docxInput = document.createElement('input');
        docxInput.type = 'file';
        docxInput.accept = '.docx';
        docxInput.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                document.body.removeChild(overlay);
                importDocxFile(file, targetBlockId);
            }
        };
        docxInput.click();
    });
    toolbar.appendChild(btnDocx);

    const btnPaste = document.createElement('button');
    btnPaste.textContent = '📋 Вставить из буфера';
    btnPaste.style.cssText = 'padding:8px 14px; border:1px solid #ddd; background:#f9f9f9; border-radius:6px; cursor:pointer; font-size:13px;';
    btnPaste.addEventListener('click', async () => {
        try {
            const text = await navigator.clipboard.readText();
            if (text.trim()) {
                textarea.value += (textarea.value ? '\n' : '') + text;
                textarea.focus();
            }
        } catch {
            textarea.placeholder = 'Вставьте текст сюда (Ctrl+V)';
            textarea.focus();
        }
    });
    toolbar.appendChild(btnPaste);

    const btnClear = document.createElement('button');
    btnClear.textContent = '🗑️ Очистить';
    btnClear.style.cssText = 'padding:8px 14px; border:1px solid #ddd; background:#f9f9f9; border-radius:6px; cursor:pointer; font-size:13px; margin-left:auto;';
    btnClear.addEventListener('click', () => { textarea.value = ''; });
    toolbar.appendChild(btnClear);

    body.appendChild(toolbar);

    const textarea = document.createElement('textarea');
    textarea.style.cssText = `
        width: 100%; min-height: 300px; flex: 1;
        padding: 12px; border: 1px solid #ddd; border-radius: 6px;
        font-family: 'Consolas', 'Courier New', monospace;
        font-size: 13px; line-height: 1.5; resize: vertical;
    `;
    textarea.placeholder = 'Вставьте Markdown или обычный текст сюда.\n\nМожно также загрузить файл через кнопку выше.';
    body.appendChild(textarea);

    const hint = document.createElement('div');
    hint.style.cssText = 'font-size:12px; color:#999;';
    hint.textContent = 'Поддерживается: заголовки (#), списки (-, 1.), таблицы (|), код (```), цитаты (>), изображения (![])';
    body.appendChild(hint);

    modal.appendChild(body);

    const footer = document.createElement('div');
    footer.style.cssText = `
        padding: 12px 20px; border-top: 1px solid #eee;
        display: flex; gap: 10px; justify-content: flex-end;
    `;

    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = 'Отмена';
    cancelBtn.style.cssText = 'padding:8px 16px; border:1px solid #ddd; background:white; border-radius:4px; cursor:pointer;';
    cancelBtn.addEventListener('click', () => document.body.removeChild(overlay));
    footer.appendChild(cancelBtn);

    const parseBtn = document.createElement('button');
    parseBtn.textContent = '✅ Распознать и предпросмотр';
    parseBtn.style.cssText = 'padding:8px 16px; border:none; background:#4CAF50; color:white; border-radius:4px; cursor:pointer; font-weight:bold;';
    parseBtn.addEventListener('click', () => {
        const text = textarea.value.trim();
        if (!text) {
            showNotification('Вставьте или загрузите текст', 'error');
            return;
        }
        document.body.removeChild(overlay);
        handleImportText(text, targetBlockId);
    });
    footer.appendChild(parseBtn);

    modal.appendChild(footer);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    document.getElementById('importOptClose').addEventListener('click', () => document.body.removeChild(overlay));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) document.body.removeChild(overlay); });
}

function importDocxFile(file, targetBlockId = null) {
    showNotification('Чтение DOCX...', 'info');
    
    import('./import/docxImport.js').then(({ importDocx }) => {
        importDocx(file).then(result => {
            if (result.errors.length > 0) {
                console.warn('Ошибки импорта DOCX:', result.errors);
            }
            
            if (result.blocks.length === 0) {
                showNotification('Не удалось распознать содержимое DOCX', 'error');
                return;
            }
            
            showNotification(`Импортировано: ${result.blocks.length} блоков из DOCX`, 'success');
            
            import('./import/importModal.js').then(({ openImportModal }) => {
                openImportModal(result.blocks, targetBlockId);
            });
        });
    }).catch(err => {
        console.error('Ошибка импорта DOCX:', err);
        showNotification('Ошибка: ' + err.message, 'error');
    });
}

function handleImportText(text, targetBlockId = null) {
    const waitForMarked = () => {
        if (!window.marked) {
            return new Promise(resolve => {
                const check = () => {
                    if (window.marked) resolve();
                    else setTimeout(check, 100);
                };
                check();
                setTimeout(() => resolve(), 5000);
            });
        }
        return Promise.resolve();
    };
    
    waitForMarked().then(() => {
        
        import('./import/textImport.js').then(({ textToBlocks, detectFormat }) => {
            const format = detectFormat(text);
            
            const result = textToBlocks(text);
            
            result.blocks.forEach((b, i) => {
                const t = b.properties.text || b.properties.latex || b.properties.caption || '';
            });
            
            if (result.errors.length > 0) {
                console.warn('Ошибки импорта:', result.errors);
            }

            if (result.blocks.length === 0) {
            showNotification('Не удалось распознать блоки', 'error');
            return;
        }
        
        const formatName = result.format === 'markdown' ? 'Markdown' : 'Plain Text';
        showNotification(`Распознано: ${result.blocks.length} блоков (${formatName})`, 'success');
        
        import('./import/importModal.js').then(({ openImportModal }) => {
            openImportModal(result.blocks, targetBlockId);
        });
        }).catch(err => {
            console.error('Ошибка импорта:', err);
            showNotification('Ошибка: ' + err.message, 'error');
        });
    });
}

function setupImportFileHandler() {
    const fileInput = document.getElementById('importFileInput');
    if (!fileInput) return;
    
    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (ev) => {
            handleImportText(ev.target.result);
        };
        reader.onerror = () => {
            showNotification('Ошибка чтения файла', 'error');
        };
        reader.readAsText(file);
        fileInput.value = '';
    });
}

/**
 * Показ уведомления
 * @param {string} message - Текст уведомления
 * @param {string} type - Тип (success, error, info)
 */
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 4px;
        color: white;
        font-size: 14px;
        z-index: 10000;
        box-shadow: 0 2px 8px rgba(0,0,0,0.2);
        animation: slideIn 0.3s ease;
    `;

    switch (type) {
        case 'success':
            notification.style.background = '#4CAF50';
            break;
        case 'error':
            notification.style.background = '#f44336';
            break;
        case 'info':
        default:
            notification.style.background = '#2196F3';
    }

    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => {
            if (notification.parentNode) {
                document.body.removeChild(notification);
            }
        }, 300);
    }, 3000);
}

const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

document.addEventListener('DOMContentLoaded', init);

document.addEventListener('open-import-modal', (e) => {
    const { blockId } = e.detail;
    showImportOptions(blockId);
});
