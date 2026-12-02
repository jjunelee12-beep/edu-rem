import { z } from "zod";
import { throwAppError } from "./_core/appError";
import { ERROR_CODES } from "./_core/errorCodes";
import { router, protectedProcedure, publicProcedure } from "./_core/trpc";
import {
  listOrganizations,
  getOrganizationById,
  createOrganization,
  updateOrganization,
  createOrganizationDefaults,
  assignUserToOrganization,
getOrganizationUsageStats,
getOrganizationLimitStatus,
listOrganizationAuditLogs,
getOrganizationOnboardingStatus,
  createSaasInquiry,
  listSaasInquiries,
  updateSaasInquiry,
  checkUsernameAvailable,
  checkOrganizationSlugAvailable,
  createTenantSignup,
  cancelTenant as cancelTenantInDb,
  getSaasAdminLockStatus,
  setSaasAdminPassword,
  unlockSaasAdmin,
  lockSaasAdmin,
  requireSaasAdminUnlocked,
  createBillingRegistrationToken,
  getBillingRegistrationToken,
  saveOrganizationBillingKey,
  createSubscriptionPayment,
  markSubscriptionPaymentPaid,
  markSubscriptionPaymentFailed,
listDueSubscriptionOrganizations,
findExistingSubscriptionPaymentForCycle,
createAutomaticSubscriptionPayment,
  listSubscriptionPayments,
  listSubscriptionPaymentEvents,
deactivateExpiredOverdueOrganizations,
reactivateTenant as reactivateTenantInDb,
  listSaasAnnouncements,
  getActiveSaasAnnouncement,
    createSaasAnnouncement,
  updateSaasAnnouncement,
  deleteSaasAnnouncement,
  getPracticeMasterSummary,
  listPracticeMasterSyncHistory,
  getPracticeMasterSyncHistoryById,
    createPracticeMasterSyncHistory,
    updatePracticeMasterSyncHistory,
analyzePracticeMasterSync,
executePracticeMasterSync,
clearPracticeMasterSyncPayload,
clearCompletedPracticeMasterSyncPayloads,
} from "./saasdb";
import bcrypt from "bcryptjs";
import * as db from "./db";
import {
  issueTossBillingKey,
  chargeTossBilling,
  getTossPaymentByOrderId,
} from "./tossBilling";

function addOneBillingMonth(date: Date, anchorDay: number) {
  if (
    !Number.isInteger(anchorDay) ||
    anchorDay < 1 ||
    anchorDay > 31
  ) {
    throw new Error("결제 기준일이 올바르지 않습니다.");
  }

  const result = new Date(date);

  result.setDate(1);
  result.setMonth(result.getMonth() + 1);

  const lastDayOfTargetMonth = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0
  ).getDate();

  result.setDate(Math.min(anchorDay, lastDayOfTargetMonth));

  return result;
}

function createBillingOrderId(
  organizationId: number,
  billingCycleStart: Date
) {
  const attemptId =
    Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);

  return `educanvas-${organizationId}-${billingCycleStart.getTime()}-${attemptId}`;
}

async function processDueSubscriptionPayments() {
  const targets = await listDueSubscriptionOrganizations();
  const results: any[] = [];

  for (const row of targets as any[]) {
    const organizationId = Number(row.id);

    try {
      const billingCycleStart = new Date(row.nextBillingAt);
      if (Number.isNaN(billingCycleStart.getTime())) {
        throw new Error("nextBillingAt 값이 올바르지 않습니다.");
      }

      const anchorDay = Number(row.billingAnchorDay);

if (
  !Number.isInteger(anchorDay) ||
  anchorDay < 1 ||
  anchorDay > 31
) {
  throw new Error(
    "결제 기준일이 설정되지 않았거나 올바르지 않습니다."
  );
}

const billingCycleEnd = addOneBillingMonth(
  billingCycleStart,
  anchorDay
);


      // 비정상적인 결제주기로 자동청구되는 것을 방지
      if (
        Number.isNaN(billingCycleEnd.getTime()) ||
        billingCycleEnd.getTime() <= billingCycleStart.getTime()
      ) {
        throw new Error(
          "결제주기 종료일이 시작일보다 늦지 않거나 올바르지 않습니다."
        );
      }

      // 미래 결제 예정일에 대한 조기 청구 방지
      if (billingCycleStart.getTime() > Date.now()) {
        throw new Error(
          "아직 결제 예정일이 도래하지 않았습니다."
        );
      }

      const billingAmount =
  row.nextBillingAmount !== null &&
  row.nextBillingAmount !== undefined
    ? Number(row.nextBillingAmount)
    : Number(row.billingAmount);

      if (
  !Number.isSafeInteger(billingAmount) ||
  billingAmount <= 0
) {
  throw new Error(
    "결제 금액이 올바른 양의 정수가 아닙니다."
  );
}

      const orderId = createBillingOrderId(organizationId, billingCycleStart);
      const existing = await findExistingSubscriptionPaymentForCycle({
        organizationId,
        billingCycleStart,
      });

      
      if (existing) {
        const paymentId = Number((existing as any).id);
        const status = String((existing as any).paymentStatus);
        const existingOrderId = String(
          (existing as any).tossOrderId || ""
        );
        const recordedAmount = Number(
          (existing as any).billingAmount
        );

        // 이미 결제 완료된 거래는 다시 청구하지 않음
        if (status === "paid") {
          results.push({
            organizationId,
            paymentId,
            status: "skipped",
            reason: "already_paid",
          });
          continue;
        }

        // 원장 정보가 불완전하면 자동결제 중단
        if (
          status !== "pending" ||
          !existingOrderId ||
          !Number.isFinite(recordedAmount) ||
          recordedAmount <= 0
        ) {
          results.push({
            organizationId,
            paymentId,
            status: "review_required",
            reason: "invalid_existing_ledger",
          });
          continue;
        }

        try {
          // 토스에 기존 주문번호로 결제 여부 조회
          const verified = await getTossPaymentByOrderId(
            existingOrderId
          );

          // 결제 완료 상태가 아니면 재청구하지 않음
          if (verified.status !== "DONE") {
            results.push({
              organizationId,
              paymentId,
              status: "review_required",
              reason: "toss_status_not_done",
              tossStatus: verified.status,
              orderId: existingOrderId,
            });
            continue;
          }

          // 주문번호와 금액 검증
          if (
            verified.orderId !== existingOrderId ||
            verified.totalAmount !== recordedAmount
          ) {
            results.push({
              organizationId,
              paymentId,
              status: "review_required",
              reason: "toss_payment_mismatch",
              orderId: existingOrderId,
            });
            continue;
          }

          // 실제 결제 완료가 확인된 경우에만 DB 복구
          await markSubscriptionPaymentPaid({
            organizationId,
            paymentId,
            tossPaymentKey: verified.paymentKey,
            tossOrderId: verified.orderId,
          });

          results.push({
            organizationId,
            paymentId,
            status: "recovered",
            orderId: existingOrderId,
          });
        } catch (error: any) {
          console.error(
            "[SAAS BILLING] Reconciliation failed",
            {
              organizationId,
              paymentId,
              orderId: existingOrderId,
              code: error?.code || null,
              message: error?.message || null,
            }
          );

          results.push({
            organizationId,
            paymentId,
            status: "review_required",
            reason: "reconciliation_failed",
            orderId: existingOrderId,
          });
        }

        continue;
      }

      const ledger = await createAutomaticSubscriptionPayment({
        organizationId,
        planCode: String(row.planCode || "basic"),
        customPlanName: row.customPlanName || null,
        billingAmount,
        billingCycleStart,
        billingCycleEnd,
        tossOrderId: orderId,
      });

      if (!ledger.created) {
        results.push({
          organizationId,
          status: "skipped",
          reason: "existing_payment",
          paymentId: ledger.paymentId,
        });
        continue;
      }

      // 결제 API 호출 오류는 실제 승인 여부가 불확실할 수 있다.
      // 기존 pending 원장을 유지하여 동일 주기 재청구를 차단한다.
      let payment: Awaited<ReturnType<typeof chargeTossBilling>>;
      try {
        payment = await chargeTossBilling({
          billingKey: String(row.billingKey),
          customerKey: String(row.customerKey),
          amount: billingAmount,
          orderId,
          orderName: `EduCanvas CRM ${String(
            row.customPlanName || row.planCode || "구독"
          )}`,
          idempotencyKey: orderId,
        });
      } catch (error: any) {
        console.error("[SAAS BILLING] Charge requires reconciliation", {
          organizationId,
          paymentId: ledger.paymentId,
          orderId,
          code: error?.code || null,
          message: error?.message || null,
        });
        results.push({
          organizationId,
          paymentId: ledger.paymentId,
          status: "review_required",
          reason: "toss_charge_unconfirmed",
          orderId,
        });
        continue;
      }


      // 토스 승인 응답의 주문번호, 상태, 금액 검증
      if (
        payment.orderId !== orderId ||
        payment.status !== "DONE" ||
        payment.totalAmount !== billingAmount ||
        !payment.paymentKey
      ) {
        console.error(
          "[SAAS BILLING] Unverified payment response",
          {
            organizationId,
            paymentId: ledger.paymentId,
            orderId,
          }
        );

        results.push({
          organizationId,
          paymentId: ledger.paymentId,
          status: "review_required",
          reason: "toss_charge_response_unverified",
          orderId,
        });

        continue;
      }


      // 토스 승인 이후 DB 오류는 결제 실패로 기록하면 안 된다.
      try {
        await markSubscriptionPaymentPaid({
          organizationId,
          paymentId: ledger.paymentId,
          tossPaymentKey: payment.paymentKey,
          tossOrderId: payment.orderId,
        });
        results.push({
          organizationId,
          paymentId: ledger.paymentId,
          status: "paid",
          amount: billingAmount,
          orderId,
        });
      } catch (error: any) {
        console.error("[SAAS BILLING] Paid but DB update failed", {
          organizationId,
          paymentId: ledger.paymentId,
          orderId,
          tossPaymentKey: payment.paymentKey,
          message: error?.message || null,
        });
        results.push({
          organizationId,
          paymentId: ledger.paymentId,
          status: "review_required",
          reason: "paid_but_db_update_failed",
          orderId,
        });
      }
    } catch (error: any) {
      results.push({
        organizationId,
        status: "error",
        message: error?.message || "자동결제 처리 중 오류",
      });
    }
  }

  return {
    ok: true,
    targetCount: targets.length,
    results,
  };
}

