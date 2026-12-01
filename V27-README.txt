V2.7 premium design patch (requires working V2.6 cumulative patch).
Extract into D:\dev\edu-crm and overwrite only included files.
No new environment variables or dependencies. Existing PIXABAY_API_KEY remains required for remote photos.
Run npm test inside content-studio, then node --env-file=.env scripts/preview-v2.js "학점은행제 피해 예방".
Cover: up to one additional Pixabay search/photo, excluded from current body photos and recent history. Mixed card: one body photo if eligible (1-3 items), otherwise plain photo. No changes to image count or publishing protocol. API/image failure falls back to a text card.
Preview font changes apply to HTML preview only, not Naver editor.
Tests use mocked Pixabay responses; live API, Notion, Railway and Naver have not been tested with this patch.
