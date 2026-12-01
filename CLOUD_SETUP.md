# WITHWAVE AI Content Studio — cloud integration patch

## 적용 범위

기존 `edu-crm` 저장소에 아래 상대경로의 파일만 추가 또는 교체합니다. 전체 프로젝트가 아니라 기존 코드에 적용하는 패치입니다. `schema.ts`, 기존 CRM package.json, App.tsx, DashboardLayout.tsx, routers.ts, _core/context.ts, _core/index.ts, _core/trpc.ts, client/src/lib/trpc.ts는 변경하지 않습니다. 이미 적용된 `contentStudio` 라우터 등록 및 `/superhost/content-studio` 경로가 있어야 합니다.

- 교체: `server/contentStudio.router.ts`, `client/src/pages/superhost/ContentStudioPage.tsx`, `content-studio/package.json`, `content-studio/src/integrations/naver.js`, `content-studio/src/engines/naverEngine.js`, `content-studio/src/engines/naverPublish.js`
- 추가: `server/contentStudio.service.ts`, `content-studio/Dockerfile`, `.dockerignore`, `docker-entrypoint.sh` (content-studio 내부), `content-studio/src/cloud/` 아래 5개 JS 파일, `content-studio/test/cloud-rules.test.js`
- 기존 유지: `content-studio/src/index.js`, `config.js`, `integrations/notion.js`, `notionDraft.js`, Gemini/이미지/주제/검증 엔진, knowledge, templates 및 기존 테스트.
- 기존 `studio-launcher.js`, `register-studio.ps1`, `CONTENT_STUDIO_LAUNCH_SECRET`은 새 클라우드 화면에서 호출하지 않습니다. 로컬 CLI 테스트는 유지되지만 동일한 Notion 원고에 로컬과 클라우드 발행을 병행하지 마세요.

## 1. 개발 PC에서 반영

ZIP을 임시 위치에 압축 해제한 뒤, 경로 구조를 유지하면서 파일만 `D:\dev\edu-crm`에 복사합니다. 기존 디렉터리 전체를 삭제하거나 교체하지 않습니다.

```cmd
cd /d D:\dev\edu-crm\content-studio
npm install
npm test
cd /d D:\dev\edu-crm
npm run check
npm run build
```

`npm install`은 content-studio의 새 XML 파서 의존성을 lock 파일에 반영하기 위해 필요합니다. lock 파일도 GitHub에 커밋합니다. 기존 프로젝트의 `npm run check`에 이미 있는 오류는 별도로 구분해야 합니다. `.env`, `.naver-private`, 실제 브라우저 프로필은 커밋하지 않습니다. Dockerfile과 셸 스크립트는 LF 줄바꿈을 유지합니다.

## 2. Railway 서비스 추가

기존 CRM Railway 프로젝트의 동일 환경에서 GitHub의 동일 저장소를 사용하여 **content-studio** 서비스를 하나 추가합니다.

- 서비스 이름: `content-studio`
- Root Directory: `/content-studio`
- Builder: Dockerfile (`content-studio/Dockerfile` 자동 감지)
- Custom Start Command: 비워 두기 (Dockerfile의 ENTRYPOINT 및 CMD 사용)
- Replica: 1개
- Volume: `/data` 경로에 신규 연결 (브라우저 프로필과 일일 생성 실행 기록)
- Public domain / TCP proxy: 만들지 않음. CRM 서버와 Railway private network로만 통신합니다.
- Healthcheck path (설정하는 경우): `/health`
- 매일 생성이 필요한 경우 서비스가 절전으로 내려가지 않도록 설정합니다.

Worker는 별도 서비스이므로 추가 사용료와 Volume 비용이 발생할 수 있습니다. 볼륨 연결 없이 실행하면 의도적으로 시작을 중단합니다. Railway가 자동으로 제공하는 `RAILWAY_VOLUME_MOUNT_PATH` 변수는 수동 등록하지 않습니다. Docker entrypoint는 런타임에 볼륨 디렉터리 권한을 설정하고, 실제 앱을 비-root 사용자로 실행합니다.