function assertSuperhost(ctx: any) {
  if (ctx.user?.role !== "superhost") {
    throwAppError(
  ERROR_CODES.SUPERHOST_REQUIRED,
  "superhost만 접근 가능합니다.",
  403
);
  }
}

const RESERVED_ORGANIZATION_SLUGS = new Set([
  "saas",
  "api",
  "login",
  "logout",
  "uploads",
  "form",
  "ad-form",
  "go",
  "admin",
  "settings",
  "dashboard",
  "superhost",
]);

function normalizeOrganizationSlug(slug: string) {
  return slug.trim().toLowerCase();
}

function assertValidOrganizationSlug(slug: string) {
  const normalized = normalizeOrganizationSlug(slug);

  if (!/^[a-z0-9-]+$/.test(normalized)) {
    throwAppError(
  ERROR_CODES.INVALID_REQUEST,
  "회사 URL은 영문 소문자, 숫자, 하이픈만 사용할 수 있습니다.",
  400
);
  }

  if (RESERVED_ORGANIZATION_SLUGS.has(normalized)) {
    throwAppError(
  ERROR_CODES.INVALID_REQUEST,
  "예약된 회사 URL입니다. 다른 값을 입력해주세요.",
  400
);
  }

    return normalized;
}

const practiceMasterInstitutionUploadRowSchema =
  z.object({
    rowNumber: z
      .number()
      .int()
      .positive(),

    categoryName: z
      .string()
      .optional()
      .nullable(),

    name: z
      .string(),

    representativeName: z
      .string()
      .optional()
      .nullable(),

    phone: z
      .string()
      .optional()
      .nullable(),

    address: z
      .string(),

    detailAddress: z
      .string()
      .optional()
      .nullable(),

    availableCourse: z
      .string()
      .optional()
      .nullable(),

    price: z
      .string()
      .optional()
      .nullable(),

    associationManagementNo: z
      .string()
      .optional()
      .nullable(),

    selectionValidFrom: z
      .string()
      .optional()
      .nullable(),

    selectionValidTo: z
      .string()
      .optional()
      .nullable(),

    selectionStatus: z
      .string()
      .optional()
      .nullable(),
  });

const practiceMasterEducationCenterUploadRowSchema =
  z.object({
    rowNumber: z
      .number()
      .int()
      .positive(),

    categoryName: z
      .string()
      .optional()
      .nullable(),

    name: z
      .string(),

    representativeName: z
      .string()
      .optional()
      .nullable(),

    phone: z
      .string()
      .optional()
      .nullable(),

    address: z
      .string()
      .optional()
      .nullable(),

    detailAddress: z
      .string()
      .optional()
      .nullable(),

    availableCourse: z
      .string()
      .optional()
      .nullable(),
  });

const PUBLIC_CRM_PLANS = {
  starter: { label: "STARTER", maxStaff: 3, monthlyAmount: 39_000 },
  business: { label: "BUSINESS", maxStaff: 10, monthlyAmount: 99_000 },
  enterprise: { label: "ENTERPRISE", maxStaff: 30, monthlyAmount: 199_000 },
  max: { label: "MAX", maxStaff: null, monthlyAmount: null },
} as const;

