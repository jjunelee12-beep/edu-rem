import "dotenv/config";
import express from "express";
import cors from "cors";
import cookie from "cookie";
import crypto from "crypto";
import { createServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import path from "path";
import multer from "multer";
import { S3Client, PutObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { registerOAuthRoutes } from "./oauth";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { authRouter } from "./routes/auth";
import noticeUploadRouter from "../routes/notice-upload";
import workCommunityUploadRouter from "../routes/work-community-upload";
import holidayRouter from "../routes/holiday.router";
import { registerSaasInquiryRoutes } from "../routes/saas-inquiry";
import {
  createChatAttachment,
  createChatMessage,
  getDirectChatRoomBetweenUsers,
  addChatRoomMember,
  createChatRoom,
  markChatRoomRead,
  listChatRoomMembers,
  getChatRoomById,
  getUserById,
  setChatRoomMuted,
  leaveChatRoom,
  createScheduleNotifications,
  createNotification,
  createAuditLog,
  updateChatRoomTitle,
  updateChatRoomType,
  getStudent,

  getKakaoAiSettings,
  getKakaoAiCallbackRecovery,
  claimKakaoAiCallbackDelivery,
  releaseKakaoAiCallbackSendingForRetry,
  markKakaoAiCallbackDelivery,

  getKakaoAiStaffAuthSessionByToken,
  authenticateKakaoAiStaffAuthSession,

    getStaffPublicProfileByToken,
getStaffPublicProfileOrganizationIdByToken,
getBrandingSettings,

getStudentPortalSessionByToken,
touchStudentPortalSession,
getCommunitySettings,
getCommunityProfile,
} from "../db";
import {
  orchestrateKakaoAiIncomingMessage,
} from "../ai/kakao-ai-conversation-orchestrator";

import {
  routeKakaoAiPreMessage,
} from "../ai/kakao-ai-pre-router";

import {
  respondKakaoAiImmediate,
} from "../ai/kakao-ai-immediate-responder";

import {
  buildKakaoAiAnalysisWaitingResponse,
} from "../ai/kakao-ai-analysis-waiting";

import {
  renderKakaoAiResponse,
  type KakaoAiRenderedResponse,
} from "../ai/kakao-ai-response-renderer";

import {
  beginKakaoAiImmediateHistory,
  finishKakaoAiImmediateHistory,
  getKakaoAiPreRouteConversationContext,
} from "../ai/kakao-ai-immediate-history";

import { 
  getOrganizationById,
getOrganizationLimitStatus,
processTrialEndedOrganizations,
deactivateExpiredOverdueOrganizations,
 } from "../saasdb";
import { setLiveNotificationIO } from "./live-notifications";
import { setSocketServer } from "./socket-status";
import { startAutoBackupScheduler } from "./auto-backup-scheduler";
import { startWelfareNewsScheduler } from "../social-welfare-news";
import { startContentStudio } from "../contentStudio.service";
import {
  readUserIdFromCookie,
} from "./auth/session";

const KAKAO_AI_BUILD_VERSION =
  "20260813-0825-callback-debug-v1";

function getKakaoAiPublicOrigin(
  req:
    express.Request
): string {
  const configuredOrigin =
    String(
      process.env.FRONTEND_URL ||
      ""
    )
      .trim()
      .replace(
        /\/+$/,
        ""
      );

  if (
    configuredOrigin
  ) {
    return configuredOrigin;
  }

  const forwardedProto =
    String(
      req.headers[
        "x-forwarded-proto"
      ] ||
      ""
    )
      .split(
        ","
      )[0]
      .trim();

  const protocol =
    forwardedProto ||
    req.protocol ||
    "https";

  const host =
    String(
      req.get(
        "host"
      ) ||
      ""
    ).trim();

  if (
    !host
  ) {
    return "https://edu-crm.kr";
  }

  return `${protocol}://${host}`;
}

type KakaoAiWebhookAttachment = {
  url: string;
  source: "kakao_utterance";
  originalUtterance: string;
};

function parseKakaoAiWebhookAttachment(
  utterance: string
): {
  messageType:
    | "text"
    | "image"
    | "document";

  message: string;

  hasImage: boolean;

  hasDocument: boolean;

  attachmentData:
    KakaoAiWebhookAttachment |
    undefined;
} {
  const normalized =
    String(
      utterance ||
      ""
    ).trim();

  if (!normalized) {
    return {
      messageType:
        "text",

      message:
        "",

      hasImage:
        false,

      hasDocument:
        false,

      attachmentData:
        undefined,
    };
  }

  /**
   * 카카오 이미지 메시지는 현재 확인된 Payload에서
   * userRequest.utterance 자체가 URL로 전달된다.
   *
   * 일반 텍스트 안에 URL이 포함된 경우까지
   * 이미지로 오인하지 않기 위해
   * "전체 문자열 자체가 URL"인 경우만 검사한다.
   */
  let parsedUrl:
    URL |
    null =
    null;

  try {
    parsedUrl =
      new URL(
        normalized
      );
  } catch {
    parsedUrl =
      null;
  }

  if (
    !parsedUrl ||
    (
      parsedUrl.protocol !==
        "https:" &&
      parsedUrl.protocol !==
        "http:"
    )
  ) {
    return {
      messageType:
        "text",

      message:
        normalized,

      hasImage:
        false,

      hasDocument:
        false,

      attachmentData:
        undefined,
    };
  }

  const hostname =
    parsedUrl.hostname
      .toLowerCase();

  const pathname =
    parsedUrl.pathname
      .toLowerCase();

  const imageExtension =
    /\.(jpg|jpeg|png|gif|webp|bmp|heic|heif)$/i.test(
      pathname
    );

  const documentExtension =
    /\.(pdf|doc|docx|xls|xlsx|hwp)$/i.test(
      pathname
    );

  /**
   * 카카오 CDN은 이미지 URL에
   * 확장자가 항상 노출된다고 가정하지 않는다.
   */
  const isKakaoCdn =
    hostname.includes(
      "kakao"
    ) ||
    hostname.includes(
      "kakaocdn"
    );

  if (
    documentExtension
  ) {
    return {
      messageType:
        "document",

      /**
       * Intent 모델에 긴 signed URL 자체를
       * 사용자 문장으로 넣지 않는다.
       */
      message:
        "문서를 첨부했습니다.",

      hasImage:
        false,

      hasDocument:
        true,

      attachmentData: {
        url:
          normalized,

        source:
          "kakao_utterance",

        originalUtterance:
          normalized,
      },
    };
  }

  if (
    imageExtension ||
    isKakaoCdn
  ) {
    return {
      messageType:
        "image",

      message:
        "이미지를 첨부했습니다.",

      hasImage:
        true,

      hasDocument:
        false,

      attachmentData: {
        url:
          normalized,

        source:
          "kakao_utterance",

        originalUtterance:
          normalized,
      },
    };
  }

  /**
   * 일반 홈페이지 URL은
   * 기존 텍스트 메시지로 유지.
   */
  return {
    messageType:
      "text",

    message:
      normalized,

    hasImage:
      false,

    hasDocument:
      false,

    attachmentData:
      undefined,
  };
}

console.log(
  "[KAKAO AI BUILD]",
  KAKAO_AI_BUILD_VERSION
);

type LiveAppNotificationPayload = {
  id: number;
  userId: number;
  organizationId?: number | null;
  type?: string | null;
  title?: string | null;
  level?: "normal" | "important" | "urgent" | "success" | "danger" | null;
  message: string;
  imageUrl?: string | null;
  relatedId?: number | null;
  isRead?: boolean;
  createdAt?: string | Date | null;
};

function emitLiveNotification(
  io: SocketIOServer,
  payload: LiveAppNotificationPayload
) {
  const userId = Number(payload.userId);
  const organizationId = Number(payload.organizationId || 0);
if (!userId || !organizationId) return;

  io.to(`org:${organizationId}:user:${userId}`).emit("notification:new", {
    id: Number(payload.id),
    userId,
    type: payload.type ?? "system",
    title: payload.title ?? null,
    level: payload.level ?? "normal",
    message: payload.message,
    imageUrl: payload.imageUrl ?? null,
    relatedId: payload.relatedId ?? null,
    isRead: payload.isRead ?? false,
    createdAt: payload.createdAt
      ? new Date(payload.createdAt).toISOString()
      : new Date().toISOString(),
  });
}

console.log("R2_ACCOUNT_ID:", !!process.env.R2_ACCOUNT_ID);
console.log("R2_ACCESS_KEY_ID:", !!process.env.R2_ACCESS_KEY_ID);
console.log("R2_SECRET_ACCESS_KEY:", !!process.env.R2_SECRET_ACCESS_KEY);
console.log("R2_BUCKET_NAME:", !!process.env.R2_BUCKET_NAME);
console.log("R2_PUBLIC_BASE_URL:", !!process.env.R2_PUBLIC_BASE_URL);

const SESSION_COOKIE = "educrm_session";

function sign(value: string, secret: string) {
  return crypto.createHmac("sha256", secret).update(value).digest("hex");
}

function readUserIdFromSocketToken(
  rawValue: string,
  secret: string
): number | null {
  try {
    const parts = String(rawValue || "").split(".");
    if (parts.length !== 3) return null;

    const [userIdStr, timestampStr, sig] = parts;
    const payload = `${userIdStr}.${timestampStr}`;
    const expected = sign(payload, secret);

    if (sig !== expected) return null;

    const userId = Number(userIdStr);
    const issuedAt = Number(timestampStr);

    if (!Number.isFinite(userId) || userId <= 0) return null;
    if (!Number.isFinite(issuedAt)) return null;

    // 12시간 유효
    if (Date.now() - issuedAt > 1000 * 60 * 60 * 12) return null;

    return userId;
  } catch {
    return null;
  }
}

function readUserIdFromSessionCookieValue(
  rawValue: string,
  secret: string
): number | null {
  try {
    const parts = rawValue.split(".");
    if (parts.length !== 3) return null;

    const [userIdStr, timestampStr, sig] = parts;
    const payload = `${userIdStr}.${timestampStr}`;
    const expected = sign(payload, secret);

    if (sig !== expected) return null;

    const userId = Number(userIdStr);
    if (!Number.isFinite(userId) || userId <= 0) return null;

    return userId;
  } catch {
    return null;
  }
}

function decodeKoreanFilename(name: string) {
  try {
    return Buffer.from(name, "latin1").toString("utf8");
  } catch {
    return name;
  }
}

function sanitizeFilename(name: string) {
  return name
    .normalize("NFC")
    .replace(/\s+/g, "_")
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "");
}

let saasBillingGuardStarted = false;

function startSaasBillingGuardScheduler() {
  if (saasBillingGuardStarted) return;
  saasBillingGuardStarted = true;

  const run = async () => {
  try {
    const trialResult = await processTrialEndedOrganizations();
    const overdueResult = await deactivateExpiredOverdueOrganizations();

    if (Number(trialResult?.count || 0) > 0) {
      console.log("[SAAS BILLING GUARD] processed ended trials:", trialResult.count);
    }

    if (Number(overdueResult?.count || 0) > 0) {
      console.log("[SAAS BILLING GUARD] paused organizations:", overdueResult.count);
    }
  } catch (error: any) {
    console.error(
      "[SAAS BILLING GUARD] failed:",
      error?.message || error
    );
  }
};

  run();

  setInterval(run, 60 * 60 * 1000);

  console.log("[SAAS BILLING GUARD] scheduler started");
}

async function startServer() {
  const app = express();

    const exactAllowedOrigins = [
    "http://localhost:3000",
    "http://localhost:5173",
    "https://edu-crm-five.vercel.app",
    "https://edu-crm-home.vercel.app",
    "https://edu-crm.kr",
    "https://www.edu-crm.kr",
    "https://welfareon.kr",
    "https://www.welfareon.kr",
    process.env.FRONTEND_URL,
  ].filter(Boolean) as string[];

  const isAllowedOrigin = (origin: string) => {
    if (exactAllowedOrigins.includes(origin)) return true;

    if (
      /^https:\/\/edu-[a-z0-9-]+-jjunelee12-4678s-projects\.vercel\.app$/i.test(
        origin
      )
    ) {
      return true;
    }

    return false;
  };

  const corsOptions: cors.CorsOptions = {
    origin(origin, callback) {
      if (!origin) return callback(null, true);

      if (isAllowedOrigin(origin)) {
        return callback(null, true);
      }

      console.error("[CORS BLOCKED]", origin);
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With",
      "Accept",
      "Origin",
    ],
    optionsSuccessStatus: 204,
  };

  const server = createServer(app);

  const io = new SocketIOServer(server, {
    cors: {
      origin(origin, callback) {
        if (!origin) return callback(null, true);

        if (isAllowedOrigin(origin)) {
          return callback(null, true);
        }

        console.error("[SOCKET CORS BLOCKED]", origin);
        return callback(new Error(`Socket CORS blocked for origin: ${origin}`));
      },
      credentials: true,
      methods: ["GET", "POST"],
    },
  });

setLiveNotificationIO(io);
setSocketServer(io);
startAutoBackupScheduler();
startSaasBillingGuardScheduler();

  const onlineUserSocketCounts = new Map<string, number>();

const getOnlineKey = (organizationId: number, userId: number) =>
  `${organizationId}:${userId}`;

  const getOnlineUserIds = (organizationId: number) => {
  const prefix = `${organizationId}:`;

  return Array.from(onlineUserSocketCounts.entries())
    .filter(([key, count]) => key.startsWith(prefix) && count > 0)
    .map(([key]) => Number(key.split(":")[1]))
    .filter((id) => Number.isFinite(id) && id > 0);
};

const increaseOnlineUser = (organizationId: number, userId: number) => {
  const key = getOnlineKey(organizationId, userId);
  const prev = onlineUserSocketCounts.get(key) ?? 0;
  onlineUserSocketCounts.set(key, prev + 1);
};

const decreaseOnlineUser = (organizationId: number, userId: number) => {
  const key = getOnlineKey(organizationId, userId);
  const prev = onlineUserSocketCounts.get(key) ?? 0;
  const next = Math.max(prev - 1, 0);

  if (next <= 0) {
    onlineUserSocketCounts.delete(key);
  } else {
    onlineUserSocketCounts.set(key, next);
  }
};

  io.use((socket, next) => {
  try {
    const origin = socket.handshake.headers.origin;
    const secret = process.env.SESSION_SECRET;
    const socketToken = socket.handshake.auth?.socketToken;

    console.log("[SOCKET AUTH]", {
      origin,
      hasSocketToken: !!socketToken,
      hasCookieHeader: !!socket.handshake.headers.cookie,
    });

    if (!secret) {
      return next(new Error("SESSION_SECRET is missing"));
    }

    // 1) 소켓 토큰 인증 우선
    if (socketToken) {
      const userId = readUserIdFromSocketToken(String(socketToken), secret);

      console.log("[SOCKET AUTH TOKEN]", { userId });

      if (!userId) {
        return next(new Error("UNAUTHORIZED"));
      }

      socket.data.userId = userId;
      return next();
    }

    // 2) fallback: 기존 쿠키 인증
    const cookieHeader = socket.handshake.headers.cookie;
    if (!cookieHeader) {
      return next(new Error("UNAUTHORIZED"));
    }

    const parsed = cookie.parse(cookieHeader);
    const rawSession = parsed[SESSION_COOKIE];

    console.log("[SOCKET AUTH PARSED]", {
      hasSessionCookie: !!rawSession,
    });

    if (!rawSession) {
      return next(new Error("UNAUTHORIZED"));
    }

    const userId = readUserIdFromSessionCookieValue(rawSession, secret);

    console.log("[SOCKET AUTH USER]", { userId });

    if (!userId) {
      return next(new Error("UNAUTHORIZED"));
    }

    socket.data.userId = userId;
    return next();
  } catch (error) {
    console.error("[SOCKET AUTH ERROR]", error);
    return next(new Error("UNAUTHORIZED"));
  }
});



  io.on("connection", async (socket) => {
  const userId = Number(socket.data.userId);
  const socketUser = await getUserById(userId);

  if (!socketUser) {
    socket.disconnect(true);
    return;
  }

  const organizationId = Number((socketUser as any)?.organizationId || 0);

if ((socketUser as any)?.role !== "superhost" && !organizationId) {
  socket.disconnect(true);
  return;
}

if ((socketUser as any)?.role !== "superhost") {
    const organization = await getOrganizationById(organizationId);

    if (!organization || organization.status !== "active") {
      console.warn("[SOCKET BLOCKED ORG]", {
        userId,
        organizationId,
        status: organization?.status,
      });

      socket.disconnect(true);
      return;
    }
  }

  socket.data.organizationId = organizationId;

  const orgRoom = `org:${organizationId}`;
  const userRoom = `org:${organizationId}:user:${userId}`;

  console.log("[SOCKET CONNECT]", {
    socketId: socket.id,
    userId,
    organizationId,
  });

  socket.join(orgRoom);
  socket.join(userRoom);

  increaseOnlineUser(organizationId, userId);

  socket.emit("online:users", {
    userIds: getOnlineUserIds(organizationId),
  });

  socket.to(orgRoom).emit("user:online", {
    userId,
  });

    socket.on("room:join", async (payload: { roomId: number }) => {
      try {
        const roomId = Number(payload?.roomId);
        if (!roomId) return;

        const members = await listChatRoomMembers(roomId, userId, {
  organizationId,
} as any);

const actorIsMember = members.some(
  (m: any) => Number(m.userId) === Number(userId)
);

if (!actorIsMember) {
  socket.emit("room:join:error", {
    roomId,
    message: "해당 회사/채팅방 접근 권한이 없습니다.",
  });
  return;
}

socket.join(`org:${organizationId}:room:${roomId}`);
socket.emit("room:joined", { roomId });
      } catch (error) {
        console.error("[SOCKET room:join ERROR]", error);
      }
    });

    socket.on("room:leave", async (payload: { roomId: number }) => {
      try {
        const roomId = Number(payload?.roomId);
        if (!roomId) return;

const members = await listChatRoomMembers(roomId, userId, {
  organizationId,
} as any);

const actorIsMember = members.some(
  (m: any) => Number(m.userId) === Number(userId)
);

if (!actorIsMember) return;

        socket.leave(`org:${organizationId}:room:${roomId}`);
        socket.emit("room:left", { roomId });
      } catch (error) {
        console.error("[SOCKET room:leave ERROR]", error);
      }
    });

    socket.on(
      "message:send",
      async (
        payload: {
          roomId: number;
          messageType?: "text" | "image" | "file" | "system";
          content?: string;
          fileUrl?: string | null;
          fileName?: string | null;
          fileType?: string | null;
          fileSize?: number | null;
        },
        callback?: (data: any) => void
      ) => {
        try {
          const roomId = Number(payload?.roomId);
          const messageType = payload?.messageType ?? "text";
          const content = (payload?.content ?? "").trim();

          if (!roomId) {
            const response = {
              success: false,
              message: "roomId가 필요합니다.",
            };
            if (callback) callback(response);
            socket.emit("message:error", response);
            return;
          }

          if (messageType === "text" && !content) {
            const response = {
              success: false,
              message: "메시지 내용을 입력해주세요.",
            };
            if (callback) callback(response);
            socket.emit("message:error", response);
            return;
          }

const members = await listChatRoomMembers(roomId, userId, {
  organizationId,
} as any);

const actorIsMember = members.some(
  (m: any) => Number(m.userId) === Number(userId)
);

if (!actorIsMember) {
  const response = {
    success: false,
    message: "해당 회사/채팅방에 메시지를 보낼 권한이 없습니다.",
  };

  if (callback) callback(response);
  socket.emit("message:error", response);
  return;
}

          const messageId = await createChatMessage({
  organizationId,
  roomId,
  senderId: userId,
  messageType,
  content: content || null,
} as any);

          if (!messageId) {
            const response = {
              success: false,
              message: "메시지 저장에 실패했습니다.",
            };
            if (callback) callback(response);
            socket.emit("message:error", response);
            return;
          }

          let attachmentId: number | null = null;

          if (payload?.fileUrl && payload?.fileName) {
            attachmentId = await createChatAttachment({
  organizationId,
  messageId: Number(messageId),
              fileName: payload.fileName,
              fileUrl: payload.fileUrl,
              fileType: payload.fileType ?? null,
              fileSize: payload.fileSize ?? null,
            });
          }

          const sender = await getUserById(userId, { organizationId });
	const senderAny = sender as any;

          const emittedMessage = {
            id: Number(messageId),
            roomId,
            senderId: userId,
           senderName: senderAny?.name ?? "",
senderUsername: senderAny?.username ?? "",
senderProfileImageUrl: senderAny?.profileImageUrl ?? null,
senderAvatarUrl: senderAny?.avatarUrl ?? null,
senderPositionName: senderAny?.positionName ?? null,
            messageType,
            content: content || "",
            isDeleted: false,
            createdAt: new Date().toISOString(),
            updatedAt: null,
            attachmentId: attachmentId ? Number(attachmentId) : null,
            fileUrl: payload?.fileUrl ?? null,
            fileName: payload?.fileName ?? null,
            fileType: payload?.fileType ?? null,
            fileSize: payload?.fileSize ?? null,
          };

// 방 안에서 보고 있는 사용자용 보조 이벤트
io.to(`org:${organizationId}:room:${roomId}`).emit("typing:stop", {
  roomId,
  userId,
});

for (const member of members) {
  const memberUserId = Number(member.userId);

  // sender 본인에게는 message:new를 보내지 않음
  if (memberUserId !== userId) {
  io.to(`org:${organizationId}:user:${memberUserId}`).emit(
    "message:new",
    emittedMessage
  );
}

io.to(`org:${organizationId}:user:${memberUserId}`).emit("room:list:update", {
    roomId,
    lastMessage: emittedMessage,
  });

  if (memberUserId === userId) continue;

  await createNotification({
  organizationId,
  userId: memberUserId,
    type: "messenger",
    message:
      messageType === "text"
        ? `[메신저] ${sender?.name ?? "사용자"}님의 새 메시지`
        : `[메신저] ${sender?.name ?? "사용자"}님이 파일을 보냈습니다.`,
    relatedId: roomId,
    isRead: false,
  } as any);
}
          if (callback) {
            callback({
              success: true,
              roomId,
              messageId: Number(messageId),
              attachmentId,
            });
          }
        } catch (error: any) {
          console.error("[SOCKET message:send ERROR]", error);

          const response = {
            success: false,
            message: error?.message || "메시지 전송 중 오류가 발생했습니다.",
          };

          if (callback) callback(response);
          socket.emit("message:error", response);
        }
      }
    );

    socket.on(
      "read:update",
      async (
        payload: { roomId: number; lastReadMessageId: number },
        callback?: (data: any) => void
      ) => {
        try {
          const roomId = Number(payload?.roomId);
          const lastReadMessageId = Number(payload?.lastReadMessageId);

          if (!roomId || !lastReadMessageId) {
            const response = {
              success: false,
              message: "roomId와 lastReadMessageId가 필요합니다.",
            };
            if (callback) callback(response);
            return;
          }

const members = await listChatRoomMembers(roomId, userId, {
  organizationId,
} as any);

const actorIsMember = members.some(
  (m: any) => Number(m.userId) === Number(userId)
);

if (!actorIsMember) {
  const response = {
    success: false,
    message: "해당 회사/채팅방 읽음 처리 권한이 없습니다.",
  };
  if (callback) callback(response);
  return;
}

          await markChatRoomRead({
  organizationId,
  roomId,
  userId,
  lastReadMessageId,
} as any);

io.to(`org:${organizationId}:room:${roomId}`).emit("read:update", {
            roomId,
            userId,
            lastReadMessageId,
          });

          io.to(`org:${organizationId}:user:${userId}`).emit("room:list:update", {
            roomId,
            unreadCount: 0,
          });

          if (callback) {
            callback({
              success: true,
              roomId,
              lastReadMessageId,
            });
          }
        } catch (error: any) {
          console.error("[SOCKET read:update ERROR]", error);

          if (callback) {
            callback({
              success: false,
              message: error?.message || "읽음 처리 중 오류가 발생했습니다.",
            });
          }
        }
      }
    );

    socket.on(
      "typing:start",
      async (payload: { roomId: number }) => {
        try {
          const roomId = Number(payload?.roomId);
          if (!roomId) return;

const members = await listChatRoomMembers(roomId, userId, {
  organizationId,
} as any);

const actorIsMember = members.some(
  (m: any) => Number(m.userId) === Number(userId)
);

if (!actorIsMember) return;

          socket.to(`org:${organizationId}:room:${roomId}`).emit("typing:start", {
            roomId,
            userId,
          });
        } catch (error) {
          console.error("[SOCKET typing:start ERROR]", error);
        }
      }
    );

    socket.on(
      "typing:stop",
      async (payload: { roomId: number }) => {
        try {
          const roomId = Number(payload?.roomId);
          if (!roomId) return;

const members = await listChatRoomMembers(roomId, userId, {
  organizationId,
} as any);

const actorIsMember = members.some(
  (m: any) => Number(m.userId) === Number(userId)
);

if (!actorIsMember) return;

          socket.to(`org:${organizationId}:room:${roomId}`).emit("typing:stop", {
            roomId,
            userId,
          });
        } catch (error) {
          console.error("[SOCKET typing:stop ERROR]", error);
        }
      }
    );

    socket.on(
      "room:mute",
      async (
        payload: { roomId: number; isMuted: boolean },
        callback?: (data: any) => void
      ) => {
        try {
          const roomId = Number(payload?.roomId);
          const isMuted = !!payload?.isMuted;

          if (!roomId) {
            const response = {
              success: false,
              message: "roomId가 필요합니다.",
            };
            if (callback) callback(response);
            return;
          }

const members = await listChatRoomMembers(roomId, userId, {
  organizationId,
} as any);

const actorIsMember = members.some(
  (m: any) => Number(m.userId) === Number(userId)
);

if (!actorIsMember) {
  const response = {
    success: false,
    message: "해당 회사/채팅방 알림 설정 권한이 없습니다.",
  };
  if (callback) callback(response);
  return;
}

          await setChatRoomMuted({
  organizationId,
  roomId,
  userId,
  isMuted,
} as any);

          socket.emit("room:muted", {
            roomId,
            isMuted,
          });

          socket.emit("room:list:update", {
            roomId,
          });

          if (callback) {
            callback({
              success: true,
              roomId,
              isMuted,
            });
          }
        } catch (error: any) {
          console.error("[SOCKET room:mute ERROR]", error);
          if (callback) {
            callback({
              success: false,
              message: error?.message || "알림 설정 변경 중 오류가 발생했습니다.",
            });
          }
        }
      }
    );

    socket.on(
      "room:leave:confirm",
      async (
        payload: { roomId: number },
        callback?: (data: any) => void
      ) => {
        try {
          const roomId = Number(payload?.roomId);

          if (!roomId) {
            const response = {
              success: false,
              message: "roomId가 필요합니다.",
            };
            if (callback) callback(response);
            return;
          }

const membersBeforeLeave = await listChatRoomMembers(roomId, userId, {
  organizationId,
} as any);

const actorIsMember = membersBeforeLeave.some(
  (m: any) => Number(m.userId) === Number(userId)
);

if (!actorIsMember) {
  const response = {
    success: false,
    message: "해당 회사/채팅방 나가기 권한이 없습니다.",
  };

  if (callback) callback(response);
  return;
}

          const actor = await getUserById(userId, { organizationId });
const actorName = actor?.name || actor?.username || "사용자";

const systemText = `${actorName}님이 채팅방을 나갔습니다.`;

const systemMessageId = await createChatMessage({
  organizationId,
  roomId,
  senderId: userId,
  messageType: "system",
  content: systemText,
});

const emittedSystemMessage = {
  id: Number(systemMessageId),
  roomId,
  senderId: userId,
  senderName: "system",
  senderUsername: "system",
  messageType: "system",
  content: systemText,
  isDeleted: false,
  createdAt: new Date().toISOString(),
  updatedAt: null,
  attachmentId: null,
  fileUrl: null,
  fileName: null,
  fileType: null,
  fileSize: null,
};

// 참여자 개인 room에도 시스템 메시지 전송
for (const member of membersBeforeLeave) {
  const memberUserId = Number(member.userId);

  io.to(`org:${organizationId}:user:${memberUserId}`).emit(
  "message:new",
  emittedSystemMessage
);
io.to(`org:${organizationId}:user:${memberUserId}`).emit("room:list:update", {
    roomId,
    lastMessage: emittedSystemMessage,
  });
}

await leaveChatRoom({
  organizationId,
  roomId,
  userId,
} as any);

socket.leave(`org:${organizationId}:room:${roomId}`);
socket.emit("room:list:update", { roomId });

if (callback) {
  callback({
    success: true,
    roomId,
  });
}
        } catch (error: any) {
          console.error("[SOCKET room:leave:confirm ERROR]", error);
          if (callback) {
            callback({
              success: false,
              message: error?.message || "방 나가기 처리 중 오류가 발생했습니다.",
            });
          }
        }
      }
    );

    socket.on(
      "direct:create",
      async (
        payload: { targetUserId: number },
        callback?: (data: any) => void
      ) => {
        try {
          const targetUserId = Number(payload?.targetUserId);

          if (!targetUserId || targetUserId === userId) {
            const response = {
              success: false,
              message: "잘못된 사용자입니다.",
            };
            if (callback) callback(response);
            return;
          }

const targetUser = await getUserById(targetUserId, { organizationId });

if (
  !targetUser ||
  Number((targetUser as any).organizationId || 0) !== Number(organizationId)
) {
  const response = {
    success: false,
    message: "다른 회사 사용자는 채팅할 수 없습니다.",
  };
  if (callback) callback(response);
  return;
}

          const existingRoom = await getDirectChatRoomBetweenUsers(
  userId,
  targetUserId,
  { organizationId } as any
);

          if (existingRoom?.id) {
            const response = {
              success: true,
              roomId: Number(existingRoom.id),
              existing: true,
            };

            if (callback) callback(response);

            io.to(`org:${organizationId}:user:${userId}`).emit("room:list:update", {
  roomId: Number(existingRoom.id),
});
io.to(`org:${organizationId}:user:${targetUserId}`).emit("room:list:update", {
  roomId: Number(existingRoom.id),
});
            return;
          }

          const roomId = await createChatRoom({
  organizationId,
  roomType: "direct",
            title: null,
            createdBy: userId,
          });

          await addChatRoomMember({
  organizationId,
  roomId: Number(roomId),
  userId,
} as any);

          await addChatRoomMember({
  organizationId,
  roomId: Number(roomId),
  userId: targetUserId,
} as any);

          const createdRoom = await getChatRoomById(Number(roomId), {
  organizationId,
} as any);

          const response = {
            success: true,
            roomId: Number(createdRoom?.id ?? roomId),
            existing: false,
          };

          if (callback) callback(response);

         io.to(`org:${organizationId}:user:${userId}`).emit("room:list:update", {
  roomId: Number(roomId),
});
io.to(`org:${organizationId}:user:${targetUserId}`).emit("room:list:update", {
  roomId: Number(roomId),
});
        } catch (error: any) {
          console.error("[SOCKET direct:create ERROR]", error);

          const response = {
            success: false,
            message: error?.message || "1:1 채팅방 생성 중 오류가 발생했습니다.",
          };

          if (callback) callback(response);
        }
      }
    );

socket.on(
  "room:members:add",
  async (
    payload: { roomId: number; userIds: number[] },
    callback?: (data: any) => void
  ) => {
    try {
      const roomId = Number(payload?.roomId);
      const userIds = (payload?.userIds || []).map(Number);

      if (!roomId || userIds.length === 0) {
        return callback?.({
          success: false,
          message: "roomId / userIds 필요",
        });
      }

      // 현재 방 멤버 확인
      const members = await listChatRoomMembers(roomId, userId, {
  organizationId,
} as any);
      const existingIds = members.map((m) => Number(m.userId));

const actorIsMember = members.some(
  (m) => Number(m.userId) === Number(userId)
);

if (!actorIsMember) {
  return callback?.({
    success: false,
    message: "해당 채팅방의 참여자만 초대할 수 있습니다.",
  });
}

const filteredUserIds = userIds.filter(
  (id) => Number(id) !== Number(userId)
);

if (filteredUserIds.length === 0) {
  return callback?.({
    success: false,
    message: "추가할 참여자를 선택해주세요.",
  });
}

      const newUserIds = filteredUserIds.filter(
  (id) => !existingIds.includes(id)
);

for (const uid of newUserIds) {
  const target = await getUserById(uid, { organizationId });
  if (
    !target ||
    Number((target as any).organizationId || 0) !== Number(organizationId)
  ) {
    return callback?.({
      success: false,
      message: "다른 회사 사용자는 초대할 수 없습니다.",
    });
  }
}

if (newUserIds.length === 0) {
  return callback?.({
    success: false,
    message: "이미 참여 중인 사용자입니다.",
  });
}

const room = await getChatRoomById(roomId, {
  organizationId,
} as any);

if (room?.roomType === "direct" && newUserIds.length > 0) {
  await updateChatRoomType({
  organizationId,
  roomId,
    roomType: "group",
  });

  if (!room.title || !String(room.title).trim()) {
    await updateChatRoomTitle({
  organizationId,
  roomId,
      title: "새 그룹채팅",
    });
  }

  const convertSystemText = "그룹채팅으로 전환되었습니다.";

  const convertMessageId = await createChatMessage({
  organizationId,
  roomId,
  senderId: userId,
  messageType: "system",
  content: convertSystemText,
} as any);

  const convertSystemMessage = {
    id: Number(convertMessageId),
    roomId,
    senderId: userId,
    senderName: "system",
    senderUsername: "system",
    messageType: "system",
    content: convertSystemText,
    isDeleted: false,
    createdAt: new Date().toISOString(),
    updatedAt: null,
    attachmentId: null,
    fileUrl: null,
    fileName: null,
    fileType: null,
    fileSize: null,
  };

  for (const member of members) {
    const memberUserId = Number(member.userId);

    io.to(`org:${organizationId}:user:${memberUserId}`).emit(
  "message:new",
  convertSystemMessage
);
io.to(`org:${organizationId}:user:${memberUserId}`).emit("room:list:update", {
      roomId,
      lastMessage: convertSystemMessage,
    });
  }
}

      for (const uid of newUserIds) {
  await addChatRoomMember({
  organizationId,
  roomId,
  userId: uid,
} as any);

  const addedUser = await getUserById(uid);
  const addedUserName = addedUser?.name || addedUser?.username || "사용자";
  const joinSystemText = `${addedUserName}님이 참여했습니다.`;

  const joinMessageId = await createChatMessage({
  organizationId,
  roomId,
  senderId: userId,
  messageType: "system",
  content: joinSystemText,
} as any);

  const joinSystemMessage = {
    id: Number(joinMessageId),
    roomId,
    senderId: userId,
    senderName: "system",
    senderUsername: "system",
    messageType: "system",
    content: joinSystemText,
    isDeleted: false,
    createdAt: new Date().toISOString(),
    updatedAt: null,
    attachmentId: null,
    fileUrl: null,
    fileName: null,
    fileType: null,
    fileSize: null,
  };

  const latestMembers = await listChatRoomMembers(roomId, userId, {
  organizationId,
} as any);

  for (const member of latestMembers) {
    const memberUserId = Number(member.userId);

    io.to(`org:${organizationId}:user:${memberUserId}`).emit(
  "message:new",
  joinSystemMessage
);
io.to(`org:${organizationId}:user:${memberUserId}`).emit("room:list:update", {
      roomId,
      lastMessage: joinSystemMessage,
    });
  }

  io.to(`org:${organizationId}:user:${uid}`).emit("room:list:update", { roomId });
}

      io.to(`org:${organizationId}:room:${roomId}`).emit("room:list:update", {
  roomId,
});

      callback?.({
        success: true,
        addedUserIds: newUserIds,
      });
    } catch (err: any) {
      console.error("[room:members:add ERROR]", err);
      callback?.({
        success: false,
        message: err?.message || "멤버 추가 실패",
      });
    }
  }
);

socket.on(
  "room:group:create-from-room",
  async (
    payload: { roomId: number; userIds: number[] },
    callback?: (data: any) => void
  ) => {
    try {
      const sourceRoomId = Number(payload?.roomId);
      const addUserIds = (payload?.userIds || [])
        .map(Number)
        .filter((id) => Number.isFinite(id) && id > 0);

      if (!sourceRoomId || addUserIds.length === 0) {
        return callback?.({
          success: false,
          message: "roomId / userIds 필요",
        });
      }

      const sourceMembers = await listChatRoomMembers(sourceRoomId, userId, {
  organizationId,
} as any);
      const sourceMemberIds = sourceMembers.map((m) => Number(m.userId));

      const actorIsMember = sourceMemberIds.includes(Number(userId));

      if (!actorIsMember) {
        return callback?.({
          success: false,
          message: "해당 채팅방의 참여자만 그룹채팅을 만들 수 있습니다.",
        });
      }

      const mergedUserIds = Array.from(
        new Set([
          ...sourceMemberIds,
          ...addUserIds,
          Number(userId),
        ])
      ).filter((id) => Number.isFinite(id) && id > 0);

for (const uid of mergedUserIds) {
  const target = await getUserById(uid, { organizationId });
  if (
    !target ||
    Number((target as any).organizationId || 0) !== Number(organizationId)
  ) {
    return callback?.({
      success: false,
      message: "다른 회사 사용자는 그룹채팅에 포함할 수 없습니다.",
    });
  }
}

      if (mergedUserIds.length < 3) {
        return callback?.({
          success: false,
          message: "그룹채팅은 3명 이상이어야 합니다.",
        });
      }

      const roomId = await createChatRoom({
  organizationId,
  roomType: "group",
        title: "새 그룹채팅",
        createdBy: userId,
      });

      for (const uid of mergedUserIds) {
        await addChatRoomMember({
  organizationId,
  roomId: Number(roomId),
  userId: Number(uid),
} as any);
      }

      const actor = await getUserById(userId, { organizationId });
      const actorName = actor?.name || actor?.username || "사용자";

      const systemText = `${actorName}님이 그룹채팅을 만들었습니다.`;

      const systemMessageId = await createChatMessage({
  organizationId,
  roomId: Number(roomId),
  senderId: userId,
  messageType: "system",
  content: systemText,
} as any);

      const systemMessage = {
        id: Number(systemMessageId),
        roomId: Number(roomId),
        senderId: userId,
        senderName: "system",
        senderUsername: "system",
        messageType: "system",
        content: systemText,
        isDeleted: false,
        createdAt: new Date().toISOString(),
        updatedAt: null,
        attachmentId: null,
        fileUrl: null,
        fileName: null,
        fileType: null,
        fileSize: null,
      };

      for (const uid of mergedUserIds) {
        io.to(`org:${organizationId}:user:${uid}`).emit("message:new", systemMessage);
io.to(`org:${organizationId}:user:${uid}`).emit("room:list:update", {
          roomId: Number(roomId),
          lastMessage: systemMessage,
        });
      }

      callback?.({
        success: true,
        roomId: Number(roomId),
        userIds: mergedUserIds,
      });
    } catch (err: any) {
      console.error("[room:group:create-from-room ERROR]", err);
      callback?.({
        success: false,
        message: err?.message || "그룹채팅 생성 실패",
      });
    }
  }
);

socket.on(
  "room:title:update",
  async (
    payload: { roomId: number; title: string },
    callback?: (data: any) => void
  ) => {
    try {
      const roomId = Number(payload?.roomId);
      const title = (payload?.title || "").trim();

      if (!roomId || !title) {
        return callback?.({
          success: false,
          message: "roomId / title 필요",
        });
      }

const members = await listChatRoomMembers(roomId, userId, {
  organizationId,
} as any);

const actorIsMember = members.some(
  (m: any) => Number(m.userId) === Number(userId)
);

if (!actorIsMember) {
  return callback?.({
    success: false,
    message: "해당 회사/채팅방 이름 변경 권한이 없습니다.",
  });
}

      // DB 업데이트 (직접 쿼리 or 함수 필요)
      await updateChatRoomTitle({
  organizationId,
  roomId,
  title,
} as any);

      const systemText = `채팅방 이름이 "${title}"(으)로 변경되었습니다.`;

      const messageId = await createChatMessage({
  organizationId,
  roomId,
        senderId: userId,
        messageType: "system",
        content: systemText,
      });

      const emittedMessage = {
        id: Number(messageId),
        roomId,
        senderId: userId,
        senderName: "system",
        senderUsername: "system",
        messageType: "system",
        content: systemText,
        createdAt: new Date().toISOString(),
      };


for (const m of members) {
  const memberUserId = Number(m.userId);

  io.to(`org:${organizationId}:user:${memberUserId}`).emit(
  "message:new",
  emittedMessage
);
io.to(`org:${organizationId}:user:${memberUserId}`).emit("room:list:update", {
    roomId,
    lastMessage: emittedMessage,
  });
}

      callback?.({
        success: true,
        roomId,
        title,
      });
    } catch (err: any) {
      console.error("[room:title:update ERROR]", err);
      callback?.({
        success: false,
        message: err?.message || "이름 변경 실패",
      });
    }
  }
);

// ================================
// 💰 결제 알림 (미결제 자동 알림)
// ================================
socket.on(
  "payment:reminder",
  async (payload, callback) => {
    try {
      const studentIds = (payload?.studentIds || []).map(Number);

      if (!studentIds.length) {
        return callback?.({
          success: false,
          message: "studentIds 필요",
        });
      }

      const notifiedAssigneeIds = new Set<number>();
      const assigneeCountMap = new Map<number, number>();

      for (const sid of studentIds) {
        const student = await getStudent(sid, {
  organizationId,
});
        if (!student?.assigneeId) continue;

        const assigneeId = Number(student.assigneeId);
        assigneeCountMap.set(
          assigneeId,
          (assigneeCountMap.get(assigneeId) || 0) + 1
        );
      }

      for (const sid of studentIds) {
        const student = await getStudent(sid, {
  organizationId,
});
        if (!student?.assigneeId) continue;

        const assigneeId = Number(student.assigneeId);

        if (notifiedAssigneeIds.has(assigneeId)) continue;
        notifiedAssigneeIds.add(assigneeId);

        const count = assigneeCountMap.get(assigneeId) || 0;

        const notificationId = await createNotification({
  organizationId,
  userId: assigneeId,
          type: "payment",
          title: "미결제 알림",
          level: "important",
          message: `[미결제 알림] 담당 학생 ${count}명 결제 미완료`,
          relatedId: sid,
          isRead: false,
        } as any);

        emitLiveNotification(io, {
  organizationId,
  id: Number(notificationId),
          userId: assigneeId,
          type: "payment",
          title: "미결제 알림",
          level: "important",
          message: `[미결제 알림] 담당 학생 ${count}명 결제 미완료`,
          relatedId: sid,
          isRead: false,
        });
      }

      // ✅ 여기로 이동 (for 밖으로)
      callback?.({
        success: true,
        count: notifiedAssigneeIds.size,
      });

      socket.emit("payment:reminder:done", {
        count: notifiedAssigneeIds.size,
      });

    } catch (err: any) {
      console.error("[payment:reminder ERROR]", err);

      callback?.({
        success: false,
        message: err?.message || "결제 알림 실패",
      });

      socket.emit("payment:reminder:error");
    }
  }
);

    socket.on("disconnect", (reason) => {
      decreaseOnlineUser(organizationId, userId);

if (!onlineUserSocketCounts.has(getOnlineKey(organizationId, userId))) {
  socket.to(orgRoom).emit("user:offline", {
    userId,
  });
}
    });
  });

  const s3 = new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  });

