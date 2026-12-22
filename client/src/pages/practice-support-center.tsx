import { ListPagination, useListPagination, useDebouncedListValue } from "@/components/ListPagination";
import React, { useEffect, useMemo, useState } from "react";
import Papa from "papaparse";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { formatPhone } from "@/lib/format";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogDescription,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Phone,
  Search,
  User2,
  School,
  CheckCircle2,
  MapPin,
  Settings2,
  CalendarDays,
  AlertTriangle,
  Plus,
  Trash2,
  UserCheck,
  Loader2,
  ExternalLink,
} from "lucide-react";

import KakaoMapBase from "@/components/KakaoMap";
const KakaoMap: any = KakaoMapBase;

type PracticeCoordinationStatus =
  | "미섭외"
  | "섭외중"
  | "보류"
  | "섭외완료";
type PaymentStatus = "미결제" | "결제";
type FinderItemType = "education" | "institution";

type ExternalPracticeSupportForm = {
  assigneeId: number | null;
  assigneeLoginId: string;
  assigneeName: string;

  clientName: string;
  phone: string;
  course: string;

  inputAddress: string;
  detailAddress: string;

  practiceSemesterLabel: string;
  practiceHours: string;
  practiceDate: string;

  includeEducationCenter: boolean;
  includePracticeInstitution: boolean;

  coordinationStatus:
  | "미섭외"
  | "섭외중"
  | "보류"
  | "섭외완료";

  paymentStatus:
    | "미결제"
    | "결제";

  feeAmount: string;
  paidAt: string;
  note: string;
};

type FinderItem = {
categoryId?: number;
  id: string | number;
  type: FinderItemType;
  name: string;
    representativeName?: string;
  phone?: string;
  websiteUrl?: string | null;
  address?: string;
  price?: string;
  distanceKm?: string | number;
  latitude?: string | number | null;
  longitude?: string | number | null;
practiceAvailabilityType?: "unknown" | "weekday" | "weekend" | "both";
isPartner?: boolean;

  associationManagementNo?: string | null;
  selectionValidFrom?: string | null;
  selectionValidTo?: string | null;
  selectionStatus?: string | null;

  isInactive?: boolean;
  inactiveReason?: string;
  inactiveStartDate?: string | null;
  inactiveEndDate?: string | null;
  hideOnMapWhenInactive?: boolean;
};

declare global {
  interface Window {
    kakao: any;
  }
}

function toNum(v: any) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
) {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

async function waitForKakaoServices(timeout = 6000): Promise<any> {
  return new Promise((resolve, reject) => {
    const started = Date.now();

    const timer = setInterval(() => {
      if (window.kakao?.maps?.services) {
        clearInterval(timer);
        resolve(window.kakao);
        return;
      }

      if (Date.now() - started > timeout) {
        clearInterval(timer);
        reject(new Error("카카오 지도 서비스가 아직 로드되지 않았습니다."));
      }
    }, 100);
  });
}

async function geocodeAddress(
  keywordOrAddress: string
): Promise<{ lat: number; lng: number }> {
  const kakao = await waitForKakaoServices();

  return new Promise((resolve, reject) => {
    const geocoder = new kakao.maps.services.Geocoder();

    geocoder.addressSearch(keywordOrAddress, (result: any[], status: string) => {
      if (status === kakao.maps.services.Status.OK && result?.length) {
        resolve({
          lat: Number(result[0].y),
          lng: Number(result[0].x),
        });
        return;
      }

      const places = new kakao.maps.services.Places();

      places.keywordSearch(
        keywordOrAddress,
        (placeResult: any[], placeStatus: string) => {
          if (
            placeStatus !== kakao.maps.services.Status.OK ||
            !placeResult?.length
          ) {
            reject(new Error("주소 또는 장소명을 찾지 못했습니다."));
            return;
          }

          resolve({
            lat: Number(placeResult[0].y),
            lng: Number(placeResult[0].x),
          });
        }
      );
    });
  });
}

function getTypeLabel(type: FinderItemType) {
  return type === "education" ? "실습교육원" : "실습기관";
}

type PracticeAvailabilityType = "unknown" | "weekday" | "weekend" | "both";

function getPracticeAvailabilityLabel(type?: string | null) {
  switch (type) {
    case "weekday":
      return "주중실습";
    case "weekend":
      return "주말실습";
    case "both":
      return "주중·주말";
    default:
      return "미확인";
  }
}

function getPracticeAvailabilityBadgeClass(type?: string | null) {
  switch (type) {
    case "weekday":
      return "border-sky-200 bg-sky-50 text-sky-700";
    case "weekend":
      return "border-violet-200 bg-violet-50 text-violet-700";
    case "both":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    default:
      return "border-slate-200 bg-slate-100 text-slate-700";
  }
}

function hasSelectionInformation(item: FinderItem) {
  if (item.type !== "institution") return false;

  return !!(
    String(item.selectionStatus || "").trim() ||
    item.selectionValidFrom ||
    item.selectionValidTo
  );
}

function getSelectionStatusLabel(status?: string | null) {
  const value = String(status || "").trim();

  if (!value) return "상태 미확인";
  if (value.includes("취소")) return "선정 취소";
  if (value.includes("정지")) return "선정 정지";
  if (value === "정상") return "정상";

  return value;
}

function getSelectionStatusBadgeClass(status?: string | null) {
  const value = String(status || "").trim();

  if (value.includes("취소")) {
    return "border-red-200 bg-red-50 text-red-700";
  }

  if (value.includes("정지")) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  if (value === "정상") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  return "border-slate-200 bg-slate-100 text-slate-700";
}

function getSelectionValidPeriodText(item: FinderItem) {
  const start = item.selectionValidFrom
    ? formatDateOnly(item.selectionValidFrom)
    : "";

  const end = item.selectionValidTo
    ? formatDateOnly(item.selectionValidTo)
    : "";

  if (start && end) {
    return `${start} ~ ${end}`;
  }

  if (start) {
    return `${start}부터`;
  }

  if (end) {
    return `${end}까지`;
  }

  return "";
}

function matchPracticeAvailabilityFilter(
  itemType: FinderItemType,
  itemAvailability: string | undefined | null,
  filter: string
) {
  if (filter === "전체") return true;

  // 실습교육원은 필터 대상 아님
  if (itemType !== "institution") return true;

  const type = String(itemAvailability || "unknown");

  if (filter === "unknown") return type === "unknown";
  if (filter === "weekday") return type === "weekday" || type === "both";
  if (filter === "weekend") return type === "weekend" || type === "both";
  if (filter === "both") return type === "both";

  return true;
}

function toDateOnly(
  value?: string | Date | null
) {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    return Number.isNaN(
      value.getTime()
    )
      ? null
      : new Date(
          value.getFullYear(),
          value.getMonth(),
          value.getDate()
        );
  }

  const text =
    String(value).trim();

  const dateOnlyMatch =
    text.match(
      /^(\d{4})-(\d{1,2})-(\d{1,2})/
    );

  if (dateOnlyMatch) {
    const year =
      Number(dateOnlyMatch[1]);

    const month =
      Number(dateOnlyMatch[2]);

    const day =
      Number(dateOnlyMatch[3]);

    const date =
      new Date(
        year,
        month - 1,
        day
      );

    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }

    return date;
  }

  const parsedDate =
    new Date(text);

  if (
    Number.isNaN(
      parsedDate.getTime()
    )
  ) {
    return null;
  }

  return new Date(
    parsedDate.getFullYear(),
    parsedDate.getMonth(),
    parsedDate.getDate()
  );
}

function formatDateOnly(
  value?: string | Date | null
) {
  const date =
    toDateOnly(value);

  if (!date) {
    return "";
  }

  return [
    String(
      date.getFullYear()
    ).padStart(4, "0"),

    String(
      date.getMonth() + 1
    ).padStart(2, "0"),

    String(
      date.getDate()
    ).padStart(2, "0"),
  ].join("-");
}

function isFinderItemInactiveNow(item: FinderItem) {
  if (!item.isInactive) return false;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const start = toDateOnly(item.inactiveStartDate);
  const end = toDateOnly(item.inactiveEndDate);

  if (!start && !end) return true;
  if (start && !end) return today >= start;
  if (!start && end) return today <= end;
  return !!(start && end && today >= start && today <= end);
}

function hasFinderInactiveConfig(item: FinderItem) {
  return !!(
    item.isInactive ||
    item.inactiveReason ||
    item.inactiveStartDate ||
    item.inactiveEndDate
  );
}

function getFinderInactiveText(item: FinderItem) {
  if (!hasFinderInactiveConfig(item)) return "";

  const reason = item.inactiveReason?.trim() || "비활성화";
  const start = formatDateOnly(item.inactiveStartDate);
  const end = formatDateOnly(item.inactiveEndDate);

  if (item.inactiveStartDate && item.inactiveEndDate) {
    return `${reason} (${start} ~ ${end})`;
  }

  if (item.inactiveStartDate && !item.inactiveEndDate) {
    return `${reason} (${start}부터 사용 불가)`;
  }

  if (!item.inactiveStartDate && item.inactiveEndDate) {
    return `${reason} (${end}까지 사용 불가)`;
  }

  return reason;
}

function normalizeNumberText(value: string) {
  return String(value || "")
    .replace(/,/g, "")
    .trim();
}

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

function buildPracticeSemesterLabelOptions() {
  const currentYear = new Date().getFullYear();
  const startYear = currentYear - 2;
  const endYear = currentYear + 5;

  const options: string[] = [];

  for (let year = startYear; year <= endYear; year++) {
    options.push(`${year}년 1학기`);
    options.push(`${year}년 2학기`);
  }

  return options;
}

function normalizeBooleanText(value: string) {
  return String(value || "").trim().toLowerCase() === "true";
}

function createEmptyExternalPracticeSupportForm():
  ExternalPracticeSupportForm {
  return {
    assigneeId: null,
    assigneeLoginId: "",
    assigneeName: "",

    clientName: "",
    phone: "",
    course: "",

    inputAddress: "",
    detailAddress: "",

    practiceSemesterLabel: "",
    practiceHours: "160",
    practiceDate: "",

    includeEducationCenter: true,
    includePracticeInstitution: true,

    coordinationStatus: "미섭외",
    paymentStatus: "미결제",

    feeAmount: "0",
    paidAt: "",
    note: "",
  };
}

