import { z } from "zod";
import { router, protectedProcedure, hostProcedure } from "../_core/trpc";
import * as db from "../db";
import { getOrganizationFeatureFlags } from "../saasdb";
import { throwAppError } from "../_core/appError";
import { ERROR_CODES } from "../_core/errorCodes";

function getCtxOrganizationId(ctx: any) {
  const organizationId = Number(ctx?.user?.organizationId || 0);
  if (!Number.isFinite(organizationId) || organizationId <= 0) {
    throwAppError(
  ERROR_CODES.ORGANIZATION_REQUIRED,
  "organizationId is required",
  400
);
  }
  return organizationId;
}

async function getPrivateCertificateOrganizationId(
  ctx: Parameters<typeof getCtxOrganizationId>[0],
) {
  const organizationId = getCtxOrganizationId(ctx);
  const features = await getOrganizationFeatureFlags(organizationId);

  if (features.allowPrivateCertificate !== true) {
    throwAppError(
      ERROR_CODES.PERMISSION_DENIED,
      "현재 회사는 민간자격증 기능을 사용할 수 없습니다.",
      403,
    );
  }

  return organizationId;
}

export const privateCertificateMasterRouter = router({
  list: protectedProcedure
    .input(
      z
        .object({
          activeOnly: z.boolean().optional(),
        })
        .optional()
    )
    .query(async ({ ctx, input }) => {
      const organizationId = await getPrivateCertificateOrganizationId(ctx);

      return db.listPrivateCertificateMasters({
        organizationId,
        activeOnly: input?.activeOnly ?? false,
      });
    }),

  create: hostProcedure
    .input(
      z.object({
        name: z.string().min(1),
        sortOrder: z.number().optional(),
        isActive: z.boolean().optional(),

        defaultFeeAmount: z.string().optional(),
        defaultCompanyShareAmount: z.string().optional(),
        defaultFreelancerAmount: z.string().optional(),
        isSettlementEnabled: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = await getPrivateCertificateOrganizationId(ctx);

      const id = await db.createPrivateCertificateMaster({
        organizationId,
        name: input.name.trim(),
        sortOrder: input.sortOrder ?? 0,
        isActive: input.isActive ?? true,

        defaultFeeAmount: input.defaultFeeAmount ?? "0",
        defaultCompanyShareAmount: input.defaultCompanyShareAmount ?? "0",
        defaultFreelancerAmount: input.defaultFreelancerAmount ?? "0",
        isSettlementEnabled: input.isSettlementEnabled ?? true,

        createdBy: Number(ctx.user.id),
        updatedBy: Number(ctx.user.id),
      } as any);

      return { success: true, id };
    }),

  update: hostProcedure
    .input(
      z.object({
        id: z.number(),

        name: z.string().optional(),
        sortOrder: z.number().optional(),
        isActive: z.boolean().optional(),

        defaultFeeAmount: z.string().optional(),
        defaultCompanyShareAmount: z.string().optional(),
        defaultFreelancerAmount: z.string().optional(),
        isSettlementEnabled: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = await getPrivateCertificateOrganizationId(ctx);
      const data: any = {};

      if (input.name !== undefined) data.name = input.name.trim();
      if (input.sortOrder !== undefined) data.sortOrder = input.sortOrder;
      if (input.isActive !== undefined) data.isActive = input.isActive;

      if (input.defaultFeeAmount !== undefined) {
        data.defaultFeeAmount = input.defaultFeeAmount;
      }

      if (input.defaultCompanyShareAmount !== undefined) {
        data.defaultCompanyShareAmount = input.defaultCompanyShareAmount;
      }

      if (input.defaultFreelancerAmount !== undefined) {
        data.defaultFreelancerAmount = input.defaultFreelancerAmount;
      }

      if (input.isSettlementEnabled !== undefined) {
        data.isSettlementEnabled = input.isSettlementEnabled;
      }

      data.updatedBy = Number(ctx.user.id);

      await db.updatePrivateCertificateMaster(input.id, data, {
        organizationId,
      });

      return { success: true };
    }),

  delete: hostProcedure
    .input(
      z.object({
        id: z.number(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = await getPrivateCertificateOrganizationId(ctx);

      await db.deletePrivateCertificateMaster(input.id, {
        organizationId,
      });

      return { success: true };
    }),
});