const PUBLIC_CRM_PACKAGES = {
  none: {
    label: "기본 CRM만",
    features: [],
    monthlyByPlan: { starter: 0, business: 0, enterprise: 0, max: null },
  },
  operations: {
    label: "운영 패키지",
    features: ["실습배정지원센터", "민간자격증", "문자발송"],
    monthlyByPlan: {
      starter: 69_000,
      business: 89_000,
      enterprise: 119_000,
      max: null,
    },
  },
  company: {
    label: "회사 패키지",
    features: [
      "실습배정지원센터",
      "민간자격증",
      "문자발송",
      "회사 홈페이지",
      "학사관리시스템",
    ],
    monthlyByPlan: {
      starter: 149_000,
      business: 169_000,
      enterprise: 199_000,
      max: null,
    },
  },
} as const;

export const saasRouter = router({

  getPublicPackageOptions: publicProcedure.query(() => ({
    plans: PUBLIC_CRM_PLANS,
    packages: PUBLIC_CRM_PACKAGES,
  })),

  submitPackageInquiry: publicProcedure
    .input(
      z.object({
        plan: z.enum(["starter", "business", "enterprise", "max"]),
        package: z.enum(["none", "operations", "company"]),
        companyName: z.string().trim().min(1).max(150),
        clientName: z.string().trim().min(1).max(100),
        phone: z.string()
          .trim()
          .max(30)
          .transform((value) => value.replace(/\D/g, ""))
          .pipe(z.string().regex(/^01\d{8,9}$/, "휴대전화번호를 확인해 주세요.")),
        message: z.string().trim().max(1000).optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const plan = PUBLIC_CRM_PLANS[input.plan];
      const selectedPackage = PUBLIC_CRM_PACKAGES[input.package];
      const packageAmount = selectedPackage.monthlyByPlan[input.plan];

      const monthlyAmount =
        plan.monthlyAmount === null || packageAmount === null
          ? null
          : plan.monthlyAmount + packageAmount;

      const quoteMessage = [
        `[EduCanvas 패키지 도입 신청]`,
        `CRM 플랜: ${plan.label}`,
        `직원 계정: ${plan.maxStaff === null ? "협의" : `최대 ${plan.maxStaff}개`}`,
        `선택 패키지: ${selectedPackage.label}`,
        `추가 기능: ${selectedPackage.features.join(", ") || "없음"}`,
        `신청 시 예상 월 요금: ${
          monthlyAmount === null
            ? "별도 협의"
            : `${monthlyAmount.toLocaleString("ko-KR")}원`
        }`,
        ...(input.message ? [`고객 요청사항: ${input.message}`] : []),
      ].join("\n");

      const inquiry = await createSaasInquiry({
        inquiryType: "pricing",
        source: "saas-package",
        clientName: input.clientName,
        phone: input.phone,
        companyName: input.companyName,
        message: quoteMessage,
      });

      return {
        ok: inquiry.ok,
        monthlyAmount,
      };
    }),

checkAdminUnlocked: protectedProcedure.query(async ({ ctx }) => {
  assertSuperhost(ctx);

  return getSaasAdminLockStatus(Number(ctx.user.id));
}),

setAdminPassword: protectedProcedure
  .input(
    z.object({
      password: z
        .string()
        .regex(/^\d{6}$/, "관리자 PIN은 숫자 6자리여야 합니다."),
      passwordConfirm: z
        .string()
        .regex(/^\d{6}$/, "관리자 PIN 확인은 숫자 6자리여야 합니다."),
    })
  )
  .mutation(async ({ ctx, input }) => {
    assertSuperhost(ctx);

    if (input.password !== input.passwordConfirm) {
      throwAppError(
        ERROR_CODES.INVALID_REQUEST,
        "관리자 암호가 일치하지 않습니다.",
        400
      );
    }

    return setSaasAdminPassword({
      userId: Number(ctx.user.id),
      password: input.password,
    });
  }),

unlockAdmin: protectedProcedure
  .input(
    z.object({
      password: z
  .string()
  .regex(/^\d{6}$/, "관리자 PIN은 숫자 6자리여야 합니다."),
    })
  )
  .mutation(async ({ ctx, input }) => {
    assertSuperhost(ctx);

    try {
      return await unlockSaasAdmin({
        userId: Number(ctx.user.id),
        password: input.password,
      });
    } catch (err: any) {
      throwAppError(
        ERROR_CODES.PERMISSION_DENIED,
        err?.message || "SaaS 관리자 암호 확인에 실패했습니다.",
        403
      );
    }
  }),

lockAdmin: protectedProcedure.mutation(async ({ ctx }) => {
  assertSuperhost(ctx);

  return lockSaasAdmin(Number(ctx.user.id));
}),

checkUsername: publicProcedure
  .input(
    z.object({
      username: z
        .string()
        .regex(/^[a-z0-9]{4,20}$/, "아이디는 영문 소문자+숫자 4~20자만 가능합니다."),
    })
  )
  .query(async ({ input }) => {
    const username = input.username.trim().toLowerCase();
    return checkUsernameAvailable(username);
  }),

checkSlug: publicProcedure
  .input(
    z.object({
      slug: z
        .string()
        .regex(/^[a-z0-9-]{3,30}$/, "회사 URL은 영문 소문자, 숫자, 하이픈 3~30자만 가능합니다."),
    })
  )
  .query(async ({ input }) => {
    const slug = assertValidOrganizationSlug(input.slug);
    return checkOrganizationSlugAvailable(slug);
  }),

createSignup: publicProcedure
  .mutation(async () => {
    throwAppError(
      ERROR_CODES.INVALID_REQUEST,
      "카드 등록 완료 후에만 회사 계정을 생성할 수 있습니다.",
      400
    );
  }),

createSignupAfterBilling: publicProcedure
  .input(
    z.object({
      companyName: z.string().min(1),

      slug: z
        .string()
        .regex(
          /^[a-z0-9-]{3,30}$/,
          "회사 URL은 영문 소문자, 숫자, 하이픈 3~30자만 가능합니다."
        ),

      businessName: z.string().optional().nullable(),
      businessNumber: z.string().optional().nullable(),

      managerName: z.string().min(1),
      phone: z.string().min(1),

      birthDate: z.string().optional().nullable(),

      username: z
        .string()
        .regex(
          /^[a-z0-9]{4,20}$/,
          "아이디는 영문 소문자+숫자 4~20자만 가능합니다."
        ),

      password: z.string().min(4),
      passwordConfirm: z.string().min(4),

      planCode: z.enum([
        "starter",
        "business",
        "enterprise",
      ]),

      authKey: z.string().min(1).max(300),

      customerKey: z
        .string()
        .min(2)
        .max(300),
    })
  )
  .mutation(async ({ input }) => {
    if (input.password !== input.passwordConfirm) {
      throwAppError(
        ERROR_CODES.INVALID_REQUEST,
        "비밀번호가 일치하지 않습니다.",
        400
      );
    }

    const username =
      input.username.trim().toLowerCase();

    const slug =
      assertValidOrganizationSlug(input.slug);

    const usernameAvailable =
      await checkUsernameAvailable(username);

    if (!usernameAvailable.available) {
      throwAppError(
        ERROR_CODES.DUPLICATE_RESOURCE,
        "이미 사용 중인 아이디입니다.",
        409
      );
    }

    const slugAvailable =
      await checkOrganizationSlugAvailable(slug);

    if (!slugAvailable.available) {
      throwAppError(
        ERROR_CODES.DUPLICATE_RESOURCE,
        "이미 사용 중인 회사 URL입니다.",
        409
      );
    }

    let tossBilling;

    try {
      tossBilling = await issueTossBillingKey({
        authKey: input.authKey.trim(),
        customerKey: input.customerKey.trim(),
      });
    } catch (error: any) {
      console.error(
        "[TOSS BILLING] billing key issue failed",
        error
      );

      throwAppError(
        ERROR_CODES.INVALID_REQUEST,
        error?.message ||
          "카드 등록 처리에 실패했습니다.",
        400
      );
    }

    const passwordHash =
      await bcrypt.hash(input.password, 10);

    return createTenantSignup({
      companyName: input.companyName.trim(),

      slug,

      businessName:
        input.businessName?.trim() || null,

      businessNumber:
        input.businessNumber?.trim() || null,

      managerName:
        input.managerName.trim(),

      phone:
        input.phone.trim(),

      birthDate:
        input.birthDate?.trim() || null,

      username,

      passwordHash,

      planCode:
        input.planCode === "starter"
          ? "basic"
          : input.planCode === "business"
            ? "pro"
            : "enterprise",

      billingKey:
        tossBilling.billingKey,

      customerKey:
        tossBilling.customerKey,
    });
  }),

cancelTenant: protectedProcedure
  .input(
    z.object({
      organizationId: z.number(),
      reason: z.string().optional().nullable(),
    })
  )
  .mutation(async ({ ctx, input }) => {
    assertSuperhost(ctx);
await requireSaasAdminUnlocked(Number(ctx.user.id));

const organization = await getOrganizationById(input.organizationId);
    if (!organization) {
      throwAppError(
        ERROR_CODES.ORGANIZATION_NOT_FOUND,
        "회사를 찾을 수 없습니다.",
        404
      );
    }

    return cancelTenantInDb({
      organizationId: input.organizationId,
      actorUserId: Number(ctx.user.id),
      reason: input.reason,
    });
  }),

reactivateTenant: protectedProcedure
  .input(
    z.object({
      organizationId: z.number(),
      reason: z.string().optional().nullable(),
    })
  )
  .mutation(async ({ ctx, input }) => {
    assertSuperhost(ctx);
    await requireSaasAdminUnlocked(Number(ctx.user.id));

    const organization = await getOrganizationById(input.organizationId);
    if (!organization) {
      throwAppError(
        ERROR_CODES.ORGANIZATION_NOT_FOUND,
        "회사를 찾을 수 없습니다.",
        404
      );
    }

    return reactivateTenantInDb({
      organizationId: input.organizationId,
      actorUserId: Number(ctx.user.id),
      reason: input.reason || "superhost manual reactivate",
    });
  }),

  listOrganizations: protectedProcedure.query(async ({ ctx }) => {
  assertSuperhost(ctx);
  await requireSaasAdminUnlocked(Number(ctx.user.id));

  return listOrganizations();
}),

  getOrganization: protectedProcedure
    .input(
      z.object({
        id: z.number(),
      })
    )
    .query(async ({ ctx, input }) => {
      assertSuperhost(ctx);
await requireSaasAdminUnlocked(Number(ctx.user.id));

return getOrganizationById(input.id);
    }),

getOrganizationUsageStats: protectedProcedure
  .input(
    z.object({
      organizationId: z.number(),
    })
  )
  .query(async ({ ctx, input }) => {
    assertSuperhost(ctx);
await requireSaasAdminUnlocked(Number(ctx.user.id));

const organization = await getOrganizationById(input.organizationId);
    if (!organization) {
      throwAppError(
  ERROR_CODES.ORGANIZATION_NOT_FOUND,
  "회사를 찾을 수 없습니다.",
  404
);
    }

    return getOrganizationUsageStats(input.organizationId);
  }),

listOrganizationLimitStatuses: protectedProcedure.query(async ({ ctx }) => {
  assertSuperhost(ctx);
await requireSaasAdminUnlocked(Number(ctx.user.id));

const organizations = await listOrganizations();
  const items = await Promise.all(
    organizations.map(async (organization: any) => {
      const limitStatus = await getOrganizationLimitStatus(Number(organization.id));

      return {
        organization,
        limits: limitStatus.limits,
        usage: limitStatus.usage,
        exceeded: limitStatus.exceeded,
      };
    })
  );

  return items;
}),

listOrganizationOnboardingStatuses: protectedProcedure.query(async ({ ctx }) => {
 assertSuperhost(ctx);
await requireSaasAdminUnlocked(Number(ctx.user.id));

const organizations = await listOrganizations();

  const items = await Promise.all(
    organizations.map(async (organization: any) => {
      const onboarding = await getOrganizationOnboardingStatus(
        Number(organization.id)
      );

      return {
        organizationId: Number(organization.id),
        onboarding,
      };
    })
  );

  return items;
}),

  createOrganization: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1),
slug: z
  .string()
  .min(1)
  .regex(/^[a-z0-9-]+$/, "회사 URL은 영문 소문자, 숫자, 하이픈만 사용할 수 있습니다."),
        businessName: z.string().optional().nullable(),
        businessNumber: z.string().optional().nullable(),
        planCode: z.enum(["free", "basic", "pro", "enterprise"]).default("basic"),
        maxUsers: z.number().optional(),
maxStudents: z.number().optional(),
        maxLandingForms: z.number().optional(),
        maxSmsPerMonth: z.number().optional(),
maxStorageMb: z.number().optional(),
maxAdForms: z.number().optional(),

allowBackup: z.boolean().optional(),
allowAutoBackup: z.boolean().optional(),
allowAuditLog: z.boolean().optional(),
allowMessenger: z.boolean().optional(),
allowPracticeCenter: z.boolean().optional(),
allowSettlementReport: z.boolean().optional(),
allowPrivateCertificate: z.boolean().optional(),
allowSms: z.boolean().optional(),
allowAcademicPortal: z.boolean().optional(),
allowCompanyHomepage: z.boolean().optional(),
allowBlogAutomation: z.boolean().optional(),
allowAiAssistant: z.boolean().optional(),
allowKakaoAi: z.boolean().optional(),
memo: z.string().optional().nullable(),
defaultTeams: z.array(z.string()).optional(),
defaultPositions: z.array(z.string()).optional(),
defaultEducationInstitution: z.string().optional(),
defaultPayoutDay: z.number().optional(),
isBillingExempt: z.boolean().optional(),
billingExemptReason: z.string().optional().nullable(),
      })
    )
    .mutation(async ({ ctx, input }) => {
     assertSuperhost(ctx);
await requireSaasAdminUnlocked(Number(ctx.user.id));

const normalizedSlug = assertValidOrganizationSlug(input.slug);

const organization = await createOrganization({
  ...input,
  slug: normalizedSlug,
  createdBy: Number(ctx.user.id),
});

      if (organization?.id) {
        await createOrganizationDefaults({
  organizationId: Number(organization.id),
  actorUserId: Number(ctx.user.id),
  companyName: input.businessName || input.name,
  defaultTeams: input.defaultTeams,
  defaultPositions: input.defaultPositions,
  defaultEducationInstitution: input.defaultEducationInstitution,
  defaultPayoutDay: input.defaultPayoutDay,
});
      }

      return organization;
    }),