export default function PracticeSupportCenter() {
  const { user } = useAuth();
  const utils = trpc.useUtils();

  const practiceSemesterLabelOptions = useMemo(
    () => buildPracticeSemesterLabelOptions(),
    []
  );

  const [search, setSearch] = useState("");
const [selectedPracticeMonth, setSelectedPracticeMonth] = useState<string>("전체");
const [statusFilter, setStatusFilter] = useState<string>("전체");
const [showCompletedPractice, setShowCompletedPractice] = useState(false);

  const [selectedRow, setSelectedRow] = useState<any | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const [finderOpen, setFinderOpen] = useState(false);
  const [finderAddress, setFinderAddress] = useState("");
  const [finderIncludeEducationCenter, setFinderIncludeEducationCenter] =
    useState(true);
  const [finderIncludePracticeInstitution, setFinderIncludePracticeInstitution] =
    useState(true);
const [finderEducationCategoryId, setFinderEducationCategoryId] = useState<number | null>(null);
const [finderInstitutionCategoryId, setFinderInstitutionCategoryId] = useState<number | null>(null);
const [finderPracticeAvailabilityFilter, setFinderPracticeAvailabilityFilter] =
  useState<string>("전체");
const [finderRecommendedEducationCategoryId, setFinderRecommendedEducationCategoryId] =
  useState<number | null>(null);
const [finderRecommendedInstitutionCategoryId, setFinderRecommendedInstitutionCategoryId] =
  useState<number | null>(null);
  const [finderTargetRow, setFinderTargetRow] = useState<any | null>(null);
  const [finderSearchTrigger, setFinderSearchTrigger] = useState(0);
  const [finderResults, setFinderResults] = useState<FinderItem[]>([]);
  const [selectedFinderItem, setSelectedFinderItem] = useState<FinderItem | null>(
    null
  );
  const [isFinderSearching, setIsFinderSearching] = useState(false);

  const [finderSearchPoint, setFinderSearchPoint] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [finderResolvedAddress, setFinderResolvedAddress] = useState("");

  const [finderSettingsItem, setFinderSettingsItem] = useState<FinderItem | null>(
    null
  );
  const [finderInactiveEnabled, setFinderInactiveEnabled] = useState(false);
  const [finderInactiveStartDate, setFinderInactiveStartDate] = useState("");
  const [finderInactiveEndDate, setFinderInactiveEndDate] = useState("");
  const [finderInactiveReason, setFinderInactiveReason] = useState("");
  const [finderHideOnMapWhenInactive, setFinderHideOnMapWhenInactive] =
    useState(true);

const isHostManager =
  user?.role === "admin" ||
  user?.role === "host" ||
  user?.role === "superhost" ||
  (Number(user?.organizationId || 0) === 1 &&
    Number(user?.id || 0) === 15);

const canManagePartnerPrice =
  user?.role === "host" || user?.role === "superhost";

const canCreateExternal =
  user?.role === "admin" ||
  user?.role === "host";

const canManageEducationPartner =
  user?.role === "host" || user?.role === "superhost";

const [createExternalOpen, setCreateExternalOpen] =
  useState(false);

const [assigneeSearchText, setAssigneeSearchText] =
  useState("");

const [externalForm, setExternalForm] =
  useState<ExternalPracticeSupportForm>(
    createEmptyExternalPracticeSupportForm
  );

const [masterOpen, setMasterOpen] = useState(false);
const [masterListType, setMasterListType] = useState<"education" | "institution">("education");
const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
const [filterCategory, setFilterCategory] = useState<{
  type: "education" | "institution";
  id: number;
} | null>(null);

const [newCategoryName, setNewCategoryName] = useState("");
const [categoryManageOpen, setCategoryManageOpen] = useState(false);

const [csvText, setCsvText] = useState("");
const [isCsvDragOver, setIsCsvDragOver] = useState(false);
const [csvMode, setCsvMode] = useState<"append" | "replace">("append");
const [deactivateOpen, setDeactivateOpen] = useState(false);
const [partnerPriceOpen, setPartnerPriceOpen] = useState(false);
const [partnerPriceDrafts, setPartnerPriceDrafts] = useState<Record<string, string>>({});
const [bulkInactiveReason, setBulkInactiveReason] = useState("일괄 비활성화");
const [bulkInactiveStartDate, setBulkInactiveStartDate] = useState("");
const [bulkInactiveEndDate, setBulkInactiveEndDate] = useState("");
const [bulkHideOnMapWhenInactive, setBulkHideOnMapWhenInactive] = useState(true);

const [deleteTarget, setDeleteTarget] = useState<FinderItem | null>(null);
const [csvPreviewRows, setCsvPreviewRows] = useState<string[][]>([]);
const [csvUploadSummary, setCsvUploadSummary] = useState<{
  mode: "append" | "replace";
  total: number;
  created: number;
  updated: number;
  failed: number;
  failedRows: Array<{ rowIndex: number; name?: string; address?: string; reason: string }>;
} | null>(null);

const normalizedAssigneeSearch =
  assigneeSearchText.trim();

const {
  data: assigneeSearchResults = [],
  isFetching: isAssigneeSearching,
} = trpc.users.searchAssignable.useQuery(
  {
    username:
      normalizedAssigneeSearch,
  },
  {
    enabled:
      createExternalOpen &&
      canCreateExternal &&
      normalizedAssigneeSearch.length >= 2,

    staleTime:
      1000 * 30,

    refetchOnWindowFocus:
      false,
    }
);


const term = useDebouncedListValue(search).trim();
const pageFilters = {
  month: selectedPracticeMonth === "전체" ? undefined : selectedPracticeMonth,
  search: term || undefined,
  status: statusFilter as "전체" | "미섭외" | "섭외중" | "보류" | "섭외완료",
  showCompleted: showCompletedPractice,
};
const pager = useListPagination(JSON.stringify([user?.id, pageFilters]));
const pageQuery = trpc.practiceSupport.listPage.useQuery({...pageFilters,page:pager.page,pageSize:pager.pageSize}, {refetchOnWindowFocus:false});
const {isLoading} = pageQuery;
const {data: practiceMonths = []} = trpc.practiceSupport.monthOptions.useQuery(undefined, {staleTime: 1000*60*5, refetchOnWindowFocus:false});

  const {
  data: educationCenterDb = [],
  refetch: refetchEducationCenters,
} = trpc.practiceEducationCenter.list.useQuery(undefined, {
  enabled: masterOpen || finderOpen || deactivateOpen || partnerPriceOpen,
  staleTime: 1000 * 60 * 5,
refetchOnMount: false,
refetchOnWindowFocus: false,
});

const {
  data: practiceInstitutionDbRaw = [],
  refetch: refetchPracticeInstitutions,
} = trpc.practiceInstitution.list.useQuery(undefined, {
  enabled: masterOpen || finderOpen || deactivateOpen,
  staleTime: 1000 * 60 * 5,
refetchOnMount: false,
refetchOnWindowFocus: false,
});

const practiceInstitutionDb = useMemo(
  () =>
    (practiceInstitutionDbRaw as any[]).filter(
      (item) => String(item.institutionType ?? "institution") === "institution"
    ),
  [practiceInstitutionDbRaw]
);

const {
  data: educationCategories = [],
  refetch: refetchEducationCategories,
} = trpc.practiceListCategory.list.useQuery(
  { listType: "education" },
  {
    staleTime: 1000 * 60 * 5,
refetchOnMount: false,
refetchOnWindowFocus: false,
  }
);

const {
  data: institutionCategories = [],
  refetch: refetchInstitutionCategories,
} = trpc.practiceListCategory.list.useQuery(
  { listType: "institution" },
  {
    staleTime: 1000 * 60 * 5,
refetchOnMount: false,
refetchOnWindowFocus: false,
  }
);

const createExternalPracticeSupportMut =
  trpc.practiceSupport.createExternal.useMutation({
    onSuccess: async () => {
      await Promise.all([utils.practiceSupport.list.invalidate(), utils.practiceSupport.listPage.invalidate(), utils.practiceSupport.monthOptions.invalidate()]);

      toast.success(
        "실습배정지원 요청이 신규 등록되었습니다."
      );

      setCreateExternalOpen(false);
      setAssigneeSearchText("");
      setExternalForm(
        createEmptyExternalPracticeSupportForm()
      );
    },

    onError: (e) => {
      toast.error(
        e.message ||
        "실습배정지원 요청 신규등록에 실패했습니다."
      );
    },
  });

const deletePracticeSupportMut =
  trpc.practiceSupport.delete.useMutation({
    onSuccess: async () => {
      await Promise.all([utils.practiceSupport.list.invalidate(), utils.practiceSupport.listPage.invalidate(), utils.practiceSupport.monthOptions.invalidate()]);

      toast.success(
        "실습배정지원 요청이 삭제되었습니다."
      );

      setDetailOpen(false);
      setSelectedRow(null);
    },

    onError: (e) => {
      toast.error(
        e.message ||
        "실습배정지원 요청 삭제에 실패했습니다."
      );
    },
  });


  const updatePracticeSupportMut = trpc.practiceSupport.update.useMutation({
  onSuccess: async () => {
    await Promise.all([utils.practiceSupport.list.invalidate(), utils.practiceSupport.listPage.invalidate(), utils.practiceSupport.monthOptions.invalidate()]);
    toast.success("실습배정지원센터 정보가 수정되었습니다.");
    setDetailOpen(false);
    setSelectedRow(null);
  },
  onError: (e) => toast.error(e.message),
});

const upsertPracticeSupportByStudentMut =
  trpc.practiceSupport.upsertByStudent.useMutation({
    onSuccess: async () => {
      await Promise.all([utils.practiceSupport.list.invalidate(), utils.practiceSupport.listPage.invalidate(), utils.practiceSupport.monthOptions.invalidate()]);
      toast.success("실습배정지원센터 요청이 생성/저장되었습니다.");
    },
    onError: (e) => toast.error(e.message),
  });

const patchPracticeRow = async (row: any, patch: Record<string, any>) => {
  const requestId = Number(row?.practiceSupportRequestId || row?.id || 0);
  const hasRequest = requestId > 0;

    if (hasRequest) {
    console.log("[practiceSupport.patch]", {
      rowId:
        row?.id,

      practiceSupportRequestId:
        row?.practiceSupportRequestId,

      sourceType:
        row?.sourceType,

      requestId,
      patch,
    });

    await updatePracticeSupportMut.mutateAsync({
      id:
        requestId,

      sourceType:
        row?.sourceType === "external"
          ? "external"
          : "student",

      ...patch,
    } as any);

    return;
  }

  const studentId = Number(row?.studentId || 0);
  const semesterId = null;
  const assigneeId = Number(row?.assigneeId || row?.studentAssigneeId || 0);

  const clientName = String(row?.clientName || row?.studentClientName || "").trim();
  const phone = String(row?.phone || row?.studentPhone || "").trim();
  const course = String(
    row?.course || row?.semesterCourse || row?.planDesiredCourse || ""
  ).trim();

  if (!studentId || !assigneeId || !clientName || !phone || !course) {
    throw new Error("실습배정 요청 생성에 필요한 학생 기본 정보가 부족합니다.");
  }

  await upsertPracticeSupportByStudentMut.mutateAsync({
    studentId,
    semesterId: null,
    assigneeId,
    clientName,
    phone,
    course,
    inputAddress:
      patch.inputAddress !== undefined
        ? patch.inputAddress
        : row?.inputAddress || row?.studentAddress || null,
    detailAddress:
      patch.detailAddress !== undefined
        ? patch.detailAddress
        : row?.detailAddress || row?.studentDetailAddress || null,
    assigneeName: row?.assigneeName || row?.userName || null,
        managerName:
      patch.managerName !== undefined
        ? patch.managerName
        : row?.managerName || row?.assigneeName || row?.userName || null,

    practiceSemesterLabel:
      patch.practiceSemesterLabel !== undefined
        ? patch.practiceSemesterLabel
        : row?.practiceSemesterLabel || null,

    practiceHours:
      patch.practiceHours !== undefined
        ? patch.practiceHours
        : row?.practiceHours ?? row?.planPracticeHours ?? null,
    practiceDate:
      patch.practiceDate !== undefined
        ? patch.practiceDate
        : row?.practiceDate || row?.planPracticeDate || null,
    includeEducationCenter:
      patch.includeEducationCenter !== undefined
        ? patch.includeEducationCenter
        : Boolean(row?.includeEducationCenter ?? true),
    includePracticeInstitution:
      patch.includePracticeInstitution !== undefined
        ? patch.includePracticeInstitution
        : Boolean(row?.includePracticeInstitution ?? true),
    coordinationStatus:
      patch.coordinationStatus !== undefined
        ? patch.coordinationStatus
        : (row?.coordinationStatus || row?.semesterPracticeStatus || "미섭외"),
  } as any);
};

  const updateEducationAvailabilityMut =
    trpc.practiceEducationCenter.updateAvailability.useMutation({
      onSuccess: async () => {
        await Promise.all([
          utils.practiceEducationCenter.list.invalidate(),
        ]);
        toast.success("실습교육원 비활성화 설정이 저장되었습니다.");
      },
      onError: (e) => toast.error(e.message || "실습교육원 설정 저장 실패"),
    });

const updateEducationPartnerMut =
  trpc.practiceEducationCenter.updatePartner.useMutation({
    onSuccess: async () => {
      await utils.practiceEducationCenter.list.invalidate();
      await refetchEducationCenters();
      toast.success("협약교육원 설정이 저장되었습니다.");
    },
    onError: (e) => toast.error(e.message || "협약교육원 설정 저장 실패"),
  });

const updateEducationPartnerPriceMut =
  trpc.practiceEducationCenter.updatePartnerPrice.useMutation({
    onSuccess: async () => {
      await utils.practiceEducationCenter.list.invalidate();
      await refetchEducationCenters();
      toast.success("협약교육원 단가가 저장되었습니다.");
    },
    onError: (e) => toast.error(e.message || "협약교육원 단가 저장 실패"),
  });



  const updateInstitutionAvailabilityMut =
    trpc.practiceInstitution.updateAvailability.useMutation({
      onSuccess: async () => {
        await Promise.all([
          utils.practiceInstitution.list.invalidate(),
        ]);
        toast.success("실습기관 비활성화 설정이 저장되었습니다.");
      },
      onError: (e) => toast.error(e.message || "실습기관 설정 저장 실패"),
    });

const updateInstitutionPracticeAvailabilityMut =
  trpc.practiceInstitution.updatePracticeAvailability.useMutation({
    onSuccess: async () => {
      await utils.practiceInstitution.list.invalidate();
      await refetchPracticeInstitutions();
      toast.success("실습 가능 유형이 저장되었습니다.");
    },
    onError: (e) => toast.error(e.message || "실습 가능 유형 저장 실패"),
  });

const bulkCreateEducationCentersMut =
  trpc.practiceEducationCenter.bulkCreate.useMutation({
    onSuccess: async (result) => {
      await utils.practiceEducationCenter.list.invalidate();
      toast.success("실습교육원 CSV 등록이 완료되었습니다.");
      setCsvText("");
setCsvPreviewRows([]);
setIsCsvDragOver(false);
setCsvUploadSummary(result as any);
    },
    onError: (e) => toast.error(e.message || "실습교육원 CSV 등록 실패"),
  });

const bulkDeactivateEducationCentersMut =
  trpc.practiceEducationCenter.bulkDeactivate.useMutation({
    onSuccess: async () => {
      await utils.practiceEducationCenter.list.invalidate();
      toast.success("실습교육원 전체 비활성화가 완료되었습니다.");
      setDeactivateOpen(false);
    },
    onError: (e) => toast.error(e.message || "실습교육원 전체 비활성화 실패"),
  });

const bulkCreateInstitutionsMut =
  trpc.practiceInstitution.bulkCreate.useMutation({
    onSuccess: async (result) => {
      await utils.practiceInstitution.list.invalidate();
      await refetchPracticeInstitutions();
      toast.success("실습기관 CSV 등록이 완료되었습니다.");
      setCsvText("");
      setCsvPreviewRows([]);
      setIsCsvDragOver(false);
      setCsvUploadSummary(result as any);
    },
    onError: (e) => toast.error(e.message || "실습기관 CSV 등록 실패"),
  });

const bulkDeactivateInstitutionsMut =
  trpc.practiceInstitution.bulkDeactivate.useMutation({
    onSuccess: async () => {
      await utils.practiceInstitution.list.invalidate();
      await refetchPracticeInstitutions();
      toast.success("실습기관 전체 비활성화가 완료되었습니다.");
      setDeactivateOpen(false);
    },
    onError: (e) => toast.error(e.message || "실습기관 전체 비활성화 실패"),
  });

const deleteEducationCenterMut =
  trpc.practiceEducationCenter.delete.useMutation({
    onSuccess: async () => {
      await utils.practiceEducationCenter.list.invalidate();
      toast.success("실습교육원이 삭제되었습니다.");
      setDeleteTarget(null);
    },
    onError: (e) => toast.error(e.message || "실습교육원 삭제 실패"),
  });

const fixEducationCoordsMut =
  trpc.practiceEducationCenter.fixCoords.useMutation({
    onSuccess: (res) => {
      toast.success(
        `좌표 보정 완료 (${res.success}/${res.total})`
      );
      utils.practiceEducationCenter.list.invalidate();
    },
  });

const fixInstitutionCoordsMut =
  trpc.practiceInstitution.fixCoords.useMutation({
    onSuccess: async (res) => {
      toast.success(
        `좌표 보정 완료 (${res.success}/${res.total})`
      );
      await utils.practiceInstitution.list.invalidate();
      await refetchPracticeInstitutions();
    },
  });

const deleteInstitutionMut =
  trpc.practiceInstitution.delete.useMutation({
    onSuccess: async () => {
      await utils.practiceInstitution.list.invalidate();
      await refetchPracticeInstitutions();
      toast.success("실습기관이 삭제되었습니다.");
      setDeleteTarget(null);
    },
    onError: (e) => toast.error(e.message || "실습기관 삭제 실패"),
  });

const createCategoryMut = trpc.practiceListCategory.create.useMutation({
  onSuccess: async () => {
    await Promise.all([
      utils.practiceListCategory.list.invalidate(),
    ]);
    toast.success("리스트가 추가되었습니다.");
    setNewCategoryName("");
  },
  onError: (e) => toast.error(e.message || "리스트 추가 실패"),
});

const formatPracticeMonthLabel = (value: string) => {
  if (!value || value === "전체") return value;

  const raw = String(value).trim();
  const match = raw.match(/^(\d{4})-(\d{2})$/);
  if (!match) return raw;

  return `${match[1]}년 ${Number(match[2])}월`;
};

const practiceMonthOptions = ["전체", ...practiceMonths];
const filteredList = pageQuery.data?.rows ?? [];

const handleStatCardClick = (
  nextStatus:
    | "전체"
    | "미섭외"
    | "섭외중"
    | "보류"
    | "섭외완료"
) => {
  setStatusFilter(nextStatus);
};

const stats = pageQuery.data?.stats ?? {total:0,pending:0,progressing:0,onHold:0,completed:0};

  const openDetail = (row: any) => {
    setSelectedRow({
      ...row,
      coordinationStatus: row.coordinationStatus || "미섭외",
      paymentStatus: row.paymentStatus || "미결제",
      inputAddress: row.inputAddress || "",
      detailAddress: row.detailAddress || "",
      managerName: row.managerName || row.assigneeName || "",
            practiceHours:
        row.practiceHours?.toString?.() || row.practiceHours || "",

      practiceSemesterLabel:
        row.practiceSemesterLabel || "",

      practiceDate:
        row.practiceDate || "",
      selectedEducationCenterId: row.selectedEducationCenterId || undefined,
      selectedEducationCenterName: row.selectedEducationCenterName || "",
      selectedEducationCenterAddress: row.selectedEducationCenterAddress || "",
      selectedEducationCenterDistanceKm:
        row.selectedEducationCenterDistanceKm?.toString?.() ||
        row.selectedEducationCenterDistanceKm ||
        "",
      selectedPracticeInstitutionId: row.selectedPracticeInstitutionId || undefined,
      selectedPracticeInstitutionName: row.selectedPracticeInstitutionName || "",
      selectedPracticeInstitutionAddress:
        row.selectedPracticeInstitutionAddress || "",
      selectedPracticeInstitutionDistanceKm:
        row.selectedPracticeInstitutionDistanceKm?.toString?.() ||
        row.selectedPracticeInstitutionDistanceKm ||
        "",
      feeAmount: row.feeAmount?.toString?.() || row.feeAmount || "0",
      note: row.note || "",
    });
    setDetailOpen(true);
  };

  const saveDetail = async () => {
  if (
    selectedRow?.paymentStatus === "결제" &&
    Number(selectedRow?.feeAmount || 0) < 0
  ) {
    toast.error("금액은 0원 이상이어야 합니다.");
    return;
  }

  if (!selectedRow) return;

if (
  selectedRow.sourceType === "external"
) {
  const clientName =
    String(
      selectedRow.clientName || ""
    ).trim();

  const phone =
    String(
      selectedRow.phone || ""
    ).replace(/\D/g, "");

  if (!clientName) {
    toast.error(
      "이름을 입력해주세요."
    );
    return;
  }

  if (
    phone.length < 10 ||
    phone.length > 11
  ) {
    toast.error(
      "올바른 연락처를 입력해주세요."
    );
    return;
  }
}

if (!String(selectedRow.practiceSemesterLabel || "").trim()) {
  toast.error("학기구분을 선택해주세요.");
  return;
}

  try {
    await patchPracticeRow(selectedRow, {
  ...(selectedRow.sourceType === "external"
    ? {
        clientName:
          String(
            selectedRow.clientName || ""
          ).trim(),

        phone:
          String(
            selectedRow.phone || ""
          ).replace(/\D/g, ""),

        course:
          String(
            selectedRow.course || ""
          ).trim() || null,
      }
    : {}),

  inputAddress:
    String(
      selectedRow.inputAddress || ""
    ).trim() || null,

  detailAddress:
    String(
      selectedRow.detailAddress || ""
    ).trim() || null,

  managerName:
    String(
      selectedRow.managerName || ""
    ).trim() || null,

  practiceSemesterLabel:
    String(
      selectedRow.practiceSemesterLabel || ""
    ).trim() || null,

  practiceHours:
    String(
      selectedRow.practiceHours || ""
    ).trim()
      ? Number(selectedRow.practiceHours)
      : null,

  practiceDate:
    selectedRow.practiceDate || null,

  coordinationStatus:
    selectedRow.coordinationStatus as PracticeCoordinationStatus,

  includeEducationCenter:
    !!selectedRow.includeEducationCenter,

  includePracticeInstitution:
    !!selectedRow.includePracticeInstitution,

  selectedEducationCenterId:
    selectedRow.selectedEducationCenterId
      ? Number(
          selectedRow.selectedEducationCenterId
        )
      : null,

  selectedEducationCenterName:
    selectedRow.selectedEducationCenterName ||
    null,

  selectedEducationCenterAddress:
    selectedRow.selectedEducationCenterAddress ||
    null,

  selectedEducationCenterDistanceKm:
    selectedRow.selectedEducationCenterDistanceKm ||
    null,

  selectedPracticeInstitutionId:
    selectedRow.selectedPracticeInstitutionId
      ? Number(
          selectedRow.selectedPracticeInstitutionId
        )
      : null,

  selectedPracticeInstitutionName:
    selectedRow.selectedPracticeInstitutionName ||
    null,

  selectedPracticeInstitutionAddress:
    selectedRow.selectedPracticeInstitutionAddress ||
    null,

  selectedPracticeInstitutionDistanceKm:
    selectedRow.selectedPracticeInstitutionDistanceKm ||
    null,

  feeAmount:
    String(
      selectedRow.feeAmount || "0"
    ).replace(/[^0-9]/g, "") || "0",

  paymentStatus:
    selectedRow.paymentStatus || "미결제",

  paidAt:
  selectedRow.paymentStatus === "결제"
    ? selectedRow.paidAt
      ? String(selectedRow.paidAt).slice(0, 10)
      : getTodayDateString()
    : null,

  note:
    String(
      selectedRow.note || ""
    ).trim() || null,
});

    setDetailOpen(false);
    setSelectedRow(null);
  } catch (e: any) {
    toast.error(e.message || "실습배정 저장 중 오류가 발생했습니다.");
  }
};

  const handleQuickCoordinationChange = async (
  row: any,
  nextStatus: PracticeCoordinationStatus
) => {
  try {
    await patchPracticeRow(row, {
      coordinationStatus: nextStatus,
    });
  } catch (e: any) {
    toast.error(e.message || "실습섭외 상태 저장 중 오류가 발생했습니다.");
  }
};

  const handleQuickPaymentChange = async (row: any, nextStatus: PaymentStatus) => {
  if (nextStatus === "결제" && Number(row.feeAmount || 0) < 0) {
    toast.error("금액은 0원 이상이어야 합니다.");
    return;
  }

  try {
    if (nextStatus === "결제") {
      await patchPracticeRow(row, {
        paymentStatus: "결제",
        paidAt: row.paidAt ? String(row.paidAt).slice(0, 10) : getTodayDateString(),
      });
      return;
    }

    if (nextStatus === "미결제") {
      await patchPracticeRow(row, {
        paymentStatus: "미결제",
        paidAt: null,
      });
      return;
    }

    await patchPracticeRow(row, {
      paymentStatus: nextStatus,
    });
  } catch (e: any) {
    toast.error(e.message || "결제 상태 저장 중 오류가 발생했습니다.");
  }
};

const openExternalCreateDialog = () => {
  if (!canCreateExternal) {
    toast.error(
      "관리자 또는 호스트만 직접등록할 수 있습니다."
    );
    return;
  }

  setExternalForm(
    createEmptyExternalPracticeSupportForm()
  );

  setAssigneeSearchText("");
  setCreateExternalOpen(true);
};

const closeExternalCreateDialog = () => {
  if (
    createExternalPracticeSupportMut.isPending
  ) {
    return;
  }

  setCreateExternalOpen(false);
  setAssigneeSearchText("");

  setExternalForm(
    createEmptyExternalPracticeSupportForm()
  );
};

const selectExternalAssignee = (
  row: any
) => {
  const assigneeId =
    Number(row?.id || 0);

  if (!assigneeId) {
    toast.error(
      "담당자 정보가 올바르지 않습니다."
    );
    return;
  }

  const loginId =
    String(
      row?.loginId ||
      row?.username ||
      ""
    ).trim();

  const name =
    String(
      row?.name ||
      row?.userName ||
      ""
    ).trim();

  setExternalForm((prev) => ({
    ...prev,

    assigneeId,

    assigneeLoginId:
      loginId,

    assigneeName:
      name,
  }));
};

const submitExternalPracticeSupport =
  async () => {
    const clientName =
      externalForm.clientName.trim();

    const phone =
      externalForm.phone.replace(
        /\D/g,
        ""
      );

    const course =
      externalForm.course.trim();

    if (!externalForm.assigneeId) {
      toast.error(
        "담당자를 검색하여 선택해주세요."
      );
      return;
    }

    if (!clientName) {
      toast.error(
        "이름을 입력해주세요."
      );
      return;
    }

    if (
      phone.length < 10 ||
      phone.length > 11
    ) {
      toast.error(
        "올바른 연락처를 입력해주세요."
      );
      return;
    }

if (
  !externalForm.practiceSemesterLabel
    .trim()
) {
  toast.error(
    "학기구분을 선택해주세요."
  );
  return;
}

    const practiceHours =
      externalForm.practiceHours
        ? Number(
            externalForm.practiceHours
          )
        : null;

    if (
      practiceHours !== null &&
      (
        !Number.isFinite(
          practiceHours
        ) ||
        practiceHours < 0
      )
    ) {
      toast.error(
        "실습시간을 올바르게 입력해주세요."
      );
      return;
    }

    const feeAmount =
      String(
        externalForm.feeAmount ||
        "0"
      ).replace(
        /[^0-9]/g,
        ""
      ) || "0";

    await createExternalPracticeSupportMut.mutateAsync({
      assigneeId:
        externalForm.assigneeId,

      clientName,
      phone,
      course:
  course || null,

      inputAddress:
        externalForm.inputAddress.trim() ||
        null,

      detailAddress:
        externalForm.detailAddress.trim() ||
        null,

      practiceSemesterLabel:
  externalForm.practiceSemesterLabel,

      practiceHours,

      practiceDate:
        externalForm.practiceDate ||
        null,

      includeEducationCenter:
        externalForm.includeEducationCenter,

      includePracticeInstitution:
        externalForm.includePracticeInstitution,

      coordinationStatus:
        externalForm.coordinationStatus,

      paymentStatus:
        externalForm.paymentStatus,

      feeAmount,

      paidAt:
        externalForm.paymentStatus ===
          "결제"
          ? externalForm.paidAt ||
            getTodayDateString()
          : null,

      note:
        externalForm.note.trim() ||
        null,
    } as any);
  };

const deletePracticeSupportRow = (
  row: any
) => {
  const id =
    Number(
      row?.practiceSupportRequestId ||
      row?.id ||
      0
    );

  if (!id) {
    toast.error(
      "삭제할 실습배정 요청 ID가 없습니다."
    );
    return;
  }

  const ok =
    window.confirm(
      "이 실습배정지원 요청을 삭제할까요?"
    );

  if (!ok) {
    return;
  }

  deletePracticeSupportMut.mutate({
    id,

    sourceType:
      row?.sourceType === "external"
        ? "external"
        : "student",
  } as any);
};

  const buildFinderBaseResults = (row?: any | null): FinderItem[] => {
    const result: FinderItem[] = [];

    if (finderIncludeEducationCenter && row?.selectedEducationCenterName) {
      result.push({
        id: row.selectedEducationCenterId || `education-${row.id}`,
        type: "education",
        name: row.selectedEducationCenterName,
        address: row.selectedEducationCenterAddress || "",
        distanceKm: row.selectedEducationCenterDistanceKm || "",
      });
    }

    if (finderIncludePracticeInstitution && row?.selectedPracticeInstitutionName) {
      result.push({
        id: row.selectedPracticeInstitutionId || `institution-${row.id}`,
        type: "institution",
        name: row.selectedPracticeInstitutionName,
        address: row.selectedPracticeInstitutionAddress || "",
        distanceKm: row.selectedPracticeInstitutionDistanceKm || "",
      });
    }

    return result;
  };

const findCategoryIdByCourseKeyword = (
  categories: any[],
  courseText: string,
  keywords: string[]
) => {
  const lowerCourse = String(courseText || "").toLowerCase();

  const matchedKeyword = keywords.find((kw) =>
    lowerCourse.includes(String(kw).toLowerCase())
  );

  if (!matchedKeyword) return null;

  const matchedCategory = categories.find((cat: any) =>
    String(cat.name || "").toLowerCase().includes(String(matchedKeyword).toLowerCase())
  );

  return matchedCategory ? Number(matchedCategory.id) : null;
};

const applyRecommendedFinderCategory = (row?: any | null) => {
  const courseText = String(row?.course || row?.desiredCourse || "").trim();
  if (!courseText) return;

  const institutionCategoryId =
    findCategoryIdByCourseKeyword(institutionCategories, courseText, [
      "사회복지사",
      "보육교사",
      "한국어교원",
    ]);

  const educationCategoryId =
    findCategoryIdByCourseKeyword(educationCategories, courseText, [
      "사회복지사",
      "보육교사",
      "한국어교원",
    ]);

  if (institutionCategoryId) {
  setFinderInstitutionCategoryId(institutionCategoryId);
  setFinderRecommendedInstitutionCategoryId(institutionCategoryId);
}

if (educationCategoryId) {
  setFinderEducationCategoryId(educationCategoryId);
  setFinderRecommendedEducationCategoryId(educationCategoryId);
}
};

  const openFinder = async (row?: any | null) => {
  try {
    let targetRow = row || null;

    if (targetRow) {
      const hasRequest = Number(targetRow.id || targetRow.practiceSupportRequestId || 0) > 0;

      if (!hasRequest) {
        await patchPracticeRow(targetRow, {});
        await Promise.all([utils.practiceSupport.list.invalidate(), utils.practiceSupport.listPage.invalidate(), utils.practiceSupport.monthOptions.invalidate()]);

        const latestList = await utils.practiceSupport.list.fetch();
        const matched = (latestList || []).find(
          (item: any) =>
            Number(item.studentId) === Number(targetRow.studentId) &&
            Number(item.semesterId || 0) === Number(targetRow.semesterId || 0)
        );

        if (matched) {
          targetRow = matched;
        }
      }
    }

    await Promise.all([
      refetchPracticeInstitutions(),
      refetchEducationCenters(),
      refetchInstitutionCategories(),
      refetchEducationCategories(),
    ]);

    const baseAddress = targetRow?.inputAddress || targetRow?.address || "";

    setFinderTargetRow(targetRow || null);
    setFinderAddress(baseAddress.trim());
    setFinderIncludeEducationCenter(true);
    setFinderIncludePracticeInstitution(true);
    setFinderEducationCategoryId(null);
    setFinderInstitutionCategoryId(null);
setFinderPracticeAvailabilityFilter("전체");
    setFinderRecommendedEducationCategoryId(null);
    setFinderRecommendedInstitutionCategoryId(null);
    setFilterCategory(null);

    applyRecommendedFinderCategory(targetRow);

    setFinderResults(buildFinderBaseResults(targetRow));
    setSelectedFinderItem(null);
    setFinderSearchPoint(null);
    setFinderResolvedAddress("");
    setFinderSettingsItem(null);
    setFinderOpen(true);
  } catch (e: any) {
    toast.error(e.message || "실습찾기 준비 중 오류가 발생했습니다.");
  }
};

  const openFinderSettings = (item: FinderItem) => {
    setFinderSettingsItem(item);
    setFinderInactiveEnabled(!!item.isInactive);
    setFinderInactiveStartDate(String(item.inactiveStartDate || "").slice(0, 10));
    setFinderInactiveEndDate(String(item.inactiveEndDate || "").slice(0, 10));
    setFinderInactiveReason(item.inactiveReason || "");
    setFinderHideOnMapWhenInactive(item.hideOnMapWhenInactive ?? true);
  };

  const applyFinderItemLocalPatch = (
    itemId: string | number,
    itemType: FinderItemType,
    patch: Partial<FinderItem>
  ) => {
    setFinderResults((prev) =>
      prev.map((item) =>
        String(item.id) === String(itemId) && item.type === itemType
          ? { ...item, ...patch }
          : item
      )
    );

    setSelectedFinderItem((prev) => {
      if (!prev) return prev;
      if (String(prev.id) !== String(itemId) || prev.type !== itemType) return prev;
      return { ...prev, ...patch };
    });

    setFinderSettingsItem((prev) => {
      if (!prev) return prev;
      if (String(prev.id) !== String(itemId) || prev.type !== itemType) return prev;
      return { ...prev, ...patch };
    });
  };

const handlePracticeAvailabilityChange = async (
  item: FinderItem,
  practiceAvailabilityType: PracticeAvailabilityType
) => {
  if (item.type !== "institution") return;

  try {
    applyFinderItemLocalPatch(item.id, item.type, {
      practiceAvailabilityType,
    });

    await updateInstitutionPracticeAvailabilityMut.mutateAsync({
      id: Number(item.id),
      practiceAvailabilityType,
    });
  } catch (e: any) {
    toast.error(e?.message || "실습 가능 유형 저장 중 오류가 발생했습니다.");
  }
};

const handleEducationPartnerChange = async (
  item: FinderItem,
  isPartner: boolean
) => {
  if (item.type !== "education") return;

  try {
    applyFinderItemLocalPatch(item.id, item.type, {
      isPartner,
    });

    await updateEducationPartnerMut.mutateAsync({
      id: Number(item.id),
      isPartner,
    });
  } catch (e: any) {
    applyFinderItemLocalPatch(item.id, item.type, {
      isPartner: !isPartner,
    });

    toast.error(e?.message || "협약교육원 설정 중 오류가 발생했습니다.");
  }
};

const hasFinderApplyTarget = !!selectedRow?.id || !!finderTargetRow?.id;

const parseCsvLines = (text: string) => {
  const parsed = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), {
    skipEmptyLines: true,
  });

  if (parsed.errors?.length) {
    console.warn("[CSV PARSE ERROR]", parsed.errors);
  }

  return (parsed.data || []).map((row) =>
    (row || []).map((col) => String(col ?? "").trim())
  );
};

