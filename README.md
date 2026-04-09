<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/41834a4a-cdb9-425c-86bf-d7da177d3c47

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Copy [firebase-applet-config.example.json](firebase-applet-config.example.json) to `firebase-applet-config.json` and fill in your local Firebase values
3. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key for hosted Gemma and Gemini requests
4. Set the `USPTO_API_KEY` in [.env.local](.env.local) to your USPTO Open Data Portal API key for live patent search
5. Run the app:
   `npm run dev`

## Secret Files

- `firebase-applet-config.json` is a local-only file and is ignored by git.
- The repository keeps [firebase-applet-config.example.json](firebase-applet-config.example.json) as the safe template.
- If `firebase-applet-config.json` was already tracked, run `git rm --cached firebase-applet-config.json` once after removing its secret contents from GitHub.