async function getR2PrefixUsageBytes(prefix: string) {
  let totalBytes = 0;
  let continuationToken: string | undefined = undefined;

  do {
    const result = await s3.send(
      new ListObjectsV2Command({
        Bucket: process.env.R2_BUCKET_NAME!,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      })
    );

    for (const item of result.Contents || []) {
      totalBytes += Number(item.Size || 0);
    }

    continuationToken = result.NextContinuationToken;
  } while (continuationToken);

  return totalBytes;
}

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 20 * 1024 * 1024,
    },
    fileFilter: (_req, file, cb) => {
      const allowedExt = [
        ".jpg",
        ".jpeg",
        ".png",
        ".gif",
        ".webp",
        ".pdf",
        ".doc",
        ".docx",
        ".xls",
        ".xlsx",
        ".hwp",
      ];

      const ext = path.extname(file.originalname).toLowerCase();

      if (!allowedExt.includes(ext)) {
        return cb(new Error("지원하지 않는 파일 형식입니다."));
      }

      cb(null, true);
        },
  });

  /**
   * ============================================================
   * Student Portal Community Image Upload
   * ============================================================
   *
   * 등록회원 커뮤니티 전용 이미지 업로드.
   *
   * - 이미지 전용
   * - 최대 5MB
   * - 동영상 / 문서 업로드 불가
   * - Portal Token 인증
   */
  const studentPortalCommunityImageUpload =
    multer({
      storage:
        multer.memoryStorage(),

      limits: {
        fileSize:
          5 *
          1024 *
          1024,
      },

      fileFilter:
        (
          _req,
          file,
          cb
        ) => {
          const allowedMimeTypes =
            new Set([
              "image/jpeg",
              "image/png",
              "image/webp",
              "image/gif",
            ]);

          const allowedExtensions =
            new Set([
              ".jpg",
              ".jpeg",
              ".png",
              ".webp",
              ".gif",
            ]);

          const extension =
            path
              .extname(
                file.originalname
              )
              .toLowerCase();

          if (
            !allowedMimeTypes.has(
              file.mimetype
            ) ||
            !allowedExtensions.has(
              extension
            )
          ) {
            return cb(
              new Error(
                "JPG, PNG, WEBP, GIF 이미지만 업로드할 수 있습니다."
              )
            );
          }

          cb(
            null,
            true
          );
        },
    });

