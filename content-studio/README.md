# WITHWAVE Content Studio — MVP
Node 22, standalone JS service. No CRM schema or MySQL changes. Creates one Notion draft per Korean calendar day, seven 1080px PNG cards, metadata status. No Naver publishing implemented. No real screenshots or stock images yet. Human factual review required; format checks are not factual verification. Single worker only: Notion check/create is not atomic. Failed/stuck daily records block retries; inspect and remove only after verifying no duplicate. Notion outage is visible in Railway logs. 

## Setup
Rotate both previously exposed keys. Copy `.env.example` to `.env` locally, fill values; never commit. Database ID is the URL path ID, not `v=`. Get exact Gemini API model ID from AI Studio or models.list; display names are not IDs. Confirm free billing tier. 

```
npm install
npx playwright install chromium
node --env-file=.env src/index.js setup
node --env-file=.env src/index.js
node --env-file=.env src/index.js status
```
Setup adds properties to the connected database; use a dedicated empty database. On Linux install Noto Sans CJK KR. Docker includes browser dependencies and font. Notion API version 2025-09-03 and file upload must be verified against live account. 

Railway: new service in existing project, root directory `/content-studio`, Dockerfile, variables from `.env.example`, run setup once before enabling cron. Cron `0 23 * * *` UTC = 08:00 KST, verify scheduler timezone. Default command generates draft then exits. No publish at 09:00 yet. Do not enable concurrent workers. No public port needed. Superhost read-only integration pending existing router and page files; use separate read-only Notion integration if possible. 