## 3. 환경변수

개발 PC에서 키를 1회 생성합니다. 회사 PC에 실행 프로그램을 등록하는 절차가 아닙니다.

```cmd
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### 신규 content-studio Railway 서비스

```env
PORT=8080
CONTENT_STUDIO_WORKER_SECRET=<새로 생성한 64자리 16진수 키>
NOTION_API_KEY=<기존 Notion 키>
NOTION_DATABASE_ID=<기존 Notion DB ID>
GEMINI_API_KEY=<기존 Gemini 키>
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_FALLBACK_MODELS=gemini-3.6-flash,gemini-3.8-flash
CAPTURE_PUBLIC_SITE=1
NAVER_BLOG_ID=jjunelee
NAVER_PROFILE_DIR=/data/naver-profile
NAVER_CHROMIUM_SANDBOX=1
STUDIO_AUTO_GENERATE=1
STUDIO_CLOUD=1
```

기존 `.env`에 다른 필수 변수가 있다면 해당 엔진에서 요구하는 값도 복사합니다. `NAVER_BLOG_ID`는 기존 로컬 에디터 로그에 표시된 계정이며 실제 발행할 블로그가 다른 경우 수정합니다. 자동 생성이 이미 다른 환경에서 실행 중이면 `STUDIO_AUTO_GENERATE=0`으로 설정해 중복 실행을 피합니다. 자동 생성 기능은 KST 오전 9시 이후 당일 1회 실행을 시도하며, 작업 중이면 다음 점검 때 실행합니다. 중단 후 당일 자동 재시도는 하지 않습니다.

Chromium 샌드박스는 기본 활성화합니다. Railway의 컨테이너에서 지원 여부를 먼저 확인합니다. 샌드박스 초기화 실패 시 로그를 확인하고 격리된 전용 서비스의 위험을 검토한 후에만 `NAVER_CHROMIUM_SANDBOX=0`을 명시적으로 선택할 수 있습니다. 자동 보안 우회는 하지 않습니다.

### 기존 CRM Railway 서비스

```env
CONTENT_STUDIO_WORKER_URL=http://content-studio.railway.internal:8080
CONTENT_STUDIO_WORKER_SECRET=<신규 Worker와 동일한 64자리 키>
```

기존 `NOTION_API_KEY`, `NOTION_DATABASE_ID`, `SESSION_SECRET` 등은 유지합니다. 운영 환경에서 `DEV_AUTH_BYPASS=false`, 안전한 `SESSION_SECRET`을 설정합니다. 브라우저 프로필/로그인 값/Worker secret을 Vercel 또는 `VITE_` 변수에 등록하지 않습니다. Notion 및 Gemini API 키를 외부에 공유한 이력이 있다면 새 키 발급을 권장합니다.

## 4. 테스트 순서

1. Worker Docker 빌드, `/health`, CRM 내부 API 접속 확인.
2. Superhost 페이지에서 Notion 목록이 유지되는지 확인.
3. `계정 연결 / 재로그인` → 서버 브라우저 원격 화면의 입력란 클릭 → 입력값 전송 → 필요한 보안 인증을 직접 완료 → `로그인 완료 · 연결 확인`.
4. Worker 재시작 후 `상태 확인`으로 저장된 프로필이 실제로 로그인 유지되는지 확인.
5. 미발행 원고 하나를 선택, 같은 달 예약 테스트. 자동 입력 및 공개/카테고리 설정을 직접 확인하고 최종 승인.
6. 네이버 실제 예약 목록을 확인한 뒤 `예약 완료 기록`. 최종 결과 확인 전에는 발행 완료로 기록하지 않습니다.
7. 다음 달 달력의 접근 가능한 버튼 라벨이 현재 엔진과 일치하는지 확인. 일치하지 않으면 엔진이 안전하게 중단되며 실제 DOM을 바탕으로 수정해야 합니다.
8. 즉시 발행 시 공개 RSS로 실제 글의 제목·URL·시간을 확인하는 경로와 수동 확인 경로를 테스트합니다.
9. 예약 시간이 지난 글은 최대 10분 간격의 RSS 동기화 대상입니다. RSS로 확인할 수 없는 경우 상태를 바꾸지 않고 `결과 확인 / 복구`에서 직접 확인합니다.

## 5. 운영 및 보안

- 전용 Worker API를 공개 인터넷에 노출하지 않습니다. 기존 Superhost 인증 및 SaaS 관리자 잠금을 각 요청에서 검증하고, 동일한 관리자만 해당 발행 작업의 원격 화면과 승인에 접근할 수 있습니다.
- 입력값은 브라우저 Web Crypto에서 RSA-OAEP로 암호화해 전송하고, Worker 메모리에서만 복호화합니다. 패스워드 매니저 저장 기능은 비활성화하도록 설정합니다. 원격 화면 및 로그인 입력의 로깅·녹화는 금지합니다. 기존 CRM HTTP 로깅·프론트 loggerLink에서도 원격 화면 응답을 기록하지 않는지 운영 전에 점검합니다. HTTPS로 CRM에 접속해야 합니다.
- 로그인 쿠키와 브라우저 프로필은 인증 비밀로 취급합니다. `/data` Volume의 접근 및 백업 권한을 제한하고 삭제 시 세션이 유실됩니다. 로그인은 영구 유지가 보장되지 않습니다.
- Worker에서는 하나의 발행/연결/관리 작업만 실행합니다. Notion 상태를 최종 발행 전에 재검증하며, 최종 클릭 후 오류 또는 재시작 시 자동 재발행을 금지합니다. 단일 Replica를 유지하고 기존 로컬 발행 CLI 및 다른 Worker와 병행하지 않습니다. Notion의 읽기-갱신은 DB 트랜잭션이 아니므로 다중 Worker의 원자적 잠금으로 사용할 수 없습니다.
- 브라우저 조작은 로그인 도메인에서만 허용하고, 최종 승인 및 결과 확인 시 화면은 읽기 전용(스크롤만 가능)입니다. CAPTCHA/보안 인증은 사람만 직접 처리합니다.
- 예약 완료 및 발행 완료는 실제 네이버 결과 확인 후 기록합니다. 즉시 발행 자동 검증은 공개 RSS에서 새로 나타난 유일한 제목·계정·게시 시간·URL에 의존합니다. 제목이 같거나 RSS에 누락·지연이 있으면 수동 확인이 필요합니다. 예약 등록 자체의 성공 DOM은 아직 관찰되지 않아 수동 확인을 유지합니다. 실제 확인한 발행 시간을 수동 입력합니다.
- 연결 해제는 Worker의 저장된 프로필을 지우는 기능이며 네이버 계정 전체에서 세션을 철회하는 것은 아닙니다.
- 원격 화면은 스크린샷/클릭/입력/스크롤 방식이며 완전한 원격 데스크톱은 아닙니다. Naver 보안 화면이 다른 방식의 조작을 요구하는 경우 현재 버전에서 중단될 수 있습니다.
- Job 진행 상태는 메모리에 있으며 Worker 재시작 시 사라집니다. 발행 관련 상태 및 오류는 Notion에 남습니다. 최종 클릭 전 중단 시 원고는 미발행 상태를 유지합니다. 처리 중/결과 확인 필요 상태는 직접 네이버를 확인하고 복구합니다. 원고 생성 중 강제 종료된 기록은 Notion에서 별도로 확인합니다.

## 검증 범위

패치 JS 구문 검사, TS/TSX 구문 트랜스파일 검사 및 `cloud-rules.test.js` 단위 테스트 7개 통과. 전체 CRM 의존성이 설치된 환경의 타입 검사/빌드, Docker 이미지 빌드, Railway 실제 브라우저 실행, Naver 원격 로그인, 예약/즉시 발행, RSS 실데이터 검증은 아직 수행하지 않았습니다.