app.set("trust proxy", 1);

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

/**
   * ============================================================
   * Host Portal Community Image Upload
   * ============================================================
   *
   * CRM Host 전용 커뮤니티 이미지 업로드.
   *
   * CRM Session Cookie
   * → 현재 로그인 User
   * → role === host 확인
   * → organizationId 확정
   * → R2 회사별 / Host별 경로
   *
   * 브라우저에서
   * organizationId / userId를 절대 받지 않는다.
   */
  app.post(
    "/api/student-portal/host-community/image",

    studentPortalCommunityImageUpload.single(
      "file"
    ),

    async (
      req,
      res
    ) => {
      try {
        /**
         * --------------------------------------------------------
         * CRM Session 인증
         * --------------------------------------------------------
         */
        const secret =
  process.env.SESSION_SECRET ||
  "dev-secret";

const userId =
  readUserIdFromCookie(
    req,
    secret
  );

console.log(
  "[HOST COMMUNITY IMAGE AUTH]",
  {
    hasCookieHeader:
      Boolean(
        req.headers.cookie
      ),

    hasSessionCookie:
      String(
        req.headers.cookie || ""
      ).includes(
        `${SESSION_COOKIE}=`
      ),

    userId,
  }
);

if (!userId) {
  return res
    .status(401)
    .json({
      message:
        "로그인 세션을 확인할 수 없습니다.",
    });
}

        /**
         * --------------------------------------------------------
         * 현재 로그인 User 조회
         * --------------------------------------------------------
         */
        const uploadUser =
          await getUserById(
            userId
          );

        if (
          !uploadUser
        ) {
          return res
            .status(401)
            .json({
              message:
                "로그인 사용자를 찾을 수 없습니다.",
            });
        }

        /**
         * --------------------------------------------------------
         * Host 전용
         * --------------------------------------------------------
         *
         * 이 endpoint는 Host PC 커뮤니티 전용이다.
         *
         * Admin / Staff / Superhost 포함
         * 다른 Role은 현재 허용하지 않는다.
         */
        if (
          String(
            (
              uploadUser as any
            )?.role ||
            ""
          ) !==
          "host"
        ) {
          return res
            .status(403)
            .json({
              message:
                "Host만 사용할 수 있는 기능입니다.",
            });
        }

        /**
         * --------------------------------------------------------
         * organizationId
         * --------------------------------------------------------
         *
         * 절대 req.body.organizationId 등을 사용하지 않는다.
         *
         * 현재 로그인 User에서만 확정.
         */
        const organizationId =
          Number(
            (
              uploadUser as any
            )
              ?.organizationId ||
            0
          );

        if (
          !Number.isFinite(
            organizationId
          ) ||
          organizationId <=
            0
        ) {
          return res
            .status(403)
            .json({
              message:
                "organizationId is required",
            });
        }

        /**
         * --------------------------------------------------------
         * 이미지 파일 확인
         * --------------------------------------------------------
         */
        const file =
          req.file;

        if (
          !file
        ) {
          return res
            .status(400)
            .json({
              message:
                "업로드할 이미지가 없습니다.",
            });
        }

        const allowedMimeTypes =
          new Set([
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/gif",
          ]);

        if (
          !allowedMimeTypes.has(
            file.mimetype
          )
        ) {
          return res
            .status(400)
            .json({
              message:
                "지원하지 않는 이미지 형식입니다.",
            });
        }

        if (
          Number(
            file.size ||
            0
          ) >
          5 *
            1024 *
            1024
        ) {
          return res
            .status(400)
            .json({
              message:
                "이미지는 최대 5MB까지 업로드할 수 있습니다.",
            });
        }

        /**
         * --------------------------------------------------------
         * R2 환경변수 확인
         * --------------------------------------------------------
         */
        const publicBaseUrl =
          String(
            process.env
              .R2_PUBLIC_BASE_URL ||
            ""
          )
            .trim()
            .replace(
              /\/+$/,
              ""
            );

        const bucketName =
          String(
            process.env
              .R2_BUCKET_NAME ||
            ""
          ).trim();

        if (
          !publicBaseUrl
        ) {
          return res
            .status(500)
            .json({
              message:
                "R2_PUBLIC_BASE_URL 환경변수가 설정되지 않았습니다.",
            });
        }

        if (
          !bucketName
        ) {
          return res
            .status(500)
            .json({
              message:
                "R2_BUCKET_NAME 환경변수가 설정되지 않았습니다.",
            });
        }

        /**
         * --------------------------------------------------------
         * 회사 활성화 / 저장공간 제한 확인
         * --------------------------------------------------------
         */
        const limitStatus =
          await getOrganizationLimitStatus(
            organizationId
          );

        const organization =
          limitStatus
            .organization as any;

        if (
          !organization ||
          organization.status !==
            "active"
        ) {
          return res
            .status(403)
            .json({
              message:
                "현재 이용이 제한된 회사 계정입니다.",
            });
        }

        const maxStorageMb =
          Number(
            limitStatus
              .limits
              .maxStorageMb ||
            0
          );

        if (
          maxStorageMb >
          0
        ) {
          const currentBytes =
            Number(
              (
                limitStatus
                  .usage as any
              )
                ?.storageUsedBytes ||
              0
            );

          const nextBytes =
            currentBytes +
            Number(
              file.size ||
              0
            );

          const maxBytes =
            maxStorageMb *
            1024 *
            1024;

          if (
            nextBytes >
            maxBytes
          ) {
            return res
              .status(403)
              .json({
                message:
                  `저장공간 제한(${maxStorageMb}MB)을 초과했습니다.`,
              });
          }
        }

        /**
         * --------------------------------------------------------
         * 파일명 정리
         * --------------------------------------------------------
         */
        const decodedOriginalName =
          decodeKoreanFilename(
            file.originalname
          );

        const safeOriginalName =
          sanitizeFilename(
            decodedOriginalName
          );

        const extension =
          path
            .extname(
              safeOriginalName
            )
            .toLowerCase();

        const baseName =
          path.basename(
            safeOriginalName,
            extension
          );

        const safeBaseName =
          baseName ||
          "community-image";

        /**
         * --------------------------------------------------------
         * R2 Key
         * --------------------------------------------------------
         *
         * 회사 + Host 사용자별 물리 분리.
         */
        const randomSuffix =
          crypto
            .randomBytes(6)
            .toString(
              "hex"
            );

        const key =
          `org-${organizationId}/student-portal/community/staff-${userId}/` +
          `${Date.now()}_${randomSuffix}_${safeBaseName}${extension}`;

        /**
         * --------------------------------------------------------
         * R2 Upload
         * --------------------------------------------------------
         */
        await s3.send(
          new PutObjectCommand({
            Bucket:
              bucketName,

            Key:
              key,

            Body:
              file.buffer,

            ContentType:
              file.mimetype,
          })
        );

        const publicFileUrl =
          `${publicBaseUrl}/${key
            .split("/")
            .map(
              part =>
                encodeURIComponent(
                  part
                )
            )
            .join("/")}`;

        /**
         * 업로드 감사로그.
         */
        await createAuditLog({
          organizationId,

          actorUserId:
            Number(
              userId
            ),

          actorRole:
            "host",

          action:
            "upload.community-image",

          targetType:
            "community",

          targetId:
            null,

          beforeJson:
            null,

          afterJson:
            JSON.stringify({
              key,

              url:
                publicFileUrl,

              originalName:
                safeOriginalName,

              size:
                file.size,

              mimeType:
                file.mimetype,
            }),

          memo:
            "Host community image upload",
        } as any);

        return res.json({
          success:
            true,

          fileName:
            safeOriginalName,

          storedName:
            key,

          fileUrl:
            publicFileUrl,

          mimeType:
            file.mimetype,

          sizeBytes:
            Number(
              file.size ||
              0
            ),
        });
      } catch (
        error: any
      ) {
        console.error(
          "[HOST COMMUNITY IMAGE UPLOAD ERROR]",
          error
        );

        return res
          .status(500)
          .json({
            message:
              error?.message ||
              "커뮤니티 이미지 업로드 중 오류가 발생했습니다.",
          });
      }
    }
  );

  /**
   * ============================================================
   * Kakao AI Staff Auth
   * ============================================================
   *
   * 카카오 /staff 명령으로 발급된 1회용 로그인 Token의
   * 상태를 웹 로그인 페이지에서 확인한다.
   *
   * 중요:
   * organizationId를 브라우저에서 받지 않는다.
   *
   * token
   * → DB staff auth session
   * → organizationId
   * → conversationId
   *
   * 순서로 서버가 직접 확정한다.
   */

  app.get(
    "/api/kakao-ai/staff-auth/:token",
    async (
      req,
      res
    ) => {
      try {
        const token =
          String(
            req.params.token ||
            ""
          ).trim();

        if (
          !token
        ) {
          return res
            .status(400)
            .json({
              success:
                false,

              code:
                "INVALID_TOKEN",

              message:
                "담당자 인증 토큰이 필요합니다.",
            });
        }

        const session =
          await getKakaoAiStaffAuthSessionByToken({
            token,
          });

        if (
          !session
        ) {
          return res
            .status(404)
            .json({
              success:
                false,

              code:
                "AUTH_SESSION_NOT_FOUND",

              message:
                "유효하지 않은 담당자 인증 링크입니다.",
            });
        }

        /**
         * pending이 아니거나
         * 만료/폐기된 링크는 로그인할 수 없다.
         */
        if (
          session.usable !==
            true
        ) {
          const status =
            String(
              session.status ||
              ""
            );

          const expired =
            status ===
              "expired";

          return res
            .status(
              expired
                ? 410
                : 409
            )
            .json({
              success:
                false,

              code:
                expired
                  ? "AUTH_TOKEN_EXPIRED"
                  : "AUTH_TOKEN_UNAVAILABLE",

              status,

              message:
                expired
                  ? "담당자 인증 링크가 만료되었습니다. 카카오톡에서 /staff를 다시 입력해주세요."
                  : "이미 사용되었거나 더 이상 사용할 수 없는 담당자 인증 링크입니다.",
            });
        }

        /**
         * 로그인 페이지에 필요한 최소정보만 반환한다.
         *
         * userId / 내부 권한 / DB 식별정보 등은
         * 인증 전에는 반환하지 않는다.
         */
        return res
          .status(200)
          .json({
            success:
              true,

            status:
              "pending",

            usable:
              true,

            tokenExpiresAt:
              session.tokenExpiresAt,
          });
      } catch (
        error:
          any
      ) {
        console.error(
          "[KAKAO AI STAFF AUTH GET ERROR]",
          {
            name:
              error?.name ||
              null,

            code:
              error?.code ||
              null,

            status:
              error?.status ||
              null,

            message:
              error?.message ||
              String(
                error
              ),
          }
        );

        const status =
          Number(
            error?.status ||
            500
          );

        return res
          .status(
            Number.isFinite(
              status
            )
              ? status
              : 500
          )
          .json({
            success:
              false,

            code:
              error?.code ||
              "INTERNAL_SERVER_ERROR",

            message:
              error?.message ||
              "담당자 인증 상태를 확인하는 중 오류가 발생했습니다.",
          });
      }
    }
  );

  /**
   * 담당자 카카오 AI 웹 로그인.
   *
   * body:
   *
   * {
   *   username,
   *   password
   * }
   *
   * organizationId는 절대 받지 않는다.
   */
  app.post(
    "/api/kakao-ai/staff-auth/:token/login",
    async (
      req,
      res
    ) => {
      try {
        const token =
          String(
            req.params.token ||
            ""
          ).trim();

        const username =
          String(
            req.body
              ?.username ||
            ""
          ).trim();

        const password =
          String(
            req.body
              ?.password ||
            ""
          );

        if (
          !token
        ) {
          return res
            .status(400)
            .json({
              success:
                false,

              code:
                "INVALID_TOKEN",

              message:
                "담당자 인증 토큰이 필요합니다.",
            });
        }

        if (
          !username ||
          !password
        ) {
          return res
            .status(400)
            .json({
              success:
                false,

              code:
                "LOGIN_REQUIRED",

              message:
                "아이디와 비밀번호를 입력해주세요.",
            });
        }

        const authenticated =
          await authenticateKakaoAiStaffAuthSession({
            token,

            username,

            password,
          });

        /**
         * 여기서 기존 CRM 로그인 쿠키는 만들지 않는다.
         *
         * 이 로그인은 CRM 웹사이트 세션이 아니라
         * 카카오 AI 담당자 세션만 인증하는 목적이다.
         */
        return res
          .status(200)
          .json({
            success:
              true,

            authenticated:
              true,

            user: {
              name:
                authenticated.name,

              username:
                authenticated.username,

              role:
                authenticated.role,
            },

            sessionExpiresAt:
              authenticated.sessionExpiresAt,

            message:
              "담당자 인증이 완료되었습니다. 카카오톡으로 돌아가 업무비서를 이용해주세요.",
          });
      } catch (
        error:
          any
      ) {
        console.error(
          "[KAKAO AI STAFF AUTH LOGIN ERROR]",
          {
            name:
              error?.name ||
              null,

            code:
              error?.code ||
              null,

            status:
              error?.status ||
              null,

            message:
              error?.message ||
              String(
                error
              ),
          }
        );

        const status =
          Number(
            error?.status ||
            500
          );

        return res
          .status(
            Number.isFinite(
              status
            )
              ? status
              : 500
          )
          .json({
            success:
              false,

            code:
              error?.code ||
              "INTERNAL_SERVER_ERROR",

            message:
              error?.message ||
              "담당자 인증 중 오류가 발생했습니다.",
          });
      }
    }
  );

  /**
   * ─────────────────────────────────────────────────────────────
   * Kakao AI Skill Webhook
   * ─────────────────────────────────────────────────────────────
   *
   * 카카오 챗봇 관리자센터
   * ↓
   * 이 Endpoint
   * ↓
   * EduCanvas Kakao AI Orchestrator
   * ↓
   * Kakao Callback API
   *
   * URL:
   *
   * POST
   * /api/kakao-ai/skill/:organizationId/:webhookToken
   *
   * 보안:
   *
   * 1. organizationId
   * 2. 회사 활성상태
   * 3. organizations.allowKakaoAi
   * 4. kakao_ai_settings.enabled
   * 5. webhook token SHA-256
   * 6. bot.id
   *
   * 모두 서버에서 재검사한다.
   */
  app.post(
    "/api/kakao-ai/skill/:organizationId/:webhookToken",
    async (
      req,
      res
    ) => {
      try {
        const organizationId =
          Math.floor(
            Number(
              req.params.organizationId ||
              0
            )
          );

        if (
          !Number.isFinite(
            organizationId
          ) ||
          organizationId <=
            0
        ) {
          return res
            .status(400)
            .json({
              version:
                "2.0",

              template: {
                outputs: [
                  {
                    simpleText: {
                      text:
                        "잘못된 요청입니다.",
                    },
                  },
                ],
              },
            });
        }

        const webhookToken =
          String(
            req.params.webhookToken ||
            ""
          ).trim();

        /**
         * regenerateWebhookToken에서
         * randomBytes(32).toString("hex")으로
         * 정확히 64자리 hex를 만든다.
         */
        if (
          !/^[a-f0-9]{64}$/i.test(
            webhookToken
          )
        ) {
          return res
            .status(404)
            .json({
              version:
                "2.0",

              template: {
                outputs: [
                  {
                    simpleText: {
                      text:
                        "사용할 수 없는 요청입니다.",
                    },
                  },
                ],
              },
            });
        }

        /**
         * 회사 자체가 실제 활성상태인지 확인.
         */
        const organization =
          await getOrganizationById(
            organizationId
          );

        if (
          !organization ||
          organization.status !==
            "active" ||
          organization.allowKakaoAi !==
            true
        ) {
          return res
            .status(403)
            .json({
              version:
                "2.0",

              template: {
                outputs: [
                  {
                    simpleText: {
                      text:
                        "현재 카카오 AI 상담을 이용할 수 없습니다.",
                    },
                  },
                ],
              },
            });
        }

        /**
         * 회사 Host가 실제 AI 운영을
         * 켜놓았는지도 별도 확인.
         */
        const kakaoSettings =
          await getKakaoAiSettings({
            organizationId,
          });

        if (
          kakaoSettings.enabled !==
          true
        ) {
          return res
            .status(403)
            .json({
              version:
                "2.0",

              template: {
                outputs: [
                  {
                    simpleText: {
                      text:
                        "현재 카카오 AI 상담이 운영 중이 아닙니다.",
                    },
                  },
                ],
              },
            });
        }

        /**
         * DB에는 원본 Token이 아니라
         * SHA-256 Hash만 저장돼 있다.
         */
        const storedTokenHash =
          String(
            kakaoSettings
              .webhookTokenHash ||
            ""
          )
            .trim()
            .toLowerCase();

        if (
          !/^[a-f0-9]{64}$/.test(
            storedTokenHash
          )
        ) {
          console.error(
            "[KAKAO AI] Webhook Token 미설정",
            {
              organizationId,
            }
          );

          return res
            .status(403)
            .json({
              version:
                "2.0",

              template: {
                outputs: [
                  {
                    simpleText: {
                      text:
                        "현재 카카오 AI 연결정보가 설정되지 않았습니다.",
                    },
                  },
                ],
              },
            });
        }

        const incomingTokenHash =
          crypto
            .createHash(
              "sha256"
            )
            .update(
              webhookToken,
              "utf8"
            )
            .digest(
              "hex"
            );

        /**
         * 일반 문자열 === 비교 대신
         * timingSafeEqual 사용.
         */
        const storedHashBuffer =
          Buffer.from(
            storedTokenHash,
            "hex"
          );

        const incomingHashBuffer =
          Buffer.from(
            incomingTokenHash,
            "hex"
          );

        if (
          storedHashBuffer.length !==
            incomingHashBuffer.length ||
          !crypto.timingSafeEqual(
            storedHashBuffer,
            incomingHashBuffer
          )
        ) {
          console.warn(
            "[KAKAO AI] Webhook Token 불일치",
            {
              organizationId,
            }
          );

          return res
            .status(404)
            .json({
              version:
                "2.0",

              template: {
                outputs: [
                  {
                    simpleText: {
                      text:
                        "사용할 수 없는 요청입니다.",
                    },
                  },
                ],
              },
            });
        }

        const payload =
          req.body &&
          typeof req.body ===
            "object"
            ? req.body
            : {};

console.log(
  "[KAKAO AI PAYLOAD STRUCTURE]",
  {
    topLevelKeys:
      payload && typeof payload === "object"
        ? Object.keys(payload)
        : [],

    userRequestKeys:
      payload?.userRequest &&
      typeof payload.userRequest === "object"
        ? Object.keys(payload.userRequest)
        : [],

    actionKeys:
      payload?.action &&
      typeof payload.action === "object"
        ? Object.keys(payload.action)
        : [],

    actionParams:
      payload?.action?.params ?? null,

    actionDetailParams:
      payload?.action?.detailParams ?? null,
  }
);

        /**
         * 카카오 Skill Payload의 실제 bot.id.
         */
        const requestBotId =
  String(
    payload?.bot?.id ||
    ""
  )
    .trim()
    .replace(/!+$/, "");

        const configuredBotId =
          String(
            kakaoSettings
              .kakaoBotId ||
            ""
          ).trim();

        if (
          !configuredBotId
        ) {
          console.error(
            "[KAKAO AI] Bot ID 미설정",
            {
              organizationId,
            }
          );

          return res
            .status(403)
            .json({
              version:
                "2.0",

              template: {
                outputs: [
                  {
                    simpleText: {
                      text:
                        "현재 카카오 챗봇 연결정보가 설정되지 않았습니다.",
                    },
                  },
                ],
              },
            });
        }

        if (
          !requestBotId ||
          requestBotId !==
            configuredBotId
        ) {
          console.warn(
            "[KAKAO AI] Bot ID 불일치",
            {
              organizationId,

              requestBotId:
                requestBotId ||
                null,
            }
          );

          return res
            .status(403)
            .json({
              version:
                "2.0",

              template: {
                outputs: [
                  {
                    simpleText: {
                      text:
                        "허용되지 않은 카카오 챗봇 요청입니다.",
                    },
                  },
                ],
              },
            });
        }

        /**
         * userRequest.user.id는
         * 특정 봇 안에서 사용자를 식별하는
         * botUserKey다.
         *
         * 원문은 DB에 저장하지 않고
         * Conversation 함수 내부에서 Hash 처리된다.
         */
        const channelUserKey =
          String(
            payload
              ?.userRequest
              ?.user
              ?.id ||
            ""
          ).trim();

        if (
          !channelUserKey
        ) {
          return res
            .status(400)
            .json({
              version:
                "2.0",

              template: {
                outputs: [
                  {
                    simpleText: {
                      text:
                        "사용자 정보를 확인할 수 없습니다.",
                    },
                  },
                ],
              },
            });
        }

        const utterance =
          String(
            payload
              ?.userRequest
              ?.utterance ||
            ""
          ).trim();

const incomingAttachment =
  parseKakaoAiWebhookAttachment(
    utterance
  );

const incomingMessageType =
  incomingAttachment
    .messageType;

const incomingMessage =
  incomingAttachment
    .message;

const incomingAttachmentData =
  incomingAttachment
    .attachmentData;

console.log(
  "[KAKAO AI ATTACHMENT]",
  {
    organizationId,

    messageType:
      incomingMessageType,

    hasImage:
      incomingAttachment.hasImage,

    hasDocument:
      incomingAttachment.hasDocument,

    hasAttachment:
      Boolean(
        incomingAttachmentData
      ),

    attachmentHost:
      incomingAttachmentData
        ? (() => {
            try {
              return new URL(
                incomingAttachmentData.url
              ).hostname;
            } catch {
              return null;
            }
          })()
        : null,
  }
);

        if (
          !utterance
        ) {
          return res
            .status(200)
            .json({
              version:
                "2.0",

              template: {
                outputs: [
                  {
                    simpleText: {
                      text:
                        "메시지 내용을 확인할 수 없습니다. 텍스트로 다시 보내주세요.",
                    },
                  },
                ],
              },
            });
        }

        /**
         * 카카오가 HTTP Header로 제공하는
         * 요청 식별값.
         *
         * 동일 webhook 재수신 시
         * kakao_ai_messages의 external id
         * 중복방지에 사용한다.
         */
        const kakaoRequestId =
          String(
            req.get(
              "X-Request-Id"
            ) ||
            ""
          ).trim() ||
          null;

        const callbackUrl =
          String(
            payload
              ?.userRequest
              ?.callbackUrl ||
            ""
          ).trim();

console.log(
  "[KAKAO AI CALLBACK] request callback check",
  {
    build:
      KAKAO_AI_BUILD_VERSION,

    organizationId,

    kakaoRequestId,

    hasCallbackUrl:
      Boolean(
        callbackUrl
      ),

    userRequestKeys:
      payload?.userRequest &&
      typeof payload.userRequest ===
        "object"
        ? Object.keys(
            payload.userRequest
          )
        : [],

    requestBlockId:
      String(
        payload?.userRequest
          ?.block
          ?.id ||
        ""
      ).trim() ||
      null,

    requestBlockName:
      String(
        payload?.userRequest
          ?.block
          ?.name ||
        ""
      ).trim() ||
      null,
  }
);
/**
 * ---------------------------------------------------------
 * 1차 Pre-Router
 * ---------------------------------------------------------
 *
 * 실제 Memory / Intent / CRM / 공통엔진을 실행하기 전에
 *
 * immediate
 * vs
 * analysis
 *
 * 만 빠르게 결정한다.
 */

const preRouteConversationContext =
  await getKakaoAiPreRouteConversationContext({
    organizationId,

    channelUserKey,
  });

const preRoute =
  await routeKakaoAiPreMessage({
    message:
      incomingMessage,

    hasImage:
      incomingAttachment
        .hasImage,

    hasDocument:
      incomingAttachment
        .hasDocument,

    previousAssistantMessage:
      preRouteConversationContext
        .previousAssistantMessage,
  });

console.log(
  "[KAKAO AI PRE ROUTER]",
  {
    organizationId,
    kakaoRequestId,

hasPreviousAssistantMessage:
  Boolean(
    preRouteConversationContext
      .previousAssistantMessage
  ),

    mode:
      preRoute
        .decision
        .mode,

    immediateKind:
      preRoute
        .decision
        .immediateKind,

    reason:
      preRoute
        .decision
        .reason,

    confidence:
      preRoute
        .decision
        .confidence,

    fallbackUsed:
      preRoute
        .fallbackUsed,
  }
);

/**
 * ---------------------------------------------------------
 * 즉시대화형
 * ---------------------------------------------------------
 *
 * 인사 / 감사 / 단순확인 / 회사소개 등은
 * 무거운 공용엔진에 진입하지 않는다.
 */
if (
  preRoute.decision.mode ===
    "immediate" &&
  preRoute
    .decision
    .immediateKind
) {
  /**
   * ---------------------------------------------------------
   * Immediate History 시작
   * ---------------------------------------------------------
   *
   * 무거운 Orchestrator는 실행하지 않지만
   * 실제 사용자 메시지는 기존 카카오 AI History에 남긴다.
   *
   * 여기서:
   *
   * - Conversation 생성/조회
   * - blocked 검사
   * - 중복 webhook 검사
   * - user 메시지 저장
   *
   * 만 수행한다.
   */
  const immediateHistory =
    await beginKakaoAiImmediateHistory({
      organizationId,

      channelUserKey,

      kakaoMessageId:
        kakaoRequestId,

      message:
        utterance,
    });

  console.log(
    "[KAKAO AI IMMEDIATE HISTORY]",
    {
      stage:
        "begin",

      organizationId,

      kakaoRequestId,

      conversationId:
        immediateHistory
          .conversationId,

      duplicateMessage:
        immediateHistory
          .duplicateMessage,

      blocked:
        immediateHistory
          .blocked,
    }
  );

  /**
   * 운영상 차단된 대화는
   * Immediate 경로라고 해서 우회하면 안 된다.
   */
  if (
    immediateHistory.blocked
  ) {
    return res
      .status(200)
      .json({
        version:
          "2.0",

        template: {
          outputs: [
            {
              simpleText: {
                text:
                  "현재 카카오 AI 상담을 이용할 수 없습니다.",
              },
            },
          ],
        },
      });
  }

  /**
   * 동일 X-Request-Id가 이미 처리된 경우
   * AI를 다시 호출하지 않는다.
   */
  if (
    immediateHistory
      .duplicateMessage
  ) {
    console.warn(
      "[KAKAO AI IMMEDIATE] duplicate webhook",
      {
        organizationId,
        kakaoRequestId,
      }
    );

    return res
      .status(200)
      .json({
        version:
          "2.0",

        template: {
          outputs: [
            {
              simpleText: {
                text:
                  "이미 처리된 요청입니다.",
              },
            },
          ],
        },
      });
  }

  /**
   * ---------------------------------------------------------
   * 실제 Immediate 자연어 답변
   * ---------------------------------------------------------
   */
  const immediateResponse =
    await respondKakaoAiImmediate({
      organizationId,

      message:
        utterance,

      immediateKind:
        preRoute
          .decision
          .immediateKind,
    });

  const immediateReplyText =
    String(
      immediateResponse.replyText ||
      ""
    ).trim() ||
    "안녕하세요 😊 무엇을 도와드릴까요?";

  console.log(
    "[KAKAO AI IMMEDIATE]",
    {
      organizationId,
      kakaoRequestId,

      immediateKind:
        preRoute
          .decision
          .immediateKind,

      success:
        immediateResponse.success,

      fallbackUsed:
        immediateResponse
          .fallbackUsed,

      replyTextLength:
        immediateReplyText.length,
    }
  );

  /**
   * AI가 실제로 생성한 답변도
   * 같은 Conversation에 저장한다.
   */
  if (
    immediateHistory
      .conversationId
  ) {
    const immediateHistoryFinish =
      await finishKakaoAiImmediateHistory({
        organizationId,

        conversationId:
          immediateHistory
            .conversationId,

        replyText:
          immediateReplyText,
      });

    console.log(
      "[KAKAO AI IMMEDIATE HISTORY]",
      {
        stage:
          "finish",

        organizationId,

        kakaoRequestId,

        conversationId:
          immediateHistory
            .conversationId,

        success:
          immediateHistoryFinish
            .success,

        assistantMessageId:
          immediateHistoryFinish
            .assistantMessageId,
      }
    );
  }

  /**
   * Immediate는 Callback 없이
   * 일반 SkillResponse로 즉시 반환한다.
   */
  return res
    .status(200)
    .json({
      version:
        "2.0",

      template: {
        outputs: [
          {
            simpleText: {
              text:
                immediateReplyText,
            },
          },
        ],
      },
    });
}

/**
 * 여기까지 왔다는 것은
 * 분석형 요청이다.
 */
const waitingResponse =
  buildKakaoAiAnalysisWaitingResponse({
    message:
      utterance,
  });

console.log(
  "[KAKAO AI ANALYSIS]",
  {
    organizationId,
    kakaoRequestId,

    waitingKind:
      waitingResponse.waitingKind,

    hasCallbackUrl:
      Boolean(
        callbackUrl
      ),
  }
);

const sendKakaoCallback =
  async (
    response:
      string |
      KakaoAiRenderedResponse
  ): Promise<boolean> => {
    const normalizedText =
  typeof response ===
    "string"
    ? String(
        response ||
        ""
      ).trim()
    : "";

const renderedResponse =
  typeof response ===
    "string"
    ? null
    : response;

    if (
      !callbackUrl
    ) {
      console.error(
        "[KAKAO AI CALLBACK] callbackUrl 없음",
        {
          organizationId,
          kakaoRequestId,
        }
      );

      return false;
    }

    if (
  !normalizedText &&
  !renderedResponse
) {
      console.error(
        "[KAKAO AI CALLBACK] 전송할 답변 없음",
        {
          organizationId,
          kakaoRequestId,
        }
      );

      return false;
    }

    const controller =
      new AbortController();

    /**
     * sending 상태가 무한정 유지되지 않도록
     * Callback HTTP 요청 자체에 제한시간을 둔다.
     */
    const timeout =
      setTimeout(
        () => {
          controller.abort();
        },
        8000
      );

    try {
      console.log(
        "[KAKAO AI CALLBACK] send start",
        {
          organizationId,
          kakaoRequestId,
          textLength:
            normalizedText.length,
        }
      );

      const callbackResponse =
        await fetch(
          callbackUrl,
          {
            method:
              "POST",

            headers: {
              "Content-Type":
                "application/json",
            },

            signal:
              controller.signal,

           body:
  JSON.stringify(
    renderedResponse ||
    {
      version:
        "2.0",

      template: {
        outputs: [
          {
            simpleText: {
              text:
                normalizedText,
            },
          },
        ],
      },
    }
  ),
          }
        );

      const callbackResponseText =
  await callbackResponse
    .text()
    .catch(
      () =>
        ""
    );

let callbackResult:
  {
    taskId?:
      string;

    status?:
      string;

    message?:
      string;

    timestamp?:
      number;
  } | null =
  null;

if (
  callbackResponseText
) {
  try {
    callbackResult =
      JSON.parse(
        callbackResponseText
      );
  } catch {
    callbackResult =
      null;
  }
}

/**
 * 카카오 Callback API는
 * HTTP 2xx뿐 아니라 응답 body의
 * status === "SUCCESS"까지 확인해야
 * 실제 전송 성공으로 간주한다.
 */
const kakaoCallbackStatus =
  String(
    callbackResult?.status ||
    ""
  )
    .trim()
    .toUpperCase();

if (
  !callbackResponse.ok ||
  kakaoCallbackStatus !==
    "SUCCESS"
) {
  console.error(
    "[KAKAO AI CALLBACK] send failed",
    {
      organizationId,
      kakaoRequestId,

      httpStatus:
        callbackResponse.status,

      kakaoStatus:
        kakaoCallbackStatus ||
        null,

      taskId:
        callbackResult?.taskId ||
        null,

      message:
        callbackResult?.message ||
        callbackResponseText
          .slice(
            0,
            500
          ) ||
        null,
    }
  );

  return false;
}

console.log(
  "[KAKAO AI CALLBACK] send success",
  {
    organizationId,
    kakaoRequestId,

    httpStatus:
      callbackResponse.status,

    kakaoStatus:
      kakaoCallbackStatus,

    taskId:
      callbackResult?.taskId ||
      null,

    message:
      callbackResult?.message ||
      null,
  }
);

return true;
    } catch (
      error:
        unknown
    ) {
      console.error(
        "[KAKAO AI CALLBACK] send exception",
        error instanceof
          Error
          ? {
              organizationId,
              kakaoRequestId,

              name:
                error.name,

              message:
                error.message,
            }
          : {
              organizationId,
              kakaoRequestId,

              message:
                String(
                  error
                ),
            }
      );

      return false;
    } finally {
      clearTimeout(
        timeout
      );
    }
  };

const waitForKakaoCallbackRecovery =
  async () => {
    if (
      !kakaoRequestId
    ) {
      return null;
    }

    /**
     * 동일 webhook이 원본 AI 처리 도중
     * 다시 들어온 경우 즉시 실패응답을 보내지 않고,
     * 원본 처리가 response_ready 또는 sent 상태로
     * 바뀌는지 잠시 확인한다.
     */
    for (
      let attempt = 0;
      attempt < 12;
      attempt += 1
    ) {
      const recovery =
        await getKakaoAiCallbackRecovery({
          organizationId,

          kakaoMessageId:
            kakaoRequestId,
        });

      if (
  !recovery ||
  (
    recovery.callbackStatus !==
      "processing" &&
    recovery.callbackStatus !==
      "sending"
  )
) {
  return recovery;
}

      await new Promise<void>(
        resolve => {
          setTimeout(
            resolve,
            1000
          );
        }
      );
    }

    return await getKakaoAiCallbackRecovery({
      organizationId,

      kakaoMessageId:
        kakaoRequestId,
    });
  };

        /**
         * ---------------------------------------------------------
         * Callback 사용 가능
         * ---------------------------------------------------------
         *
         * 지금 카카오 AI는
         * Memory + Intent + Context + Composer까지
         * OpenAI를 여러 번 호출할 수 있으므로
         * 5초 안에 동기 완료를 전제로 하면 안 된다.
         *
         * 먼저 useCallback=true를 반환하고
         * AI 작업은 비동기로 진행한다.
         */
        if (
  callbackUrl
) {
  res.status(200).json({
    version:
      "2.0",

    useCallback:
      true,

    /**
     * 카카오 Callback 블록의
     * 기본 응답 말풍선에서
     *
     * {{#webhook.text}}
     *
     * 로 사용할 대기안내 문구.
     */
    data: {
      text:
        waitingResponse
          .replyText,
    },
  });


          /**
           * HTTP 응답 이후 실제 AI 처리.
           *
           * callbackUrl은 카카오가 발급한
           * 1회성 URL이므로 로그에 출력하지 않는다.
           */
          /**
 * HTTP 응답은 이미 useCallback=true로 전송했다.
 *
 * 하지만 실제 AI + Callback 처리는
 * request handler 내부에서 끝까지 await한다.
 *
 * 이렇게 해야 런타임이
 * fire-and-forget Promise를 중간에 유실하지 않는다.
 */
try {
  console.log(
  "[KAKAO AI CALLBACK] worker start",
  {
    build:
      KAKAO_AI_BUILD_VERSION,

    organizationId,

    kakaoRequestId,

    incomingMessage,

    incomingMessageType,

    hasCallbackUrl:
      Boolean(
        callbackUrl
      ),
  }
);

  const result =
  await orchestrateKakaoAiIncomingMessage({
    organizationId,

    channelUserKey,

    kakaoMessageId:
      kakaoRequestId,

    messageType:
      incomingMessageType,

    message:
      incomingMessage,

    attachmentData:
      incomingAttachmentData,
  });

console.log(
  "[KAKAO AI CALLBACK] orchestrator returned",
  {
    build:
      KAKAO_AI_BUILD_VERSION,

    organizationId,
    kakaoRequestId,

    duplicateMessage:
      result.duplicateMessage,

    hasResponseComposition:
      Boolean(
        result.responseComposition
      ),

    hasReplyText:
      Boolean(
        result
          .responseComposition
          ?.replyText ||
        result
          .registrationVerification
          ?.replyText
      ),
  }
);

                /**
                 * 동일 X-Request-Id 재수신이면
                 * Orchestrator가 중복처리를 막는다.
                 *
                 * 이미 이전 요청에서 응답했으므로
                 * callback을 중복 전송하지 않는다.
                 */
                if (
  result.duplicateMessage
) {
  console.warn(
    "[KAKAO AI] Duplicate webhook recovery",
    {
      organizationId,

      kakaoRequestId,
    }
  );

  /**
   * 외부 요청 ID가 없다면
   * 기존 요청을 특정할 수 없으므로
   * 중복 AI 실행은 하지 않는다.
   */
  if (
    !kakaoRequestId
  ) {
    return;
  }

  let recovery =
  await waitForKakaoCallbackRecovery();

/**
 * 정상 Callback 요청은 최대 8초 안에
 * 성공 또는 실패로 끝나도록 제한되어 있다.
 *
 * 그런데 12초 이상 기다렸는데도
 * 여전히 sending이라면
 *
 * - 서버 프로세스 종료
 * - 런타임 중단
 * - 이전 요청 비정상 종료
 *
 * 등으로 전송권한이 고착된 것으로 보고
 * failed 상태로 회수한다.
 */
if (
  recovery?.callbackStatus ===
    "sending"
) {
  const released =
    await releaseKakaoAiCallbackSendingForRetry({
      organizationId,

      kakaoMessageId:
        kakaoRequestId,
    });

  console.warn(
    "[KAKAO AI CALLBACK] stale sending recovery",
    {
      organizationId,
      kakaoRequestId,

      released:
        released.released,
    }
  );

  recovery =
    await getKakaoAiCallbackRecovery({
      organizationId,

      kakaoMessageId:
        kakaoRequestId,
    });
}

  /**
   * 이미 실제 카카오 Callback 전달까지
   * 성공한 요청이면 다시 보내지 않는다.
   */
  if (
    recovery?.callbackStatus ===
      "sent"
  ) {
    return;
  }

  const recoveredReplyText =
    String(
      recovery?.responseText ||
      ""
    ).trim();

  /**
   * 이전 AI 처리는 성공했고
   * Callback만 전달되지 않았거나,
   * 전달결과가 확정되지 않은 경우.
   *
   * OpenAI를 다시 호출하지 않고
   * DB에 저장된 기존 assistant 답변을 재전송한다.
   */
  if (
  recoveredReplyText
) {
  const claim =
    await claimKakaoAiCallbackDelivery({
      organizationId,

      kakaoMessageId:
        kakaoRequestId,
    });

  if (
  !claim.claimed
) {
  const claimRecovery =
    await getKakaoAiCallbackRecovery({
      organizationId,

      kakaoMessageId:
        kakaoRequestId,
    });

  console.warn(
    "[KAKAO AI CALLBACK] recovered reply claim 실패",
    {
      organizationId,
      kakaoRequestId,

      callbackStatus:
        claimRecovery
          ?.callbackStatus ??
        null,

      hasResponse:
        Boolean(
          claimRecovery
            ?.responseText
        ),
    }
  );

  return;
}

  const recoveredCallbackSent =
    await sendKakaoCallback(
      recoveredReplyText
    );

  await markKakaoAiCallbackDelivery({
    organizationId,

    kakaoMessageId:
      kakaoRequestId,

    status:
      recoveredCallbackSent
        ? "sent"
        : "failed",
  });

  return;
}

  /**
   * 일정 시간 기다렸는데도
   * 기존 처리결과가 만들어지지 않은 경우.
   *
   * 아무 응답도 하지 않고 종료하지 않는다.
   */
  const recoveryFallbackClaim =
  await claimKakaoAiCallbackDelivery({
    organizationId,

    kakaoMessageId:
      kakaoRequestId,
  });

if (
  !recoveryFallbackClaim.claimed
) {
  return;
}

const recoveryFallbackSent =
  await sendKakaoCallback(
    "상담 요청은 확인했습니다. 처리 과정에서 응답이 완료되지 않아 같은 내용을 한 번만 다시 보내주시면 이어서 확인해드릴게요."
  );

await markKakaoAiCallbackDelivery({
  organizationId,

  kakaoMessageId:
    kakaoRequestId,

  status:
    recoveryFallbackSent
      ? "sent"
      : "failed",
});

return;
}
                const replyText =
  String(
    result
      .responseComposition
      ?.replyText ||
    result
      .registrationVerification
      ?.replyText ||
    ""
  ).trim();

if (
  !replyText
) {
  throw new Error(
    "카카오 AI 최종 답변이 비어 있습니다."
  );
}

const renderedResponse =
  await renderKakaoAiResponse({
    result,

    origin:
      getKakaoAiPublicOrigin(
        req
      ),

    fallbackText:
      replyText,
  });

/**
 * 중복 webhook 복구 경로에서
 * 이미 Callback 전송이 성공했을 수 있다.
 *
 * 원본 AI 처리가 뒤늦게 끝났더라도
 * 동일 사용자에게 답변을 한 번 더 보내지 않는다.
 */
if (
  kakaoRequestId
) {
  const latestRecovery =
    await getKakaoAiCallbackRecovery({
      organizationId,

      kakaoMessageId:
        kakaoRequestId,
    });

 if (
  latestRecovery?.callbackStatus ===
    "sent"
) {
  console.warn(
    "[KAKAO AI CALLBACK] 이미 sent 상태라 전송 생략",
    {
      organizationId,
      kakaoRequestId,

      responseMessageId:
        latestRecovery
          ?.responseMessageId ??
        null,

      callbackSentAt:
        latestRecovery
          ?.callbackSentAt ??
        null,
    }
  );

  return;
}

const claim =
  await claimKakaoAiCallbackDelivery({
    organizationId,

    kakaoMessageId:
      kakaoRequestId,
  });

  if (
  !claim.claimed
) {
  const claimRecovery =
    await getKakaoAiCallbackRecovery({
      organizationId,

      kakaoMessageId:
        kakaoRequestId,
    });

  console.warn(
    "[KAKAO AI CALLBACK] normal reply claim 실패",
    {
      organizationId,
      kakaoRequestId,

      callbackStatus:
        claimRecovery
          ?.callbackStatus ??
        null,

      hasResponse:
        Boolean(
          claimRecovery
            ?.responseText
        ),
    }
  );

  return;
}
}

const callbackSent =
  await sendKakaoCallback(
    renderedResponse
  );

if (
  kakaoRequestId
) {
  await markKakaoAiCallbackDelivery({
    organizationId,

    kakaoMessageId:
      kakaoRequestId,

    status:
      callbackSent
        ? "sent"
        : "failed",
  });
}

if (
  !callbackSent
) {
  console.error(
    "[KAKAO AI] 최종 답변 Callback 전달 실패",
    {
      organizationId,

      kakaoRequestId,
    }
  );

  return;
}
              } catch (
  error:
    unknown
) {
  console.error(
  "[KAKAO AI] 비동기 처리 실패",
  {
    organizationId,
    kakaoRequestId,

    error:
      error instanceof Error
        ? {
            name:
              error.name,

            message:
              error.message,

            stack:
              error.stack,
          }
        : {
            message:
              String(
                error
              ),
          },
  }
);

  /**
   * useCallback=true를 이미 반환한 상태에서는
   * 여기서 아무 응답 없이 종료하면
   * 실제 카카오 사용자에게 읽씹처럼 보인다.
   *
   * 정상 AI 처리에 실패하더라도
   * 최소한 안전한 안내문은 callback으로 보낸다.
   */
 if (
  kakaoRequestId
) {
  const fallbackClaim =
    await claimKakaoAiCallbackDelivery({
      organizationId,

      kakaoMessageId:
        kakaoRequestId,
    });

  if (
    !fallbackClaim.claimed
  ) {
    return;
  }
}

const fallbackCallbackSent =
  await sendKakaoCallback(
    "상담 내용을 처리하는 중 문제가 발생했습니다. 같은 내용을 한 번만 다시 보내주시면 이어서 확인해드릴게요."
  );

if (
  kakaoRequestId
) {
  await markKakaoAiCallbackDelivery({
    organizationId,

    kakaoMessageId:
      kakaoRequestId,

    status:
      fallbackCallbackSent
        ? "sent"
        : "failed",
  });
}
} finally {
  console.log(
    "[KAKAO AI CALLBACK] worker finished",
    {
      build:
        KAKAO_AI_BUILD_VERSION,

      organizationId,
      kakaoRequestId,
    }
  );
}

return;
        }

        /**
         * ---------------------------------------------------------
         * Callback URL이 없는 경우
         * ---------------------------------------------------------
         *
         * 관리자센터 테스트 등에서
         * Callback URL이 없는 요청을 받을 수 있으므로
         * 일반 SkillResponse 방식으로도 동작시킨다.
         *
         * 운영에서는 Callback 사용을 권장한다.
         */
        const result =
  await orchestrateKakaoAiIncomingMessage({
    organizationId,

    channelUserKey,

    kakaoMessageId:
      kakaoRequestId,

    messageType:
      incomingMessageType,

    message:
      incomingMessage,

    attachmentData:
      incomingAttachmentData,
  });

        if (
          result.duplicateMessage
        ) {
          return res
            .status(200)
            .json({
              version:
                "2.0",

              template: {
                outputs: [
                  {
                    simpleText: {
                      text:
                        "이미 처리된 요청입니다.",
                    },
                  },
                ],
              },
            });
        }

        const replyText =
  String(
    result
      .responseComposition
      ?.replyText ||
    result
      .registrationVerification
      ?.replyText ||
    ""
  ).trim();

const renderedResponse =
  await renderKakaoAiResponse({
    result,

    origin:
      getKakaoAiPublicOrigin(
        req
      ),

    fallbackText:
      replyText ||
      "문의 내용을 처리하지 못했습니다. 잠시 후 다시 말씀해주세요.",
  });

return res
  .status(200)
  .json(
    renderedResponse
  );
      } catch (
        error:
          unknown
      ) {
        console.error(
          "[KAKAO AI] Skill Webhook 실패",
          error instanceof
            Error
            ? {
                name:
                  error.name,

                message:
                  error.message,
              }
            : {
                message:
                  String(
                    error
                  ),
              }
        );

        /**
         * 카카오 스킬 서버에는
         * 가능한 한 JSON SkillResponse를 반환한다.
         */
        return res
          .status(500)
          .json({
            version:
              "2.0",

            template: {
              outputs: [
                {
                  simpleText: {
                    text:
                      "상담 처리 중 오류가 발생했습니다. 잠시 후 다시 말씀해주세요.",
                  },
                },
              ],
            },
          });
      }
    }
  );

  app.use("/uploads", express.static(path.resolve(process.cwd(), "uploads")));

  app.use("/api/auth", authRouter);
  app.use("/api/holidays", holidayRouter);
  app.use(noticeUploadRouter);
