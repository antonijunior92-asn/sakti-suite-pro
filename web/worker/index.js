const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Health & capability check
    if (url.pathname === '/api/health' && request.method === 'GET') {
      return jsonResponse({
        ok: true,
        app: 'SAKTI Suite Pro Web',
        version: '3.1.1',
        hasServerGeminiKey: Boolean(env?.GEMINI_API_KEY),
        hasCloudSync: Boolean(env?.SAKTI_KV),
      });
    }

    // Secure Gemini Vision OCR Proxy (uses Worker Secret GEMINI_API_KEY or optional client key fallback)
    if (url.pathname === '/api/ocr' && request.method === 'POST') {
      try {
        const body = await request.json();
        const apiKey = (env?.GEMINI_API_KEY || body?.apiKey || '').trim();
        if (!apiKey) {
          return jsonResponse(
            {
              ok: false,
              error:
                'GEMINI_API_KEY belum diatur di Cloudflare Worker Secret maupun Setelan browser.',
            },
            400
          );
        }

        const model = String(body?.model || 'gemini-3.5-flash-lite').replace(/[^a-zA-Z0-9._-]/g, '');
        const images = Array.isArray(body?.images) ? body.images.slice(0, 8) : [];
        if (!images.length) {
          return jsonResponse({ ok: false, error: 'Tidak ada gambar yang dikirim untuk OCR.' }, 400);
        }

        const prompt =
          'Gabungkan informasi dari seluruh gambar dokumen pengadaan (BAST/BAPP/BAP/Jaminan/Kontrak/Kuitansi) ini ke JSON murni tanpa markdown: {"uraianKontrak":"","jenisBA":"BAST/BAPP","nomorBA":"","tglBA":"YYYY-MM-DD","nomorBAP":"","tglBAP":"YYYY-MM-DD","nomorJUM":"","tglJUM":"YYYY-MM-DD","nomorJP":"","tglJP":"YYYY-MM-DD","nomorBukti":"","tglBukti":"YYYY-MM-DD"}';

        const parts = [
          { text: prompt },
          ...images.map((im) => ({
            inline_data: {
              mime_type: im.mime || 'image/png',
              data: im.data,
            },
          })),
        ];

        const geminiResp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts }],
              generationConfig: {
                temperature: 0.1,
                responseMimeType: 'application/json',
              },
            }),
          }
        );

        if (!geminiResp.ok) {
          const errBody = await geminiResp.json().catch(() => ({}));
          return jsonResponse(
            {
              ok: false,
              error: errBody?.error?.message || `Gemini API HTTP ${geminiResp.status}`,
            },
            geminiResp.status
          );
        }

        const data = await geminiResp.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        const parsed = JSON.parse(rawText);
        return jsonResponse({ ok: true, data: parsed, usedServerKey: Boolean(env?.GEMINI_API_KEY) });
      } catch (err) {
        return jsonResponse({ ok: false, error: err?.message || 'Gagal memproses OCR.' }, 500);
      }
    }

    // Optional Cloud Register Sync (if SAKTI_KV binding is configured)
    if (url.pathname === '/api/register') {
      if (!env?.SAKTI_KV) {
        return jsonResponse(
          { ok: false, cloudEnabled: false, error: 'Cloudflare KV (SAKTI_KV) belum diaktifkan.' },
          200
        );
      }
      const satker = (url.searchParams.get('satker') || '693705').replace(/[^a-zA-Z0-9_-]/g, '');
      const kvKey = `register:${satker}`;

      if (request.method === 'GET') {
        const stored = await env.SAKTI_KV.get(kvKey, 'json');
        return jsonResponse({ ok: true, cloudEnabled: true, data: stored || null });
      }
      if (request.method === 'POST') {
        const payload = await request.json();
        await env.SAKTI_KV.put(
          kvKey,
          JSON.stringify({
            updatedAt: new Date().toISOString(),
            queue: Array.isArray(payload?.queue) ? payload.queue.slice(0, 300) : [],
            historyRegistry: Array.isArray(payload?.historyRegistry)
              ? payload.historyRegistry.slice(-500)
              : [],
            auditTrailLogs: Array.isArray(payload?.auditTrailLogs)
              ? payload.auditTrailLogs.slice(0, 500)
              : [],
          })
        );
        return jsonResponse({ ok: true, cloudEnabled: true });
      }
    }

    // Serve static SPA assets
    if (env?.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('SAKTI Suite Pro Worker Active', { status: 200 });
  },
};
