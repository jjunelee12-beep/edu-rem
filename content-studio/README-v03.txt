Overwrite package.json only. All other files are new. Keep .env and src/index.js unchanged.
Run npm test, npm run naver:login, npm run naver:test, npm run naver:draft.
Optional specific Notion page ID: npm run naver:test -- PAGE_ID
Local Windows interactive prototype. No final publishing, no Notion status update, no cloud scheduling. Hashtags remain in body; headings plain text. Editor selectors and image order need live verification. Existing draft popup is not dismissed automatically. Dry run does not click save but Naver may autosave. Do not commit .naver-private; add /.naver-private/ to content-studio/.gitignore before running. Never share browser profile.
