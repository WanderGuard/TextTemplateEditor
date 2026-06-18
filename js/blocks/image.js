/**
 * image.js — Рендеринг блока изображения
 *
 * Загрузка, сжатие, отображение с автонумерацией.
 */

import { updateBlockProperties } from '../state.js';

export function renderImageBlock(block, autoNum) {
    const container = document.createElement('div');
    container.className = 'block-image';

    const align = block.properties.align || 'center';
    container.style.textAlign = align;

    const hasCaption = block.properties.caption && block.properties.caption.trim() !== '';

    // Подпись — только если есть caption
    if (hasCaption || autoNum) {
        const captionEl = document.createElement('div');
        captionEl.className = 'image-caption';
        captionEl.contentEditable = 'true';
        if (autoNum && hasCaption) {
            captionEl.innerHTML = `<strong>Рисунок ${autoNum.num}</strong> — ${block.properties.caption}`;
        } else if (hasCaption) {
            captionEl.textContent = block.properties.caption;
        } else {
            captionEl.textContent = 'Рисунок';
        }
        captionEl.addEventListener('blur', () => {
            let text = captionEl.textContent;
            if (autoNum) text = text.replace(/^Рисунок\s*\d+\s*[—-]?\s*/, '');
            updateBlockProperties(block.id, { caption: text.trim() });
        });
        container.appendChild(captionEl);
    }

    if (block.properties.src) {
        const img = document.createElement('img');
        img.src = block.properties.src;
        const maxImgWidthMm = Math.min(block.properties.width || 150, 150);
        img.style.maxWidth = maxImgWidthMm + 'mm';
        img.style.width = '100%';
        img.style.height = 'auto';
        img.style.display = 'block';
        img.style.margin = '0 auto';
        if (block.properties.height) {
            img.style.aspectRatio = `${block.properties.imageNaturalWidth || 1} / ${block.properties.imageNaturalHeight || 1}`;
        }
        container.appendChild(img);
    } else {
        const placeholder = document.createElement('div');
        placeholder.className = 'image-placeholder';
        placeholder.textContent = '🖼️ Нажмите чтобы загрузить изображение';
        placeholder.addEventListener('click', () => loadImage(block.id));
        container.appendChild(placeholder);
    }

    return container;
}

/** Загрузка изображения с определением размеров */
export function loadImage(blockId) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (ev) => {
                compressImage(ev.target.result).then(result => {
                    const widthMm = result.naturalWidth / 3.78;
                    const heightMm = result.naturalHeight / 3.78;
                    updateBlockProperties(blockId, {
                        src: result.dataUrl,
                        width: Math.round(widthMm),
                        height: Math.round(heightMm),
                        imageNaturalWidth: result.naturalWidth,
                        imageNaturalHeight: result.naturalHeight
                    });
                    import('../ui/canvas.js').then(({ renderCanvas, selectBlock }) => {
                        renderCanvas();
                        selectBlock(blockId);
                    });
                });
            };
            reader.readAsDataURL(file);
        }
    };
    input.click();
}

/** Сжатие изображения с сохранением натуральных размеров */
function compressImage(dataUrl, maxWidth = 800, quality = 0.7) {
    return new Promise(resolve => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const ratio = Math.min(maxWidth / img.width, 1);
            canvas.width = img.width * ratio;
            canvas.height = img.height * ratio;
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve({
                dataUrl: canvas.toDataURL('image/jpeg', quality),
                naturalWidth: img.width,
                naturalHeight: img.height
            });
        };
        img.src = dataUrl;
    });
}