app.use(workCommunityUploadRouter);
  registerSaasInquiryRoutes(app);

  /**
   * ============================================================
   * Public Staff Profile Metadata API
   * ============================================================
   *
   * Vercel OG / SNS 미리보기 생성용 공개 API.
   *
   * publicToken
   * → staff public profile
   * → organizationId
   * → branding
   *
   * 내부 userId, 전화번호, 민감정보는 반환하지 않는다.
   */
  app.get(
    "/api/public/staff-profile/:token",
    async (req, res) => {
      try {
        const token = String(
          req.params.token || ""
        ).trim();

        if (!token) {
          return res.status(400).json({
            success: false,
            code: "INVALID_TOKEN",
            message: "프로필 토큰이 필요합니다.",
          });
        }

        const [
          profile,
          organizationId,
        ] = await Promise.all([
          getStaffPublicProfileByToken(token),

          getStaffPublicProfileOrganizationIdByToken(
            token
          ),
        ]);

        if (
          !profile ||
          !organizationId
        ) {
          return res.status(404).json({
            success: false,
            code: "PROFILE_NOT_FOUND",
            message: "담당자 프로필을 찾을 수 없습니다.",
          });
        }

        const branding =
          await getBrandingSettings({
            organizationId,
          });

        const profileAny =
          profile as any;

        const brandingAny =
          branding as any;

        if (
          profileAny?.isActive === false
        ) {
          return res.status(404).json({
            success: false,
            code: "PROFILE_NOT_FOUND",
            message: "담당자 프로필을 찾을 수 없습니다.",
          });
        }

        return res.status(200).json({
          success: true,

          profile: {
            displayName:
              profileAny?.displayName ??
              null,

            publicPositionName:
              profileAny?.publicPositionName ??
              null,

            headline:
              profileAny?.headline ??
              null,

            profileImageUrl:
              profileAny?.profileImageUrl ??
              null,

            companyName:
              brandingAny?.companyName ??
              null,

            companyLogoUrl:
              brandingAny?.companyLogoUrl ??
              null,
          },
        });
      } catch (error: any) {
        console.error(
          "[PUBLIC STAFF PROFILE API ERROR]",
          {
            token:
              req.params.token,
            message:
              error?.message ||
              String(error),
          }
        );

        return res.status(500).json({
          success: false,
          code: "INTERNAL_ERROR",
          message:
            "담당자 프로필 조회 중 오류가 발생했습니다.",
        });
      }
    }
  );

