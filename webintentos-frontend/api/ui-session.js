const DEFAULT_TIMEOUT_MS = 10_000;

function isCrossSiteRequest(req) {
  const secFetchSite = req.headers["sec-fetch-site"];
  if (typeof secFetchSite === "string" && secFetchSite.length > 0) {
    return secFetchSite !== "same-origin";
  }

  const host = req.headers.host;
  for (const header of [req.headers.origin, req.headers.referer]) {
    if (!header) {
      continue;
    }
    try {
      if (!host || new URL(header).host !== host) {
        return true;
      }
    } catch {
      return true;
    }
  }
  return false;
}

function resolveApiBaseUrl() {
  const raw =
    process.env.SKYVERN_API_BASE_URL?.trim() ||
    process.env.VITE_API_BASE_URL?.trim() ||
    "";
  return raw.replace(/\/+$/, "");
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    return res.status(405).json({ detail: "Method not allowed" });
  }

  if (isCrossSiteRequest(req)) {
    return res.status(403).json({ detail: "Cross-site requests are not allowed" });
  }

  const apiKey = process.env.SKYVERN_API_KEY?.trim();
  const apiBaseUrl = resolveApiBaseUrl();

  if (!apiKey) {
    return res.status(503).json({
      detail:
        "The Vercel UI server has no organization API key configured. Set SKYVERN_API_KEY in Vercel Environment Variables.",
      reason: "not_configured",
    });
  }

  if (!apiBaseUrl) {
    return res.status(503).json({
      detail:
        "Set SKYVERN_API_BASE_URL (or VITE_API_BASE_URL) in Vercel Environment Variables.",
      reason: "upstream_unreachable",
    });
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const upstream = await fetch(`${apiBaseUrl}/ui-session`, {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        accept: "application/json",
      },
      signal: controller.signal,
    });

    if (upstream.status === 401 || upstream.status === 403) {
      return res.status(502).json({
        detail:
          "The backend rejected SKYVERN_API_KEY. Ensure SKYVERN_API_KEY matches between Vercel and the backend.",
        reason: "upstream_rejected",
      });
    }

    if (!upstream.ok) {
      return res.status(502).json({
        detail: `Backend /ui-session returned status ${upstream.status}.`,
        reason: "upstream_invalid_response",
      });
    }

    const payload = await upstream.json();
    if (
      !payload ||
      typeof payload.token !== "string" ||
      typeof payload.expires_at !== "number"
    ) {
      return res.status(502).json({
        detail: "Backend returned an invalid /ui-session response.",
        reason: "upstream_invalid_response",
      });
    }

    return res.status(200).json({
      token: payload.token,
      expires_at: payload.expires_at,
    });
  } catch {
    return res.status(502).json({
      detail:
        "Could not reach the backend API to mint a browser session. The backend may still be waking up or SKYVERN_API_BASE_URL is incorrect.",
      reason: "upstream_unreachable",
    });
  } finally {
    clearTimeout(timeoutId);
  }
}
