import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin, type ViteDevServer } from "vite";
import { vitePluginManusRuntime } from "vite-plugin-manus-runtime";

// =============================================================================
// Manus Debug Collector - Vite Plugin
// Writes browser logs directly to files, trimmed when exceeding size limit
// =============================================================================

const PROJECT_ROOT = import.meta.dirname;
const LOG_DIR = path.join(PROJECT_ROOT, ".manus-logs");
const MAX_LOG_SIZE_BYTES = 1 * 1024 * 1024; // 1MB per log file
const TRIM_TARGET_BYTES = Math.floor(MAX_LOG_SIZE_BYTES * 0.6); // Trim to 60% to avoid constant re-trimming

type LogSource = "browserConsole" | "networkRequests" | "sessionReplay";

function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function trimLogFile(logPath: string, maxSize: number) {
  try {
    if (!fs.existsSync(logPath) || fs.statSync(logPath).size <= maxSize) {
      return;
    }

    const lines = fs.readFileSync(logPath, "utf-8").split("\n");
    const keptLines: string[] = [];
    let keptBytes = 0;

    const targetSize = TRIM_TARGET_BYTES;
    for (let i = lines.length - 1; i >= 0; i--) {
      const lineBytes = Buffer.byteLength(`${lines[i]}\n`, "utf-8");
      if (keptBytes + lineBytes > targetSize) break;
      keptLines.unshift(lines[i]);
      keptBytes += lineBytes;
    }

    fs.writeFileSync(logPath, keptLines.join("\n"), "utf-8");
  } catch {
    // ignore trim errors
  }
}

function writeToLogFile(source: LogSource, entries: unknown[]) {
  if (entries.length === 0) return;

  ensureLogDir();
  const logPath = path.join(LOG_DIR, `${source}.log`);

  const lines = entries.map((entry) => {
    const ts = new Date().toISOString();
    return `[${ts}] ${JSON.stringify(entry)}`;
  });

  fs.appendFileSync(logPath, `${lines.join("\n")}\n`, "utf-8");
  trimLogFile(logPath, MAX_LOG_SIZE_BYTES);
}

/**
 * Vite plugin to collect browser debug logs
 * - POST /__manus__/logs: Browser sends logs, written directly to files
 * - Files: browserConsole.log, networkRequests.log, sessionReplay.log
 * - Auto-trimmed when exceeding 1MB (keeps newest entries)
 */
function vitePluginManusDebugCollector(): Plugin {
  return {
    name: "manus-debug-collector",

    transformIndexHtml(html) {
      if (process.env.NODE_ENV === "production") {
        return html;
      }

      return {
        html,
        tags: [
          {
            tag: "script",
            attrs: {
              src: "/__manus__/debug-collector.js",
              defer: true,
            },
            injectTo: "head",
          },
        ],
      };
    },

    configureServer(server: ViteDevServer) {
      server.middlewares.use("/__manus__/logs", (req, res, next) => {
        if (req.method !== "POST") {
          return next();
        }

        const handlePayload = (payload: any) => {
          if (payload.consoleLogs?.length > 0) {
            writeToLogFile("browserConsole", payload.consoleLogs);
          }
          if (payload.networkRequests?.length > 0) {
            writeToLogFile("networkRequests", payload.networkRequests);
          }
          if (payload.sessionEvents?.length > 0) {
            writeToLogFile("sessionReplay", payload.sessionEvents);
          }

          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: true }));
        };

        const reqBody = (req as { body?: unknown }).body;
        if (reqBody && typeof reqBody === "object") {
          try {
            handlePayload(reqBody);
          } catch (e) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: String(e) }));
          }
          return;
        }

        let body = "";
        req.on("data", (chunk) => {
          body += chunk.toString();
        });

        req.on("end", () => {
          try {
            const payload = JSON.parse(body);
            handlePayload(payload);
          } catch (e) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: String(e) }));
          }
        });
      });
    },
  };
}

// =============================================================================
// WelfareOn SEO HTML Generator
// =============================================================================

