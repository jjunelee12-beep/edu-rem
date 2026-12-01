# WITHWAVE Content Studio V2.6

V2.5 위에 적용하는 패치. 저장소 루트 D:\dev\edu-crm 에 압축 해제/덮어쓰기. 기존 폴더 삭제 금지.

변경 파일: `content-studio/src/integrations/pixabay.js` (신규), `content-studio/src/engines/imageEngine.js`, `content-studio/test/v26-pixabay.test.js`, `server/contentStudio.service.ts` (기존 단일 서비스 파일의 allowedEnv에 PIXABAY_API_KEY 하나 추가). 서버 파일에 이후 직접 수정한 부분이 있으면 덮어쓰지 말고 allowedEnv에 해당 문자열만 추가.

로컬 content-studio/.env 및 Railway edu-crm-api Variables에 PIXABAY_API_KEY 등록. 기존 변수 유지. 비밀키를 코드/Git에 올리지 않음. 채팅에 노출된 키는 교체 권장.

CMD:
```
cd /d D:\dev\edu-crm\content-studio
npm test
node --env-file=.env scripts/preview-v2.js "학점은행제 피해 예방"
```
정상 로그: Approved photo slots: 1 또는 2, Photo N/M: pixabay:숫자. 0이면 정보형 이미지 대체. 5~7장 총량 유지. 실제 사진 결과를 검토 후 배포. 최근 사용 사진 기록은 로컬 사용자 홈 `.withwave-studio/pixabay` 및 Railway `/data/studio-state/pixabay` 각각 저장(30일, 최대 300개, 미리보기 포함, 렌더링 성공 기준). 검색 결과 24시간 디스크 캐시. 사진 출처는 PNG 하단 및 최근 기록에 기록. 사진은 PNG로 렌더링 후 Notion에 업로드, 영구 핫링크 없음. API 오류/키 누락 시 기존 로컬 사진 또는 정보형 이미지로 대체. 검색은 객체/공간 위주이며 실제 이미지의 상표·인물·저작권 등 추가 권리는 발행 전 확인. https://pixabay.com/api/docs/ 및 https://pixabay.com/service/license-summary/ 참고.

배포 전 루트에서 npm run build, 필요시 npm run check. GitHub 반영 후 Railway 재배포. 실제 Pixabay API 및 네이버 발행은 이 작업 환경에서 실행하지 않았음. 모의 API 테스트 포함 39개 단위 테스트를 실행함. 새 패키지 설치/DB 변경 없음.
