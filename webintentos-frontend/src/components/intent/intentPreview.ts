import type { AxiosInstance } from "axios";

export type SensitiveActionWarning = {
  category: string;
  severity: "high" | "medium";
  reason: string;
  matched_phrase: string;
};

export type IntentPreviewData = {
  objective: string;
  planned_actions: string[];
  websites_involved: string[];
  expected_result: string;
  sensitive_actions: SensitiveActionWarning[];
  requires_confirmation: boolean;
};

const URL_REGEX = /https?:\/\/[^\s<>"')]+/gi;
const DOMAIN_REGEX =
  /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|org|net|io|ai|co|dev|app|gov|edu|uk|de|ca|in)\b/gi;

const SENSITIVE_RULES: ReadonlyArray<{
  category: string;
  severity: "high" | "medium";
  reason: string;
  keywords: readonly string[];
}> = [
  {
    category: "financial_transaction",
    severity: "high",
    reason:
      "Involves checkout, payment, or purchasing actions that can incur charges.",
    keywords: [
      "purchase",
      "checkout",
      "buy",
      "payment",
      "credit card",
      "pay now",
      "place order",
    ],
  },
  {
    category: "destructive_action",
    severity: "high",
    reason: "Involves deleting, removing, or canceling records or subscriptions.",
    keywords: [
      "delete",
      "remove account",
      "cancel subscription",
      "terminate",
      "erase",
    ],
  },
  {
    category: "form_submission",
    severity: "medium",
    reason:
      "Submits a form, application, or external message to a third-party site.",
    keywords: [
      "submit",
      "send message",
      "apply",
      "post comment",
      "contact form",
      "publish",
    ],
  },
  {
    category: "authentication",
    severity: "medium",
    reason:
      "Requires signing in with credentials, tokens, or two-factor authentication.",
    keywords: ["log in", "login", "sign in", "password", "2fa", "totp", "otp"],
  },
  {
    category: "file_transfer",
    severity: "medium",
    reason: "Uploads or downloads files from the target website.",
    keywords: ["upload", "download", "attach", "resume", "invoice"],
  },
];

function extractWebsites(prompt: string, startingUrl?: string | null): string[] {
  const seen = new Set<string>();
  const websites: string[] = [];

  const add = (candidate: string) => {
    const cleaned = candidate.trim().replace(/[.,;:!?]+$/, "");
    if (!cleaned) return;
    const lowered = cleaned.toLowerCase();
    if (!seen.has(lowered)) {
      seen.add(lowered);
      websites.push(cleaned);
    }
  };

  if (startingUrl) add(startingUrl);

  for (const match of prompt.match(URL_REGEX) ?? []) {
    add(match);
  }

  const existingHosts = new Set(
    websites
      .filter((s) => s.includes("://"))
      .map((s) => {
        try {
          return new URL(s).host.toLowerCase();
        } catch {
          return "";
        }
      })
      .filter(Boolean),
  );

  for (const domain of prompt.match(DOMAIN_REGEX) ?? []) {
    const lowered = domain.toLowerCase();
    if (!existingHosts.has(lowered) && !seen.has(lowered)) {
      add(domain);
    }
  }

  return websites;
}