function vitePluginWelfareSEO(): Plugin {
  const origin = "https://welfareon.kr";

  const siteName = "사회복지통합지원센터";

  const faviconUrl =
  `${origin}/images/employment-center/social-welfare-symbol-only.png`;

const logoUrl =
  `${origin}/images/employment-center/social-welfare-logo.png`;

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        url: `${origin}/`,
        name: siteName,
        alternateName: [
          "사회복지 통합지원센터",
          "WelfareOn",
          "welfareon.kr",
        ],
        inLanguage: "ko-KR",
        publisher: {
          "@id": `${origin}/#organization`,
        },
      },
      {
        "@type": "Organization",
        "@id": `${origin}/#organization`,
        name: siteName,
        alternateName: "WelfareOn",
        url: `${origin}/`,
        logo: {
          "@type": "ImageObject",
          url: logoUrl,
        },
      },
    ],
  };

  const pages = [
    {
      file: "seo-consultation.html",
      url: "/consultation",
      title: "사회복지사 2급 무료 상담신청 | 사회복지 통합지원센터",
      description: "사회복지사 2급 취득과정, 학습설계, 실습 및 행정절차를 확인하고 개인별 무료 상담을 신청하세요.",
    },
    {
      file: "seo-employment-center.html",
      url: "/employment-center",
      title: "사회복지 통합지원센터 | 사회복지사 2급 취득·실습·취업 정보",
      description: "사회복지사 2급 취득과정, 자격증 신청 예상일, 실습기관, 일자리, 급여·호봉 및 진로 정보를 한곳에서 확인하세요.",
    },
    {
      file: "seo-certificate.html",
      url: "/employment-center?section=certificate",
      title: "사회복지사 2급 취득기간 및 자격증 신청 예상일 무료 조회",
      description: "최종학력과 기존 이수과목을 바탕으로 사회복지사 2급 취득기간과 자격증 신청 예상일을 상담 없이 무료로 확인하세요.",
    },
    {
      file: "seo-career-test.html",
      url: "/career-test",
      title: "사회복지사 적성검사 | 무료 진로·성향 테스트",
      description: "나의 성향에 맞는 사회복지 분야와 추천 직업을 무료 진로 성향 테스트로 확인하세요.",
    },
    {
      file: "seo-social-worker-guide.html",
      url: "/social-worker-guide",
      title: "사회복지사 2급 취득방법 | 자격요건·실습·행정절차",
      description: "사회복지사 2급 자격요건부터 이론수업, 현장실습, 학점은행제 행정절차 및 자격증 발급방법까지 확인하세요.",
    },
    {
      file: "seo-intro.html",
      url: "/intro",
      title: "사회복지사란? | 하는 일·취업분야·전망",
      description: "사회복지사가 하는 일과 자격요건, 취업분야 및 직업 전망을 확인하세요.",
    },
    {
      file: "seo-salary-calculator.html",
      url: "/salary-calculator",
      title: "사회복지사 월급·급여·호봉 정보 | 사회복지 통합지원센터",
      description: "사회복지시설 종사자의 급여표와 호봉에 따른 예상 월급을 확인하세요.",
    },
    {
      file: "seo-volunteer.html",
      url: "/volunteer",
      title: "봉사활동 찾기 | 지역별 자원봉사 모집정보",
      description: "지역별 봉사활동 모집정보와 활동기간, 봉사기관을 확인하세요.",
    },
    {
      file: "seo-social-worker-benefits.html",
      url: "/social-worker-benefits",
      title: "사회복지사 2급 자격증 활용방법 | 취업·창업·추가 자격증",
      description: "사회복지사 자격증을 활용한 취업과 창업, 추가 자격증 및 교육과정 정보를 확인하세요.",
    },
    {
      file: "seo-social-welfare-news.html",
      url: "/social-welfare-news",
      title: "사회복지 뉴스 및 정책 소식 | 사회복지 통합지원센터",
      description: "사회복지 관련 최신 뉴스와 복지정책 및 제도 변경 소식을 확인하세요.",
    },
    {
      file: "seo-practice-support.html",
      url: "/practice-support",
      title: "사회복지현장실습 배정지원센터 | 사회복지사 2급 실습",
      description: "사회복지현장실습 교육원 및 실습기관 배정 지원 서비스를 확인하세요.",
    },
  ];

  const escapeHtml = (value: string) =>
    value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  return {
    name: "welfareon-seo-generator",
    apply: "build",
    enforce: "post",

    closeBundle() {
      const outDir = path.resolve(
        PROJECT_ROOT,
        "dist/public"
      );

      const indexPath = path.join(
        outDir,
        "index.html"
      );

      const baseHtml = fs.readFileSync(
        indexPath,
        "utf-8"
      );

      for (const page of pages) {
        const title = escapeHtml(page.title);
        const description = escapeHtml(
          page.description
        );
        const canonical = escapeHtml(
          origin + page.url
        );

        const html = baseHtml
          .replace(
            /<title>[\s\S]*?<\/title>/i,
            `<title>${title}</title>`
          )
          .replace(
            /<\/head>/i,
            `
    <meta name="description" content="${description}" />
<meta name="robots" content="index, follow" />
<link rel="canonical" href="${canonical}" />

<!-- WelfareOn Branding -->
<link rel="icon" type="image/png" href="${faviconUrl}" />
<link rel="apple-touch-icon" href="${faviconUrl}" />

<meta name="application-name" content="${siteName}" />
<meta property="og:site_name" content="${siteName}" />
<meta property="og:title" content="${title}" />
<meta property="og:description" content="${description}" />
<meta property="og:url" content="${canonical}" />
<meta property="og:type" content="website" />
<meta property="og:locale" content="ko_KR" />

<!-- Google Structured Data -->
<script type="application/ld+json">
${JSON.stringify(structuredData)}
</script>

</head>`
          );

        fs.writeFileSync(
          path.join(outDir, page.file),
          html,
          "utf-8"
        );

        console.log(
          `[WelfareOn SEO] Generated: ${page.file}`
        );
      }

      console.log(
        `[WelfareOn SEO] ${pages.length} pages generated`
      );
    },
  };
}

const plugins = [
  react(),
  tailwindcss(),
  vitePluginManusRuntime(),
  vitePluginManusDebugCollector(),
  vitePluginWelfareSEO(),
];

export default defineConfig({
  plugins,
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    host: true,
    allowedHosts: [
      ".manuspre.computer",
      ".manus.computer",
      ".manus-asia.computer",
      ".manuscomputer.ai",
      ".manusvm.computer",
      "localhost",
      "127.0.0.1",
    ],
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});