app.get("/og/staff/:token", async (req, res) => {
  try {
    const token = String(req.params.token || "").trim();

    if (!token) {
      return res.status(400).send("프로필 토큰이 필요합니다.");
    }

    const [profile, organizationId] = await Promise.all([
      getStaffPublicProfileByToken(token),
      getStaffPublicProfileOrganizationIdByToken(token),
    ]);

    if (!profile || profile.isActive === false) {
      return res.status(404).send("담당자 프로필을 찾을 수 없습니다.");
    }

    const branding = organizationId
      ? await getBrandingSettings({
          organizationId,
        })
      : null;

    const escapeHtml = (value: unknown) =>
      String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    const displayName =
      String(profile.displayName || "담당자").trim();

    const positionName =
      String(profile.publicPositionName || "").trim();

    const headline =
      String(profile.headline || "").trim();

    const companyName =
      String(branding?.companyName || "").trim();

    const title = positionName
      ? `${displayName} | ${positionName}`
      : displayName;

    const description =
      headline || `${displayName} 담당자 소개`;

    const imageUrl =
      profile.profileImageUrl ||
      branding?.companyLogoUrl ||
      "";

    const canonicalUrl =
      `https://edu-crm-five.vercel.app/staff/${encodeURIComponent(token)}`;

    const html = `<!doctype html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />

  <title>${escapeHtml(title)}</title>

  <meta property="og:type" content="website" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  ${
    companyName
      ? `<meta property="og:site_name" content="${escapeHtml(companyName)}" />`
      : ""
  }
  ${
    imageUrl
      ? `<meta property="og:image" content="${escapeHtml(imageUrl)}" />`
      : ""
  }

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  ${
    imageUrl
      ? `<meta name="twitter:image" content="${escapeHtml(imageUrl)}" />`
      : ""
  }
</head>
<body></body>
</html>`;

    res.setHeader(
      "Content-Type",
      "text/html; charset=utf-8"
    );

    res.setHeader(
      "Cache-Control",
      "public, max-age=60"
    );

    return res.status(200).send(html);
  } catch (error) {
    console.error("[STAFF OG ERROR]", error);

    return res
      .status(500)
      .send("OG 정보를 불러오지 못했습니다.");
  }
});

  app.post("/api/upload", upload.single("file"), async (req, res) => {
    try {
      const file = req.file;

      if (!file) {
        return res.status(400).json({
          message: "파일이 없습니다.",
        });
      }

      const publicBaseUrl = process.env.R2_PUBLIC_BASE_URL;
      const bucketName = process.env.R2_BUCKET_NAME;

      if (!publicBaseUrl) {
        return res.status(500).json({
          message: "R2_PUBLIC_BASE_URL 환경변수가 설정되지 않았습니다.",
        });
      }

      if (!bucketName) {
        return res.status(500).json({
          message: "R2_BUCKET_NAME 환경변수가 설정되지 않았습니다.",
        });
      }

      const decodedOriginalName = decodeKoreanFilename(file.originalname);
      const safeOriginalName = sanitizeFilename(decodedOriginalName);

      const ext = path.extname(safeOriginalName);
      const base = path.basename(safeOriginalName, ext);

      const cookieHeader = req.headers.cookie || "";
const parsedCookies = cookie.parse(cookieHeader);
const rawSession = parsedCookies[SESSION_COOKIE];
const secret = process.env.SESSION_SECRET;

let organizationId = 0;

let uploadUser: any = null;

if (rawSession && secret) {
  const uploadUserId = readUserIdFromSessionCookieValue(rawSession, secret);
  if (uploadUserId) {
    uploadUser = await getUserById(uploadUserId);
   organizationId = Number((uploadUser as any)?.organizationId || 0);
  }
}

if (!uploadUser) {
  return res.status(401).json({
    message: "로그인이 필요합니다.",
  });
}

if ((uploadUser as any)?.role !== "superhost" && !organizationId) {
  return res.status(403).json({
    message: "organizationId is required",
  });
}

if ((uploadUser as any)?.role !== "superhost") {
  const limitStatus = await getOrganizationLimitStatus(organizationId);
  const organization = limitStatus.organization as any;

  if (!organization || organization.status !== "active") {
    return res.status(403).json({
      message: "현재 이용이 제한된 회사 계정입니다.",
    });
  }

  const maxStorageMb = Number(limitStatus.limits.maxStorageMb || 0);

if (maxStorageMb > 0) {
  const currentBytes = Number((limitStatus.usage as any)?.storageUsedBytes || 0);
  const nextBytes = currentBytes + Number(file.size || 0);
  const maxBytes = maxStorageMb * 1024 * 1024;

  if (nextBytes > maxBytes) {
    return res.status(403).json({
      message: `저장공간 제한(${maxStorageMb}MB)을 초과했습니다.`,
    });
  }
}
}

const key = `org-${organizationId}/${Date.now()}_${Math.random()
  .toString(36)
  .slice(2, 8)}_${base}${ext}`;

      await s3.send(
        new PutObjectCommand({
          Bucket: bucketName,
          Key: key,
          Body: file.buffer,
          ContentType: file.mimetype,
        })
      );

            const publicFileUrl = `${publicBaseUrl}/${key
  .split("/")
  .map((part) => encodeURIComponent(part))
  .join("/")}`;

      await createAuditLog({
        organizationId,
        actorUserId: Number(uploadUser.id),
        actorRole: String(uploadUser.role || ""),
        action: "upload.file",
        targetType: "upload",
        targetId: null,
        beforeJson: null,
        afterJson: JSON.stringify({
          key,
          url: publicFileUrl,
          originalName: safeOriginalName,
          size: file.size,
          mimeType: file.mimetype,
        }),
        memo: "file upload",
      });

return res.json({
  success: true,
  fileName: safeOriginalName,
  fileUrl: publicFileUrl,
});
    } catch (error: any) {
      console.error("[UPLOAD ERROR]", error);
      return res.status(500).json({
        message: error?.message || "파일 업로드 중 오류가 발생했습니다.",
      });
    }
  });

  /**
   * ============================================================
   * Student Portal Community Image Upload
   * ============================================================
   *
   * Portal Token
   * → student_portal_sessions
   * → organizationId + studentId
   * → R2 회사별 경로
   *
   * 브라우저에서 organizationId / studentId를 받지 않는다.
   */
  app.post(
    "/api/student-portal/community/image",
    studentPortalCommunityImageUpload.single(
      "file"
    ),
    async (
      req,
      res
    ) => {
      try {
        /**
         * --------------------------------------------------------
         * Portal Token
         * --------------------------------------------------------
         *
         * Authorization: Bearer {token}
         *
         * 또는
         *
         * X-Portal-Token: {token}
         *
         * 두 방식 모두 허용한다.
         */
        const authorization =
          String(
            req.headers.authorization ||
            ""
          ).trim();

        const bearerToken =
          authorization
            .toLowerCase()
            .startsWith(
              "bearer "
            )
            ? authorization
                .slice(7)
                .trim()
            : "";

        const headerToken =
          String(
            req.headers[
              "x-portal-token"
            ] ||
            ""
          ).trim();

        const portalToken =
          bearerToken ||
          headerToken;

        if (!portalToken) {
          return res
            .status(401)
            .json({
              message:
                "업무포털 인증정보가 필요합니다.",
            });
        }

        /**
         * --------------------------------------------------------
         * Portal Session 검증
         * --------------------------------------------------------
         *
         * 여기서 서버가
         *
         * organizationId
         * studentId
         *
         * 를 확정한다.
         */
        const session =
          await getStudentPortalSessionByToken({
            token:
              portalToken,
          });

        if (
  !session ||
  session.usable !==
    true
) {
  return res
    .status(401)
    .json({
      message:
        "업무포털 인증이 만료되었거나 유효하지 않습니다.",
    });
}

/**
 * Portal Token에서 검증된 Session 기준으로만
 * 회사 / 학생을 확정한다.
 *
 * 브라우저 요청값에서는 절대 받지 않는다.
 */
const organizationId =
  Number(
    session.organizationId ||
    0
  );

const studentId =
  Number(
    session.studentId ||
    0
  );

if (
  !organizationId ||
  !studentId
) {
  return res
    .status(401)
    .json({
      message:
        "업무포털 인증정보가 올바르지 않습니다.",
    });
}

const communitySettings =
  await getCommunitySettings({
    organizationId,
  });

if (
  !communitySettings ||
  communitySettings.enabled !==
    true
) {
  return res
    .status(403)
    .json({
      message:
        "현재 커뮤니티를 이용할 수 없습니다.",
    });
}

const communityProfile =
  await getCommunityProfile({
    organizationId,
    studentId,
  });

if (
  communityProfile &&
  communityProfile.communityStatus !==
    "active"
) {
  return res
    .status(403)
    .json({
      message:
        "현재 커뮤니티 이용이 제한되어 있습니다.",
    });
}

        /**
         * --------------------------------------------------------
         * 이미지 확인
         * --------------------------------------------------------
         */
        const file =
          req.file;

        if (!file) {
          return res
            .status(400)
            .json({
              message:
                "업로드할 이미지가 없습니다.",
            });
        }

        const allowedMimeTypes =
          new Set([
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/gif",
          ]);

        if (
          !allowedMimeTypes.has(
            file.mimetype
          )
        ) {
          return res
            .status(400)
            .json({
              message:
                "지원하지 않는 이미지 형식입니다.",
            });
        }

        if (
          Number(
            file.size ||
            0
          ) >
          5 *
            1024 *
            1024
        ) {
          return res
            .status(400)
            .json({
              message:
                "이미지는 최대 5MB까지 업로드할 수 있습니다.",
            });
        }

        /**
         * --------------------------------------------------------
         * R2 환경 확인
         * --------------------------------------------------------
         */
        const publicBaseUrl =
          String(
            process.env
              .R2_PUBLIC_BASE_URL ||
            ""
          )
            .trim()
            .replace(
              /\/+$/,
              ""
            );

        const bucketName =
          String(
            process.env
              .R2_BUCKET_NAME ||
            ""
          ).trim();

        if (
          !publicBaseUrl
        ) {
          return res
            .status(500)
            .json({
              message:
                "R2_PUBLIC_BASE_URL 환경변수가 설정되지 않았습니다.",
            });
        }

        if (
          !bucketName
        ) {
          return res
            .status(500)
            .json({
              message:
                "R2_BUCKET_NAME 환경변수가 설정되지 않았습니다.",
            });
        }

        /**
         * --------------------------------------------------------
         * SaaS 저장공간 제한
         * --------------------------------------------------------
         *
         * 학생이 올린 커뮤니티 이미지도
         * 해당 회사 저장공간 사용량에 포함한다.
         */
        const limitStatus =
          await getOrganizationLimitStatus(
            organizationId
          );

        const organization =
          limitStatus.organization as any;

        if (
          !organization ||
          organization.status !==
            "active"
        ) {
          return res
            .status(403)
            .json({
              message:
                "현재 이용이 제한된 회사 계정입니다.",
            });
        }

        const maxStorageMb =
          Number(
            limitStatus
              .limits
              .maxStorageMb ||
            0
          );

        if (
          maxStorageMb >
          0
        ) {
          const currentBytes =
            Number(
              (
                limitStatus
                  .usage as any
              )
                ?.storageUsedBytes ||
              0
            );

          const nextBytes =
            currentBytes +
            Number(
              file.size ||
              0
            );

          const maxBytes =
            maxStorageMb *
            1024 *
            1024;

          if (
            nextBytes >
            maxBytes
          ) {
            return res
              .status(403)
              .json({
                message:
                  `저장공간 제한(${maxStorageMb}MB)을 초과했습니다.`,
              });
          }
        }

        /**
         * --------------------------------------------------------
         * 파일명 정리
         * --------------------------------------------------------
         */
        const decodedOriginalName =
          decodeKoreanFilename(
            file.originalname
          );

        const safeOriginalName =
          sanitizeFilename(
            decodedOriginalName
          );

        const extension =
          path
            .extname(
              safeOriginalName
            )
            .toLowerCase();

        const baseName =
          path.basename(
            safeOriginalName,
            extension
          );

        /**
         * 파일명이 전부 제거되는 경우에도
         * 정상적인 key를 만든다.
         */
        const safeBaseName =
          baseName ||
          "community-image";

        /**
         * --------------------------------------------------------
         * R2 Key
         * --------------------------------------------------------
         *
         * 회사별 + 학생별로 물리적으로도 분리.
         */
        const randomSuffix =
          crypto
            .randomBytes(6)
            .toString(
              "hex"
            );

        const key =
          `org-${organizationId}/student-portal/community/student-${studentId}/` +
          `${Date.now()}_${randomSuffix}_${safeBaseName}${extension}`;

        /**
         * --------------------------------------------------------
         * R2 Upload
         * --------------------------------------------------------
         */
        await s3.send(
          new PutObjectCommand({
            Bucket:
              bucketName,

            Key:
              key,

            Body:
              file.buffer,

            ContentType:
              file.mimetype,
          })
        );

        const publicFileUrl =
          `${publicBaseUrl}/${key
            .split("/")
            .map(
              part =>
                encodeURIComponent(
                  part
                )
            )
            .join("/")}`;

        /**
         * 정상 요청이므로
         * Portal Session 마지막 접근시간 갱신.
         */
        await touchStudentPortalSession({
          sessionId:
            session.id,

          organizationId,
        });

        return res.json({
          success:
            true,

          fileName:
            safeOriginalName,

          fileUrl:
            publicFileUrl,

          mimeType:
            file.mimetype,

          sizeBytes:
            Number(
              file.size ||
              0
            ),
        });
      } catch (
        error: any
      ) {
        console.error(
          "[STUDENT PORTAL COMMUNITY IMAGE UPLOAD ERROR]",
          error
        );

        return res
          .status(500)
          .json({
            message:
              error?.message ||
              "커뮤니티 이미지 업로드 중 오류가 발생했습니다.",
          });
      }
    }
  );

  registerOAuthRoutes(app);

  app.use(
    (
      err: any,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err instanceof multer.MulterError) {
        return res.status(400).json({
          message: err.message || "업로드 오류가 발생했습니다.",
        });
      }

            if (
        err?.message?.includes(
          "지원하지 않는 파일 형식"
        ) ||
        err?.message?.includes(
          "JPG, PNG, WEBP, GIF 이미지만 업로드할 수 있습니다."
        )
      ) {
        return res
          .status(400)
          .json({
            message:
              err.message,
          });
      }

      next(err);
    }
  );