listSaasInquiries: protectedProcedure
  .input(
    z.object({
      status: z
        .enum(["new", "contacted", "qualified", "closed", "spam", "all"])
        .default("all"),
    }).optional()
  )
  .query(async ({ ctx, input }) => {
    assertSuperhost(ctx);
await requireSaasAdminUnlocked(Number(ctx.user.id));

return listSaasInquiries(input);
  }),

updateSaasInquiry: protectedProcedure
  .input(
    z.object({
      id: z.number(),
      status: z.enum(["new", "contacted", "qualified", "closed", "spam"]).optional(),
      memo: z.string().optional().nullable(),
    })
  )
  .mutation(async ({ ctx, input }) => {
   assertSuperhost(ctx);
await requireSaasAdminUnlocked(Number(ctx.user.id));

return updateSaasInquiry(input);
  }),


repairOrganizationDefaults: protectedProcedure
  .input(
    z.object({
      organizationId: z.number(),
    })
  )
  .mutation(async ({ ctx, input }) => {
   assertSuperhost(ctx);
await requireSaasAdminUnlocked(Number(ctx.user.id));

const organization = await getOrganizationById(input.organizationId);
    if (!organization) {
      throwAppError(
        ERROR_CODES.ORGANIZATION_NOT_FOUND,
        "회사를 찾을 수 없습니다.",
        404
      );
    }

    await createOrganizationDefaults({
      organizationId: Number(organization.id),
      actorUserId: Number(ctx.user.id),
      companyName: organization.businessName || organization.name,
    });

    return { ok: true };
  }),

