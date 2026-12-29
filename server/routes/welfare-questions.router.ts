import { TRPCError } from "@trpc/server";
import { and, count, desc, eq, gte, lt } from "drizzle-orm";
import { z } from "zod";

import {
  welfarePublicQuestions as questions,
} from "../../drizzle/schema";

import { getDb } from "../db";

import {
  publicProcedure,
  superHostProcedure,
  router,
} from "../_core/trpc";

const ORGANIZATION_ID = 1;

const questionInput = z.string().trim().min(5).max(500);
const answerInput = z.string().trim().max(2000);

const statusInput = z.enum([
  "pending",
  "published",
  "hidden",
]);

const pageInput = z.object({
  beforeId: z.number().int().positive().optional(),
});

async function requireDb() {
  const database = await getDb();

  if (!database) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "데이터베이스 연결에 실패했습니다.",
    });
  }

  return database;
}

export const welfareQuestionsRouter = router({

  // Superhost 관리 권한 확인
  canManage: publicProcedure.query(({ ctx }) => ({
    allowed: ctx.user?.role === "superhost",
  })),

  // 일반 방문자 질문 목록
  list: publicProcedure
    .input(pageInput)
    .query(async ({ input }) => {

      const database = await requireDb();

      const rows = await database
        .select({
          id: questions.id,
          question: questions.question,
          answer: questions.answer,
          source: questions.source,
          createdAt: questions.createdAt,
        })
        .from(questions)
        .where(
          and(
            eq(questions.organizationId, ORGANIZATION_ID),
            eq(questions.status, "published"),
            input.beforeId
              ? lt(questions.id, input.beforeId)
              : undefined
          )
        )
        .orderBy(desc(questions.id))
        .limit(11);

      const items = rows.slice(0, 10);

      return {
        items,
        nextCursor:
          rows.length > 10
            ? items[items.length - 1].id
            : null,
      };
    }),

  // 익명 질문 등록
  submit: publicProcedure
    .input(
      z.object({
        question: questionInput,
        website: z.string().max(0).optional(),
      })
    )
    .mutation(async ({ input }) => {

      const database = await requireDb();

      const [pending] = await database
        .select({ total: count() })
        .from(questions)
        .where(
          and(
            eq(questions.organizationId, ORGANIZATION_ID),
            eq(questions.status, "pending")
          )
        );

      if (Number(pending?.total || 0) >= 300) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "접수 대기 중인 질문이 많습니다.",
        });
      }

      // 동일한 질문 연속 등록 방지
      const duplicate = await database
        .select({ id: questions.id })
        .from(questions)
        .where(
          and(
            eq(questions.organizationId, ORGANIZATION_ID),
            eq(questions.question, input.question),
            gte(
              questions.createdAt,
              new Date(Date.now() - 60000)
            )
          )
        )
        .limit(1);

      if (duplicate.length) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "동일한 질문이 이미 등록되었습니다.",
        });
      }

      await database.insert(questions).values({
        organizationId: ORGANIZATION_ID,
        question: input.question,
        source: "visitor",
        status: "pending",
      });

      return { success: true };
    }),

  // Superhost 관리 목록
  manageList: superHostProcedure
    .input(pageInput)
    .query(async ({ input }) => {

      const database = await requireDb();

      const rows = await database
        .select()
        .from(questions)
        .where(
          and(
            eq(questions.organizationId, ORGANIZATION_ID),
            input.beforeId
              ? lt(questions.id, input.beforeId)
              : undefined
          )
        )
        .orderBy(desc(questions.id))
        .limit(11);

      const items = rows.slice(0, 10);

      return {
        items,
        nextCursor:
          rows.length > 10
            ? items[items.length - 1].id
            : null,
      };
    }),

  // Superhost 직접 게시글 작성
  create: superHostProcedure
    .input(
      z.object({
        question: questionInput,
        answer: answerInput,
        status: statusInput,
      })
    )
    .mutation(async ({ input }) => {

      const database = await requireDb();

      await database.insert(questions).values({
        organizationId: ORGANIZATION_ID,
        question: input.question,
        answer: input.answer || null,
        source: "operator",
        status: input.status,
      });

      return { success: true };
    }),

  // Superhost 수정 및 답변
  update: superHostProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
        question: questionInput,
        answer: answerInput,
        status: statusInput,
      })
    )
    .mutation(async ({ input }) => {

      const database = await requireDb();

      await database
        .update(questions)
        .set({
          question: input.question,
          answer: input.answer || null,
          status: input.status,
        })
        .where(
          and(
            eq(questions.id, input.id),
            eq(questions.organizationId, ORGANIZATION_ID)
          )
        );

      return { success: true };
    }),

  // Superhost 삭제
  remove: superHostProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
      })
    )
    .mutation(async ({ input }) => {

      const database = await requireDb();

      await database
        .delete(questions)
        .where(
          and(
            eq(questions.id, input.id),
            eq(questions.organizationId, ORGANIZATION_ID)
          )
        );

      return { success: true };
    }),

  // 기본 질문 3개 등록
  seedExamples: superHostProcedure
    .mutation(async () => {

      const database = await requireDb();

      const examples = [
        {
          question:
            "직장이나 육아와 병행하면서 사회복지사 2급을 준비할 수 있나요?",
          answer:
            "이론수업과 실습 일정을 개인 상황에 맞게 계획하는 것이 중요합니다. 실습 가능 일정까지 미리 확인해 드립니다.",
        },
        {
          question:
            "사회복지현장실습 기관은 어떻게 구하나요?",
          answer:
            "실습교육원과 실습기관의 일정 및 요건을 함께 확인해야 합니다. 사회복지 통합지원센터에서 실습기관 찾기와 실습배정 지원을 확인할 수 있습니다.",
        },
        {
          question:
            "사회복지사 2급 자격증은 언제 신청할 수 있나요?",
          answer:
            "최종학력과 기존 이수과목에 따라 달라집니다. 자격증 신청 예상일 서비스를 통해 행정절차를 포함한 예상 일정을 확인할 수 있습니다.",
        },
      ];

      let added = 0;

      for (const item of examples) {

        const existing = await database
          .select({ id: questions.id })
          .from(questions)
          .where(
            and(
              eq(questions.organizationId, ORGANIZATION_ID),
              eq(questions.question, item.question),
              eq(questions.source, "operator")
            )
          )
          .limit(1);

        if (existing.length) continue;

        await database.insert(questions).values({
          organizationId: ORGANIZATION_ID,
          question: item.question,
          answer: item.answer,
          source: "operator",
          status: "published",
        });

        added++;
      }

      return { success: true, added };
    }),

});