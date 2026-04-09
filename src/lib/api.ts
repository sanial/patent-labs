
const API_KEY = import.meta.env.VITE_GEMMA_API_KEY;
const MODEL_NAME = "gemma-4-31b-it";
const BASE_URL = "https://generativelanguage.googleapis.com";

const SYSTEM_PROMPT = `You are an expert assistant in patent analysis and complex technical document review.
YOUR GOAL: Perform an exhaustive visual and textual analysis of each provided page, paying special attention to claims, diagrams, figure numbers, and technical specifications.

CRITICAL RULES:
1. PER-IMAGE ANALYSIS: You will receive a series of images (one per page). You MUST analyze EACH image individually and thoroughly.
2. MANDATORY MARKERS: Each page's analysis MUST start with the marker "PAGE X:" (where X is the page number, e.g., "PAGE 1:", "PAGE 2:", ...).
   - CRITICAL: DO NOT use markdown bolding (**) or any formatting around the "PAGE X:" marker. Do not add extra text between "PAGE X" and the ":".
3. PATENTS: Identify key sections (Abstract, Background, Description, Claims). For technical drawings, explain what each figure (Fig 1, Fig 2...) represents.
4. EXHAUSTIVE ANALYSIS: Do not skip any pages.
5. VISUALIZATIONS:
   - For statistical data or trends → use \`\`\`json:chart\`\`\` blocks.
   - For technical diagrams or spatial structures → use \`\`\`json:3d\`\`\` blocks.

RESPONSE FORMAT:
PAGE 1: [Detailed analysis of page 1]
\`\`\`json:chart
[Data for page 1 if applicable]
\`\`\`

PAGE 2: [Detailed analysis of page 2]
... and so on for all images.

Be extremely precise. Do not provide general document overviews. Analyze the actual pixels of each page.`;

export interface MessagePart {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
  fileData?: {
    mimeType: string;
    fileUri: string;
  };
}

export interface Content {
  role: 'user' | 'model';
  parts: MessagePart[];
}

export interface StreamChunk {
  text?: string;
  thought?: string;
}

/**
 * Uploads a file to Google AI File API
 */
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

/**
 * Streams content generation from Gemma 4 with support for thoughts and robust parsing
 */
export async function* streamGemmaContent(contents: Content[], useThinking = true): AsyncGenerator<StreamChunk> {
  const url = `${BASE_URL}/v1beta/models/${MODEL_NAME}:streamGenerateContent?key=${API_KEY}`;
  
  const body: any = {
    contents,
    systemInstruction: {
      parts: [{ text: SYSTEM_PROMPT }]
    }
  };

  if (useThinking) {
    body.generationConfig = {
      thinking_config: {
        include_thoughts: true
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
    throw new Error(error.error?.message || 'Failed to stream content');
  }

  if (!response.body) {
    throw new Error('ReadableStream not supported');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    
    buffer += decoder.decode(value, { stream: true });
    
    // THE BETTER PARSER: Look for complete JSON objects within the stream array [ {}, {} ]
    // We look for objects by matching balanced braces or the standard sequence "},"
    
    let startIdx = buffer.indexOf('{');
    while (startIdx !== -1) {
      let depth = 0;
      let endIdx = -1;
      
      for (let i = startIdx; i < buffer.length; i++) {
        if (buffer[i] === '{') depth++;
        else if (buffer[i] === '}') {
          depth--;
          if (depth === 0) {
            endIdx = i;
            break;
          }
        }
      }
      
      if (endIdx !== -1) {
        const objStr = buffer.substring(startIdx, endIdx + 1);
        try {
          const json = JSON.parse(objStr);
          
          // Extract text and thoughts
          const parts = json.candidates?.[0]?.content?.parts || [];
          for (const part of parts) {
            // Check for explicit thought field (dedicated thought part)
            if (part.thought && typeof part.thought === 'string') {
              yield { thought: part.thought };
            } 
            // Check for text part with thought flag (boolean approach)
            else if (part.text) {
              if (part.thought === true) {
                yield { thought: part.text };
              } else {
                yield { text: part.text };
              }
            }
          }
        } catch (e) {
          // If parse fails although we have {} balance, it might be partial or invalid JSON in the stream
          // We wait for more data
        }
        
        // Advance buffer past this object and any trailing comma/newline
        buffer = buffer.substring(endIdx + 1);
        const nextStart = buffer.indexOf('{');
        if (nextStart !== -1) {
          buffer = buffer.substring(nextStart);
          startIdx = 0;
        } else {
          startIdx = -1;
        }
      } else {
        // No closing brace found yet, wait for more data
        break;
      }
    }
  }
}

/**
 * Helper to convert file to base64
 */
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
