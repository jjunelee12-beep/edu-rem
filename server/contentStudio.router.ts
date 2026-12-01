
import { router, publicProcedure } from "./_core/trpc";
import { requireSaasAdminUnlocked } from "./saasdb";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { studioStatus, studioAction, studioScreen } from "./contentStudio.service";

type NotionProperty = {
  title?: Array<{ plain_text?: string }>;
  rich_text?: Array<{ plain_text?: string }>;
  date?: { start?: string } | null;
  number?: number | null;
  url?: string | null;
};

type NotionPage = {
  id: string;
  url: string;
  created_time: string;
  properties: Record<string, NotionProperty>;
};

function getNotionConfig() {
  const token = process.env.NOTION_API_KEY?.trim();
  const databaseId = process.env.NOTION_DATABASE_ID?.trim();

  if (!token || !databaseId) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Content Studio Notion 환경변수가 설정되지 않았습니다.",
    });
  }

  return { token, databaseId };
}

async function notionRequest<T>(
  path: string,
  method = "GET",
  body?: unknown
): Promise<T> {
  const { token } = getNotionConfig();

  const response = await fetch(
    `https://api.notion.com/v1/${path}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Notion-Version": "2025-09-03",
        "Content-Type": "application/json",
      },
      body: body === undefined
        ? undefined
        : JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    }
  );

  if (!response.ok) {
    throw new TRPCError({
      code: "BAD_GATEWAY",
      message: `Notion API 연결 오류 (${response.status})`,
    });
  }

  return (await response.json()) as T;
}

async function getDataSourceId() {
  const { databaseId } = getNotionConfig();

  const database = await notionRequest<{
    data_sources?: Array<{ id: string }>;
  }>(`databases/${encodeURIComponent(databaseId)}`);

  if (database.data_sources?.length !== 1) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Notion 데이터 소스를 확인할 수 없습니다.",
    });
  }

  return database.data_sources[0].id;
}

function getText(
  page: NotionPage,
  name: string
): string {
  return (
    page.properties[name]?.rich_text ?? []
  )
    .map((item) => item.plain_text ?? "")
    .join("");
}

function getTitle(page: NotionPage) {
  return (
    page.properties["제목"]?.title ?? []
  )
    .map((item) => item.plain_text ?? "")
    .join("");
}

function getDate(page: NotionPage, name: string) {
  return page.properties[name]?.date?.start ?? null;
}

function safeUrl(
  value: string | null | undefined,
  domains: string[]
) {
  if (!value) return null;

  try {
    const url = new URL(value);

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password
    ) {
      return null;
    }

    const allowed = domains.some(
      (domain) =>
        url.hostname === domain ||
        url.hostname.endsWith(`.${domain}`)
    );

    return allowed ? url.toString() : null;
  } catch {
    return null;
  }
}

async function getContents() {
  const sourceId = await getDataSourceId();

  const pages: NotionPage[] = [];

  let cursor: string | null = null;

  do {
    const response = await notionRequest<{
      results: NotionPage[];
      has_more: boolean;
      next_cursor: string | null;
    }>(
      `data_sources/${sourceId}/query`,
      "POST",
      {
        page_size: 100,
        sorts: [
          {
            property: "작업일",
            direction: "descending",
          },
        ],
        ...(cursor ? { start_cursor: cursor } : {}),
      }
    );

    pages.push(...response.results);

    cursor = response.has_more
      ? response.next_cursor
      : null;

  } while (cursor && pages.length < 500);

  const items = pages
    .map((page) => ({
      id: page.id,
      title: getTitle(page),
      category: getText(page, "카테고리"),
      status: getText(page, "발행 상태"),
      error: getText(page, "오류"),
      createdAt: page.created_time,
      workDate: getDate(page, "작업일"),
      reservedAt: getDate(page, "예약 발행일"),
      publishedAt: getDate(page, "실제 발행일"),
      requestedAt: getDate(page, "발행 요청일"),
      aiTokens:
        page.properties["AI 토큰"]?.number ?? 0,
      notionUrl: safeUrl(
        page.url,
        ["notion.so", "notion.site"]
      ),
      naverUrl: safeUrl(
        page.properties["네이버 URL"]?.url,
        ["blog.naver.com"]
      ),
    }))
    .filter((item) => item.title.trim() !== "");

  return {
    items,
    truncated: cursor !== null,
    syncedAt: new Date().toISOString(),
    summary: {
      total: items.length,

      pending: items.filter(
        (item) =>
          item.status === "원고 완료 · 검토 필요"
      ).length,

      reserved: items.filter(
        (item) => item.status === "예약 완료"
      ).length,

      published: items.filter(
        (item) => item.status === "발행 완료"
      ).length,

      processing: items.filter(
        (item) =>
          item.status === "발행 처리 중" ||
          item.status === "생성 중"
      ).length,

      failed: items.filter(
        (item) =>
          item.status === "실패" ||
          item.status === "발행 결과 확인 필요"
      ).length,

      excluded: items.filter((item) => item.status === "발행 제외").length,

      totalTokens: items.reduce(
        (sum, item) => sum + item.aiTokens,
        0
      ),
    },
  };
}


// Explicitly enforce the existing superhost role and SaaS lock; do not use the
// generic raw-input error logger for remote login text (which may be a password).
const studioProcedure = publicProcedure.use(async ({ctx,next}) => {
  if (!ctx.user || ctx.user.role !== "superhost") throw new TRPCError({code:"FORBIDDEN",message:"Superhost 전용 기능입니다."});
  await requireSaasAdminUnlocked(Number(ctx.user.id));
  ctx.res.setHeader("Cache-Control","no-store");
  return next({ctx:{...ctx,user:ctx.user}});
});
const ids={jobId:z.string().uuid(),promptId:z.string().uuid()};
const actions=z.union([
  z.object({type:z.enum(["connect","check","disconnect"])}),
  z.object({type:z.literal("start"),contentId:z.string().uuid(),mode:z.enum(["now","reserved"]),reservedAt:z.string().max(16).nullable()}),
  z.object({type:z.enum(["exclude","restore"]),contentId:z.string().uuid()}),
  z.object({type:z.literal("reconcile"),contentId:z.string().uuid(),result:z.enum(["published","reserved","not_published"]),confirmed:z.literal(true),url:z.string().max(512).optional(),publishedAt:z.string().max(16).optional()}),
  z.object({type:z.enum(["check_login","approve","cancel"]),...ids}),
  z.object({type:z.literal("confirm_result"),...ids,confirmed:z.literal(true),url:z.string().max(512).optional(),publishedAt:z.string().max(16).optional()}),
  z.object({type:z.literal("input"),...ids,inputType:z.literal("click"),x:z.number().min(0).lt(1600),y:z.number().min(0).lt(1000)}),
  z.object({type:z.literal("input"),...ids,inputType:z.literal("text"),ciphertext:z.string().regex(/^[A-Za-z0-9+/]{342}==$/)}),
  z.object({type:z.literal("input"),...ids,inputType:z.literal("key"),key:z.enum(["Tab","Shift+Tab","Enter","Backspace","Delete","Escape","ControlOrMeta+A"])}),
  z.object({type:z.literal("input"),...ids,inputType:z.literal("scroll"),dy:z.number().min(-1000).max(1000)}),
]);
export const contentStudioRouter=router({
  list:studioProcedure.query(()=>getContents()),
  cloudStatus:studioProcedure.query(({ctx})=>studioStatus(Number(ctx.user.id))),
  cloudAction:studioProcedure.input(actions).mutation(({ctx,input})=>studioAction(Number(ctx.user.id),input)),
  // Screens are requested by mutation so screenshots and login inputs never appear in URLs.
  cloudScreen:studioProcedure.input(z.object(ids)).mutation(({ctx,input})=>studioScreen(Number(ctx.user.id),input)),
});
