# V2.5 사진 혼합 패치 (V2.4 위에 적용)
1. D:\dev\edu-crm 에 ZIP 덮어쓰기. 기존 폴더 삭제 금지. 최초 approved.json은 빈 목록이며 이미 등록한 사진이 있다면 덮어쓰지 말 것.
2. content-studio/assets/photos/README.md의 사진 출처 후보를 열어 권한 확인 후 직접 다운로드하고 scripts/add-photo.js로 등록.
3. content-studio에서 npm test (36개), node --env-file=.env scripts/preview-v2.js "학점은행제 피해 예방" 실행. Approved photo slots 및 Photo 로그 확인. 사진 없거나 오류면 정보 카드로 대체.
4. 기존 5~7장 중 정보 카드 최대 2장을 관련 사진으로 대체; 대표 이미지와 최소 2개 정보 카드 유지. 사진은 1080x840 PNG로 변환. 같은 원고에서 중복 사용하지 않으며 날짜/제목으로 선택 다양화. 최근 발행 이력 기반 중복 제거는 미구현.
5. 실제 사진 사용/이미지 품질/네이버 발행은 로컬 미리보기 및 클라우드 승인 단계에서 검증. 환경변수, DB, Notion/네이버 발행 코드는 변경하지 않음. 사진은 private 저장소에만 저장하고 공개 저장소는 별도 승인된 저장 경로를 사용.