listOrganizationAuditLogs: protectedProcedure
  .input(
    z.object({
      organizationId: z.number(),
    })
  )
  .query(async ({ ctx, input }) => {
    assertSuperhost(ctx);
await requireSaasAdminUnlocked(Number(ctx.user.id));

const organization = await getOrganizationById(input.organizationId);
    if (!organization) {
      throwAppError(
  ERROR_CODES.ORGANIZATION_NOT_FOUND,
  "회사를 찾을 수 없습니다.",
  404
);
    }

    return listOrganizationAuditLogs(input.organizationId);
  }),


  updateOrganization: protectedProcedure
    .input(
      z.object({
        id: z.number(),
        name: z.string().optional(),
	slug: z
  .string()
  .min(1)
  .regex(/^[a-z0-9-]+$/, "회사 URL은 영문 소문자, 숫자, 하이픈만 사용할 수 있습니다.")
  .optional(),
        businessName: z.string().optional().nullable(),
        businessNumber: z.string().optional().nullable(),
        planCode: z.enum(["free", "basic", "pro", "enterprise"]).optional(),
        status: z.enum(["active", "inactive", "suspended"]).optional(),
        maxUsers: z.number().optional(),
maxStudents: z.number().optional(),
        maxLandingForms: z.number().optional(),
        maxSmsPerMonth: z.number().optional(),
maxStorageMb: z.number().optional(),
maxAdForms: z.number().optional(),

allowBackup: z.boolean().optional(),
allowAutoBackup: z.boolean().optional(),
allowAuditLog: z.boolean().optional(),
allowMessenger: z.boolean().optional(),
allowPracticeCenter: z.boolean().optional(),
allowSettlementReport: z.boolean().optional(),
allowPrivateCertificate: z.boolean().optional(),
allowSms: z.boolean().optional(),
allowAcademicPortal: z.boolean().optional(),
allowCompanyHomepage: z.boolean().optional(),
allowBlogAutomation: z.boolean().optional(),
allowAiAssistant: z.boolean().optional(),
allowKakaoAi: z.boolean().optional(),
memo: z.string().optional().nullable(),
monthlyBillingAmount: z.number().int().min(0).max(2_147_483_647).optional(),
billingAmount: z.number().optional(),
nextBillingAmount: z.number().optional().nullable(),
customPlanName: z.string().optional().nullable(),
isBillingExempt: z.boolean().optional(),
billingExemptReason: z.string().optional().nullable(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      assertSuperhost(ctx);
await requireSaasAdminUnlocked(Number(ctx.user.id));

const normalizedSlug =
  input.slug === undefined
    ? undefined
    : assertValidOrganizationSlug(input.slug);

const { monthlyBillingAmount, ...organizationChanges } = input;

return updateOrganization({
  ...organizationChanges,
  ...(monthlyBillingAmount === undefined
    ? {}
    : {
        billingAmount: monthlyBillingAmount,
        nextBillingAmount: monthlyBillingAmount,
      }),
  slug: normalizedSlug,
  updatedBy: Number(ctx.user.id),
isBillingExempt: input.isBillingExempt,
billingExemptReason: input.billingExemptReason?.trim() || null,
});
    }),

  assignUserToOrganization: protectedProcedure
    .input(
      z.object({
        userId: z.number(),
        organizationId: z.number(),
      })
    )
    .mutation(async ({ ctx, input }) => {
   assertSuperhost(ctx);
await requireSaasAdminUnlocked(Number(ctx.user.id));

return assignUserToOrganization(input);
    }),

createBillingToken: protectedProcedure
  .input(
    z.object({
      organizationId: z.number(),
      expiresInMinutes: z.number().optional(),
    })
  )
  .mutation(async ({ ctx, input }) => {
    assertSuperhost(ctx);
    await requireSaasAdminUnlocked(Number(ctx.user.id));

    const organization = await getOrganizationById(input.organizationId);
    if (!organization) {
      throwAppError(
        ERROR_CODES.ORGANIZATION_NOT_FOUND,
        "회사를 찾을 수 없습니다.",
        404
      );
    }

    return createBillingRegistrationToken({
      organizationId: input.organizationId,
      createdBy: Number(ctx.user.id),
      expiresInMinutes: input.expiresInMinutes,
    });
  }),

getBillingToken: publicProcedure
  .input(
    z.object({
      token: z.string().min(1),
    })
  )
  .query(async ({ input }) => {
    const row = await getBillingRegistrationToken(input.token);

    if (!row) {
      throwAppError(
        ERROR_CODES.INVALID_REQUEST,
        "유효하지 않은 카드 등록 링크입니다.",
        400
      );
    }

    if ((row as any).usedAt) {
      throwAppError(
        ERROR_CODES.INVALID_REQUEST,
        "이미 사용된 카드 등록 링크입니다.",
        400
      );
    }

    if (new Date((row as any).expiresAt).getTime() < Date.now()) {
      throwAppError(
        ERROR_CODES.INVALID_REQUEST,
        "만료된 카드 등록 링크입니다.",
        400
      );
    }

    const organization = await getOrganizationById(Number((row as any).organizationId));

    return {
      ok: true,
      token: (row as any).token,
      organizationId: Number((row as any).organizationId),
      expiresAt: (row as any).expiresAt,
      organization: organization
        ? {
            id: organization.id,
            name: organization.name,
            slug: organization.slug,
            planCode: organization.planCode,
            customPlanName: (organization as any).customPlanName,
            billingAmount: (organization as any).billingAmount,
            nextBillingAmount: (organization as any).nextBillingAmount,
          }
        : null,
    };
  }),

saveBillingKey: publicProcedure
  .input(
    z.object({
      token: z.string().min(1),
      billingKey: z.string().min(1),
      customerKey: z.string().min(1),
    })
  )
  .mutation(async ({ input }) => {
    return saveOrganizationBillingKey({
      token: input.token,
      billingKey: input.billingKey,
      customerKey: input.customerKey,
    });
  }),

createSubscriptionPayment: protectedProcedure
  .input(
    z.object({
      organizationId: z.number(),
      billingCycleStart: z.date().optional().nullable(),
      billingCycleEnd: z.date().optional().nullable(),
    })
  )
  .mutation(async ({ ctx, input }) => {
    assertSuperhost(ctx);
    await requireSaasAdminUnlocked(Number(ctx.user.id));

    const organization = await getOrganizationById(input.organizationId);
    if (!organization) {
      throwAppError(
        ERROR_CODES.ORGANIZATION_NOT_FOUND,
        "회사를 찾을 수 없습니다.",
        404
      );
    }

    const billingAmount =
      Number((organization as any).nextBillingAmount || 0) ||
      Number((organization as any).billingAmount || 0);

    if (billingAmount <= 0) {
      throwAppError(
        ERROR_CODES.INVALID_REQUEST,
        "결제 금액이 0원입니다. 먼저 요금제를 설정해주세요.",
        400
      );
    }

    return createSubscriptionPayment({
      organizationId: input.organizationId,
      planCode: String(organization.planCode || "basic"),
      customPlanName: (organization as any).customPlanName || null,
      billingAmount,
      billingCycleStart: input.billingCycleStart ?? null,
      billingCycleEnd: input.billingCycleEnd ?? null,
    });
  }),


markSubscriptionPaymentPaid: protectedProcedure
  .input(
    z.object({
      organizationId: z.number(),
      paymentId: z.number(),
      tossPaymentKey: z.string().optional().nullable(),
      tossOrderId: z.string().optional().nullable(),
    })
  )
  .mutation(async ({ ctx }) => {
    assertSuperhost(ctx);
    await requireSaasAdminUnlocked(Number(ctx.user.id));

    throwAppError(
      ERROR_CODES.INVALID_REQUEST,
      "관리자 수동 결제 성공 처리는 비활성화되었습니다. 실제 토스 결제 승인 여부를 확인한 후 자동결제 복구 절차를 이용해주세요.",
      400
    );
  }),


markSubscriptionPaymentFailed: protectedProcedure
  .input(
    z.object({
      organizationId: z.number(),
      paymentId: z.number(),
      failureReason: z.string().optional().nullable(),
      rawJson: z.any().optional(),
    })
  )
  .mutation(async ({ ctx }) => {
  assertSuperhost(ctx);
  await requireSaasAdminUnlocked(Number(ctx.user.id));

  throwAppError(
    ERROR_CODES.INVALID_REQUEST,
    "관리자 수동 결제 실패 처리는 비활성화되었습니다. 토스 결제 상태 확인 후 처리해주세요.",
    400
  );
}),

listSubscriptionPayments: protectedProcedure
  .input(
    z
      .object({
        organizationId: z.number().optional().nullable(),
      })
      .optional()
  )
  .query(async ({ ctx, input }) => {
    assertSuperhost(ctx);
    await requireSaasAdminUnlocked(Number(ctx.user.id));

    return listSubscriptionPayments({
      organizationId: input?.organizationId ?? null,
    });
  }),

listSubscriptionPaymentEvents: protectedProcedure
  .input(
    z.object({
      paymentId: z.number().optional().nullable(),
      organizationId: z.number().optional().nullable(),
    })
  )
  .query(async ({ ctx, input }) => {
    assertSuperhost(ctx);
    await requireSaasAdminUnlocked(Number(ctx.user.id));

    return listSubscriptionPaymentEvents({
      paymentId: input.paymentId ?? null,
      organizationId: input.organizationId ?? null,
    });
  }),

getActiveAnnouncement: protectedProcedure.query(async () => {
  return getActiveSaasAnnouncement();
}),

listAnnouncements: protectedProcedure.query(async ({ ctx }) => {
  assertSuperhost(ctx);
  await requireSaasAdminUnlocked(Number(ctx.user.id));

  return listSaasAnnouncements();
}),

createAnnouncement: protectedProcedure
  .input(
    z.object({
      title: z.string().min(1),
      content: z.string().min(1),
      type: z
        .enum(["notice", "update", "maintenance", "billing"])
        .default("notice"),
      versionLabel: z.string().optional().nullable(),
      ctaText: z.string().optional().nullable(),
      ctaUrl: z.string().optional().nullable(),
      isActive: z.boolean().default(true),
      startsAt: z.date().optional().nullable(),
      endsAt: z.date().optional().nullable(),
    })
  )
  .mutation(async ({ ctx, input }) => {
    assertSuperhost(ctx);
    await requireSaasAdminUnlocked(Number(ctx.user.id));

    return createSaasAnnouncement({
      ...input,
      actorUserId: Number(ctx.user.id),
    });
  }),

updateAnnouncement: protectedProcedure
  .input(
    z.object({
      id: z.number(),
      title: z.string().min(1).optional(),
      content: z.string().min(1).optional(),
      type: z.enum(["notice", "update", "maintenance", "billing"]).optional(),
      versionLabel: z.string().optional().nullable(),
      ctaText: z.string().optional().nullable(),
      ctaUrl: z.string().optional().nullable(),
      isActive: z.boolean().optional(),
      startsAt: z.date().optional().nullable(),
      endsAt: z.date().optional().nullable(),
    })
  )
  .mutation(async ({ ctx, input }) => {
    assertSuperhost(ctx);
    await requireSaasAdminUnlocked(Number(ctx.user.id));

    return updateSaasAnnouncement({
      ...input,
      actorUserId: Number(ctx.user.id),
    });
  }),

deleteAnnouncement: protectedProcedure
  .input(
    z.object({
      id: z.number(),
    })
  )
  .mutation(async ({ ctx, input }) => {
    assertSuperhost(ctx);
    await requireSaasAdminUnlocked(Number(ctx.user.id));

    return deleteSaasAnnouncement(input.id);
  }),

createHostAccount: protectedProcedure
  .input(
    z.object({
      organizationId: z.number(),
      username: z.string().min(1),
      password: z.string().min(4),
      name: z.string().min(1),
      email: z.string().optional().nullable(),
      phone: z.string().optional().nullable(),
    })
  )
  .mutation(async ({ ctx, input }) => {
   assertSuperhost(ctx);
await requireSaasAdminUnlocked(Number(ctx.user.id));

const organization = await getOrganizationById(input.organizationId);
    if (!organization) {
      throwAppError(
  ERROR_CODES.ORGANIZATION_NOT_FOUND,
  "회사를 찾을 수 없습니다.",
  404
);
    }

const limitStatus = await getOrganizationLimitStatus(input.organizationId);

if (limitStatus.exceeded.users) {
  throwAppError(
  ERROR_CODES.PERMISSION_DENIED,
  `사용자 수 제한을 초과했습니다. 현재 ${limitStatus.usage.userCount}명 / 제한 ${limitStatus.limits.maxUsers}명`,
  403
);
}

const normalizedUsername = input.username.trim().toLowerCase();

if (!/^[a-z0-9]{4,20}$/.test(normalizedUsername)) {
  throwAppError(
    ERROR_CODES.INVALID_REQUEST,
    "아이디는 영문 소문자+숫자 4~20자만 가능합니다.",
    400
  );
}

const existingUser = await db.getUserByUsername(normalizedUsername);

if (existingUser) {
  throwAppError(
  ERROR_CODES.DUPLICATE_RESOURCE,
  "이미 사용 중인 아이디입니다. 다른 아이디를 입력해주세요.",
  409
);
}

    const passwordHash = await bcrypt.hash(input.password, 10);

    const id = await db.createUserAccount({
      openId: `manual_${normalizedUsername}`,
username: normalizedUsername,
      passwordHash,
      name: input.name.trim(),
      email: input.email?.trim() || null,
      phone: input.phone?.trim() || null,
      role: "host",
      organizationId: input.organizationId,
      loginMethod: "manual",
      isActive: true,
    });

    return {
      success: true,
      id,
    };
  }),

runDueSubscriptionPayments: protectedProcedure.mutation(
  async ({ ctx }) => {
    assertSuperhost(ctx);

    await requireSaasAdminUnlocked(
      Number(ctx.user.id)
    );

    return processDueSubscriptionPayments();
  }
),

runDueSubscriptionPaymentsCron: publicProcedure
  .input(
    z.object({
      secret: z.string().min(20),
    })
  )
  .mutation(async ({ input }) => {
    const expectedSecret =
      process.env.BILLING_CRON_SECRET?.trim();

    if (!expectedSecret) {
      throwAppError(
        ERROR_CODES.INVALID_REQUEST,
        "BILLING_CRON_SECRET 환경변수가 설정되어 있지 않습니다.",
        500
      );
    }

    if (input.secret !== expectedSecret) {
      throwAppError(
        ERROR_CODES.PERMISSION_DENIED,
        "자동결제 스케줄러 인증에 실패했습니다.",
        403
      );
    }

    const result =
      await processDueSubscriptionPayments();

    return {
      ...result,
      executedAt: new Date().toISOString(),
    };
  }),

deactivateExpiredOverdueOrganizations: protectedProcedure.mutation(
  async ({ ctx }) => {
    assertSuperhost(ctx);
    await requireSaasAdminUnlocked(Number(ctx.user.id));

    return deactivateExpiredOverdueOrganizations();
  }
),

getPracticeMasterSummary: protectedProcedure.query(
  async ({ ctx }) => {
    assertSuperhost(ctx);
    await requireSaasAdminUnlocked(
      Number(ctx.user.id)
    );

    return getPracticeMasterSummary();
  }
),

listPracticeMasterSyncHistory: protectedProcedure
  .input(
    z
      .object({
        dataType: z
          .enum([
            "institution",
            "education_center",
            "all",
          ])
          .default("all"),

        status: z
          .enum([
            "analyzing",
            "preview_ready",
            "running",
            "completed",
            "failed",
            "cancelled",
            "all",
          ])
          .default("all"),

        limit: z
          .number()
          .int()
          .min(1)
          .max(300)
          .default(100),
      })
      .optional()
  )
  .query(async ({ ctx, input }) => {
    assertSuperhost(ctx);
    await requireSaasAdminUnlocked(
      Number(ctx.user.id)
    );

    return listPracticeMasterSyncHistory({
      dataType: input?.dataType || "all",
      status: input?.status || "all",
      limit: input?.limit || 100,
    });
  }),

getPracticeMasterSyncHistory: protectedProcedure
  .input(
    z.object({
      id: z.number().int().positive(),
    })
  )
  .query(async ({ ctx, input }) => {
    assertSuperhost(ctx);
    await requireSaasAdminUnlocked(
      Number(ctx.user.id)
    );

    const row =
      await getPracticeMasterSyncHistoryById(
        input.id
      );

    if (!row) {
      throwAppError(
        ERROR_CODES.INVALID_REQUEST,
        "공용 실습 데이터 동기화 이력을 찾을 수 없습니다.",
        404
      );
    }

    return row;
  }),

createPracticeMasterSyncHistory: protectedProcedure
  .input(
    z.object({
      dataType: z.enum([
        "institution",
        "education_center",
      ]),

      sourceType: z
        .enum([
          "social_worker_association",
          "educanvas",
        ])
        .default(
          "social_worker_association"
        ),

      sourceFileName: z
        .string()
        .trim()
        .min(1)
        .max(255),

      sourceFileKey: z
        .string()
        .trim()
        .max(1000)
        .optional()
        .nullable(),

      sourceFileUrl: z
        .string()
        .trim()
        .max(1000)
        .optional()
        .nullable(),

      sourceFileHash: z
        .string()
        .trim()
        .length(64)
        .optional()
        .nullable(),

      sourceVersion: z
        .string()
        .trim()
        .max(100)
        .optional()
        .nullable(),

      memo: z
        .string()
        .trim()
        .optional()
        .nullable(),
    })
  )
  .mutation(async ({ ctx, input }) => {
    assertSuperhost(ctx);
    await requireSaasAdminUnlocked(
      Number(ctx.user.id)
    );

    return createPracticeMasterSyncHistory({
      ...input,
      createdBy: Number(ctx.user.id),
    });
  }),

updatePracticeMasterSyncHistory: protectedProcedure
  .input(
    z.object({
      id: z.number().int().positive(),

      status: z
        .enum([
          "analyzing",
          "preview_ready",
          "running",
          "completed",
          "failed",
          "cancelled",
        ])
        .optional(),

      sourceFileKey: z
        .string()
        .trim()
        .max(1000)
        .optional()
        .nullable(),

      sourceFileUrl: z
        .string()
        .trim()
        .max(1000)
        .optional()
        .nullable(),

      sourceFileHash: z
        .string()
        .trim()
        .length(64)
        .optional()
        .nullable(),

      sourceVersion: z
        .string()
        .trim()
        .max(100)
        .optional()
        .nullable(),

      totalRows: z
        .number()
        .int()
        .min(0)
        .optional(),

      validRows: z
        .number()
        .int()
        .min(0)
        .optional(),

      invalidRows: z
        .number()
        .int()
        .min(0)
        .optional(),

      unchangedCount: z
        .number()
        .int()
        .min(0)
        .optional(),

      insertCount: z
        .number()
        .int()
        .min(0)
        .optional(),

      updateCount: z
        .number()
        .int()
        .min(0)
        .optional(),

      deactivateCount: z
        .number()
        .int()
        .min(0)
        .optional(),

      reactivateCount: z
        .number()
        .int()
        .min(0)
        .optional(),

      reviewCount: z
        .number()
        .int()
        .min(0)
        .optional(),

      previewJson: z
        .unknown()
        .optional(),

      errorJson: z
        .unknown()
        .optional(),

      memo: z
        .string()
        .trim()
        .optional()
        .nullable(),

      startedAt: z
        .date()
        .optional()
        .nullable(),

      completedAt: z
        .date()
        .optional()
        .nullable(),
    })
  )
  .mutation(async ({ ctx, input }) => {
    assertSuperhost(ctx);
    await requireSaasAdminUnlocked(
      Number(ctx.user.id)
    );

    const existing =
      await getPracticeMasterSyncHistoryById(
        input.id
      );

    if (!existing) {
      throwAppError(
        ERROR_CODES.INVALID_REQUEST,
        "공용 실습 데이터 동기화 이력을 찾을 수 없습니다.",
        404
      );
    }

        return updatePracticeMasterSyncHistory(
      input
    );
  }),

analyzePracticeMasterSync: protectedProcedure
  .input(
    z.discriminatedUnion(
      "dataType",
      [
        z.object({
          syncHistoryId: z
            .number()
            .int()
            .positive(),

          dataType:
            z.literal("institution"),

          institutionRows: z
            .array(
              practiceMasterInstitutionUploadRowSchema
            )
            .min(1)
            .max(30000),
        }),

        z.object({
          syncHistoryId: z
            .number()
            .int()
            .positive(),

          dataType:
            z.literal(
              "education_center"
            ),

          educationCenterRows: z
            .array(
              practiceMasterEducationCenterUploadRowSchema
            )
            .min(1)
            .max(30000),
        }),
      ]
    )
  )
  .mutation(async ({ ctx, input }) => {
    assertSuperhost(ctx);

    await requireSaasAdminUnlocked(
      Number(ctx.user.id)
    );

    if (
      input.dataType ===
      "institution"
    ) {
      return analyzePracticeMasterSync({
        syncHistoryId:
          input.syncHistoryId,

        dataType: "institution",

        institutionRows:
          input.institutionRows,
      });
    }

        return analyzePracticeMasterSync({
      syncHistoryId:
        input.syncHistoryId,

      dataType:
        "education_center",

      educationCenterRows:
        input.educationCenterRows,
    });
  }),

executePracticeMasterSync: protectedProcedure
  .input(
    z.object({
      syncHistoryId: z
        .number()
        .int()
        .positive(),

      confirmationText: z
        .string()
        .trim(),
    })
  )
  .mutation(async ({ ctx, input }) => {
    assertSuperhost(ctx);

    await requireSaasAdminUnlocked(
      Number(ctx.user.id)
    );

    if (
      input.confirmationText !==
      "동기화 실행"
    ) {
      throwAppError(
        ERROR_CODES.INVALID_REQUEST,
        "확인 문구가 일치하지 않습니다. '동기화 실행'을 정확히 입력해주세요.",
        400
      );
    }

    const history =
      await getPracticeMasterSyncHistoryById(
        input.syncHistoryId
      );

    if (!history) {
      throwAppError(
        ERROR_CODES.INVALID_REQUEST,
        "공용 실습 데이터 동기화 이력을 찾을 수 없습니다.",
        404
      );
    }

    if (
      history.status !==
      "preview_ready"
    ) {
      throwAppError(
        ERROR_CODES.INVALID_REQUEST,
        "미리보기 준비가 완료된 동기화만 실행할 수 있습니다.",
        400
      );
    }

    if (
      Number(history.invalidRows || 0) >
      0
    ) {
      throwAppError(
        ERROR_CODES.INVALID_REQUEST,
        "오류 행이 남아 있어 동기화를 실행할 수 없습니다.",
        400
      );
    }

    if (
      Number(history.reviewCount || 0) >
      0
    ) {
      throwAppError(
        ERROR_CODES.INVALID_REQUEST,
        "확인 필요 항목이 남아 있어 동기화를 실행할 수 없습니다.",
        400
      );
    }

    void executePracticeMasterSync({
  syncHistoryId:
    input.syncHistoryId,

  actorUserId:
    Number(ctx.user.id),
}).catch(() => {
  // 실행 함수 내부에서 이력 상태를 failed로 기록하므로
  // 여기에서는 다시 예외를 발생시키지 않습니다.
});

return {
  ok: true,
  started: true,
  syncHistoryId:
    input.syncHistoryId,
};
  }),

clearPracticeMasterSyncPayload:
  protectedProcedure
    .input(
      z.object({
        syncHistoryId:
          z.number().int().positive(),

        confirmationText:
          z.literal("미리보기 정리"),
      })
    )
    .mutation(
      async ({
        ctx,
        input,
      }) => {
        assertSuperhost(ctx);

        await requireSaasAdminUnlocked(
          Number(ctx.user.id)
        );

        return clearPracticeMasterSyncPayload({
          syncHistoryId:
            input.syncHistoryId,
        });
      }
    ),

clearCompletedPracticeMasterSyncPayloads:
  protectedProcedure
    .input(
      z.object({
        confirmationText:
          z.literal("전체 정리"),
      })
    )
    .mutation(
      async ({
        ctx,
      }) => {
        assertSuperhost(ctx);

        await requireSaasAdminUnlocked(
          Number(ctx.user.id)
        );

        return clearCompletedPracticeMasterSyncPayloads();
      }
    ),
});