const getSampleCsvText = () => {
  if (masterListType === "education") {
    return [
      "이름,전화번호,주소,상세주소,금액,위도,경도,담당자명,가능과정,메모,사용여부,정렬순서",
      "위드원평생교육원,02-123-4567,서울 도봉구 방학동 123-4,3층,300000,37.123456,127.123456,홍길동,사회복지사2급,주말 가능,true,1",
    ].join("\n");
  }

  return [
    "이름,담당자명,전화번호,주소,상세주소,금액,위도,경도,가능과정,메모,사용여부,정렬순서",
    "보육사랑실습기관,김담당,02-123-4567,서울 도봉구 방학동 123-4,2층,200000,37.123456,127.123456,보육교사,야간 문의 필요,true,1",
  ].join("\n");
};

const downloadSampleCsv = () => {
  const csv = getSampleCsvText();
  const blob = new Blob(["\ufeff" + csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download =
    masterListType === "education"
      ? "practice-education-sample.csv"
      : "practice-institution-sample.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const fillSampleCsvToEditor = () => {
  const sample = getSampleCsvText();
  setCsvText(sample);

  try {
    const parsed = parseCsvLines(sample);
    setCsvPreviewRows(parsed);
    setCsvUploadSummary(null);
    toast.success("샘플 CSV를 입력창에 넣었습니다.");
  } catch {
    setCsvPreviewRows([]);
    toast.error("샘플 CSV 파싱 중 오류가 발생했습니다.");
  }
};

const readCsvFile = async (file: File) => {
  const text = (await file.text()).replace(/^\uFEFF/, "");
  setCsvText(text);

  try {
    const parsed = parseCsvLines(text);
    setCsvPreviewRows(parsed);
  } catch {
    setCsvPreviewRows([]);
  }
};

const handleCsvFileChange = async (
  e: React.ChangeEvent<HTMLInputElement>
) => {
  const file = e.target.files?.[0];
  if (!file) return;

  await readCsvFile(file);
  e.target.value = "";
};

const handleCsvDrop = async (e: React.DragEvent<HTMLDivElement>) => {
  e.preventDefault();
  setIsCsvDragOver(false);

  const file = e.dataTransfer.files?.[0];
  if (!file) return;

  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith(".csv") && file.type !== "text/csv") {
    toast.error("CSV 파일만 업로드할 수 있습니다.");
    return;
  }

  await readCsvFile(file);
};

const handleCsvDragOver = (e: React.DragEvent<HTMLDivElement>) => {
  e.preventDefault();
  setIsCsvDragOver(true);
};

const handleCsvDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
  e.preventDefault();
  setIsCsvDragOver(false);
};

const copyFailedRows = async () => {
  if (!failedRowsText.trim()) {
    toast.error("복사할 실패 행이 없습니다.");
    return;
  }

  try {
    await navigator.clipboard.writeText(failedRowsText);
    toast.success("실패 행 CSV를 복사했습니다.");
  } catch {
    toast.error("클립보드 복사에 실패했습니다.");
  }
};