app.get("/og/practice-apply/:slug", (req, res) => {
  const slug = String(req.params.slug || "")
    .trim()
    .toLowerCase();

  if (slug !== "with-one") {
    return res.status(404).send("Not Found");
  }

  const pageUrl =
    "https://edu-crm-five.vercel.app/portal/with-one/practice-apply";

  const imageUrl =
    "https://edu-crm-five.vercel.app/images/practice-support-og.png";

  const title = "실습배정지원센터";
  const description = "현장실습 신청 및 진행 안내";

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300");

  return res.send(`
    <!DOCTYPE html>
    <html lang="ko">
      <head>
        <meta charset="utf-8" />
        <title>${title}</title>
        <meta name="description" content="${description}" />

        <meta property="og:type" content="website" />
        <meta property="og:locale" content="ko_KR" />
        <meta property="og:title" content="${title}" />
        <meta property="og:description" content="${description}" />
        <meta property="og:image" content="${imageUrl}" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:url" content="${pageUrl}" />
        <meta property="og:site_name" content="실습배정지원센터" />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="${title}" />
        <meta name="twitter:description" content="${description}" />
        <meta name="twitter:image" content="${imageUrl}" />
      </head>
      <body>
        <p>실습배정지원센터 현장실습 신청 안내</p>
        <a href="${pageUrl}">신청서 열기</a>
      </body>
    </html>
  `);
});

