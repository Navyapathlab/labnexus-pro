<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/776b2e53-5cac-494e-97bc-b81eb3598e37

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

Cross-origin cloud sync uses the authenticated same-origin relay. The default cloud origin is allowed. To use additional custom cloud servers, set the server-side `CLOUD_SYNC_RELAY_ALLOWED_ORIGINS` variable to a comma-separated list of approved HTTPS origins. The relay accepts only the supported sync API paths and rejects unlisted origins; do not put credentials in this setting.
