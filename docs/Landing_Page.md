# Landing page

Implements Figma file `gMAKG5ZbAVrZKGV1hnnuo7`, node `10:3081`.

- UI: `client/src/modules/marketing/components/LandingPage.tsx` and its scoped CSS.
- All design images are stored in `client/public/images/landing`; no temporary Figma URLs are used at runtime.
- Sign Up, Login, and Join Our Network use the existing login entry, as requested.
- FAQ answers: public, read-only `GET /api/public/faqs`, mounted before authentication middleware. No database or credentials are needed by this endpoint. The client validates the response and provides loading/error/retry states.
- Phone and location links are actionable. The design's `@example.com` is retained as display-only placeholder text; replace it with the verified agency address before launch. FAQ answer text is inherited/adapted from the prior landing page and should be confirmed by the agency.

Run `npm run dev --prefix server` and `npm run dev --prefix client`. Vite proxies `/api` to port 3000.

Checks:

```
node --test client/src/modules/marketing/api/marketing.api.test.mjs
cd server
node --import tsx --test src/modules/marketing/routes/marketing.routes.test.ts
npm run build
cd ../client
npm run build
```

The full client TypeScript check has existing errors in `Card.tsx`, `LoginForm.tsx`, `useApplicationForm.ts`, `AlertBanner.tsx`, and `DocumentUpload.tsx`. No lint script/config is present. These unrelated issues are outside this landing-page change.
