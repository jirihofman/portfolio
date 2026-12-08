// Request-based heuristics for the same 30 completed UTC days as AI usage.
export function getModelPreference(usage) {
  if (
    !usage ||
    !Number.isSafeInteger(usage.requests) ||
    usage.requests < 10 ||
    !Array.isArray(usage.models) ||
    !usage.models.length
  )
    return null;
  if (
    usage.models.some(
      (model) => !Number.isSafeInteger(model.requests) || model.requests < 0,
    )
  )
    return null;
  const models = [...usage.models].sort((a, b) => b.requests - a.requests);
  if (
    models.reduce((total, model) => total + model.requests, 0) !==
    usage.requests
  )
    return null;
  const [first, second] = models;
  const name = displayModelName(first.model);
  if (!name) return null;
  const share = first.requests / usage.requests;
  if (
    first.requests >= 100 &&
    share >= 0.6 &&
    (first.requests - (second?.requests ?? 0)) / usage.requests >= 0.2
  )
    return `I use ${name} a lot on OpenRouter lately.`;

  const percentage = (share * 100).toFixed(1);
  if (first.requests === second?.requests)
    return `${name} tied for most-used on OpenRouter over the last 30 days (${percentage}% of requests).`;
  return `My most-used model on OpenRouter over the last 30 days was ${name} (${percentage}% of requests).`;
}

function displayModelName(model) {
  if (typeof model !== "string") return null;
  // Keep version and variant information; never guess a model from a partial ID.
  const match =
    /^(openai|anthropic)\/([a-z0-9]+(?:[.-][a-z0-9]+)*)(:free)?$/.exec(model);
  if (!match) return /^[a-z0-9.-]+\/[a-z0-9:._-]+$/i.test(model) ? model : null;
  const name = match[2]
    .split("-")
    .map((part) => {
      if (part === "gpt") return "GPT";
      if (/^o\d/.test(part)) return part;
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(" ");
  return `${match[1] === "openai" ? "OpenAI " : ""}${name}${match[3] ? " (free)" : ""}`;
}