const downloadFailedRowsCsv = () => {
  if (!failedRowsText.trim()) {
    toast.error("다운로드할 실패 행이 없습니다.");
    return;
  }

  const blob = new Blob(["\ufeff" + failedRowsText], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download =
    masterListType === "education"
      ? "practice-education-failed-rows.csv"
      : "practice-institution-failed-rows.csv";

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const applyFailedRowsToEditor = () => {
  if (!failedRowsText.trim()) {
    toast.error("적용할 실패 행이 없습니다.");
    return;
  }

  setCsvText(failedRowsText);

  try {
    const parsed = parseCsvLines(failedRowsText);
    setCsvPreviewRows(parsed);
    setCsvUploadSummary(null);
    toast.success("실패 행을 입력창에 다시 불러왔습니다.");
  } catch {
    setCsvPreviewRows([]);
    toast.error("실패 행 재적용 중 파싱 오류가 발생했습니다.");
  }
};

const handleUploadCsv = async () => {
  if (!csvText.trim()) {
    toast.error("CSV 내용을 입력해주세요.");
    return;
  }

setCsvUploadSummary(null);

if (!selectedCategoryId) {
  toast.error("먼저 등록할 리스트를 선택해주세요.");
  return;
}

  const rows = parseCsvLines(csvText);
  if (rows.length <= 1) {
    toast.error("헤더 포함 2줄 이상 필요합니다.");
    return;
  }

const header = rows[0]?.map((v) => String(v || "").trim());

if (masterListType === "education") {
  const expected = ["이름", "전화번호", "주소"];
  const ok = expected.every((key, idx) => header?.[idx] === key);

  if (!ok) {
    toast.error("실습교육원 CSV 헤더 형식이 올바르지 않습니다.");
    return;
  }
} else {
  const expected = ["이름", "담당자명", "전화번호"];
  const ok = expected.every((key, idx) => header?.[idx] === key);

  if (!ok) {
    toast.error("실습기관 CSV 헤더 형식이 올바르지 않습니다.");
    return;
  }
}

  const body = rows.slice(1);
if (csvPreviewWarnings.length > 0) {
  toast.error("업로드 전 확인 필요 항목이 있습니다.");
  return;
}

 if (masterListType === "education") {
  const educationRows = body.filter((cols) => cols[0]);

  const parsed: any[] = [];

  for (let i = 0; i < educationRows.length; i++) {
    const cols = educationRows[i];

    const address = cols[2] || "";
    const detailAddress = cols[3] || "";

    let latitude = normalizeNumberText(cols[5] || "");
let longitude = normalizeNumberText(cols[6] || "");

    if ((!latitude || !longitude) && address) {
      try {
        const geo = await geocodeAddress(address);
        latitude = String(geo.lat);
        longitude = String(geo.lng);
      } catch (error) {
        console.warn("[CSV][education] 좌표 변환 실패:", address, error);
      }
    }

    parsed.push({
      categoryId: selectedCategoryId || undefined,
      name: cols[0] || "",
      phone: cols[1] || "",
      address,
      detailAddress,
      feeAmount: normalizeNumberText(cols[4] || "0"),
      latitude,
      longitude,
      representativeName: cols[7] || "",
      availableCourse: cols[8] || "",
      memo: cols[9] || "",
      isActive: cols[10] ? normalizeBooleanText(cols[10]) : true,
sortOrder: cols[11] ? Number(normalizeNumberText(cols[11])) : i,
    });
  }

 bulkCreateEducationCentersMut.mutate({
  rows: parsed,
  mode: csvMode,
  categoryId: selectedCategoryId,
});
return;
}

const institutionRows = body.filter((cols) => cols[0]);

const parsed: any[] = [];

for (let i = 0; i < institutionRows.length; i++) {
  const cols = institutionRows[i];

  const address = cols[3] || "";
  const detailAddress = cols[4] || "";

  let latitude = normalizeNumberText(cols[6] || "");
let longitude = normalizeNumberText(cols[7] || "");

  if ((!latitude || !longitude) && address) {
    try {
      const geo = await geocodeAddress(address);
      latitude = String(geo.lat);
      longitude = String(geo.lng);
    } catch (error) {
      console.warn("[CSV][institution] 좌표 변환 실패:", address, error);
    }
  }

  parsed.push({
    institutionType: "institution" as const,
    categoryId: selectedCategoryId || undefined,
    name: cols[0] || "",
    representativeName: cols[1] || "",
    phone: cols[2] || "",
    address,
    detailAddress,
    price: normalizeNumberText(cols[5] || "0"),
    latitude,
    longitude,
    availableCourse: cols[8] || "",
    memo: cols[9] || "",
    isActive: cols[10] ? normalizeBooleanText(cols[10]) : true,
sortOrder: cols[11] ? Number(normalizeNumberText(cols[11])) : i,
  });
}

bulkCreateInstitutionsMut.mutate({
  rows: parsed,
  mode: csvMode,
  categoryId: selectedCategoryId,
});
};

const handleBulkDeactivate = () => {
  if (masterListType === "education") {
    bulkDeactivateEducationCentersMut.mutate({
      inactiveReason: bulkInactiveReason || "일괄 비활성화",
      inactiveStartDate: bulkInactiveStartDate || null,
      inactiveEndDate: bulkInactiveEndDate || null,
      hideOnMapWhenInactive: bulkHideOnMapWhenInactive,
    });
    return;
  }

  bulkDeactivateInstitutionsMut.mutate({
    institutionType: "institution",
    inactiveReason: bulkInactiveReason || "일괄 비활성화",
    inactiveStartDate: bulkInactiveStartDate || null,
    inactiveEndDate: bulkInactiveEndDate || null,
    hideOnMapWhenInactive: bulkHideOnMapWhenInactive,
  });
};

const handleDeleteMasterItem = () => {
  if (!deleteTarget) return;

  if (deleteTarget.type === "education") {
    deleteEducationCenterMut.mutate({ id: Number(deleteTarget.id) });
    return;
  }

  deleteInstitutionMut.mutate({ id: Number(deleteTarget.id) });
};

  const saveFinderSettings = async () => {
    if (!finderSettingsItem) {
      toast.error("설정할 기관이 없습니다.");
      return;
    }

    const payload = {
      id: Number(finderSettingsItem.id),
      isInactive: finderInactiveEnabled,
      inactiveReason: finderInactiveReason.trim() || null,
      inactiveStartDate: finderInactiveStartDate || null,
      inactiveEndDate: finderInactiveEndDate || null,
      hideOnMapWhenInactive: finderHideOnMapWhenInactive,
    };

    if (!payload.id || Number.isNaN(payload.id)) {
      toast.error("저장할 기관 ID가 올바르지 않습니다.");
      return;
    }

    try {
      if (finderSettingsItem.type === "education") {
        await updateEducationAvailabilityMut.mutateAsync(payload as any);
      } else {
        await updateInstitutionAvailabilityMut.mutateAsync(payload as any);
      }

      applyFinderItemLocalPatch(finderSettingsItem.id, finderSettingsItem.type, {
        isInactive: finderInactiveEnabled,
        inactiveReason: finderInactiveReason.trim() || "",
        inactiveStartDate: finderInactiveStartDate || null,
        inactiveEndDate: finderInactiveEndDate || null,
        hideOnMapWhenInactive: finderHideOnMapWhenInactive,
      });
    } catch (e: any) {
      toast.error(e?.message || "비활성화 설정 저장 중 오류가 발생했습니다.");
    }
  };



  const handleFinderSearch = async () => {
    if (!finderAddress.trim()) {
      toast.error("주소를 입력해주세요.");
      return;
    }

    if (!finderIncludeEducationCenter && !finderIncludePracticeInstitution) {
      toast.error("실습교육원 또는 실습기관 중 하나 이상 선택해주세요.");
      return;
    }

    try {
      setIsFinderSearching(true);
      setFinderSearchTrigger((prev) => prev + 1);

      const { lat, lng } = await geocodeAddress(finderAddress.trim());
      setFinderSearchPoint({ lat, lng });
      setFinderResolvedAddress(finderAddress.trim());

      const nextResults: FinderItem[] = [];

      if (finderIncludeEducationCenter) {
  const educationItems = (educationCenterDb as any[]).filter((item) => {
    if (!finderEducationCategoryId) return true;
    return Number(item.categoryId || 0) === finderEducationCategoryId;
  });

  for (const item of educationItems) {
if (
  filterCategory &&
  (
    filterCategory.type !== "education" ||
    Number(item.categoryId || 0) !== Number(filterCategory.id)
  )
) continue;
  const itemLat = toNum(item.latitude);
  const itemLng = toNum(item.longitude);
  const hasCoords = itemLat !== null && itemLng !== null;

  const distanceKm = hasCoords
    ? haversineDistanceKm(lat, lng, itemLat as number, itemLng as number)
    : null;

 nextResults.push({
  id: item.id,
  categoryId: item.categoryId,
        type: "education",
    name: item.name,
    representativeName: item.representativeName || "",
    phone: item.phone || "",
    websiteUrl: item.websiteUrl || null,
    address: [item.address, item.detailAddress].filter(Boolean).join(" "),
    price:
  item.feeAmount !== undefined && item.feeAmount !== null && item.feeAmount !== ""
    ? String(item.feeAmount)
    : item.price !== undefined && item.price !== null && item.price !== ""
    ? String(item.price)
    : "",
    distanceKm: hasCoords ? distanceKm!.toFixed(2) : "좌표없음",
    latitude: item.latitude,
    longitude: item.longitude,
    isInactive: !!item.isInactive,
    inactiveReason: item.inactiveReason || "",
    inactiveStartDate: item.inactiveStartDate || null,
    inactiveEndDate: item.inactiveEndDate || null,
    hideOnMapWhenInactive: item.hideOnMapWhenInactive ?? true,
isPartner: !!item.isPartner,
  });
}
      }

      if (finderIncludePracticeInstitution) {
  const institutionItems = (practiceInstitutionDb as any[]).filter((item) => {
  const categoryMatched =
    !finderInstitutionCategoryId ||
    Number(item.categoryId || 0) === finderInstitutionCategoryId;

  if (!categoryMatched) return false;

  return matchPracticeAvailabilityFilter(
    "institution",
    item.practiceAvailabilityType || "unknown",
    finderPracticeAvailabilityFilter
  );
});

  for (const item of institutionItems) {
if (
  filterCategory &&
  (
    filterCategory.type !== "institution" ||
    Number(item.categoryId || 0) !== Number(filterCategory.id)
  )
) continue;
  const itemLat = toNum(item.latitude);
  const itemLng = toNum(item.longitude);
  const hasCoords = itemLat !== null && itemLng !== null;

  const distanceKm = hasCoords
    ? haversineDistanceKm(lat, lng, itemLat as number, itemLng as number)
    : null;

  nextResults.push({
  id: item.id,
  categoryId: item.categoryId,
  type: "institution",
    name: item.name,
    representativeName: item.representativeName || "",
    phone: item.phone || "",
    address: [item.address, item.detailAddress].filter(Boolean).join(" "),
    price:
  item.price !== undefined && item.price !== null && item.price !== ""
    ? String(item.price)
    : item.feeAmount !== undefined && item.feeAmount !== null && item.feeAmount !== ""
    ? String(item.feeAmount)
    : "",
    distanceKm: hasCoords ? distanceKm!.toFixed(2) : "좌표없음",
    latitude: item.latitude,
    longitude: item.longitude,
    associationManagementNo:
      item.associationManagementNo || null,

    selectionValidFrom:
      item.selectionValidFrom || null,

    selectionValidTo:
      item.selectionValidTo || null,

    selectionStatus:
      item.selectionStatus || null,
    isInactive: !!item.isInactive,
    inactiveReason: item.inactiveReason || "",
    inactiveStartDate: item.inactiveStartDate || null,
    inactiveEndDate: item.inactiveEndDate || null,
    hideOnMapWhenInactive: item.hideOnMapWhenInactive ?? true,
practiceAvailabilityType:
  item.practiceAvailabilityType || "unknown",
  });
}
      }

      nextResults.sort((a, b) => {
  const da = Number.isFinite(Number(a.distanceKm)) ? Number(a.distanceKm) : 999999;
  const db = Number.isFinite(Number(b.distanceKm)) ? Number(b.distanceKm) : 999999;
  return da - db;
});

      const topResults = nextResults.slice(0, 100);

      setFinderResults(topResults);
      setSelectedFinderItem(topResults[0] ?? null);
      setFinderSettingsItem(null);

      if (topResults.length === 0) {
        toast.message("검색 결과가 없습니다. 좌표가 등록된 기관 데이터를 확인해주세요.");
      } else {
        toast.success(`가까운 기관 ${topResults.length}건을 불러왔습니다.`);
      }
    } catch (e: any) {
      toast.error(e?.message || "기관 검색 중 오류가 발생했습니다.");
    } finally {
      setIsFinderSearching(false);
    }
  };

  const applyFinderSelectionToDetail = async () => {
    if (!selectedFinderItem) {
      toast.error("선택된 기관이 없습니다.");
      return;
    }

    if (isFinderItemInactiveNow(selectedFinderItem)) {
      toast.error(
        getFinderInactiveText(selectedFinderItem) ||
          "현재 비활성화된 기관은 반영할 수 없습니다."
      );
      return;
    }

    const updatePayload =
      selectedFinderItem.type === "education"
        ? {
            selectedEducationCenterId: Number(selectedFinderItem.id) || undefined,
            selectedEducationCenterName: selectedFinderItem.name || "",
            selectedEducationCenterAddress: selectedFinderItem.address || "",
            selectedEducationCenterDistanceKm:
              selectedFinderItem.distanceKm?.toString?.() ||
              String(selectedFinderItem.distanceKm || ""),
          }
        : {
            selectedPracticeInstitutionId:
              Number(selectedFinderItem.id) || undefined,
            selectedPracticeInstitutionName: selectedFinderItem.name || "",
            selectedPracticeInstitutionAddress: selectedFinderItem.address || "",
            selectedPracticeInstitutionDistanceKm:
              selectedFinderItem.distanceKm?.toString?.() ||
              String(selectedFinderItem.distanceKm || ""),
          };

    if (selectedRow?.id) {
      setSelectedRow((prev: any) => ({
        ...prev,
        ...updatePayload,
      }));
      setFinderOpen(false);
      toast.success("선택한 기관 정보를 상세 수정창에 반영했습니다.");
      return;
    }

    if (finderTargetRow?.id) {
      try {
        await updatePracticeSupportMut.mutateAsync({
  id:
    Number(
      finderTargetRow
        ?.practiceSupportRequestId ||
      finderTargetRow?.id ||
      0
    ),

  sourceType:
    finderTargetRow?.sourceType ===
      "external"
      ? "external"
      : "student",

  ...updatePayload,
} as any);
        setFinderOpen(false);
        toast.success("선택한 기관 정보를 요청 리스트에 바로 반영했습니다.");
      } catch (e: any) {
        toast.error(e?.message || "기관 반영 중 오류가 발생했습니다.");
      }
      return;
    }

    toast.error("반영할 대상 요청이 없습니다.");
  };

  const mapVisibleFinderResults = useMemo(() => {
  return finderResults.filter((item) => {
    if (
      filterCategory &&
      (
        item.type !== filterCategory.type ||
        Number(item.categoryId || 0) !== Number(filterCategory.id)
      )
    ) {
      return false;
    }

    if (
      !matchPracticeAvailabilityFilter(
        item.type,
        item.practiceAvailabilityType || "unknown",
        finderPracticeAvailabilityFilter
      )
    ) {
      return false;
    }

    const lat = toNum(item.latitude);
    const lng = toNum(item.longitude);
    if (lat === null || lng === null) return false;

    const inactiveNow = isFinderItemInactiveNow(item);

    if (!inactiveNow) return true;
    if (item.hideOnMapWhenInactive === false) return true;

    return false;
  });
}, [finderResults, filterCategory, finderPracticeAvailabilityFilter]);

  const FinderTypeToggle = ({
    checked,
    onChange,
    label,
    activeClassName,
  }: {
    checked: boolean;
    onChange: (checked: boolean) => void;
    label: string;
    activeClassName: string;
  }) => {
    return (
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm font-bold transition ${
  checked
    ? activeClassName
    : "border-slate-700 bg-[#121c29] text-slate-400 hover:border-slate-600 hover:bg-[#182331]"
}`}
      >
        <span
          className={`h-2.5 w-2.5 rounded-full ${
            checked ? "bg-current opacity-100" : "bg-gray-300"
          }`}
        />
        {label}
      </button>
    );
  };

  const savingFinderSettings =
    updateEducationAvailabilityMut.isPending ||
    updateInstitutionAvailabilityMut.isPending;

const masterItems = useMemo(() => {
  const base =
    masterListType === "education"
      ? (educationCenterDb as any[]).map((item) => ({
          ...item,
          type: "education" as const,
        }))
      : (practiceInstitutionDb as any[]).map((item) => ({
          ...item,
          type: "institution" as const,
        }));

  return base.filter((item) => {
    if (!selectedCategoryId) return true;
    return Number(item.categoryId || 0) === Number(selectedCategoryId);
  });
}, [
  masterListType,
  educationCenterDb,
  practiceInstitutionDb,
  selectedCategoryId,
]);

const masterPager = useListPagination(JSON.stringify([user?.id, masterListType, selectedCategoryId]));
const visibleMasterItems = masterItems.slice((masterPager.page - 1) * masterPager.pageSize, masterPager.page * masterPager.pageSize);

const failedRowsText = useMemo(() => {
  if (!csvUploadSummary?.failedRows?.length) return "";

  const header = "rowIndex,name,address,reason";
  const body = csvUploadSummary.failedRows.map((row) =>
    [
      row.rowIndex,
      `"${String(row.name || "").replace(/"/g, '""')}"`,
      `"${String(row.address || "").replace(/"/g, '""')}"`,
      `"${String(row.reason || "").replace(/"/g, '""')}"`,
    ].join(",")
  );

  return [header, ...body].join("\n");
}, [csvUploadSummary]);

const csvPreviewSummary = useMemo(() => {
  if (!csvPreviewRows.length) {
    return {
      total: 0,
      valid: 0,
      emptyNameRows: 0,
    };
  }

  const body = csvPreviewRows.slice(1);

  const valid = body.filter((row) => String(row?.[0] || "").trim()).length;
  const emptyNameRows = body.filter((row) => !String(row?.[0] || "").trim()).length;

  return {
    total: body.length,
    valid,
    emptyNameRows,
  };
}, [csvPreviewRows]);

const csvPreviewWarnings = useMemo(() => {
  if (csvPreviewRows.length <= 1) {
    return [];
  }

  const body = csvPreviewRows.slice(1);
  const warnings: string[] = [];

  const missingAddressCount =
    masterListType === "education"
      ? body.filter((row) => String(row?.[2] || "").trim() === "").length
      : body.filter((row) => String(row?.[3] || "").trim() === "").length;

  const invalidSortOrderCount = body.filter((row) => {
    const idx = 11;
    const v = String(row?.[idx] || "").trim();
    return v !== "" && Number.isNaN(Number(v));
  }).length;

  const invalidLatLngCount =
    masterListType === "education"
      ? body.filter((row) => {
          const lat = String(row?.[5] || "").trim();
          const lng = String(row?.[6] || "").trim();
          return (
            (lat !== "" && Number.isNaN(Number(normalizeNumberText(lat)))) ||
            (lng !== "" && Number.isNaN(Number(normalizeNumberText(lng))))
          );
        }).length
      : body.filter((row) => {
          const lat = String(row?.[6] || "").trim();
          const lng = String(row?.[7] || "").trim();
          return (
            (lat !== "" && Number.isNaN(Number(normalizeNumberText(lat)))) ||
            (lng !== "" && Number.isNaN(Number(normalizeNumberText(lng))))
          );
        }).length;

  if (missingAddressCount > 0) {
    warnings.push(`주소 누락 행 ${missingAddressCount}건`);
  }

  if (invalidSortOrderCount > 0) {
    warnings.push(`정렬순서 숫자 아님 ${invalidSortOrderCount}건`);
  }

  if (invalidLatLngCount > 0) {
    warnings.push(`위도/경도 숫자 형식 오류 ${invalidLatLngCount}건`);
  }

  return warnings;
}, [csvPreviewRows, masterListType]);

useEffect(() => {
  setCsvText("");
  setCsvPreviewRows([]);
  setCsvUploadSummary(null);
  setIsCsvDragOver(false);
}, [masterListType]);