// 사회복지 통합지원센터 서비스별 카카오톡 OG
app.get("/og/employment-center", (req, res) => {
  const isWelfareDomain =
    req.query.site === "welfareon";

  const origin = isWelfareDomain
    ? "https://welfareon.kr"
    : "https://edu-crm-five.vercel.app";

  const imageBase =
    `${origin}/images/employment-center`;

  const section = String(
    req.query.section || ""
  );

  let targetUrl = isWelfareDomain
    ? `${origin}/`
    : `${origin}/employment-center`;

  let imageUrl =
    `${imageBase}/social-welfare-og.png`;

  let title =
    "사회복지 통합지원센터";

  let description =
    "자격증 신청 예상일부터 일자리, 실습기관, 급여·호봉, 진로·성향 테스트까지 사회복지의 모든 정보를 한곳에서 확인하세요.";

   // 사회복지사 2급 취득 가이드
  if (section === "acquisitionGuide") {
    targetUrl = `${origin}/employment-center/acquisition-guide`;
    imageUrl = `${imageBase}/acquisition-guide/og-acquisition-guide.png`;
    title = "사회복지사 2급, 모든 과정 한눈에 보기";
    description = "수업·실습부터 자격증 신청과 취업 준비까지 한눈에 확인하세요.";
  }

  // 자격증 신청 예상일
  if (section === "certificate") {
    targetUrl =
      `${origin}/employment-center?section=certificate`;

    imageUrl =
      `${imageBase}/og-certificate.png`;

    title =
      "사회복지사 2급 자격증 신청 예상일";

    description =
      "나는 언제 사회복지사 2급을 취득할 수 있을까? 최종학력과 기존 이수과목을 바탕으로 나의 자격증 신청 예상일을 확인해 보세요.";
  }

  // 사회복지사 진로·성향 테스트
  if (section === "careerTest") {
    targetUrl =
      `${origin}/career-test`;

    imageUrl =
      `${imageBase}/og-career-test.png`;

    title =
      "사회복지사 2급 진로·성향 테스트";

    description =
      "나에게 어울리는 사회복지 분야는? 나의 성향을 분석하고 적합한 사회복지 직업과 진로를 확인해 보세요.";
  }

  res.setHeader(
    "Content-Type",
    "text/html; charset=utf-8"
  );

  res.setHeader(
    "Cache-Control",
    "public, max-age=300"
  );

  return res.status(200).send(`
    <!DOCTYPE html>
    <html lang="ko">
      <head>
        <meta charset="UTF-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1"
        />

        <title>${title}</title>

        <meta
          name="description"
          content="${description}"
        />

        <meta property="og:type" content="website" />
        <meta property="og:locale" content="ko_KR" />

        <meta
          property="og:title"
          content="${title}"
        />

        <meta
          property="og:description"
          content="${description}"
        />

        <meta
          property="og:image"
          content="${imageUrl}"
        />

        <meta
          property="og:image:secure_url"
          content="${imageUrl}"
        />

        <meta
          property="og:image:type"
          content="image/png"
        />

        <meta
          property="og:image:alt"
          content="${title}"
        />

        <meta
          property="og:url"
          content="${targetUrl}"
        />

        <meta
          property="og:site_name"
          content="사회복지 통합지원센터"
        />

        <meta
          name="twitter:card"
          content="summary_large_image"
        />

        <meta
          name="twitter:title"
          content="${title}"
        />

        <meta
          name="twitter:description"
          content="${description}"
        />

        <meta
          name="twitter:image"
          content="${imageUrl}"
        />

        <link
          rel="canonical"
          href="${targetUrl}"
        />
      </head>

      <body>
        <h1>${title}</h1>
        <p>${description}</p>

        <a href="${targetUrl}">
          서비스 바로가기
        </a>
      </body>
    </html>
  `);
});

