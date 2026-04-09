const postJson = async <T>(url: string, body: Record<string, unknown>): Promise<T> => {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Request failed.');
  }

  return data as T;
};

export const synthesizePatent = async (patentText: string, privacyMode: boolean) => {
  const data = await postJson<{ code: string }>('/api/synthesize', { patentText, privacyMode });
  return data.code;
};

export const comparePatents = async (patents: string[], privacyMode: boolean) => {
  const data = await postJson<{ code: string }>('/api/compare', { patents, privacyMode });
  return data.code;
};

export const searchPatentsWithAI = async (query: string) => {
  const data = await postJson<{ results: Array<{ id: string; title: string; abstract: string }> }>('/api/ai-search', { query });
  return data.results || [];
};