useEffect(() => {
  if (!masterOpen && !finderOpen) return;

  refetchPracticeInstitutions();
  refetchEducationCenters();
  refetchInstitutionCategories();
  refetchEducationCategories();
}, [
  masterOpen,
  finderOpen,
  refetchPracticeInstitutions,
  refetchEducationCenters,
  refetchInstitutionCategories,
  refetchEducationCategories,
]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">실습배정지원센터</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            실습 요청 학생을 리스트형으로 관리하고, 실습교육원 / 실습기관 배정과
            실습섭외 · 결제 상태를 관리합니다.
          </p>
        </div>
{isHostManager && (
  <div className="mt-3 flex flex-wrap items-center gap-2">
    <Button
      type="button"
      variant="outline"
      onClick={() => {
        setMasterListType("education");
        setSelectedCategoryId(null);
        setMasterOpen(true);
      }}
    >
      교육원 리스트 관리
    </Button>

    <Button
      type="button"
      variant="outline"
      onClick={() => {
        setMasterListType("institution");
        setSelectedCategoryId(null);
        setMasterOpen(true);
      }}
    >
      기관 리스트 관리
    </Button>

    <Button
      type="button"
      variant="outline"
      onClick={() => setCategoryManageOpen(true)}
    >
      리스트 추가
    </Button>

    <Button
      type="button"
      variant="destructive"
      onClick={() => setDeactivateOpen(true)}
    >
      일괄 비활성화
    </Button>
    {canManagePartnerPrice && (
      <Button
        type="button"
        variant="outline"
        onClick={async () => {
          const result = await refetchEducationCenters();
          if (result.isError) { toast.error("교육원 목록 조회에 실패했습니다."); return; }
          const next: Record<string, string> = {};

          (result.data ?? []).forEach((item: any) => {
            next[String(item.id)] = String(item.partnerPrice ?? "0");
          });

          setPartnerPriceDrafts(next);
          setPartnerPriceOpen(true);
        }}
      >
        단가 설정
      </Button>
    )}
  </div>
)}

        <div className="flex gap-2 flex-wrap">

<Select
  value={selectedPracticeMonth}
  onValueChange={setSelectedPracticeMonth}
>
  <SelectTrigger className="w-[150px]">
    <SelectValue placeholder="월별" />
  </SelectTrigger>
  <SelectContent>
    {practiceMonthOptions.map((month) => (
      <SelectItem key={month} value={month}>
        {formatPracticeMonthLabel(month)}
      </SelectItem>
    ))}
  </SelectContent>
</Select>

          <Input
            placeholder="이름 / 연락처 / 과정 / 담당자 / 주소 검색"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-[280px]"
          />

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="실습섭외 전체" />
            </SelectTrigger>
            <SelectContent>
             <SelectItem value="전체">전체 상태</SelectItem>
<SelectItem value="미섭외">미섭외</SelectItem>
<SelectItem value="섭외중">섭외중</SelectItem>
<SelectItem value="보류">보류</SelectItem>
<SelectItem value="섭외완료">섭외완료</SelectItem>
            </SelectContent>
          </Select>

{canCreateExternal && (
  <Button
    type="button"
    variant="outline"
    className="gap-2"
    onClick={
      openExternalCreateDialog
    }
  >
    <Plus className="h-4 w-4" />
    직접등록
  </Button>
)}

          <Button onClick={() => openFinder(null)} className="gap-2">
  <Search className="h-4 w-4" />
  실습검색
</Button>
        </div>
<div className="flex items-center justify-between">
  <div className="text-sm font-semibold">
    {selectedPracticeMonth === "전체"
      ? "전체 실습배정 현황"
      : `${formatPracticeMonthLabel(selectedPracticeMonth)} 실습배정 현황`}
  </div>
</div>
<div className="grid grid-cols-2 gap-3 md:grid-cols-4">
  <Card
  className={`border-0 shadow-sm cursor-pointer transition hover:shadow-md ${
    statusFilter === "전체" ? "ring-2 ring-slate-300" : ""
  }`}
  onClick={() => handleStatCardClick("전체")}
>
    <CardContent className="p-4">
      <div className="text-xs text-muted-foreground">총 인원</div>
      <div className="mt-2 text-2xl font-bold">{stats.total}</div>
    </CardContent>
  </Card>

  <Card
  className={`border-0 shadow-sm cursor-pointer transition hover:shadow-md ${
    statusFilter === "미섭외" ? "ring-2 ring-amber-300" : ""
  }`}
  onClick={() => handleStatCardClick("미섭외")}
>
    <CardContent className="p-4">
      <div className="text-xs text-muted-foreground">미섭외</div>
      <div className="mt-2 text-2xl font-bold text-amber-600">
        {stats.pending}
      </div>
    </CardContent>
  </Card>

  <Card
  className={`border-0 shadow-sm cursor-pointer transition hover:shadow-md ${
    statusFilter === "섭외중" ? "ring-2 ring-blue-300" : ""
  }`}
  onClick={() => handleStatCardClick("섭외중")}
>
    <CardContent className="p-4">
      <div className="text-xs text-muted-foreground">섭외중</div>
      <div className="mt-2 text-2xl font-bold text-blue-600">
        {stats.progressing}
      </div>
    </CardContent>
  </Card>

<Card
  className={`border-0 shadow-sm cursor-pointer transition hover:shadow-md ${
    statusFilter === "보류"
      ? "ring-2 ring-slate-300"
      : ""
  }`}
  onClick={() =>
    handleStatCardClick("보류")
  }
>
  <CardContent className="p-4">
    <div className="text-xs text-muted-foreground">
      보류
    </div>

    <div className="mt-2 text-2xl font-bold text-slate-600">
      {stats.onHold}
    </div>
  </CardContent>
</Card>

  <Card
  className={`border-0 shadow-sm cursor-pointer transition hover:shadow-md ${
    statusFilter === "섭외완료" ? "ring-2 ring-emerald-300" : ""
  }`}
  onClick={() => handleStatCardClick("섭외완료")}
>
    <CardContent className="p-4">
      <div className="text-xs text-muted-foreground">섭외완료</div>
      <div className="mt-2 text-2xl font-bold text-emerald-600">
        {stats.completed}
      </div>
    </CardContent>
  </Card>
</div>
      </div>

      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            요청 리스트 ({pageQuery.data?.total ?? 0}건)
          </CardTitle>
        </CardHeader>

<label className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
  <input
    type="checkbox"
    checked={showCompletedPractice}
    onChange={(e) => setShowCompletedPractice(e.target.checked)}
  />
  섭외완료 보기
</label>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-16 text-center text-sm text-muted-foreground">
              불러오는 중...
            </div>
          ) : filteredList.length === 0 ? (
            <div className="py-16 text-center text-sm text-muted-foreground">
              조회된 실습배정 요청이 없습니다.
            </div>
          ) : (
            <div className="overflow-x-auto">
            <table className="w-full min-w-[1640px] text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="w-[60px] px-3 py-3 text-left font-medium text-muted-foreground">
                      No
                    </th>
                    <th className="px-3 py-3 text-left font-medium text-muted-foreground">
                      이름
                    </th>
                    <th className="px-3 py-3 text-left font-medium text-muted-foreground">
                      전화번호
                    </th>
                    <th className="px-3 py-3 text-left font-medium text-muted-foreground">
                      희망과정
                    </th>
                    <th className="min-w-[180px] px-3 py-3 text-left font-medium text-muted-foreground">
  주소
</th>

<th className="min-w-[220px] px-3 py-3 text-left font-medium text-muted-foreground">
  메모
</th>

<th className="min-w-[145px] px-3 py-3 text-left font-medium text-muted-foreground">
  학기구분
</th>

<th className="px-3 py-3 text-left font-medium text-muted-foreground">
  실습예정일
</th>
                    <th className="px-3 py-3 text-left font-medium text-muted-foreground">
                      실습교육원명
                    </th>
                    <th className="px-3 py-3 text-left font-medium text-muted-foreground">
                      실습기관명
                    </th>
                    <th className="px-3 py-3 text-left font-medium text-muted-foreground">
                      실습시간
                    </th>
                    <th className="w-[140px] px-3 py-3 text-left font-medium text-muted-foreground">
                      실습섭외
                    </th>
<th className="px-3 py-3 text-right font-medium text-muted-foreground">
  금액
</th>
                    <th className="w-[140px] px-3 py-3 text-left font-medium text-muted-foreground">
                      결제
                    </th>
                    <th className="px-3 py-3 text-left font-medium text-muted-foreground">
                      담당자
                    </th>
                    <th className="w-[200px] px-3 py-3 text-right font-medium text-muted-foreground">
                      관리
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredList.map((row: any, idx: number) => {
  const hasRequest = Number(row.id || row.practiceSupportRequestId || 0) > 0;

  return (
   <tr
  key={
    row?.rowKey ||
    `${
      row?.sourceType === "external"
        ? "external"
        : "student"
    }-${row?.practiceSupportRequestId || row?.id || idx}`
  }
  className={`border-b last:border-0 hover:bg-muted/20 ${
    row.coordinationStatus === "미섭외"
      ? "bg-amber-50/40"
      : ""
   }`}
>
                      <td className="px-3 py-3 text-sm text-muted-foreground">
                        {(pager.page - 1) * pager.pageSize + idx + 1}
                      </td>

                      <td className="px-3 py-3">
  {row.sourceType === "external" ? (
    <button
      type="button"
      className="flex items-center gap-2 font-medium text-slate-900 hover:text-blue-600"
      onClick={() => openDetail(row)}
    >
      <span>
        {row.clientName || "-"}
      </span>

      <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
        직접등록
      </span>
    </button>
  ) : (
    <button
      type="button"
      className="font-medium text-blue-600 hover:underline"
      onClick={() => {
        const studentId =
          Number(row.studentId || 0);

        if (!studentId) {
          toast.error(
            "연결된 학생 정보가 없습니다."
          );
          return;
        }

        const currentPath =
          window.location.pathname;

        const orgSlug =
          currentPath
            .split("/")
            .filter(Boolean)[0] || "";

        const targetPath =
          orgSlug
            ? `/${orgSlug}/students/${studentId}`
            : `/students/${studentId}`;

        window.location.href =
          targetPath;
      }}
    >
      {row.clientName || "-"}
    </button>
  )}
</td>

                      <td className="px-3 py-3">
                        <div className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                          {formatPhone(row.phone || "") || "-"}
                        </div>
                      </td>

                      <td className="px-3 py-3">{row.course || "-"}</td>

                     <td className="px-3 py-3">
  {row.inputAddress || row.studentAddress || "-"}
</td>

<td className="px-3 py-3">
  <Input
    className="h-9 min-w-[200px]"
    defaultValue={String(row.note || "")}
    placeholder="인수인계 메모"
    onBlur={(e) => {
      const next = e.target.value.trim();
      const current = String(row.note || "").trim();

      if (next === current) return;

      void patchPracticeRow(row, {
        note: next || null,
      });
    }}
  />
</td>

<td className="px-3 py-3">
  <Select
    value={row.practiceSemesterLabel || undefined}
    onValueChange={(value) => {
      void patchPracticeRow(row, {
        practiceSemesterLabel: value,
      });
    }}
  >
    <SelectTrigger className="h-9 min-w-[135px]">
      <SelectValue placeholder="학기 선택" />
    </SelectTrigger>

    <SelectContent>
      {practiceSemesterLabelOptions.map(
        (option) => (
          <SelectItem
            key={option}
            value={option}
          >
            {option}
          </SelectItem>
        )
      )}
    </SelectContent>
  </Select>
</td>

<td className="px-3 py-3">
  <Input
    type="month"
    className="h-9 min-w-[135px]"
    defaultValue={String(
      row.practiceDate ||
      row.planPracticeDate ||
      ""
    ).slice(0, 7)}
    onBlur={(e) => {
      const next =
        e.target.value || null;

      const current = String(
        row.practiceDate ||
        row.planPracticeDate ||
        ""
      ).slice(0, 7);

      if ((next || "") === current) {
        return;
      }

      void patchPracticeRow(row, {
        practiceDate: next,
      });
    }}
  />
</td>
<td className="px-3 py-3">
  <div className="space-y-1">
    <div className="font-medium">
      {row.selectedEducationCenterName || "-"}
    </div>
    <div className="text-xs text-muted-foreground">
      {row.selectedEducationCenterDistanceKm
        ? `${row.selectedEducationCenterDistanceKm}km`
        : ""}
    </div>
  </div>
</td>
                      <td className="px-3 py-3">
                        <div className="space-y-1">
                          <div className="font-medium">
                            {row.selectedPracticeInstitutionName || "-"}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {row.selectedPracticeInstitutionDistanceKm
                              ? `${row.selectedPracticeInstitutionDistanceKm}km`
                              : ""}
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        {row.practiceHours ? `${row.practiceHours}시간` : "-"}
                      </td>

                      <td className="px-3 py-3">
                        <Select
                          value={row.coordinationStatus || "미섭외"}
                          onValueChange={(value) =>
  handleQuickCoordinationChange(row, value as PracticeCoordinationStatus)
}
                        >
                          <SelectTrigger className="h-9">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
  <SelectItem value="미섭외">
    미섭외
  </SelectItem>

  <SelectItem value="섭외중">
    섭외중
  </SelectItem>

  <SelectItem value="보류">
    보류
  </SelectItem>

  <SelectItem value="섭외완료">
    섭외완료
  </SelectItem>
</SelectContent>
                        </Select>
                      </td>

<td className="px-3 py-3 text-right">
  <Input
    disabled={!hasRequest}
    className="ml-auto h-9 w-[110px] text-right"
    defaultValue={String(row.feeAmount ?? "0")}
    inputMode="numeric"
    onBlur={(e) => {
      const next = normalizeNumberText(e.target.value).replace(/[^0-9]/g, "");
      const current = normalizeNumberText(String(row.feeAmount ?? "0")).replace(/[^0-9]/g, "");

      if (next === current) return;

      patchPracticeRow(row, {
        feeAmount: next || "0",
      });
    }}
  />
</td>


                      <td className="px-3 py-3">
                        <Select
  value={row.paymentStatus || "미결제"}
  disabled={!hasRequest}
  onValueChange={(value) =>
    handleQuickPaymentChange(row, value as PaymentStatus)
  }
>
                          <SelectTrigger className="h-9">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="미결제">미결제</SelectItem>
                            <SelectItem value="결제">결제</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>

                      <td className="px-3 py-3">
                        <div className="inline-flex items-center gap-1">
                          <User2 className="h-3.5 w-3.5 text-muted-foreground" />
                          {row.managerName || row.assigneeName || "-"}
                        </div>
                      </td>

                      <td className="px-3 py-3">
  <div className="flex flex-col items-end gap-2">
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="w-[96px] gap-1"
      onClick={() =>
        openFinder(row)
      }
    >
      <Search className="h-3.5 w-3.5" />
      실습찾기
    </Button>

    <Button
      type="button"
      variant="outline"
      size="sm"
      className="w-[96px] gap-1"
      onClick={() =>
        openDetail(row)
      }
    >
      <School className="h-3.5 w-3.5" />
      상세수정
    </Button>

    {row.sourceType === "external" &&
      canCreateExternal && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="w-[96px] gap-1 text-red-600 hover:bg-red-50 hover:text-red-700"
          disabled={
            deletePracticeSupportMut.isPending
          }
          onClick={() =>
            deletePracticeSupportRow(
              row
            )
          }
        >
          <Trash2 className="h-3.5 w-3.5" />
          삭제
        </Button>
      )}
  </div>
</td>
                                        </tr>
                  );
                })}
                </tbody>
              </table>
            </div>
          )}
          <ListPagination {...pager} total={pageQuery.data?.total ?? 0} loading={pageQuery.isFetching} error={pageQuery.isError} />
        </CardContent>
      </Card>

<Dialog
  open={createExternalOpen}
  onOpenChange={(open) => {
    if (open) {
      setCreateExternalOpen(true);
      return;
    }

    closeExternalCreateDialog();
  }}
