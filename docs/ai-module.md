# The ai module (Claude in the backend)

How DouzePoints calls Claude. Built 2026-12-24 for "Your year"
([your-year.md](your-year.md)); the rules every AI feature follows are in
`.scratch/llm-features/ideas.md`. Paths are relative to
`douze-points-backend/`.

## 1. Shape

- The key (`CLAUDE_API_KEY`) lives only on the API server. Without it every
  call fails with `disabled` and features show their templates.
- `AiModule` (`src/ai/`) exports `AiService`. A feature never exposes a
  generic "ask Claude" route: it has its own endpoint that builds its own
  prompt from its own data and calls `AiService.generate`.
- `ai-client.ts`: the Messages API behind the `AI_CLIENT` token
  (`@anthropic-ai/sdk`, 20 s timeout, 1 retry), so tests use a fake.

## 2. A call

`AiService.generate({ feature, userId, system, prompt, schema })`, in this
order:

1. **Disabled** without a key.
2. **Budget**: the month's logged cost (`ai_usage`, summed at most once a
   minute per instance, plus each call's cost as it lands) against
   `AI_MONTHLY_BUDGET_USD` (default 50). Checked before the quota, so a
   budget stop never spends anyone's quota. Set a monthly spend limit in
   the Claude Console too.
3. **Quota**: `RateLimitService` window `ai:<feature>:<userId>`, one UTC
   day, the feature's `dailyLimit` or its env override.
4. **The request**: the feature's model and `max_tokens`, structured output
   (`output_config.format: { type: 'json_schema', schema }`), `effort:
   'low'` and `thinking: { type: 'disabled' }` (Haiku 5.5 accepts disabled
   thinking at effort high or below).
5. **The answer**: a `refusal` stop reason, a `max_tokens` cut or invalid
   JSON throws. Callers catch `AiUnavailableError` (`reason`: `disabled`,
   `budget`, `quota`, `api`, `refusal`, `invalid`) and fall back.

Every request that reached the API is logged in `ai_usage`: user, feature,
model, input and output tokens, `costUsd` (`ai-pricing.ts`, USD per million
tokens; an unknown model is priced like Opus), latency and outcome.

## 3. Adding a feature

1. An entry in `AI_FEATURES` (`ai-features.ts`): model, `maxTokens`,
   `dailyLimit`, `dailyLimitEnv`.
2. Import `AiModule` in the feature's module and call `generate` from its
   own service, with a closed-vocabulary prompt (no IDs, names, emails or
   user-typed text unless the feature is about that text) and a JSON schema.
3. Check the answer on the server before storing or showing it (the
   recap's `fact-check.ts` is the model), keep a template fallback, cache
   the result so a repeat costs nothing.
4. Anything AI-written that other users can see goes through the report
   flow. Update the privacy policy and `docs/store-submission.md` when a new
   kind of data goes to the API.

## 4. Deletion

`AiService.anonymizeUser` (called by `AccountService.deleteAccount`) sets
`userId: null` on the user's `ai_usage` rows and keeps them, so the
month's spend stays right.

## 5. Prices

From the claude-api skill's table (2026-11-03): Haiku 5.5 $0.10 / $0.50 per
million input / output tokens (prompts up to 100K), Sonnet 5.5 $2 / $10,
Opus 5.5 $4 / $20. A recap call is about 1.4K tokens in and 0.5K out,
roughly $0.0004 on Haiku. Re-check the Console before relying on them.
