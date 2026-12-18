/**
 * Client-side photo compression before upload (issue #50).
 * A 6 MB phone photo becomes roughly 300 to 500 KB, which
 * matters on mobile data. Long edge 1600px, WebP quality 0.82,
 * JPEG fallback where WebP encoding is missing (Safari).
 * Re-encoding strips EXIF and GPS. Orientation is applied
 * from the file so portrait photos stay upright.
 */

export const MAX_PHOTOS = 6;
export const MAX_ORIGINAL_BYTES = 25 * 1024 * 1024;
const MAX_EDGE = 1600;
const QUALITY = 0.82;

export interface CompressedPhoto {
    file: File;
    /** Object URL for instant preview. */
    url: string;
    /** Small data URL for draft autosave, only when it fits. */
    dataUrl: string | null;
    sizeKb: number;
    originalKb: number;
}

export function formatKb(bytes: number): string {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
    if ('createImageBitmap' in window) {
        try {
            return await createImageBitmap(file, { imageOrientation: 'from-image' });
        } catch {
            // fall through to the img decoder
        }
    }
    const url = URL.createObjectURL(file);
    try {
        const img = new Image();
        img.src = url;
        await img.decode();
        return img;
    } finally {
        URL.revokeObjectURL(url);
    }
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
    return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function blobToDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

export async function compressPhoto(file: File): Promise<CompressedPhoto> {
    if (!file.type.startsWith('image/')) {
        throw new Error(`"${file.name}" is not an image.`);
    }
    if (file.size > MAX_ORIGINAL_BYTES) {
        throw new Error(`"${file.name}" is ${formatKb(file.size)}. Pick a photo under 25 MB.`);
    }

    const source = await decode(file);
    const width = 'naturalWidth' in source ? source.naturalWidth : source.width;
    const height = 'naturalHeight' in source ? source.naturalHeight : source.height;
    const scale = Math.min(1, MAX_EDGE / Math.max(width, height));

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not process that photo on this device.');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    if ('close' in source) source.close();

    let blob = await canvasToBlob(canvas, 'image/webp', QUALITY);
    let ext = 'webp';
    if (!blob || blob.type !== 'image/webp') {
        blob = await canvasToBlob(canvas, 'image/jpeg', 0.85);
        ext = 'jpg';
    }
    if (!blob) throw new Error('Could not process that photo on this device.');

    const base = file.name.replace(/\.[^.]+$/, '') || 'photo';
    const compressed = new File([blob], `${base}.${ext}`, { type: blob.type });

    return {
        file: compressed,
        url: URL.createObjectURL(compressed),
        dataUrl: compressed.size <= 500 * 1024 ? await blobToDataUrl(compressed) : null,
        sizeKb: Math.round(compressed.size / 1024),
        originalKb: Math.round(file.size / 1024),
    };
}

/** Rebuild a File from a draft data URL after a page reload. */
export async function fileFromDataUrl(dataUrl: string, name: string): Promise<File> {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    return new File([blob], name, { type: blob.type });
}
