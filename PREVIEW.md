# Launch-readiness preview

This changes the current Vercel web app, not the separate Netlify/OpenAI/Expo work. The server still uses the existing server-only `GROQ_API_KEY`. It uses current Groq-hosted generation and safeguarding models. Add the key to the **Preview** environment in Vercel, not code, and do not promote this deployment to production.

## Deploy and verify
1. Publish this change to a non-production branch. Use the existing Vercel project’s **Preview** target (or run `vercel` against the linked project without `--prod`). Keep Preview Protection enabled.
2. On the exact preview URL, verify that one fictional story succeeds with the real provider. Test missing credentials, provider failure, and a rate-limited request without exposing any key. An unavailable or unapproved AI response should yield a clearly labeled built-in story.
3. Check Story Forge, save/open/delete, all Word Hunt difficulties, touch selection, canvas rotation, and app installation on iPhone Safari. Desktop or smaller-viewport checks are not a substitute for Safari.
4. Before a public release, configure a durable Vercel Firewall rate limit for `POST /api/story` and a provider-side usage limit. The in-process throttle is defense in depth only. Verify the moderation behavior with a focused, age-appropriate evaluation, and review child-privacy obligations and provider retention settings. The preview notice is not a compliance determination.

## Run the API tests
```sh
npm test
```

No live provider calls are made by the unit tests.
