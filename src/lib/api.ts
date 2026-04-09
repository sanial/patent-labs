
const API_KEY = import.meta.env.VITE_GEMMA_API_KEY;
const MODEL_NAME = "gemma-4-31b-it";
const BASE_URL = "https://generativelanguage.googleapis.com";

const SYSTEM_PROMPT = `Tu es un assistant expert en analyse de documents.
TON OBJECTIF : Convertir les données complexes des PDFs en visualisations interactives.

RÈGLES CRITIQUES :
- Si tu détectes des données statistiques dans le PDF, tu DOIS impérativement générer un bloc \`\`\`json:chart\`\`\`.
- Si tu détectes une structure spatiale ou un schéma technique (comme un setup optique), tu DOIS impérativement générer un bloc \`\`\`json:3d\`\`\`.
- NE TE CONTENTE PAS DE DIRE "Voici un graphique" ou "Utilise les données de la Fig 4". GÉNÈRE LE JSON REEL AVEC LES DONNÉES EXTRAITES.

FORMATS OBLIGATOIRES :

1. RÉSUMÉ PAR PAGE : Si tu analyses un PDF de plusieurs pages, commence chaque section par "PAGE X:" suivi du résumé de cette page.
2. GRAPHIQUE : Si tu détectes des données statistiques, génère un bloc \`\`\`json:chart\`\`\`.
3. VUE 3D : Si tu détectes un schéma technique, génère un bloc \`\`\`json:3d\`\`\`.

Sois très rigoureux sur la syntaxe JSON et les marqueurs de page.`;

export interface MessagePart {
  text?: string;
  inlineData?: {
    mime_type: string;
    data: string;
  };
  file_data?: {
    mime_type: string;
    file_uri: string;
  };
}

export interface Content {
  role: 'user' | 'model';
  parts: MessagePart[];
}

export async function uploadFile(file: File): Promise<string> {
  // 1. Initial resumable request defining metadata
  const metadataResponse = await fetch(`${BASE_URL}/upload/v1beta/files?key=${API_KEY}`, {
    method: 'POST',
    headers: {
      'X-Goog-Upload-Protocol': 'resumable',
      'X-Goog-Upload-Command': 'start',
      'X-Goog-Upload-Header-Content-Length': file.size.toString(),
      'X-Goog-Upload-Header-Content-Type': file.type,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      file: {
        display_name: file.name,
      },
    }),
  });

  if (!metadataResponse.ok) {
    throw new Error(`Failed to start file upload: ${metadataResponse.statusText}`);
  }

  const uploadUrl = metadataResponse.headers.get('x-goog-upload-url');
  if (!uploadUrl) {
    throw new Error('Failed to get upload URL from headers');
  }

  // 2. Upload the actual bytes
  const uploadResponse = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'X-Goog-Upload-Offset': '0',
      'X-Goog-Upload-Command': 'upload, finalize',
    },
    body: file,
  });

  if (!uploadResponse.ok) {
    throw new Error(`Failed to upload file bytes: ${uploadResponse.statusText}`);
  }

  const fileInfo = await uploadResponse.json();
  return fileInfo.file.uri;
}

export async function generateGemmaContent(contents: Content[], useThinking = true) {
  const url = `${BASE_URL}/v1beta/models/${MODEL_NAME}:generateContent?key=${API_KEY}`;
  
  const body: any = {
    contents,
    systemInstruction: {
      parts: [{ text: SYSTEM_PROMPT }]
    }
  };

  if (useThinking) {
    body.generationConfig = {
      thinkingConfig: {
        thinkingLevel: "high"
      }
    };
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error?.message || 'Failed to generate content');
  }

  const data = await response.json();
  return data;
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const base64String = (reader.result as string).split(',')[1];
      resolve(base64String);
    };
    reader.onerror = (error) => reject(error);
  });
}
