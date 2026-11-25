# AI provider configuration for the new StudyAI backend

The new application defines two independent Edge Functions:

- `studyai-chat`: tutoring conversations
- `studyai-grade-answer`: explanation-answer grading
- `studyai-host-dashboard`: host-only API usage, limit, report, and improvement overview

Both functions require an authenticated Supabase user JWT. Their source code is new and is stored under `supabase/functions/`; neither function imports the V1/V2 Edge Function source.

## Provider secrets

Configure these values in the Supabase project's Edge Function secrets. Never put provider keys in `.env.local`, `VITE_*` variables, or browser code.

| Secret | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Primary provider |
| `GROQ_API_KEY` | First fallback |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare AI account |
| `CLOUDFLARE_API_TOKEN` | Cloudflare AI token with Workers AI run permission |

At least one provider must be configured. The runtime order is Gemini, then Groq, then Cloudflare AI. A provider is skipped if its required secret is absent.

Optional model overrides:

- `GEMINI_MODEL` (default: `gemini-3.1-flash-lite`)
- `GROQ_MODEL` (default: `openai/gpt-oss-20b`)
- `CLOUDFLARE_AI_MODEL` (grading default: `@cf/google/gemma-4-26b-a4b-it`)
- `CLOUDFLARE_CHAT_MODEL` (chat default: `@cf/google/gemma-4-26b-a4b-it`)

## Deployment boundary

The function source and authenticated-function configuration are committed to the rebuild branch. The chat and grading functions write provider usage events server-side; the host dashboard reads those events using the service-role key only inside the Edge Function. The host endpoint checks the authenticated user's `app_metadata.role === "host"` or `app_metadata.is_host === true` before reading administrative data. They are not deployed to the live Supabase project as part of ordinary source development. Deploy them only during the separate backend deployment/verification step after reviewing the provider secrets and free-tier/usage limits.

Deploy with JWT verification enabled:

- Function name: `studyai-chat`
- Function name: `studyai-grade-answer`
- Function name: `studyai-host-dashboard`

Do not disable JWT verification. Do not expose the Supabase service-role key to the browser.

## Cost-control defaults

- Gemini defaults to `gemini-3.1-flash-lite`.
- Groq defaults to `openai/gpt-oss-20b` because the previously common Llama 3.3 70B model was retired by Groq in August 2026.
- Cloudflare defaults to `@cf/google/gemma-4-26b-a4b-it`, which is listed as available on Workers Free.
- Workers AI's free allocation is 10,000 Neurons per day. It resets at 00:00 UTC. Keep the Cloudflare account on Workers Free if the intention is to avoid paid overages; the application does not upgrade the Cloudflare plan.
- No model uses search grounding, paid tools, or image generation from the chat endpoints.

The Cloudflare usage logger records returned token usage and estimates Gemma 4 Neurons using the published per-model input/output rates when the API response omits a Neuron total.

## Request limits

The new chat and grading endpoints read the existing `gemini_api_usage_limits` singleton before calling any provider. They enforce the configured app-wide and provider-level RPM, TPM, and RPD values. Limits are not hard-coded in the frontend. If the limit configuration cannot be read, the endpoints fail closed rather than sending an unmetered provider request. Daily request counters reset at 00:00 Japan Standard Time (Asia/Tokyo).

## Host quota editor

The `studyai-host-dashboard` function also accepts an authenticated host-only `action: "update_limits"` request. It validates integer ranges server-side and updates the existing `gemini_api_usage_limits` singleton. Empty values mean no configured cap. The browser never receives the service-role key. Both provider and app daily limits reset at 00:00 Japan Standard Time.