>
  <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
    <DialogHeader>
      <DialogTitle>
        실습배정지원 직접등록
      </DialogTitle>

      <DialogDescription>
        학생관리와 연결되지 않은 실습배정 요청을 직접 등록합니다.
      </DialogDescription>
    </DialogHeader>

    <div className="space-y-6 py-2">
      <div className="space-y-3 rounded-xl border bg-slate-50 p-4">
        <div>
          <p className="text-sm font-semibold">
            담당자 선택
          </p>

          <p className="mt-1 text-xs text-muted-foreground">
            담당자의 로그인 아이디를 2자 이상 입력한 후 선택해주세요.
          </p>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

          <Input
            className="pl-9"
            value={
              assigneeSearchText
            }
            placeholder="로그인 아이디 입력"
            onChange={(e) =>
              setAssigneeSearchText(
                e.target.value
              )
            }
          />
        </div>

        {normalizedAssigneeSearch.length >
          0 &&
          normalizedAssigneeSearch.length <
            2 && (
            <p className="text-xs text-muted-foreground">
              두 글자 이상 입력해주세요.
            </p>
          )}

        {isAssigneeSearching && (
          <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            담당자를 검색하고 있습니다.
          </div>
        )}

        {normalizedAssigneeSearch.length >=
          2 &&
          !isAssigneeSearching && (
            <div className="max-h-48 space-y-2 overflow-y-auto">
              {!assigneeSearchResults.length ? (
                <div className="rounded-lg border border-dashed bg-white p-4 text-center text-sm text-muted-foreground">
                  검색된 담당자가 없습니다.
                </div>
              ) : (
                assigneeSearchResults.map(
                  (assignee: any) => {
                    const loginId =
                      String(
                        assignee.loginId ||
                        assignee.username ||
                        ""
                      );

                    const name =
                      String(
                        assignee.name ||
                        assignee.userName ||
                        ""
                      );

                    const selected =
                      Number(
                        externalForm.assigneeId ||
                        0
                      ) ===
                      Number(
                        assignee.id ||
                        0
                      );

                    return (
                      <button
                        key={
                          assignee.id
                        }
                        type="button"
                        className={`flex w-full items-center justify-between rounded-lg border p-3 text-left transition ${
                          selected
                            ? "border-blue-400 bg-blue-50"
                            : "bg-white hover:bg-slate-50"
                        }`}
                        onClick={() =>
                          selectExternalAssignee(
                            assignee
                          )
                        }
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {name
                              ? `${name}(${loginId || "-"})`
                              : loginId || "-"}
                          </p>

                          <p className="mt-1 text-xs text-muted-foreground">
                            {assignee.role ===
                            "staff"
                              ? "담당자"
                              : assignee.role ===
                                  "admin"
                                ? "관리자"
                                : assignee.role ===
                                    "host"
                                  ? "호스트"
                                  : assignee.role ||
                                    "-"}
                          </p>
                        </div>

                        <span className="ml-3 text-xs font-medium text-blue-700">
                          {selected
                            ? "선택됨"
                            : "선택"}
                        </span>
                      </button>
                    );
                  }
                )
              )}
            </div>
          )}

        {externalForm.assigneeId && (
          <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
            <UserCheck className="h-5 w-5 text-emerald-700" />

            <div>
              <p className="text-sm font-semibold text-emerald-800">
                {externalForm.assigneeName
                  ? `${externalForm.assigneeName}(${externalForm.assigneeLoginId || "-"})`
                  : externalForm.assigneeLoginId ||
                    "담당자 선택 완료"}
              </p>

              <p className="text-xs text-emerald-700">
                선택된 담당자
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label>
            이름
            <span className="ml-1 text-red-500">
              *
            </span>
          </Label>

          <Input
            value={
              externalForm.clientName
            }
            placeholder="회원 이름"
            onChange={(e) =>
              setExternalForm(
                (prev) => ({
                  ...prev,
                  clientName:
                    e.target.value,
                })
              )
            }
          />
        </div>

        <div className="space-y-2">
          <Label>
            연락처
            <span className="ml-1 text-red-500">
              *
            </span>
          </Label>

          <Input
            value={
              externalForm.phone
            }
            placeholder="010-0000-0000"
            inputMode="numeric"
            onChange={(e) =>
              setExternalForm(
                (prev) => ({
                  ...prev,

                  phone:
                    e.target.value
                      .replace(
                        /[^0-9-]/g,
                        ""
                      )
                      .slice(
                        0,
                        13
                      ),
                })
              )
            }
          />
        </div>

        <div className="space-y-2">
          <Label>
            희망과정
            <span className="ml-1 text-red-500">
              *
            </span>
          </Label>

          <Input
            value={
              externalForm.course
            }
            placeholder="희망과정 입력"
            onChange={(e) =>
              setExternalForm(
                (prev) => ({
                  ...prev,
                  course:
                    e.target.value,
                })
              )
            }
          />
        </div>

        <div className="space-y-2">
          <Label>
            학기구분
            <span className="ml-1 text-red-500">
              *
            </span>
          </Label>

          <Select
            value={
              externalForm.practiceSemesterLabel
            }
            onValueChange={(
              value
            ) =>
              setExternalForm(
                (prev) => ({
                  ...prev,
                  practiceSemesterLabel:
                    value,
                })
              )
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="학기 선택" />
            </SelectTrigger>

            <SelectContent>
              {practiceSemesterLabelOptions.map(
                (option) => (
                  <SelectItem
                    key={
                      option
                    }
                    value={
                      option
                    }
                  >
                    {option}
                  </SelectItem>
                )
              )}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>
            실습시간
          </Label>

          <Input
            value={
              externalForm.practiceHours
            }
            inputMode="numeric"
            placeholder="160"
            onChange={(e) =>
              setExternalForm(
                (prev) => ({
                  ...prev,

                  practiceHours:
                    e.target.value.replace(
                      /[^0-9]/g,
                      ""
                    ),
                })
              )
            }
          />
        </div>

        <div className="space-y-2">
          <Label>
            실습예정일
          </Label>

          <Input
            type="date"
            value={
              externalForm.practiceDate
            }
            onChange={(e) =>
              setExternalForm(
                (prev) => ({
                  ...prev,
                  practiceDate:
                    e.target.value,
                })
              )
            }
          />
        </div>

        <div className="space-y-2">
          <Label>
            주소
          </Label>

          <Input
            value={
              externalForm.inputAddress
            }
            placeholder="기본주소"
            onChange={(e) =>
              setExternalForm(
                (prev) => ({
                  ...prev,
                  inputAddress:
                    e.target.value,
                })
              )
            }
          />
        </div>

        <div className="space-y-2">
          <Label>
            상세주소
          </Label>

          <Input
            value={
              externalForm.detailAddress
            }
            placeholder="상세주소"
            onChange={(e) =>
              setExternalForm(
                (prev) => ({
                  ...prev,
                  detailAddress:
                    e.target.value,
                })
              )
            }
          />
        </div>

        <div className="space-y-2">
          <Label>
            실습섭외 상태
          </Label>

          <Select
            value={
              externalForm.coordinationStatus
            }
            onValueChange={(
              value
            ) =>
              setExternalForm(
                (prev) => ({
                  ...prev,

                  coordinationStatus:
                    value as PracticeCoordinationStatus,
                })
              )
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="미섭외">
                미섭외
              </SelectItem>

              <SelectItem value="섭외중">
                섭외중
              </SelectItem>

<SelectItem value="보류">
  보류
</SelectItem>

              <SelectItem value="섭외완료">
                섭외완료
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>
            결제 상태
          </Label>

          <Select
            value={
              externalForm.paymentStatus
            }
            onValueChange={(
              value
            ) =>
              setExternalForm(
                (prev) => ({
                  ...prev,

                  paymentStatus:
                    value as PaymentStatus,

                  paidAt:
                    value ===
                    "결제"
                      ? prev.paidAt ||
                        getTodayDateString()
                      : "",
                })
              )
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="미결제">
                미결제
              </SelectItem>

              <SelectItem value="결제">
                결제
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>
            금액
          </Label>

          <Input
            value={
              externalForm.feeAmount
            }
            inputMode="numeric"
            placeholder="0"
            onChange={(e) =>
              setExternalForm(
                (prev) => ({
                  ...prev,

                  feeAmount:
                    e.target.value.replace(
                      /[^0-9]/g,
                      ""
                    ),
                })
              )
            }
          />
        </div>

        <div className="space-y-2">
          <Label>
            입금확인일
          </Label>

          <Input
            type="date"
            disabled={
              externalForm.paymentStatus !==
              "결제"
            }
            value={
              externalForm.paidAt
            }
            onChange={(e) =>
              setExternalForm(
                (prev) => ({
                  ...prev,
                  paidAt:
                    e.target.value,
                })
              )
            }
          />
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <label className="flex items-center gap-3 rounded-lg border p-3 text-sm">
          <input
            type="checkbox"
            checked={
              externalForm.includeEducationCenter
            }
            onChange={(e) =>
              setExternalForm(
                (prev) => ({
                  ...prev,
                  includeEducationCenter:
                    e.target.checked,
                })
              )
            }
          />

          실습교육원 배정 포함
        </label>

        <label className="flex items-center gap-3 rounded-lg border p-3 text-sm">
          <input
            type="checkbox"
            checked={
              externalForm.includePracticeInstitution
            }
            onChange={(e) =>
              setExternalForm(
                (prev) => ({
                  ...prev,
                  includePracticeInstitution:
                    e.target.checked,
                })
              )
            }
          />

          실습기관 배정 포함
        </label>
      </div>

      <div className="space-y-2">
        <Label>
          메모
        </Label>

        <Textarea
          value={
            externalForm.note
          }
          placeholder="요청사항이나 참고내용"
          onChange={(e) =>
            setExternalForm(
              (prev) => ({
                ...prev,
                note:
                  e.target.value,
              })
            )
          }
        />
      </div>
    </div>

    <DialogFooter>
      <Button
        type="button"
        variant="outline"
        disabled={
          createExternalPracticeSupportMut.isPending
        }
        onClick={
          closeExternalCreateDialog
        }
      >
        취소
      </Button>

      <Button
        type="button"
        disabled={
          createExternalPracticeSupportMut.isPending
        }
        onClick={
          submitExternalPracticeSupport
        }
      >
        {createExternalPracticeSupportMut.isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            등록 중
          </>
        ) : (
          "등록"
        )}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>실습배정 상세 정보</DialogTitle>
            <DialogDescription>
              학생 주소, 실습교육원, 실습기관, 실습섭외 및 결제 상태를 위아래 구조로
              관리합니다.
            </DialogDescription>
          </DialogHeader>

          {selectedRow && (
            <div className="max-h-[75vh] overflow-y-auto space-y-5 py-2 pr-1">
              <div className="rounded-xl border p-4 space-y-4">
                <div className="flex items-center gap-2 font-semibold">
  <span>
    {selectedRow?.sourceType ===
    "external"
      ? "직접등록 기본 정보"
      : "학생 기본 정보"}
  </span>

  {selectedRow?.sourceType ===
    "external" && (
    <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
      직접등록
    </span>
  )}
</div>

                <div className="space-y-3">
                  <div className="space-y-1">
                    <Label className="text-xs">이름</Label>
                    <Input
  value={
    selectedRow.clientName || ""
  }
  disabled={
    selectedRow.sourceType !== "external"
  }
  onChange={(e) =>
    setSelectedRow((prev: any) => ({
      ...prev,
      clientName:
        e.target.value,
    }))
  }
/>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">연락처</Label>
                    <Input
  value={
    selectedRow.sourceType === "external"
      ? selectedRow.phone || ""
      : formatPhone(
          selectedRow.phone || ""
        )
  }
  disabled={
    selectedRow.sourceType !== "external"
  }
  inputMode="numeric"
  onChange={(e) =>
    setSelectedRow((prev: any) => ({
      ...prev,

      phone:
        e.target.value
          .replace(
            /[^0-9-]/g,
            ""
          )
          .slice(
            0,
            13
          ),
    }))
  }
/>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">희망과정</Label>
                    <Input
  value={
    selectedRow.course || ""
  }
  disabled={
    selectedRow.sourceType !== "external"
  }
  onChange={(e) =>
    setSelectedRow((prev: any) => ({
      ...prev,
      course:
        e.target.value,
    }))
  }
/>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">담당자명</Label>
                    <Input
                      value={selectedRow.managerName || ""}
                      onChange={(e) =>
                        setSelectedRow((prev: any) => ({
                          ...prev,
                          managerName: e.target.value,
                        }))
                      }
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">주소</Label>
                    <Input
                      value={selectedRow.inputAddress || ""}
                      onChange={(e) =>
                        setSelectedRow((prev: any) => ({
                          ...prev,
                          inputAddress: e.target.value,
                        }))
                      }
                     placeholder="주소 입력"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">상세주소</Label>
                    <Input
                      value={selectedRow.detailAddress || ""}
                      onChange={(e) =>
                        setSelectedRow((prev: any) => ({
                          ...prev,
                          detailAddress: e.target.value,
                        }))
                      }
                      placeholder="상세주소 입력"
                    />
                  </div>

<div className="space-y-1">
  <Label className="text-xs">학기구분</Label>

  <Select
    value={selectedRow.practiceSemesterLabel || ""}
    onValueChange={(value) =>
      setSelectedRow((prev: any) => ({
        ...prev,
        practiceSemesterLabel: value,
      }))
    }
  >
    <SelectTrigger>
      <SelectValue placeholder="학기구분 선택" />
    </SelectTrigger>

    <SelectContent>
      {practiceSemesterLabelOptions.map((label) => (
        <SelectItem key={label} value={label}>
          {label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
</div>

                  <div className="space-y-1">
  <Label className="text-xs">실습예정일</Label>
  <Input
    value={selectedRow.practiceDate || ""}
    onChange={(e) =>
      setSelectedRow((prev: any) => ({
        ...prev,
        practiceDate: e.target.value,
      }))
    }
    placeholder="실습예정일 입력"
  />
</div>

<div className="space-y-1">
  <Label className="text-xs">실습시간</Label>
  <Input
    value={selectedRow.practiceHours || ""}
    onChange={(e) =>
      setSelectedRow((prev: any) => ({
        ...prev,
        practiceHours: e.target.value.replace(/[^0-9]/g, ""),
      }))
    }
    placeholder="실습시간 입력"
  />
</div>
                </div>
              </div>

              <div className="rounded-xl border p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="font-semibold">배정 정보</div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openFinder(selectedRow)}
                  >
                    기관찾기
                  </Button>
                </div>
<p className="text-xs text-muted-foreground">
  배정 정보는 기관찾기에서 선택 시 자동 반영됩니다. 직접 수정은 불가합니다.
</p>

                <div className="space-y-3">
                  <div className="rounded-lg border p-3 space-y-2">
                    <div className="font-medium">
                      {selectedRow.selectedEducationCenterName || "-"}
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">실습교육원명</Label>
                      <Input
  value={selectedRow.selectedEducationCenterName || ""}
  disabled
/>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">실습교육원 주소</Label>
                      <Input
  value={selectedRow.selectedEducationCenterAddress || ""}
  disabled
/>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">실습교육원 거리(km)</Label>
                      <Input
  value={selectedRow.selectedEducationCenterDistanceKm || ""}
  disabled
/>
                    </div>
                  </div>

                  <div className="rounded-lg border p-3 space-y-2">
                    <div className="font-medium">
                      {selectedRow.selectedPracticeInstitutionName || "-"}
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">실습기관명</Label>
                      <Input
  value={selectedRow.selectedPracticeInstitutionName || ""}
  disabled
/>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">실습기관 주소</Label>
                      <Input
  value={selectedRow.selectedPracticeInstitutionAddress || ""}
  disabled
/>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">실습기관 거리(km)</Label>
                      <Input
  value={selectedRow.selectedPracticeInstitutionDistanceKm || ""}
  disabled
/>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border p-4 space-y-4">
                <div className="font-semibold">실습 관리 정보</div>

                <div className="space-y-3">
                  <div className="space-y-1">
                    <Label className="text-xs">실습섭외</Label>
                    <Select
                      value={selectedRow.coordinationStatus || "미섭외"}
                      onValueChange={(v) =>
                        setSelectedRow((prev: any) => ({
                          ...prev,
                          coordinationStatus: v,
                        }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="미섭외">미섭외</SelectItem>
<SelectItem value="섭외중">섭외중</SelectItem>
<SelectItem value="보류">보류</SelectItem>
<SelectItem value="섭외완료">섭외완료</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">결제 상태</Label>
<p className="text-xs text-muted-foreground">
  금액 입력 후 결제 상태를 "결제"로 저장하면 정산 리포트에 회사 매출로 자동 반영됩니다.
</p>
                    <Select
  value={selectedRow.paymentStatus || "미결제"}
  onValueChange={(value) =>
    setSelectedRow((prev: any) => ({
      ...prev,
      paymentStatus: value,
      paidAt:
        value === "결제"
          ? (prev?.paidAt ? String(prev.paidAt).slice(0, 10) : getTodayDateString())
          : value === "미결제"
          ? null
          : prev?.paidAt || null,
    }))
  }
>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="미결제">미결제</SelectItem>
                        <SelectItem value="결제">결제</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">금액</Label>
                    <Input
                      value={selectedRow.feeAmount || ""}
                      onChange={(e) =>
                        setSelectedRow((prev: any) => ({
                          ...prev,
                          feeAmount: e.target.value.replace(/[^0-9]/g, ""),
                        }))
                      }
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">메모</Label>
                    <Textarea
                      rows={5}
                      value={selectedRow.note || ""}
                      onChange={(e) =>
                        setSelectedRow((prev: any) => ({
                          ...prev,
                          note: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailOpen(false)}>
              닫기
            </Button>
            <Button
  onClick={saveDetail}
  disabled={updatePracticeSupportMut.isPending}
>
  {updatePracticeSupportMut.isPending ? "저장 중..." : "저장"}
</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

<Dialog open={masterOpen} onOpenChange={setMasterOpen}>
  <DialogContent className="h-[88vh] w-[98vw] !max-w-[1700px] overflow-hidden p-0">
    <div className="flex h-full flex-col">
      <div className="border-b px-6 py-4">
        <DialogHeader className="space-y-2 text-left">
          <DialogTitle className="text-xl font-semibold">
            {masterListType === "education" ? "실습교육원 관리" : "실습기관 관리"}
          </DialogTitle>
          <DialogDescription>
            CSV 등록, 현재 목록 확인, 개별 삭제를 할 수 있습니다.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border bg-slate-50/80 p-3">
  <Button
    type="button"
    variant={selectedCategoryId === null ? "default" : "outline"}
    size="sm"
    onClick={() => setSelectedCategoryId(null)}
    className="rounded-full"
  >
    전체
  </Button>

  {(masterListType === "education" ? educationCategories : institutionCategories).map((cat: any) => {
  const isSelected = Number(selectedCategoryId) === Number(cat.id);

    return (
      <Button
        key={`${masterListType}-${cat.id}`}
        type="button"
        variant={isSelected ? "default" : "outline"}
        size="sm"
        className={`rounded-full ${
          isSelected
            ? "shadow-sm"
            : "border-slate-200 bg-white hover:bg-slate-50"
        }`}
        onClick={() => setSelectedCategoryId(cat.id)}
      >
        {cat.name}
      </Button>
    );
  })}
</div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(560px,640px)_minmax(720px,1fr)]">
        <div className="border-r bg-slate-50/60 p-6">
          <div className="space-y-4">
            <div>
              <div className="text-sm font-semibold">
                {masterListType === "education" ? "실습교육원 CSV 등록" : "실습기관 CSV 등록"}
              </div>
              <div className="mt-1 text-xs leading-5 text-muted-foreground">
                아래 예시 형식대로 한 줄에 한 기관씩 입력한 뒤 등록하세요.
                <br />
                쉼표(,) 기준으로 구분됩니다.
              </div>
            </div>

            <div className="rounded-xl border bg-white p-4">
              <div className="mb-2 text-xs font-semibold text-slate-700">CSV 예시</div>

              {masterListType === "education" ? (
                <div className="space-y-2 text-xs leading-6 text-slate-600">
                  <div>이름, 전화번호, 주소, 상세주소, 금액, 위도, 경도, 담당자명, 가능과정, 메모, 사용여부, 정렬순서</div>
                  <div className="rounded-lg bg-slate-50 p-3 text-[11px] leading-5 text-slate-500">
                    예시)
                    <br />
                    위드원평생교육원,02-123-4567,서울 도봉구 방학동 123-4,3층,300000,37.123456,127.123456,홍길동,사회복지사2급,주말 가능,true,1
                  </div>
                </div>
              ) : (
                <div className="space-y-2 text-xs leading-6 text-slate-600">
                  <div>이름, 담당자명, 전화번호, 주소, 상세주소, 금액, 위도, 경도, 가능과정, 메모, 사용여부, 정렬순서</div>
                  <div className="rounded-lg bg-slate-50 p-3 text-[11px] leading-5 text-slate-500">
                    예시)
                    <br />
                    보육사랑실습기관,김담당,02-123-4567,서울 도봉구 방학동 123-4,2층,200000,37.123456,127.123456,보육교사,야간 문의 필요,true,1
                  </div>
                </div>
              )}
            </div>
<div className="space-y-2">
  <Label>등록 방식</Label>
  <div className="flex gap-2">
    <Button
      type="button"
      variant={csvMode === "append" ? "default" : "outline"}
      size="sm"
      onClick={() => setCsvMode("append")}
    >
      기존 유지 + 추가/수정
    </Button>

    <Button
      type="button"
      variant={csvMode === "replace" ? "destructive" : "outline"}
      size="sm"
      onClick={() => setCsvMode("replace")}
    >
      선택 리스트 전체 초기화 후 등록
    </Button>
  </div>

  <div className="text-xs text-muted-foreground">
    {csvMode === "append"
      ? "같은 이름 + 주소 + 리스트 데이터는 수정하고, 없으면 새로 추가합니다."
      : "현재 선택한 리스트의 기존 데이터를 모두 지운 뒤 CSV로 다시 등록합니다."}
  </div>
</div>

       <div className="space-y-3">
  <div className="flex items-center justify-between">
    <Label>CSV 입력</Label>
    <div className="flex flex-wrap gap-2">
<Button
  type="button"
  variant="outline"
  size="sm"
  onClick={fillSampleCsvToEditor}
>
  예시 채우기
</Button>
<Button
        type="button"
        variant="outline"
        size="sm"
        onClick={downloadSampleCsv}
      >
        샘플 CSV 다운로드
      </Button>

      <label>
        <input
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={handleCsvFileChange}
        />
        <span className="inline-flex h-9 cursor-pointer items-center justify-center rounded-md border border-input bg-background px-3 text-sm shadow-xs transition hover:bg-accent hover:text-accent-foreground">
          파일 업로드
        </span>
      </label>
    </div>
  </div>

{csvPreviewRows.length > 0 && (
  <div className="rounded-xl border bg-white p-4 text-sm">
{csvPreviewWarnings.length > 0 && (
  <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-4 text-sm">
    <div className="font-semibold text-yellow-800">업로드 전 확인 필요</div>
    <div className="mt-2 space-y-1 text-xs text-yellow-700">
      {csvPreviewWarnings.map((warning, idx) => (
        <div key={idx}>- {warning}</div>
      ))}
    </div>
  </div>
)}
    <div className="font-semibold">업로드 전 미리보기</div>

    <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
      <div className="rounded-lg bg-slate-50 px-3 py-2">
        <div className="text-muted-foreground">전체 행</div>
        <div className="mt-1 font-medium">{csvPreviewSummary.total}건</div>
      </div>

      <div className="rounded-lg bg-emerald-50 px-3 py-2">
        <div className="text-emerald-700">이름 있는 행</div>
        <div className="mt-1 font-semibold text-emerald-800">
          {csvPreviewSummary.valid}건
        </div>
      </div>

      <div className="rounded-lg bg-yellow-50 px-3 py-2">
        <div className="text-yellow-700">이름 누락 행</div>
        <div className="mt-1 font-semibold text-yellow-800">
          {csvPreviewSummary.emptyNameRows}건
        </div>
      </div>
    </div>
  </div>
)}

{csvPreviewRows.length > 1 && (
  <div className="rounded-xl border bg-white">
    <div className="border-b px-4 py-3 text-sm font-semibold">
      미리보기 테이블
    </div>

    <div className="max-h-[260px] overflow-auto">
      <table className="w-full min-w-[900px] text-xs">
        <tbody>
          {csvPreviewRows.slice(0, 6).map((row, rowIdx) => (
            <tr
              key={rowIdx}
              className={rowIdx === 0 ? "bg-slate-50 font-semibold" : "border-t"}
            >
              {row.slice(0, 6).map((cell, cellIdx) => (
                <td key={cellIdx} className="px-3 py-2 align-top">
                  {cell || "-"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    <div className="border-t px-4 py-2 text-[11px] text-muted-foreground">
      상위 6행, 앞쪽 6열만 미리 표시합니다.
    </div>
  </div>
)}    

  <div
    onDrop={handleCsvDrop}
    onDragOver={handleCsvDragOver}
    onDragLeave={handleCsvDragLeave}
    className={`rounded-2xl border-2 border-dashed p-3 transition ${
      isCsvDragOver
        ? "border-blue-400 bg-blue-50"
        : "border-slate-200 bg-white"
    }`}
  >
    <div className="mb-2 text-xs text-muted-foreground">
      CSV 파일을 여기로 드래그해서 넣거나, 직접 붙여넣거나, 파일 업로드 버튼을 사용하세요.
    </div>

    <Textarea
  value={csvText}
  onChange={(e) => {
    const next = e.target.value;
    setCsvText(next);

    try {
      const parsed = parseCsvLines(next);
      setCsvPreviewRows(parsed);
    } catch {
      setCsvPreviewRows([]);
    }
  }}
      className="min-h-[260px] resize-none border-0 bg-transparent p-0 shadow-none focus-visible:ring-0"
      placeholder={
        masterListType === "education"
          ? "예시 형식에 맞춰 실습교육원 데이터를 붙여넣으세요."
          : "예시 형식에 맞춰 실습기관 데이터를 붙여넣으세요."
      }
    />
  </div>
</div>

<div className="flex flex-wrap gap-2">
  <Button
    type="button"
    className="min-w-[140px]"
    onClick={handleUploadCsv}
    disabled={
      bulkCreateEducationCentersMut.isPending ||
      bulkCreateInstitutionsMut.isPending
    }
  >
    {bulkCreateEducationCentersMut.isPending ||
    bulkCreateInstitutionsMut.isPending
      ? "등록중..."
      : "CSV 등록"}
  </Button>

  <Button
    type="button"
    variant="secondary"
    className="min-w-[140px]"
    onClick={() => {
      if (masterListType === "education") {
        fixEducationCoordsMut.mutate({ limit: 100 });
      } else {
        fixInstitutionCoordsMut.mutate({ limit: 100 });
      }
    }}
  >
    좌표 자동 보정
  </Button>
</div>     

            
{csvUploadSummary && (
  <div className="rounded-xl border bg-white p-4 text-sm">
    <div>
  <div className="font-semibold">업로드 결과</div>
  <div className="mt-1 text-xs text-muted-foreground">
    {csvUploadSummary.failed > 0
      ? "실패 행이 있어 확인 후 다시 등록이 필요합니다."
      : "모든 행이 정상 처리되었습니다."}
  </div>
</div>

    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
      <div className="rounded-lg bg-slate-50 px-3 py-2">
        <div className="text-muted-foreground">등록 방식</div>
        <div className="mt-1 font-medium">
          {csvUploadSummary.mode === "replace" ? "전체 초기화 후 등록" : "기존 유지 + 추가/수정"}
        </div>
      </div>

      <div className="rounded-lg bg-slate-50 px-3 py-2">
        <div className="text-muted-foreground">전체 행</div>
        <div className="mt-1 font-medium">{csvUploadSummary.total}건</div>
      </div>

      <div className="rounded-lg bg-emerald-50 px-3 py-2">
        <div className="text-emerald-700">신규 추가</div>
        <div className="mt-1 font-semibold text-emerald-800">
          {csvUploadSummary.created}건
        </div>
      </div>

      <div className="rounded-lg bg-blue-50 px-3 py-2">
        <div className="text-blue-700">기존 수정</div>
        <div className="mt-1 font-semibold text-blue-800">
          {csvUploadSummary.updated}건
        </div>
      </div>

      <div className="rounded-lg bg-red-50 px-3 py-2 col-span-2">
        <div className="text-red-700">실패</div>
        <div className="mt-1 font-semibold text-red-800">
          {csvUploadSummary.failed}건
        </div>
      </div>
    </div>

   {csvUploadSummary.failedRows?.length > 0 && (
  <div className="mt-4 space-y-2">
    <div className="flex items-center justify-between gap-2">
      <div className="text-xs font-semibold text-red-700">실패 행</div>

      <div className="flex flex-wrap gap-2">
  <Button
    type="button"
    variant="outline"
    size="sm"
    onClick={applyFailedRowsToEditor}
  >
    실패 행 다시 편집
  </Button>

  <Button
    type="button"
    variant="outline"
    size="sm"
    onClick={copyFailedRows}
  >
    실패 행 복사
  </Button>

  <Button
    type="button"
    variant="outline"
    size="sm"
    onClick={downloadFailedRowsCsv}
  >
    실패 CSV 다운로드
  </Button>
</div>
    </div>

    <div className="max-h-40 overflow-auto rounded-lg border">
          {csvUploadSummary.failedRows.map((item, idx) => (
            <div
              key={`${item.rowIndex}-${idx}`}
              className="border-b last:border-b-0 px-3 py-2 text-xs"
            >
              <div className="font-medium">
                {item.rowIndex}행 · {item.name || "-"}
              </div>
              <div className="text-muted-foreground">{item.address || "-"}</div>
              <div className="mt-1 text-red-600">{item.reason}</div>
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
)}
          </div>
        </div>

        <div className="flex min-w-[720px] flex-col p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold">
                {masterListType === "education" ? "실습교육원 목록" : "실습기관 목록"}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                선택한 리스트의 등록 기관을 확인하고 비활성설정/삭제를 할 수 있습니다.
              </div>
            </div>

<div className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
  <span>
    {selectedCategoryId
      ? `${
          (masterListType === "education" ? educationCategories : institutionCategories).find(
            (cat: any) => Number(cat.id) === Number(selectedCategoryId)
          )?.name || "선택된 리스트"
        } 표시 중`
      : "전체 리스트 표시 중"}
  </span>
  <span className="text-slate-400">•</span>
  <span>{masterItems.length}건</span>
</div>
            
          </div>

          <div className="min-h-0 flex-1 overflow-hidden rounded-2xl border bg-white">
            <div className="h-full overflow-auto">
              <table className="w-full min-w-[1200px] text-sm">
                <thead className="sticky top-0 z-10 bg-slate-50">
                  <tr className="border-b">
                    <th className="px-4 py-3 text-left font-medium">이름</th>
<th className="px-4 py-3 text-left font-medium">리스트</th>
<th className="px-4 py-3 text-left font-medium">주소</th>
<th className="px-4 py-3 text-left font-medium">전화번호</th>
<th className="px-4 py-3 text-left font-medium">가능과정</th>
<th className="px-4 py-3 text-left font-medium">상태</th>
<th className="px-4 py-3 text-right font-medium">관리</th>
                  </tr>
                 </thead>

                <tbody>
                  {visibleMasterItems.map((item: any) => (

                    <tr
  key={`${item.type}-${item.id}`}
  className="border-b align-top transition hover:bg-slate-50/70"
>
                     <td className="px-4 py-3 font-medium">
  <div className="flex flex-wrap items-center gap-2">
    <span>{item.name}</span>

    {masterListType === "education" && item.isPartner && (
      <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
        협약교육원
      </span>
    )}
  </div>
</td>
<td className="px-4 py-3 text-slate-600">
  {(masterListType === "education" ? educationCategories : institutionCategories).find(
    (cat: any) => Number(cat.id) === Number(item.categoryId)
  )?.name || "-"}
</td>
<td className="px-4 py-3 text-slate-600">
  {[item.address, item.detailAddress].filter(Boolean).join(" ") || "-"}
</td>
                      <td className="px-4 py-3">{item.phone || "-"}</td>
                      <td className="px-4 py-3">{item.availableCourse || "-"}</td>
                      <td className="px-4 py-3">
  {item.isInactive ? (
    <span className="inline-flex rounded-full bg-yellow-100 px-2.5 py-1 text-xs font-semibold text-yellow-800">
      비활성
    </span>
  ) : item.isActive === false ? (
    <span className="inline-flex rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700">
      미사용
    </span>
  ) : (
    <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
      사용
    </span>
  )}
</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
{masterListType === "education" && (
  canManageEducationPartner ? (
    <label className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs">
      <input
        type="checkbox"
        checked={!!item.isPartner}
        disabled={updateEducationPartnerMut.isPending}
        onChange={(e) =>
          updateEducationPartnerMut.mutate({
            id: Number(item.id),
            isPartner: e.target.checked,
          })
        }
      />
      협약
    </label>
  ) : (
    <span
      className={`inline-flex rounded-md border px-2 py-1 text-xs ${
        item.isPartner
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-slate-200 bg-slate-50 text-slate-500"
      }`}
    >
      {item.isPartner ? "협약" : "일반"}
    </span>
  )
)}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              openFinderSettings({
                                id: item.id,
                                type: item.type,
                                name: item.name,
                                address: item.address,
                                isInactive: item.isInactive,
                                inactiveReason: item.inactiveReason,
                                inactiveStartDate: item.inactiveStartDate,
                                inactiveEndDate: item.inactiveEndDate,
                                hideOnMapWhenInactive: item.hideOnMapWhenInactive,
                              } as any)
                            }
                          >
                            비활성설정
                          </Button>

                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={() =>
                              setDeleteTarget({
                                id: item.id,
                                type: item.type,
                                name: item.name,
                              } as any)
                            }
                          >
                            삭제
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {masterItems.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-14 text-center text-sm text-muted-foreground">
                        표시할 데이터가 없습니다.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <ListPagination {...masterPager} total={masterItems.length} />
          </div>
        </div>
      </div>
    </div>
  </DialogContent>
</Dialog>

<Dialog open={deactivateOpen} onOpenChange={setDeactivateOpen}>
  <DialogContent className="max-w-lg">
    <DialogHeader>
      <DialogTitle>일괄 비활성화</DialogTitle>
      <DialogDescription>
        선택한 마스터 전체를 한 번에 비활성화합니다. 지도 숨김도 같이 적용할 수 있습니다.
      </DialogDescription>
    </DialogHeader>

    <div className="space-y-4">
      <div className="space-y-2">
        <Label>대상</Label>
        <Select
          value={masterListType}
          onValueChange={(v) => setMasterListType(v as "education" | "institution")}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="education">실습교육원</SelectItem>
            <SelectItem value="institution">실습기관</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>사유</Label>
        <Input
          value={bulkInactiveReason}
          onChange={(e) => setBulkInactiveReason(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label>시작일</Label>
          <Input
            type="date"
            value={bulkInactiveStartDate}
            onChange={(e) => setBulkInactiveStartDate(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label>종료일</Label>
          <Input
            type="date"
            value={bulkInactiveEndDate}
            onChange={(e) => setBulkInactiveEndDate(e.target.value)}
          />
        </div>
      </div>

      <div className="flex items-center justify-between rounded-lg border px-3 py-2">
        <div>
          <div className="text-sm font-medium">비활성 시 지도에서 숨기기</div>
        </div>
        <Button
          type="button"
          variant={bulkHideOnMapWhenInactive ? "default" : "outline"}
          size="sm"
          onClick={() =>
            setBulkHideOnMapWhenInactive((prev) => !prev)
          }
        >
          {bulkHideOnMapWhenInactive ? "ON" : "OFF"}
        </Button>
      </div>
    </div>

    <DialogFooter>
      <Button type="button" variant="outline" onClick={() => setDeactivateOpen(false)}>
        취소
      </Button>
      <Button type="button" variant="destructive" onClick={handleBulkDeactivate}>
        확인 후 일괄 비활성화
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
<Dialog open={partnerPriceOpen} onOpenChange={setPartnerPriceOpen}>
  <DialogContent className="!w-[95vw] !max-w-[1200px]">
    <DialogHeader>
      <DialogTitle>협약교육원 단가 설정</DialogTitle>
      <DialogDescription>
        HOST 전용 설정입니다. 저장한 단가는 실습배정 정산 시 입력 금액에 자동 합산됩니다.
      </DialogDescription>
    </DialogHeader>

    <div className="min-h-[500px] max-h-[75vh] overflow-auto rounded-md border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/40">
           <th className="w-[700px] px-4 py-3 text-left">
  교육원명
</th>
            <th className="px-4 py-3 text-left">협약여부</th>
           <th className="w-[180px] px-4 py-3 text-right">
  단가
</th>
            <th className="px-4 py-3 text-right">관리</th>
          </tr>
        </thead>
        <tbody>
          {(educationCenterDb as any[])
            .filter((item: any) => !!item.isPartner)
            .map((item: any) => {
              const key = String(item.id);
              const draft = partnerPriceDrafts[key] ?? String(item.partnerPrice ?? "0");

              return (
                <tr key={key} className="border-b last:border-0">
                  <td className="px-4 py-3">
                    <div className="font-medium">{item.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {[item.address, item.detailAddress].filter(Boolean).join(" ")}
                    </div>
                  </td>

                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                      협약
                    </span>
                  </td>

                  <td className="px-4 py-3 text-right">
                    <Input
                      value={draft}
                      onChange={(e) =>
                        setPartnerPriceDrafts((prev) => ({
                          ...prev,
                          [key]: e.target.value.replace(/[^0-9]/g, ""),
                        }))
                      }
                      className="ml-auto w-[140px] text-right"
                      placeholder="0"
                    />
                  </td>

                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      onClick={() =>
                        updateEducationPartnerPriceMut.mutate({
                          id: Number(item.id),
                          partnerPrice: draft || "0",
                        })
                      }
                      disabled={updateEducationPartnerPriceMut.isPending}
                    >
                      저장
                    </Button>
                  </td>
                </tr>
              );
            })}

          {(educationCenterDb as any[]).filter((item: any) => !!item.isPartner)
            .length === 0 && (
            <tr>
              <td
                colSpan={4}
                className="px-4 py-8 text-center text-sm text-muted-foreground"
              >
                협약교육원으로 체크된 교육원이 없습니다.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>

    <DialogFooter>
      <Button variant="outline" onClick={() => setPartnerPriceOpen(false)}>
        닫기
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
<Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
  <DialogContent className="max-w-md">
    <DialogHeader>
      <DialogTitle>기관 삭제</DialogTitle>
      <DialogDescription>
        {deleteTarget?.name} 항목을 삭제합니다. 정말 진행하시겠습니까?
      </DialogDescription>
    </DialogHeader>

    <DialogFooter>
      <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
        취소
      </Button>
      <Button type="button" variant="destructive" onClick={handleDeleteMasterItem}>
        삭제 확인
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>

<Dialog open={categoryManageOpen} onOpenChange={setCategoryManageOpen}>
  <DialogContent className="max-w-2xl">
    <DialogHeader>
      <DialogTitle>리스트 관리</DialogTitle>
      <DialogDescription>
        실습배정지원센터에서 사용할 리스트를 직접 추가합니다.
      </DialogDescription>
    </DialogHeader>

    <div className="space-y-5">
      <div className="rounded-xl border p-4 space-y-4">
        <div className="font-medium">새 리스트 추가</div>

        <div className="space-y-2">
          <Label>리스트 구분</Label>
          <Select
            value={masterListType}
            onValueChange={(v) => setMasterListType(v as "education" | "institution")}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="education">실습교육원 리스트</SelectItem>
              <SelectItem value="institution">실습기관 리스트</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>리스트 이름</Label>
          <Input
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="예: 사회복지사 실습기관 / 보육교사 실습기관"
          />
        </div>

        <Button
          type="button"
          onClick={() => {
            if (!newCategoryName.trim()) {
              toast.error("리스트 이름을 입력해주세요.");
              return;
            }

            createCategoryMut.mutate({
              name: newCategoryName.trim(),
              listType: masterListType,
            });
          }}
        >
          리스트 추가
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border p-4">
          <div className="mb-3 font-medium">실습교육원 리스트</div>
          <div className="space-y-2">
            {educationCategories.length === 0 ? (
              <div className="text-sm text-muted-foreground">등록된 리스트가 없습니다.</div>
            ) : (
              educationCategories.map((cat: any) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between rounded-lg border px-3 py-2"
                >
                  <span className="text-sm">{cat.name}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setMasterListType("education");
                      setSelectedCategoryId(cat.id);
                      setMasterOpen(true);
                      setCategoryManageOpen(false);
                    }}
                  >
                    열기
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border p-4">
          <div className="mb-3 font-medium">실습기관 리스트</div>
          <div className="space-y-2">
            {institutionCategories.length === 0 ? (
              <div className="text-sm text-muted-foreground">등록된 리스트가 없습니다.</div>
            ) : (
              institutionCategories.map((cat: any) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between rounded-lg border px-3 py-2"
                >
                  <span className="text-sm">{cat.name}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setMasterListType("institution");
                      setSelectedCategoryId(cat.id);
                      setMasterOpen(true);
                      setCategoryManageOpen(false);
                    }}
                  >
                    열기
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>

    <DialogFooter>
      <Button type="button" variant="outline" onClick={() => setCategoryManageOpen(false)}>
        닫기
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>

      <Dialog open={finderOpen} onOpenChange={setFinderOpen}>
  <DialogContent
    aria-describedby="practice-finder-desc"
    className="!left-0 !top-0 !h-[100dvh] !w-screen !max-w-none !translate-x-0 !translate-y-0 overflow-hidden rounded-none border-0 bg-[#07111d] p-0 gap-0 sm:!max-w-none [&>button]:right-5 [&>button]:top-4 [&>button]:z-50 [&>button]:rounded-md [&>button]:border-0 [&>button]:bg-transparent [&>button]:p-2 [&>button]:text-slate-300 [&>button]:opacity-100 [&>button:hover]:bg-slate-800 [&>button:hover]:text-white"
  >
    <DialogHeader className="flex h-[64px] shrink-0 justify-center border-b border-slate-800 bg-[#07111d] px-5 py-0 text-white">
            <DialogTitle className="text-[17px] font-black tracking-[-0.02em] text-white">
  실습찾기
</DialogTitle>
            <DialogDescription
              id="practice-finder-desc"
              className="text-[10px] font-medium text-slate-500"
            >
              학생 주소 기준으로 가까운 실습교육원 / 실습기관을 검색합니다.
            </DialogDescription>
          </DialogHeader>

<div className="flex h-[calc(100dvh-64px)] min-h-0">
  <div className="flex w-[500px] min-w-[500px] flex-col border-r border-slate-800 bg-[#07111d] text-white">
              <div className="space-y-3 border-b border-slate-800 px-4 py-3">
                <div className="space-y-1">
                  <Label className="text-xs font-bold text-slate-300">
  주소 검색
</Label>
                  <div className="flex gap-2">
                    <Input
  placeholder="예: 서울 도봉구 방학동..."
  value={finderAddress}
  onChange={(e) => setFinderAddress(e.target.value)}
  className="h-9 rounded-md border-slate-700 !bg-[#132236] !text-slate-100 placeholder:!text-slate-500 focus-visible:border-emerald-500 focus-visible:ring-1 focus-visible:ring-emerald-500"
/>
                    <Button
  onClick={handleFinderSearch}
  className="h-9 shrink-0 rounded-md !bg-emerald-600 px-4 text-xs font-black !text-white hover:!bg-emerald-500"
  disabled={isFinderSearching}
>
                      {isFinderSearching ? "검색중" : "검색"}
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <FinderTypeToggle
  checked={finderIncludeEducationCenter}
  onChange={(checked) => {
    setFinderIncludeEducationCenter(checked);
    if (!checked) {
      setFinderEducationCategoryId(null);
      setFinderRecommendedEducationCategoryId(null);
    }
  }}
                    label="실습교육원"
activeClassName="border-orange-500 bg-orange-500/15 text-orange-400"
                  />

                  <FinderTypeToggle
  checked={finderIncludePracticeInstitution}
  onChange={(checked) => {
    setFinderIncludePracticeInstitution(checked);
    if (!checked) {
      setFinderInstitutionCategoryId(null);
setFinderPracticeAvailabilityFilter("전체");
      setFinderRecommendedInstitutionCategoryId(null);
    }
  }}
                    label="실습기관"
activeClassName="border-blue-500 bg-blue-500/15 text-blue-400"
                  />
                </div>

<div className="space-y-1.5">
  {finderIncludeEducationCenter && (
    <div className="space-y-1.5">
      <div className="text-[11px] font-bold text-slate-300">
        교육원
      </div>
      <div className="flex flex-wrap gap-2">
{educationCategories.length === 0 && (
  <div className="rounded-md border border-dashed border-slate-700 bg-[#0d1928] px-3 py-2 text-[11px] text-slate-400">
    등록된 실습교육원 리스트가 없습니다. 상단의 <b>리스트 추가</b>에서 먼저 생성해주세요.
  </div>
)}
        <Button
  type="button"
  variant={finderEducationCategoryId === null ? "default" : "outline"}
  size="sm"
  className={
    finderEducationCategoryId === null
      ? "border-orange-500 !bg-orange-500 !text-white hover:!bg-orange-600"
: "border-slate-700 !bg-[#122033] !text-slate-300 hover:border-orange-500 hover:!text-orange-300"
  }
  onClick={() => {
    setFinderEducationCategoryId(null);
    setFinderRecommendedEducationCategoryId(null);
  }}
>
  전체
</Button>

        {educationCategories.map((cat: any) => {
  const isSelected = Number(finderEducationCategoryId) === Number(cat.id);
const isRecommended = Number(finderRecommendedEducationCategoryId) === Number(cat.id);

  return (
    <Button
      key={`finder-edu-${cat.id}`}
      type="button"
      variant={isSelected ? "default" : "outline"}
      size="sm"
      className={
        isSelected
          ? "border-orange-500 !bg-orange-500 !text-white hover:!bg-orange-600"
: "border-slate-700 !bg-[#122033] !text-slate-300 hover:border-orange-500 hover:!text-orange-300"
      }
      onClick={() => setFinderEducationCategoryId(cat.id)}
    >
      <span>{cat.name}</span>
      {isRecommended && (
        <span className="ml-2 rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold text-blue-300">
          추천
        </span>
      )}
    </Button>
  );
})}
      </div>
    </div>
  )}

  {finderIncludePracticeInstitution && (
    <div className="space-y-1.5">
      <div className="text-[11px] font-bold text-slate-300">
        실습기관
      </div>

      <div className="flex flex-wrap gap-2">
{institutionCategories.length === 0 && (
  <div className="rounded-md border border-dashed border-slate-700 bg-[#0d1928] px-3 py-2 text-[11px] text-slate-400">
    등록된 실습기관 리스트가 없습니다. 상단의 <b>리스트 추가</b>에서 먼저 생성해주세요.
  </div>
)}
        <Button
  type="button"
  variant={finderInstitutionCategoryId === null ? "default" : "outline"}
  size="sm"
  className={
    finderInstitutionCategoryId === null
      ? "border-blue-500 !bg-blue-600 !text-white hover:!bg-blue-500"
: "border-slate-700 !bg-[#122033] !text-slate-300 hover:border-blue-500 hover:!text-blue-300"
  }
  onClick={() => {
    setFinderInstitutionCategoryId(null);
    setFinderRecommendedInstitutionCategoryId(null);
  }}
>
  전체
</Button>

        {institutionCategories.map((cat: any) => {
  const isSelected = Number(finderInstitutionCategoryId) === Number(cat.id);
const isRecommended = Number(finderRecommendedInstitutionCategoryId) === Number(cat.id);

  return (
    <Button
      key={`finder-inst-${cat.id}`}
      type="button"
      variant={isSelected ? "default" : "outline"}
      size="sm"
      className={
        isSelected
         ? "border-blue-500 !bg-blue-600 !text-white hover:!bg-blue-500"
: "border-slate-700 !bg-[#122033] !text-slate-300 hover:border-blue-500 hover:!text-blue-300"
      }
      onClick={() => setFinderInstitutionCategoryId(cat.id)}
    >
      <span>{cat.name}</span>
      {isRecommended && (
        <span className="ml-2 rounded-full bg-orange-500/15 px-2 py-0.5 text-[10px] font-bold text-orange-300">
          추천
        </span>
      )}
    </Button>
  );
})}
      </div>
{finderIncludePracticeInstitution && (
  <div className="space-y-1.5">
    <div className="text-[11px] font-bold text-slate-300">
      실습유형
    </div>

    <div className="flex flex-wrap gap-2">
      {[
        ["전체", "전체"],
        ["unknown", "미확인"],
        ["weekday", "주중실습"],
        ["weekend", "주말실습"],
        ["both", "주중·주말"],
      ].map(([value, label]) => {
        const selected = finderPracticeAvailabilityFilter === value;

        return (
          <Button
            key={value}
            type="button"
            variant={selected ? "default" : "outline"}
            size="sm"
            className={
              selected
                ? "border-emerald-500 !bg-emerald-600 !text-white hover:!bg-emerald-500"
: "border-slate-700 !bg-[#122033] !text-slate-300 hover:border-slate-500 hover:!bg-[#18283d]"
            }
            onClick={() => setFinderPracticeAvailabilityFilter(value)}
          >
            {label}
          </Button>
        );
      })}
    </div>
  </div>
)}
    </div>
  )}
</div>

                {finderTargetRow && (
                  <div className="rounded-md border border-slate-800 bg-[#0d1928] px-3 py-2 text-[11px] text-slate-400">
                    <div>대상: {finderTargetRow.clientName || "-"}</div>
                    <div>주소: {finderTargetRow.inputAddress || "-"}</div>
                  </div>
                )}
{finderTargetRow?.course ? (
  <div className="rounded-md border border-blue-500/20 bg-blue-500/10 px-3 py-2 text-[11px] text-blue-300">
    학생 희망과정을 기준으로 추천 리스트를 자동 선택했습니다.
    <div className="mt-1 font-bold text-blue-200">과정: {finderTargetRow.course}</div>
  </div>
) : null}

                {finderSearchPoint && (
                  <div className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 text-[11px]">
                    <div className="flex items-center gap-2 font-black text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      검색 기준 주소
                    </div>
                    <div className="mt-1 font-bold text-slate-200">
                      {finderResolvedAddress || finderAddress}
                    </div>
                    <div className="mt-1 text-[10px] leading-4 text-slate-400">
  위 주소를 기준으로 선택한 리스트의 실습교육원 / 실습기관을 거리순으로 보여줍니다.
</div>
                  </div>
                )}
              </div>

              <div className="flex h-[47px] shrink-0 items-center justify-between border-b border-slate-800 bg-[#08131f] px-4">
                <div className="flex items-center gap-2">
  <div className="text-sm font-black text-white">
    검색 결과
  </div>

  <span className="text-[10px] font-bold text-slate-500">
    총 {finderResults.length}개
  </span>
</div>

<div className="text-[10px] font-bold text-slate-400">
  거리순
</div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto bg-[#07111d] p-2">
                {finderResults.length === 0 ? (
                  <div className="p-4 text-xs text-slate-400">
                    <div className="rounded-md border border-slate-800 bg-[#0d1928] p-4 leading-6">
                      검색된 결과가 없습니다.
                      <br />
                      주소를 입력한 뒤 검색하거나, 좌표가 등록된 기관 데이터를
                      확인해주세요.
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {finderResults.map((item) => {
                      const isSelected =
                        String(selectedFinderItem?.id || "") === String(item.id);
                      const inactiveNow = isFinderItemInactiveNow(item);
                      const hasConfig = hasFinderInactiveConfig(item);

                      return (
  <div
  key={`${item.type}-${item.id}`}
  className={`relative overflow-hidden rounded-md border transition ${
  isSelected
    ? item.type === "education"
      ? "border-orange-400 bg-orange-50 shadow-[inset_3px_0_0_#f97316]"
      : "border-blue-400 bg-blue-50 shadow-[inset_3px_0_0_#3b82f6]"
    : hasConfig
      ? "border-amber-300 bg-amber-50"
      : "border-slate-200 bg-white"
}`}
>
  <div
    className="w-full cursor-pointer px-3 py-3 pr-10 text-left transition hover:bg-slate-50"
    onClick={() => setSelectedFinderItem(item)}
  >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openFinderSettings(item);
                            }}
                            className="absolute right-2.5 top-2.5 inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-700 bg-[#122033] text-slate-400 transition hover:border-slate-600 hover:bg-[#18283d] hover:text-white"
                            title="비활성화 설정"
                          >
                            <Settings2 className="h-4 w-4" />
                          </button>

{item.type === "education" && (
  canManageEducationPartner ? (
    <label
      className={`absolute right-3 top-12 z-10 inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold shadow-sm ${
        item.isPartner
          ? "border-emerald-500/30 bg-emerald-50 text-emerald-700"
          : "border-slate-700 bg-[#122033] text-slate-400"
      }`}
      onClick={(e) => e.stopPropagation()}
    >
      <input
        type="checkbox"
        className="h-3 w-3"
        checked={!!item.isPartner}
        disabled={updateEducationPartnerMut.isPending}
        onChange={(e) =>
          handleEducationPartnerChange(item, e.target.checked)
        }
      />
      협약교육원
    </label>
  ) : (
    item.isPartner && (
      <span className="absolute right-3 top-12 z-10 inline-flex rounded-full border border-emerald-200 bg-emerald-100 px-2 py-1 text-[11px] font-semibold text-emerald-700 shadow-sm">
        협약교육원
      </span>
    )
  )
)}

                          <div className="space-y-1.5 pr-9">
                            <div className="flex items-center gap-2">
                              <span
                                className={`inline-flex rounded px-2 py-0.5 text-[10px] font-black ${
                                  item.type === "education"
  ? "bg-orange-50 text-orange-700"
: "bg-blue-50 text-blue-700"
                                }`}
                              >
                                {getTypeLabel(item.type)}
                              </span>

                              <span className="truncate text-[13px] font-black text-slate-900">
                                {item.name}
                              </span>
{item.type === "education" && item.isPartner && (
  <span className="inline-flex rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-black text-emerald-700">
  협약
</span>
)}
                            </div>

                            {hasConfig ? (
                              <div className="space-y-1">
                                <div className="inline-flex rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                                  {inactiveNow ? "현재 비활성화" : "비활성화 설정 있음"}
                                </div>
                                <div className="text-[10px] font-medium text-amber-700">
                                  {getFinderInactiveText(item)}
                                </div>
                              </div>
                            ) : (
                              <div className="text-[10px] font-bold text-emerald-600">사용 가능</div>
                            )}
{item.type === "institution" && (
  <div
    className="flex flex-wrap gap-1"
    onClick={(e) => e.stopPropagation()}
  >
    {[
      ["unknown", "미확인"],
      ["weekday", "주중"],
      ["weekend", "주말"],
      ["both", "둘다"],
    ].map(([value, label]) => {
      const selected =
        String(item.practiceAvailabilityType || "unknown") === value;

      return (
        <button
          key={value}
          type="button"
          disabled={updateInstitutionPracticeAvailabilityMut.isPending}
          onClick={() =>
            handlePracticeAvailabilityChange(
              item,
              value as PracticeAvailabilityType
            )
          }
          className={`rounded border px-2 py-0.5 text-[10px] font-bold transition ${
            selected
              ? getPracticeAvailabilityBadgeClass(value)
             : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800"
          }`}
        >
          {label}
        </button>
      );
    })}
  </div>
)}

                            {item.address && (
                              <div className="flex items-start gap-1.5 text-[10px] font-medium text-slate-600">
                                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                <span>{item.address}</span>
                              </div>
                            )}

                            {item.phone && (
                              <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-600">
                                <Phone className="h-3.5 w-3.5 shrink-0" />
                                <span>{formatPhone(item.phone)}</span>
                              </div>
                            )}

                            {item.price && (
                              <div className="text-[10px] font-medium text-slate-600">
                                금액: {item.price}
                              </div>
                            )}

                            {hasSelectionInformation(item) && (
                              <div className="mt-2 space-y-1 border-t border-slate-200 pt-2">
                                <div className="flex items-center justify-between gap-3">
                                  <span className="text-[10px] font-semibold text-slate-600">
                                    선정상태
                                  </span>

                                  <span
                                    className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getSelectionStatusBadgeClass(
                                      item.selectionStatus
                                    )}`}
                                  >
                                    {getSelectionStatusLabel(
                                      item.selectionStatus
                                    )}
                                  </span>
                                </div>

                                {getSelectionValidPeriodText(item) && (
                                  <div className="flex items-start justify-between gap-3 text-[11px]">
                                    <span className="shrink-0 font-semibold text-slate-600">
                                      선정유효기간
                                    </span>

                                    <span className="text-right font-bold text-slate-700">
                                      {getSelectionValidPeriodText(item)}
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}

                         <div className="flex items-center gap-2">
  {item.distanceKm && item.distanceKm !== "좌표없음" && (
    <span className="inline-flex rounded text-[10px] font-black text-emerald-700">
      거리 {item.distanceKm}km
    </span>
  )}

  {item.distanceKm === "좌표없음" && (
    <span className="inline-flex rounded text-[10px] font-black text-red-600">
      좌표 없음
    </span>
  )}
</div>
                          </div>
                        </div>
		</div>
                      );
                    })}
                  </div>
                )}
              </div>
 </div>

            <div className="relative flex-1 overflow-hidden bg-slate-100">
              <div className="h-full w-full">
                <KakaoMap
                  address={finderAddress}
                  searchTrigger={finderSearchTrigger}
                  includeEducationCenter={finderIncludeEducationCenter}
                  includePracticeInstitution={finderIncludePracticeInstitution}
                  results={mapVisibleFinderResults}
                  selectedResult={
                    selectedFinderItem && !isFinderItemInactiveNow(selectedFinderItem)
                      ? selectedFinderItem
                      : null
                  }
                  searchPoint={finderSearchPoint}
                  searchPointLabel={finderResolvedAddress || finderAddress}
                  showSearchPointMarker={true}
                  onSelectResult={(item: FinderItem) => setSelectedFinderItem(item)}
                />
              </div>

{selectedFinderItem ? (
  <div className="absolute right-5 top-5 z-20 w-[390px] overflow-hidden rounded-lg border border-slate-700 bg-[#08131f] text-white shadow-2xl">
    <div className="border-b border-slate-800 bg-[#08131f] px-4 py-3">
      <div className="text-[10px] font-black text-slate-400">
        선택된 기관
      </div>

      <div className="mt-2 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex rounded px-2 py-0.5 text-[10px] font-black ${
                selectedFinderItem.type === "education"
                  ? "bg-orange-500/15 text-orange-600"
                  : "bg-blue-500/15 text-blue-600"
              }`}
            >
              {getTypeLabel(selectedFinderItem.type)}
            </span>

            {selectedFinderItem.type === "education" &&
            selectedFinderItem.isPartner ? (
              <span className="inline-flex rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-black text-emerald-300">
                협약교육원
              </span>
            ) : null}
          </div>

          <div className="mt-1.5 truncate text-[17px] font-black tracking-[-0.02em] text-slate-100">
            {selectedFinderItem.name}
          </div>
        </div>

        {selectedFinderItem.distanceKm &&
        selectedFinderItem.distanceKm !== "좌표없음" ? (
          <div
            className={`shrink-0 text-[14px] font-black ${
              selectedFinderItem.type === "education"
                ? "text-orange-400"
                : "text-blue-400"
            }`}
          >
            {selectedFinderItem.distanceKm}km
          </div>
        ) : null}
      </div>
    </div>

    <div className="space-y-2 bg-[#f8fafc] px-4 py-3 text-slate-800">
      {selectedFinderItem.address ? (
        <div className="flex items-start gap-2 text-[11px] font-medium text-slate-600">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <span>{selectedFinderItem.address}</span>
        </div>
      ) : null}

      {selectedFinderItem.phone ? (
        <div className="flex items-center gap-2 text-[11px] font-medium text-slate-600">
          <Phone className="h-4 w-4 shrink-0 text-slate-500" />
          <span>{formatPhone(selectedFinderItem.phone)}</span>
        </div>
      ) : null}

      {selectedFinderItem.price ? (
        <div className="text-[10px] font-medium text-slate-500">
          금액: {selectedFinderItem.price}
        </div>
      ) : null}

      {selectedFinderItem.type === "education" &&
      selectedFinderItem.websiteUrl &&
      /^https?:\/\//i.test(selectedFinderItem.websiteUrl.trim()) ? (
        <a
          href={selectedFinderItem.websiteUrl.trim()}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="flex h-9 w-full items-center justify-center gap-2 rounded-md border border-blue-200 bg-blue-50 text-xs font-bold text-blue-700 transition-colors hover:bg-blue-100"
        >
          <ExternalLink className="h-4 w-4" />
          홈페이지 바로가기
        </a>
      ) : null}

      {hasFinderInactiveConfig(selectedFinderItem) ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] text-amber-700">
          {getFinderInactiveText(selectedFinderItem)}
        </div>
      ) : null}
    </div>

    <div className="grid grid-cols-2 gap-2 border-t border-slate-200 bg-[#f8fafc] p-3">
      <Button
        variant="outline"
        className="h-9 border-slate-300 bg-white text-xs font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-800"
        onClick={() => setFinderOpen(false)}
      >
        닫기
      </Button>

      <Button
        className="h-9 !bg-emerald-500 text-xs font-black !text-white hover:!bg-emerald-600"
        onClick={applyFinderSelectionToDetail}
        disabled={
          !selectedFinderItem ||
          !hasFinderApplyTarget ||
          updatePracticeSupportMut.isPending ||
          isFinderItemInactiveNow(selectedFinderItem)
        }
      >
        선택 반영
      </Button>
    </div>

    {!hasFinderApplyTarget ? (
      <div className="border-t border-slate-200 bg-[#f8fafc] px-4 py-2.5 text-[10px] leading-4 text-slate-500">
        상단 실습검색은 검색 전용입니다. 학생별 반영은 요청 리스트의
        “실습찾기” 버튼을 이용해주세요.
      </div>
    ) : null}
  </div>
) : null}

              {finderSettingsItem ? (
                <div className="absolute bottom-5 right-5 z-10 w-[360px] rounded-2xl border bg-white/95 p-4 shadow-xl backdrop-blur">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Settings2 className="h-4 w-4 text-yellow-700" />
                        <p className="font-semibold">기관 비활성화 설정</p>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {getTypeLabel(finderSettingsItem.type)} · {finderSettingsItem.name}
                      </p>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setFinderSettingsItem(null)}
                    >
                      닫기
                    </Button>
                  </div>

                  <div className="space-y-4">
                    <div className="rounded-xl bg-yellow-50 px-3 py-3 text-xs text-yellow-800">
                      전화 확인 후 올해 안함 / 현재 사용 안함 / 특정 기간 사용 불가
                      같은 정보를 저장하면, 왼쪽 리스트는 노란색으로 표시되고
                      지도에서는 기간 중 자동 숨김 처리할 수 있습니다.
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">사용 상태</Label>
                      <Select
                        value={finderInactiveEnabled ? "inactive" : "active"}
                        onValueChange={(v) => setFinderInactiveEnabled(v === "inactive")}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="active">사용 가능</SelectItem>
                          <SelectItem value="inactive">비활성화</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" />
                          시작일
                        </Label>
                        <Input
                          type="date"
                          value={finderInactiveStartDate}
                          onChange={(e) => setFinderInactiveStartDate(e.target.value)}
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" />
                          종료일
                        </Label>
                        <Input
                          type="date"
                          value={finderInactiveEndDate}
                          onChange={(e) => setFinderInactiveEndDate(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs flex items-center gap-1">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        비활성화 사유
                      </Label>
                      <Textarea
                        rows={4}
                        value={finderInactiveReason}
                        onChange={(e) => setFinderInactiveReason(e.target.value)}
                        placeholder="예: 2026년 운영 안함 / 올해 실습 미운영 / 현재 전화 후 사용 중단 확인"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">비활성 기간 지도 표시</Label>
                      <Select
                        value={finderHideOnMapWhenInactive ? "hide" : "show"}
                        onValueChange={(v) =>
                          setFinderHideOnMapWhenInactive(v === "hide")
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="hide">지도에서 숨김</SelectItem>
                          <SelectItem value="show">지도에도 표시</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="rounded-xl bg-muted/40 px-3 py-3 text-xs text-slate-400">
                      <div>현재 미리보기</div>
                      <div className="mt-1 text-yellow-700">
                        {finderInactiveEnabled
                          ? `${
                              finderInactiveReason.trim() || "비활성화"
                            } ${
                              finderInactiveStartDate || finderInactiveEndDate
                                ? `(${finderInactiveStartDate || "-"} ~ ${
                                    finderInactiveEndDate || "미정"
                                  })`
                                : ""
                            }`
                          : "사용 가능"}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        className="flex-1"
                        onClick={() => setFinderSettingsItem(null)}
                      >
                        닫기
                      </Button>
                      <Button
                        className="flex-1"
                        onClick={saveFinderSettings}
                        disabled={savingFinderSettings}
                      >
                        저장
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}