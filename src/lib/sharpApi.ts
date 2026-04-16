export interface SharpGenerateOptions {
  pageIndex: number;
  decimation?: number;
}

export interface SharpGenerateResult {
  plyUrl: string;
  ephemeral: boolean;
}

const SHARP_API_BASE_URL = import.meta.env.VITE_SHARP_API_BASE_URL || 'http://127.0.0.1:8000';

function getMimeSubtypeFromDataUrl(dataUrl: string): string {
  const match = dataUrl.match(/^data:image\/(\w+);base64,/i);
  return match?.[1]?.toLowerCase() || 'png';
}

export async function generateSharpPlyFromDataUrl(
  imageDataUrl: string,
  options: SharpGenerateOptions,
): Promise<SharpGenerateResult> {
  const [, base64Data] = imageDataUrl.split(',');
  if (!base64Data) {
    throw new Error('Invalid image data URL.');
  }

  const ext = getMimeSubtypeFromDataUrl(imageDataUrl);
  const requestBody = {
    imageBase64: base64Data,
    fileName: `page-${options.pageIndex}.${ext}`,
    decimation: options.decimation ?? 0.5,
  };

  const response = await fetch(`${SHARP_API_BASE_URL}/sharp/predict`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`SHARP inference failed (${response.status}): ${text || response.statusText}`);
  }

  const contentType = response.headers.get('content-type') || '';

  // The worker can return either a direct PLY blob or a JSON payload with a URL.
  if (contentType.includes('application/octet-stream') || contentType.includes('application/ply')) {
    const blob = await response.blob();
    return {
      plyUrl: URL.createObjectURL(blob),
      ephemeral: true,
    };
  }

  const payload = await response.json();
  if (!payload?.plyUrl) {
    throw new Error('SHARP worker response is missing plyUrl.');
  }

  return {
    plyUrl: payload.plyUrl,
    ephemeral: false,
  };
}