// 사회복지사 2급 취득가이드 카카오톡 미리보기
app.get("/og/social-worker-guide", (_req, res) => {
  const targetUrl =
    "https://edu-crm-five.vercel.app/social-worker-guide";

  const imageUrl =
    "https://edu-crm-five.vercel.app/images/a_clean_professional_clickable_banner_in_korean.png";

  const shareUrl =
  "https://edu-crm-five.vercel.app/social-worker-guide";

  const title =
    "사회복지사 2급, 수업만 들으면 끝일까요?";

  const description =
    "이론수업부터 현장실습·행정절차·자격증 신청까지! 취득 전 꼭 알아야 할 전체 과정";

  res.setHeader("Content-Type", "text/html; charset=utf-8");

  return res.status(200).send(`
    <!DOCTYPE html>
    <html lang="ko">
      <head>
        <meta charset="UTF-8" />
        <title>${title}</title>
        <meta name="description" content="${description}" />

        <meta property="og:type" content="website" />
        <meta property="og:title" content="${title}" />
        <meta property="og:description" content="${description}" />
        <meta property="og:image" content="${imageUrl}" />
        <meta property="og:url" content="${shareUrl}" />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:image" content="${imageUrl}" />

        <meta http-equiv="refresh" content="0;url=${targetUrl}" />
      </head>
      <body>
        <script>
          window.location.replace(${JSON.stringify(targetUrl)});
        </script>
        <a href="${targetUrl}">취득가이드 바로가기</a>
      </body>
    </html>
  `);
});


 app.get("/alpha", (_req, res) => {
  const targetUrl = "https://www.edualpha.co.kr/";
const ogImageUrl = "https://go.withone.kr/images/alpha-og.jpg";
const ogTitle = "알파원격평생교육원";
const ogDescription = "알파원격평생교육원 학습자 전용 등록 페이지입니다.";
const ogPageUrl = "https://go.withone.kr/alpha";

  res.setHeader("Content-Type", "text/html; charset=utf-8");

  res.send(`
    <!DOCTYPE html>
    <html lang="ko">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />

        <title>${ogTitle}</title>
<meta name="description" content="${ogDescription}" />
<link rel="canonical" href="${ogPageUrl}" />

<meta property="og:locale" content="ko_KR" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${ogTitle}" />
<meta property="og:description" content="${ogDescription}" />
<meta property="og:image" content="${ogImageUrl}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:url" content="${ogPageUrl}" />
<meta property="og:site_name" content="위드원 교육" />

<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${ogTitle}" />
<meta name="twitter:description" content="${ogDescription}" />
<meta name="twitter:image" content="${ogImageUrl}" />

<meta http-equiv="refresh" content="1;url=${targetUrl}" />
      </head>
      <body>
        <script>
  setTimeout(() => {
    window.location.replace(${JSON.stringify(targetUrl)});
  }, 1000);
</script>
        <p>이동 중입니다. <a href="${targetUrl}">여기를 클릭</a></p>
      </body>
    </html>
  `);
});

  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = parseInt(process.env.PORT || "3000", 10);

  server.listen(port, "0.0.0.0", () => {
  console.log(`Server running on port ${port}`);
  console.log("Exact CORS allowed origins:", exactAllowedOrigins);

    startWelfareNewsScheduler();
  startContentStudio();
});
}

// 🔔 일정 알림 자동 실행 (1분마다)
setInterval(async () => {
  try {
    const result = await createScheduleNotifications();

    if (result?.count > 0) {
      console.log("[SCHEDULE NOTIFY]", result.count);
    }
  } catch (err) {
    console.error("[SCHEDULE NOTIFY ERROR]", err);
  }
}, 60 * 1000);

startServer().catch((error) => {
  console.error("[SERVER START ERROR]", error);
  process.exit(1);
});