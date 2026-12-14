export function formatPKR(amount: number): string {
  const rounded = Math.round(amount);
  return `Rs. ${rounded.toLocaleString('en-PK')}`;
}

export function formatPKDate(dateInput: string): string {
  if (!dateInput) return '';
  const iso = dateInput.includes('T') ? dateInput : `${dateInput.replace(' ', 'T')}Z`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return dateInput;

  return new Intl.DateTimeFormat('en-PK', {
    timeZone: 'Asia/Karachi',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(parsed);
}

export function resizeImageFileToDataUrl(file: File, maxDim = 640, quality = 0.88): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const SNEAKER_CATEGORIES = [
  'Basketball Shoes',
  'Lifestyle Sneakers',
  'Running Shoes',
  'Casual Sneakers',
  'Skateboarding',
  'High-Top Classics',
  'Trail & Outdoor',
  'Training & Gym',
] as const;

export function isLegacyCutoutImage(url: string): boolean {
  return (
    url.includes('hero_jordan_sneaker_1796912350906') ||
    url.includes('sneaker_low_court_1796912352224') ||
    url.includes('sneaker_tech_runner_1796912352531')
  );
}

