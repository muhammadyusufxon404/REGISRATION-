/**
 * Safe API request helper to prevent JSON parsing crashes on HTML or text responses.
 */
export async function safeFetchJson<T = any>(
  url: string,
  options?: RequestInit & { timeoutMs?: number }
): Promise<{ ok: boolean; data?: T; error?: string; status?: number }> {
  const timeout = options?.timeoutMs || 10000;
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        ...(options?.headers || {})
      }
    });

    clearTimeout(id);
    const contentType = response.headers.get('content-type') || '';

    if (!contentType.includes('application/json')) {
      const textPreview = await response.text();
      const isHtml = textPreview.trim().startsWith('<');
      const errDetail = isHtml
        ? "Serverdan JSON o'rniga HTML sahifa qaytdi (Endpoint mavjud emas yoki xato)"
        : textPreview.slice(0, 100);

      return {
        ok: false,
        status: response.status,
        error: `Aloqa xatosi (${response.status}): ${errDetail}`
      };
    }

    const json = await response.json();
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: json.error || json.message || `Server xatosi (${response.status})`
      };
    }

    return {
      ok: true,
      status: response.status,
      data: json
    };
  } catch (err: any) {
    clearTimeout(id);
    if (err.name === 'AbortError') {
      return { ok: false, error: "Serverdan javob kutish vaqti tugadi (Timeout 10s)" };
    }
    return { ok: false, error: err.message || "Tarmoq bilan aloqa o'rnatib bo'lmadi" };
  }
}