export function buildLocalIntentPreview(
  prompt: string,
  options?: { url?: string | null; dataSchema?: unknown },
): IntentPreviewData {
  const normalized = prompt.trim().replace(/\s+/g, " ");
  const firstSentence = normalized.split(/(?<=[.!?])\s+/)[0] ?? normalized;
  const objective =
    firstSentence.length <= 220
      ? firstSentence
      : `${firstSentence.slice(0, 217)}...`;

  const websites = extractWebsites(normalized, options?.url);
  const lowered = normalized.toLowerCase();

  const plannedActions: string[] = [];
  if (websites.length > 0) {
    plannedActions.push(
      `Open target website (${websites[0]}) in an isolated browser session.`,
    );
  } else {
    plannedActions.push(
      "Open a browser session and navigate to the requested destination.",
    );
  }

  if (
    ["log in", "login", "sign in", "authenticate"].some((k) =>
      lowered.includes(k),
    )
  ) {
    plannedActions.push(
      "Authenticate into the account using configured credentials or 2FA.",
    );
  }
  if (
    ["search", "find", "look up", "filter", "navigate"].some((k) =>
      lowered.includes(k),
    )
  ) {
    plannedActions.push(
      "Search and navigate through relevant pages to locate the required information.",
    );
  }
  if (
    ["fill", "enter", "type", "select", "upload", "add to cart"].some((k) =>
      lowered.includes(k),
    )
  ) {
    plannedActions.push(
      "Interact with page forms or controls according to the provided details.",
    );
  }
  if (
    [
      "extract",
      "collect",
      "pull",
      "summarize",
      "summary",
      "price",
      "quote",
    ].some((k) => lowered.includes(k))
  ) {
    plannedActions.push(
      "Extract the requested information and compile a structured summary.",
    );
  }
  if (["download", "invoice", "pdf"].some((k) => lowered.includes(k))) {
    plannedActions.push(
      "Download requested documents and attach them as run artifacts.",
    );
  }
  if (
    options?.dataSchema !== undefined &&
    options?.dataSchema !== null &&
    !plannedActions.some((a) => a.includes("Extract"))
  ) {
    plannedActions.push(
      "Map captured outputs to the requested structured data schema.",
    );
  }
  if (plannedActions.length === 1) {
    plannedActions.push(
      "Inspect page elements, complete the requested steps, and verify the outcome.",
    );
  }

  const negatedSubmit =
    lowered.includes("do not submit") ||
    lowered.includes("don't submit") ||
    lowered.includes("stop before submitting");
  const negatedCheckout = lowered.includes("do not attempt to checkout");

  const sensitiveActions: SensitiveActionWarning[] = [];
  for (const rule of SENSITIVE_RULES) {
    for (const kw of rule.keywords) {
      if (!lowered.includes(kw)) continue;
      if (
        rule.category === "form_submission" &&
        kw === "submit" &&
        negatedSubmit
      ) {
        continue;
      }
      if (
        rule.category === "financial_transaction" &&
        kw === "checkout" &&
        negatedCheckout
      ) {
        continue;
      }
      sensitiveActions.push({
        category: rule.category,
        severity: rule.severity,
        reason: rule.reason,
        matched_phrase: kw,
      });
      break;
    }
  }

  let expectedResult =
    "Completed browser workflow state verified with final screenshot and execution log.";
  if (options?.dataSchema !== undefined && options?.dataSchema !== null) {
    expectedResult =
      "Structured JSON output matching your schema, plus step screenshots and logs.";
  } else if (
    ["summary", "summarize", "extract", "report", "list"].some((k) =>
      lowered.includes(k),
    )
  ) {
    expectedResult =
      "Extracted findings and a concise summary returned upon task completion.";
  } else if (["download", "pdf", "invoice"].some((k) => lowered.includes(k))) {
    expectedResult =
      "Downloaded target files saved to run artifacts with execution confirmation.";
  }

  return {
    objective,
    planned_actions: plannedActions,
    websites_involved: websites,
    expected_result: expectedResult,
    sensitive_actions: sensitiveActions,
    requires_confirmation: sensitiveActions.length > 0,
  };
}

export async function requestIntentPreview(
  client: AxiosInstance,
  input: { prompt: string; url?: string | null; dataSchema?: unknown },
): Promise<IntentPreviewData> {
  try {
    const response = await client.post<IntentPreviewData>("/intent/preview", {
      prompt: input.prompt,
      url: input.url ?? null,
      data_schema: input.dataSchema ?? null,
    });
    if (
      response.data &&
      typeof response.data.objective === "string" &&
      Array.isArray(response.data.planned_actions)
    ) {
      return response.data;
    }
  } catch {
    // Fall back to deterministic client-side intent analysis when offline or unauthenticated.
  }
  return buildLocalIntentPreview(input.prompt, {
    url: input.url,
    dataSchema: input.dataSchema,
  });
}
