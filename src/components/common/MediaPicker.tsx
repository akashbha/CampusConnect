import { useState } from 'react';
import type { MessageAttachment } from '../../shared/types';

type Props = {
  value: MessageAttachment | null;
  onChange: (value: MessageAttachment | null) => void;
};

const MAX_FILE_BYTES = 1_450_000;
const MAX_DATA_LENGTH = 2_000_000;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

async function readImage(file: File): Promise<MessageAttachment> {
  const isPhonePhoto = ['image/heic', 'image/heif'].includes(file.type);
  if (!IMAGE_TYPES.includes(file.type) && !isPhonePhoto) {
    throw new Error('Choose a photo, screenshot, or GIF from your device.');
  }

  if (file.size <= MAX_FILE_BYTES && !isPhonePhoto) {
    const url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Could not read this image.'));
      reader.readAsDataURL(file);
    });
    return { name: file.name, url, type: file.type, size: file.size };
  }

  if (file.type === 'image/gif') {
    throw new Error('Animated images must be smaller than 1.4 MB.');
  }

  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error('This phone image could not be opened. Export it as JPEG and try again.');
  }

  try {
    const scale = Math.min(1, 1440 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL('image/jpeg', 0.76);
    if (url.length > MAX_DATA_LENGTH) {
      throw new Error('This image is too large after resizing. Choose a smaller one.');
    }
    return { name: file.name, url, type: 'image/jpeg', size: Math.round(url.length * 0.75) };
  } finally {
    image.close();
  }
}

export function MediaPicker({ value, onChange }: Props) {
  const [error, setError] = useState('');

  return <div className="min-w-0 space-y-2 text-sm">
    <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-slate-300 bg-white px-3 py-2">
      Add photo
      <input
        aria-label="Choose photo"
        type="file"
        className="sr-only"
        accept="image/*"
        onChange={async event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) return;
          try {
            onChange(await readImage(file));
            setError('');
          } catch (failure) {
            setError((failure as Error).message);
          }
        }}
      />
    </label>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {value && <div className="flex items-center gap-3">
      <img alt="Selected photo" className="h-16 max-w-32 rounded object-contain" src={value.url} />
      <button type="button" onClick={() => onChange(null)}>Remove photo</button>
    </div>}
  </div>;
}
