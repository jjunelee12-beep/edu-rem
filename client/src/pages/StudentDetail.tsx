import { useState, useRef, useEffect, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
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
  ArrowLeft,
  Plus,
  Trash2,
  Check,
  X,
  Save,
  Copy,
  Lock,
  Loader2,
  Pencil,
  Paperclip,
} from "lucide-react";
import { toast } from "sonner";
import { useLocation, useParams } from "wouter";
import { formatPhone } from "@/lib/format";
import { FEATURE_FLAGS } from "@/_core/featureFlags";



function EditableCell({
  value,
  onBlur,
  type = "text",
  disabled = false,
  className = "",
}: {
  value: string;
  onBlur: (v: string) => void;
  type?: string;
  disabled?: boolean;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [localVal, setLocalVal] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLocalVal(value);
  }, [value]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      if (type !== "date") inputRef.current.select();
    }
  }, [editing, type]);

  if (disabled) {
    return <span className={`text-sm text-black ${className}`}>{value || "-"}</span>;
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        type={type}
        className="w-full px-2 py-1 text-sm border rounded bg-white text-black focus:outline-none focus:ring-1 focus:ring-primary"
        value={localVal}
        onChange={(e) => setLocalVal(e.target.value)}
        onBlur={() => {
          setEditing(false);
          if (localVal !== value) onBlur(localVal);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") {
            setLocalVal(value);
            setEditing(false);
          }
        }}
      />
    );
  }

  return (
    <div
      className={`px-2 py-1 text-sm cursor-text rounded hover:bg-muted/30 min-h-[28px] flex items-center text-black ${className}`}
      onClick={() => setEditing(true)}
    >
      {value || <span className="text-muted-foreground/40">-</span>}
    </div>
  );
}

function formatDate(d: any) {
  if (!d) return "-";
  const date = typeof d === "string" ? new Date(d) : d;
  if (isNaN(date.getTime())) return "-";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDateTime(d: any) {
  if (!d) return "";

  const date =
    typeof d === "string"
      ? new Date(d)
      : d;

  if (
    !date ||
    isNaN(date.getTime())
  ) {
    return "";
  }

  const y =
    date.getFullYear();

  const m =
    String(
      date.getMonth() + 1
    ).padStart(2, "0");

  const day =
    String(
      date.getDate()
    ).padStart(2, "0");

  const hour =
    String(
      date.getHours()
    ).padStart(2, "0");

  const minute =
    String(
      date.getMinutes()
    ).padStart(2, "0");

  return `${y}.${m}.${day} ${hour}:${minute}`;
}

const ADMINISTRATIVE_STATUS_LABELS:
  Record<string, string> = {
    not_started:
      "미진행",

    in_progress:
      "진행중",

    completed:
      "완료",

    review_required:
      "확인필요",
  };

function toNumber(v: any) {
  return Number(String(v ?? "0").replace(/,/g, "").replace(/[^0-9.-]/g, "").trim()) || 0;
}

function normalizePracticeSelection(value: any) {
  if (value === true || value === 1 || value === "1" || value === "true") {
    return "required";
  }

  if (value === false || value === 0 || value === "0" || value === "false") {
    return "not_required";
  }

  return "";
}

function normalizePlannedMonthToDate(plannedMonth?: string | null) {
  const raw = String(plannedMonth || "").trim().replace(/[^0-9]/g, "");
  if (raw.length !== 6) return "";
  return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-01`;
}

function formatPlannedMonth(plannedMonth?: string | null) {
  const raw = String(plannedMonth || "").trim().replace(/[^0-9]/g, "");
  if (raw.length !== 6) return "";
  return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-01`;
}
function buildSemesterLabelOptions() {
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

function getCurrentAcademicSemesterLabel(date = new Date()) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();

  if (month > 11 || (month === 11 && day >= 15)) {
    return `${year + 1}년 1학기`;
  }

  if (month > 5 || (month === 5 && day >= 15)) {
    return `${year}년 2학기`;
  }

  return `${year}년 1학기`;
}

function getNextSemesterLabel(currentLabel?: string | null) {
  const label = String(currentLabel || "").trim();

  const match = label.match(/^(\d{4})년\s*([12])학기$/);

  if (!match) {
    return getCurrentAcademicSemesterLabel();
  }

  const year = Number(match[1]);
  const semester = Number(match[2]);

  if (semester === 1) {
    return `${year}년 2학기`;
  }

  return `${year + 1}년 1학기`;
}

type TemplateTabType = "전공필수" | "전공선택" | "교양" | "일반";
const ALL_PRACTICE_COURSES_VALUE = "__all_practice_courses__";

export default function StudentDetail() {
  const params = useParams<{ id: string }>();
  const studentId = parseInt(params.id || "0");
  const [location, setLocation] = useLocation();
  const { user } = useAuth();
  const utils = trpc.useUtils();


const savingPlanRowIdsRef = useRef<Set<number>>(new Set());
const [savingPlanRowIds, setSavingPlanRowIds] = useState<Set<number>>(
  () => new Set()
);

const setPlanRowSaving = (rowId: number, saving: boolean) => {
  if (saving) {
    savingPlanRowIdsRef.current.add(rowId);
  } else {
    savingPlanRowIdsRef.current.delete(rowId);
  }

  setSavingPlanRowIds(new Set(savingPlanRowIdsRef.current));
};


  const isAdmin = user?.role === "admin" || user?.role === "host";
  const planSectionRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const planFieldRefs = useRef<Record<string, HTMLInputElement | HTMLSelectElement | null>>({});
  const transferFieldRefs = useRef<Record<string, HTMLInputElement | HTMLSelectElement | null>>({});

const semesterSectionRef = useRef<HTMLDivElement | null>(null);
const planSummarySectionRef = useRef<HTMLDivElement | null>(null);
const privateCertificateSectionRef = useRef<HTMLDivElement | null>(null);
const practiceSupportSectionRef = useRef<HTMLDivElement | null>(null);
const refundSectionRef = useRef<HTMLDivElement | null>(null);
const lastHandledTabRef = useRef<string>("");
const [highlightSection, setHighlightSection] = useState<
  "" | "semester" | "private-certificate" | "practice-support" | "refund"
>("");

const ENABLE_PLAN_REQUIREMENT = FEATURE_FLAGS.PLAN_REQUIREMENT_ENFORCE;
const [studentAuditDialogOpen, setStudentAuditDialogOpen] = useState(false);
const [
  qualificationOverrideDialogOpen,
  setQualificationOverrideDialogOpen,
] = useState(false);
const degreeTrackUserChangedRef =
  useRef(false);

const { data: student, isLoading: studentLoading } =
  trpc.student.get.useQuery({ id: studentId });

const canEditStudentDetail =
  user?.role === "host" ||
  user?.role === "superhost" ||
  Number(student?.assigneeId || 0) === Number(user?.id || 0);

const isReadOnly = !!student && !canEditStudentDetail;

 const [selectedSemesterOrder, setSelectedSemesterOrder] = useState(1);

const [studentInfoTab, setStudentInfoTab] = useState<
  "semester" | "administrative"
>("semester");

const [
  qualificationOverrideEditing,
  setQualificationOverrideEditing,
] = useState(false);

const [
  qualificationOverrideForm,
  setQualificationOverrideForm,
] = useState({
  requirementProfileKey:
    "auto",

  requiredMajorRequiredSubjects:
    "",

  requiredMajorElectiveSubjects:
  "",

requiredTotalSubjects:
  "",

requiredLiberalSubjects:
  "",

requiredGeneralSubjects:
  "",

requiredTotalCredits:
  "",

requiredMajorCredits:
  "",

requiredLiberalCredits:
  "",

degreeTrackType:
  "auto",

additionalQualificationKeys:
  [] as string[],

  degreeApplicationOverride:
    "auto",

  memo:
    "",
});

const { data: semesters } = trpc.semester.list.useQuery({ studentId });
const plannedSemestersWithCount = (semesters ?? []).filter(
  (semester) => semester.plannedSubjectCount != null,
);

const plannedTotalSubjectCount = plannedSemestersWithCount.length
  ? plannedSemestersWithCount.reduce(
      (sum, semester) => sum + Number(semester.plannedSubjectCount ?? 0),
      0,
    )
  : null;
  const { data: plan } = trpc.plan.get.useQuery({ studentId });
  const { data: allUsers } = trpc.users.list.useQuery();
  const { data: institutionList } = trpc.educationInstitution.list.useQuery();
  const { data: refundList } = trpc.refund.listByStudent.useQuery({ studentId });
  const { data: planSemesterList } = trpc.planSemester.list.useQuery({ studentId });
  const { data: transferSubjectList } = trpc.transferSubject.list.useQuery({ studentId });
  const { data: transferAttachmentList } = trpc.transferAttachment.list.useQuery({ studentId });
  
const { data: organizationFeatures } =
  trpc.organizationFeatures.useQuery();

const canRequestPractice =
  organizationFeatures?.allowPracticeCenter === true;

const canRequestPrivateCertificate =
  organizationFeatures?.allowPrivateCertificate === true;

const { data: privateCertificateMasterList } =
  trpc.privateCertificateMaster.list.useQuery(
    { activeOnly: true },
    { enabled: canRequestPrivateCertificate },
  );

const { data: subjectCatalogList } =
  trpc.subjectCatalog.list.useQuery({ activeOnly: true });

const { data: privateCertificateRequestList } =
  trpc.privateCertificate.listByStudent.useQuery(
    { studentId },
    { enabled: canRequestPrivateCertificate },
  );

const { data: practiceSupportList } =
  trpc.practiceSupport.listByStudent.useQuery(
    { studentId },
    { enabled: canRequestPractice },
  );

const {
  data: administrativeSummary,
  isLoading: administrativeSummaryLoading,
} = trpc.creditSummary.student.getSummary.useQuery(
  {
    studentId,
  },
  {
  enabled:
    !!studentId,
}
);

const {
  data: qualificationOverrideResult,
  isLoading: qualificationOverrideLoading,
} = trpc.creditSummary.qualificationOverrides.get.useQuery(
  {
    studentId,
  },
  {
    enabled:
  !!studentId,
  }
);

const degreeTrackTypeForPreview =
  qualificationOverrideForm
    .degreeTrackType as
    | "auto"
    | "none"
    | "associate"
    | "bachelor"
    | "second_major_associate"
    | "second_major_bachelor";

const {
  data: degreeRequirementPreview,
  isFetching:
    degreeRequirementPreviewLoading,
} =
  trpc.creditSummary
    .qualificationOverrides
    .previewDegreeRequirement
    .useQuery(
      {
        studentId,

        degreeTrackType:
          degreeTrackTypeForPreview,
      },
      {
        enabled:
          qualificationOverrideDialogOpen &&
          !!studentId,

        refetchOnWindowFocus:
          false,
      }
    );

useEffect(() => {
  /**
   * Dialog 최초 진입 시에는
   * 기존 담당자 override 값을 유지해야 한다.
   *
   * 담당자가 추가 학위 Select를
   * 실제로 변경한 경우에만
   * 새 학위트랙 기본값을 form에 반영한다.
   */
  if (
    !degreeTrackUserChangedRef.current
  ) {
    return;
  }

  if (
    !degreeRequirementPreview
  ) {
    return;
  }

  /**
   * 이전 요청 응답이 늦게 도착하는 경우
   * 현재 선택값과 일치하는 응답만 반영한다.
   */
  if (
    degreeRequirementPreview
      .degreeTrackType !==
    qualificationOverrideForm
      .degreeTrackType
  ) {
    return;
  }

  degreeTrackUserChangedRef.current =
    false;

  setQualificationOverrideForm(
    (prev) => ({
      ...prev,

      requiredTotalCredits:
        degreeRequirementPreview
          .requiresNewDegreeTrack &&
        degreeRequirementPreview
          .requiredTotalCredits !==
          null &&
        degreeRequirementPreview
          .requiredTotalCredits !==
          undefined
          ? String(
              degreeRequirementPreview
                .requiredTotalCredits
            )
          : "",

      requiredMajorCredits:
        degreeRequirementPreview
          .requiresNewDegreeTrack &&
        degreeRequirementPreview
          .requiredMajorCredits !==
          null &&
        degreeRequirementPreview
          .requiredMajorCredits !==
          undefined
          ? String(
              degreeRequirementPreview
                .requiredMajorCredits
            )
          : "",

      requiredLiberalCredits:
        degreeRequirementPreview
          .requiresNewDegreeTrack &&
        degreeRequirementPreview
          .requiredLiberalCredits !==
          null &&
        degreeRequirementPreview
          .requiredLiberalCredits !==
          undefined
          ? String(
              degreeRequirementPreview
                .requiredLiberalCredits
            )
          : "",
    })
  );
}, [
  degreeRequirementPreview,
  qualificationOverrideForm
    .degreeTrackType,
]);

const upsertAdministrativeProcedureMut =
  trpc.creditSummary.administrativeProcedures.upsert.useMutation({
    onSuccess: async () => {
      await utils.creditSummary.student.getSummary.invalidate({
        studentId,
      });

      toast.success("행정절차가 저장되었습니다.");
    },

    onError: (e) => {
      toast.error(e.message);
    },
  });

const saveQualificationOverrideMut =
  trpc.creditSummary.qualificationOverrides.save.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.creditSummary.qualificationOverrides.get.invalidate({
          studentId,
        }),

        utils.creditSummary.student.getSummary.invalidate({
          studentId,
        }),
      ]);

      toast.success("자격요건 설정이 저장되었습니다.");
    },

    onError: (e) => {
      toast.error(e.message);
    },
  });

const resetQualificationOverrideMut =
  trpc.creditSummary.qualificationOverrides.reset.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.creditSummary.qualificationOverrides.get.invalidate({
          studentId,
        }),

        utils.creditSummary.student.getSummary.invalidate({
          studentId,
        }),
      ]);

      toast.success("공통엔진 자동계산으로 되돌렸습니다.");
    },

    onError: (e) => {
      toast.error(e.message);
    },
  });

const { data: studentAuditLogs = [], isLoading: studentAuditLoading } =
  trpc.studentAudit.list.useQuery(
    {
      studentId,
      limit: 100,
    },
    {
      enabled: studentAuditDialogOpen && !!studentId,
    }
  );

  const [uploadingRefund, setUploadingRefund] = useState(false);
  const [uploadingRefundEditId, setUploadingRefundEditId] = useState<number | null>(null);
  const [uploadingTransferCommon, setUploadingTransferCommon] = useState(false);
  const [uploadingTransferRowId, setUploadingTransferRowId] = useState<number | null>(null);

  const [privateCertDialogOpen, setPrivateCertDialogOpen] = useState(false);
  const [selectedPrivateCertNames, setSelectedPrivateCertNames] = useState<string[]>([]);

const [privateCertAddress, setPrivateCertAddress] = useState("");
const [privateCertDetailAddress, setPrivateCertDetailAddress] = useState("");

useEffect(() => {
  if (!privateCertDialogOpen) return;

  setPrivateCertAddress(String((student as any)?.address || "").trim());
  setPrivateCertDetailAddress(String((student as any)?.detailAddress || "").trim());
}, [privateCertDialogOpen, student]);

const [courseDialogOpen, setCourseDialogOpen] = useState(false);
const [courseDialogSemester, setCourseDialogSemester] = useState<any>(null);
const [selectedRegisteredCourses, setSelectedRegisteredCourses] = useState<string[]>([]);
const [primaryRegisteredCourse, setPrimaryRegisteredCourse] = useState("");

  async function uploadFile(file: File) {
    const formData = new FormData();
    formData.append("file", file);

  const res = await fetch("/api/upload", {
  method: "POST",
  body: formData,
  credentials: "include",
});

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(text || "파일 업로드에 실패했습니다.");
    }

    const data = await res.json();

    return {
      fileName: data.fileName || file.name,
      fileUrl: data.fileUrl,
    };
  }

 const requestedPrivateCertList = privateCertificateRequestList || [];
const privateCertificateOptions = privateCertificateMasterList || [];

const createPrivateCertificateRequestMut =
  trpc.privateCertificate.create.useMutation({
    onError: (e) => toast.error(e.message),
  });


const deletePrivateCertificateRequestMut =
  trpc.privateCertificate.delete.useMutation({
    onSuccess: async () => {
      await utils.privateCertificate.listByStudent.invalidate({ studentId })
      toast.success("민간자격증 요청 삭제 완료");
    },
    onError: (e) => toast.error(e.message),
  });

const submitPrivateCertRequest = async () => {
if (isReadOnly) {
  toast.error("담당자 또는 호스트만 수정할 수 있습니다.");
  return;
}
  if (!selectedPrivateCertNames.length) {
    toast.error("요청할 민간자격증을 선택해주세요.");
    return;
  }

  if (!student) {
    toast.error("학생 정보를 찾을 수 없습니다.");
    return;
  }

  const assigneeId = Number(student.assigneeId || 0);
  const clientName = String(student.clientName || "").trim();
  const phone = String(student.phone || "").trim();

  if (!assigneeId) {
    toast.error("담당자 정보가 없어 민간자격증 요청을 생성할 수 없습니다.");
    return;
  }

  if (!clientName) {
    toast.error("학생 이름 정보가 없어 민간자격증 요청을 생성할 수 없습니다.");
    return;
  }

  if (!phone) {
    toast.error("학생 연락처 정보가 없어 민간자격증 요청을 생성할 수 없습니다.");
    return;
  }

  try {
    for (const name of selectedPrivateCertNames) {
      const master = (privateCertificateOptions || []).find(
        (row: any) => String(row.certificateName || row.name || "").trim() === String(name).trim()
      );

      await createPrivateCertificateRequestMut.mutateAsync({
  studentId,
  assigneeId,
  clientName,
  phone,
  assigneeName: String(student.assigneeName || "").trim() || null,
  privateCertificateMasterId: master?.id ? Number(master.id) : null,
  certificateName: name,
  inputAddress:
    [privateCertAddress, privateCertDetailAddress]
      .map((x) => String(x || "").trim())
      .filter(Boolean)
      .join(" ") || null,
  note: null,
        requestStatus: "요청",
        feeAmount: "0",
        freelancerInputAmount: "0",
        paymentStatus: "결제대기",
        paidAt: null,
        attachmentName: null,
        attachmentUrl: null,
      } as any);
    }

    await utils.privateCertificate.listByStudent.invalidate({ studentId });
setPrivateCertDialogOpen(false);
setSelectedPrivateCertNames([]);
setPrivateCertAddress("");
setPrivateCertDetailAddress("");
toast.success("민간자격증 요청 완료");
  } catch (e: any) {
    toast.error(e.message || "민간자격증 요청 중 오류가 발생했습니다.");
  }
};

  const togglePrivateCert = (name: string) => {
    setSelectedPrivateCertNames((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    );
  };


  const [transferAddCount, setTransferAddCount] = useState("1");

  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
const [templateDialogSemesterNo, setTemplateDialogSemesterNo] = useState<number | null>(null);
const [selectedCatalogId, setSelectedCatalogId] = useState<number | null>(null);
const [templateTab, setTemplateTab] = useState<TemplateTabType>("전공필수");
const [selectedTemplateIds, setSelectedTemplateIds] = useState<number[]>([]);
const [isApplyingTemplate, setIsApplyingTemplate] = useState(false);

const { data: subjectCatalogItemList } =
  trpc.subjectCatalog.itemList.useQuery(
    {
      catalogId: Number(selectedCatalogId || 0),
      activeOnly: true,
    },
    {
      enabled: !!selectedCatalogId,
    }
  );

  const updateStudentMut = trpc.student.update.useMutation({
    onSuccess: async () => {
      await utils.student.get.invalidate({ id: studentId });
      toast.success("학생 정보가 수정되었습니다.");
    },
    onError: (e) => toast.error(e.message),
  });

  const createPlanSemesterMut = trpc.planSemester.create.useMutation({
  onSuccess: async () => {
    if (isApplyingTemplate) return;
    await Promise.all([
      utils.planSemester.list.invalidate({ studentId }),
      utils.creditSummary.student.getSummary.invalidate({ studentId }),
    ]);
  },
  onError: (e) => toast.error(e.message),
});


const updatePlanSemesterMut = trpc.planSemester.update.useMutation({
  onSuccess: () => {
    if (isApplyingTemplate) return;

    void Promise.all([
      utils.planSemester.list.invalidate({ studentId }),
      utils.creditSummary.student.getSummary.invalidate({ studentId }),
    ]).catch((error) => {
      console.error("[PlanSemester] refresh failed", error);
      toast.error("저장은 완료됐지만 화면 갱신에 실패했습니다.");
    });
  },
  onError: (e) => toast.error(e.message),
});


const deletePlanSemesterMut = trpc.planSemester.delete.useMutation({
  onSuccess: async () => {
    if (isApplyingTemplate) return;
    await Promise.all([
      utils.planSemester.list.invalidate({ studentId }),
      utils.creditSummary.student.getSummary.invalidate({ studentId }),
    ]);
  },
  onError: (e) => toast.error(e.message),
});

const applyPlanTemplateMut =
  trpc.planSemester.applyTemplate.useMutation();

const applySubjectCatalogItemsToSemester = async () => {
if (isReadOnly) {
  toast.error("담당자 또는 호스트만 수정할 수 있습니다.");
  return;
}
  if (!templateDialogSemesterNo) {
    toast.error("학기 정보가 없습니다.");
    return;
  }

  if (!selectedTemplateIds.length) {
    toast.error("등록할 과목을 선택해주세요.");
    return;
  }

  const selectedRows = (subjectCatalogItemList || []).filter((row: any) =>
    selectedTemplateIds.includes(Number(row.id))
  );

  if (!selectedRows.length) {
    toast.error("선택된 과목 정보를 찾을 수 없습니다.");
    return;
  }

  const normalizedRows = selectedRows.map((row: any, index: number) => {
    const rawCategory = String(row.category || "").trim();

    const normalizedCategory =
      rawCategory === "전공필수" || rawCategory === "전공선택"
        ? "전공"
        : rawCategory === "교양"
        ? "교양"
        : rawCategory === "일반"
        ? "일반"
        : "전공";

    const normalizedRequirementType =
      rawCategory === "전공필수" || rawCategory === "전공선택"
        ? rawCategory
        : normalizedCategory === "교양"
        ? "교양"
        : normalizedCategory === "일반"
        ? "일반"
        : String(row.requirementType || "전공선택").trim() === "전공필수"
        ? "전공필수"
        : "전공선택";

    return {
      ...row,
      normalizedCategory,
      normalizedRequirementType,
      sortOrder: index,
    };
  });

  const ok = window.confirm(
   "현재 학기의 기존 과목을 선택한 과목으로 덮어쓰시겠습니까?"
  );
  if (!ok) return;

  try {
  setIsApplyingTemplate(true);

  const currentRows = (planSemesterList || [])
  .filter(
    (row: any) =>
      Number(row.semesterNo) === Number(templateDialogSemesterNo)
  )
  .sort(
    (a: any, b: any) =>
      Number(a.sortOrder || 0) - Number(b.sortOrder || 0) ||
      Number(a.id) - Number(b.id)
  );

  for (const row of normalizedRows) {
    if (!row.subjectName) {
      throw new Error("과목명 없는 항목이 포함되어 있습니다.");
    }

    if (!["전공", "교양", "일반"].includes(row.normalizedCategory)) {
      throw new Error(`잘못된 과목 구분값: ${row.normalizedCategory}`);
    }

    if (
      !["전공필수", "전공선택", "교양", "일반"].includes(
        row.normalizedRequirementType
      )
    ) {
      throw new Error(`잘못된 이수구분값: ${row.normalizedRequirementType}`);
    }
  }


  // 서버 저장 전 과목 목록을 즉시 화면에 반영
  await utils.planSemester.list.cancel({ studentId });

  const previousPlanRows =
    utils.planSemester.list.getData({ studentId });

  const sharedCount = Math.min(
    currentRows.length,
    normalizedRows.length
  );

  const optimisticRows = normalizedRows.map(
    (row: any, index: number) => {
      const existing = currentRows[index];

      return {
        ...(existing || {}),
        id: existing
          ? Number(existing.id)
          : -(Date.now() + index + 1),
        organizationId: existing?.organizationId,
        studentId,
        semesterNo: Number(templateDialogSemesterNo),
        subjectName: String(row.subjectName).trim(),
        planCategory: row.normalizedCategory,
        planRequirementType: row.normalizedRequirementType,
        settlementIncluded: !/실습|무료/.test(
          String(row.subjectName || "")
        ),
        credits: existing?.credits ?? 3,
        sortOrder: index,
        retakeRequired: false,
      };
    }
  );

  utils.planSemester.list.setData(
    { studentId },
    (old) => {
      if (!old) return old;

      const targetSemester = Number(templateDialogSemesterNo);

      const otherRows = old.filter(
        (row: any) =>
          Number(row.semesterNo) !== targetSemester
      );

      // 기존 과목이 더 많으면 나머지는 그대로 보존
      const preservedRows = currentRows.slice(sharedCount);

      return [
        ...otherRows,
        ...optimisticRows,
        ...preservedRows,
      ] as typeof old;
    }
  );


  const result = await applyPlanTemplateMut.mutateAsync({
  studentId,
  semesterNo: Number(templateDialogSemesterNo),

  expectedRowIds: currentRows.map((row: any) => Number(row.id)),

  subjects: normalizedRows.map((row: any) => ({
    subjectName: String(row.subjectName).trim(),
    category: row.normalizedCategory,
    requirementType: row.normalizedRequirementType,
    settlementIncluded: !/실습|무료/.test(
      String(row.subjectName || "")
    ),
  })),
});



setTemplateDialogOpen(false);
setSelectedTemplateIds([]);

toast.success(
  `과목 ${result.appliedCount}개 적용 완료`
);

void Promise.all([
  utils.planSemester.list.invalidate({ studentId }),
  utils.creditSummary.student.getSummary.invalidate({ studentId }),
]).catch((error) => {
  console.error("[PlanTemplate] refresh failed", error);
  toast.error("저장은 완료됐지만 화면 갱신에 실패했습니다.");
});



} catch (e: any) {
  // 저장 실패 시 임시 표시를 취소하고 서버 데이터로 복구
  await utils.planSemester.list.invalidate({ studentId });

  void utils.creditSummary.student.getSummary.invalidate({
    studentId,
  });

  toast.error(
    e.message || "템플릿 적용 중 오류가 발생했습니다."
  );
} finally {
  setIsApplyingTemplate(false);
}
};

  const updateTransferSubjectMut = trpc.transferSubject.update.useMutation({
  onSuccess: async () => {
    await Promise.all([
      utils.transferSubject.list.invalidate({ studentId }),
      utils.creditSummary.student.getSummary.invalidate({ studentId }),
    ]);
  },
  onError: (e) => toast.error(e.message),
});

  const deleteTransferSubjectMut = trpc.transferSubject.delete.useMutation({
  onSuccess: async () => {
    await Promise.all([
      utils.transferSubject.list.invalidate({ studentId }),
      utils.creditSummary.student.getSummary.invalidate({ studentId }),
    ]);
    toast.success("전적대 과목 삭제 완료");
  },
  onError: (e) => toast.error(e.message),
});

  
const bulkCreateTransferSubjectMut =
  trpc.transferSubject.bulkCreate.useMutation({
    onSuccess: (res) => {
      toast.success(`전적대 과목 ${res.count}개 추가 완료`);

      // 저장 완료 후 목록과 학점요약을 백그라운드 갱신
      void Promise.all([
        utils.transferSubject.list.invalidate({ studentId }),
        utils.creditSummary.student.getSummary.invalidate({ studentId }),
      ]).catch((error) => {
        console.error("[TransferSubject] refresh failed", error);
        toast.error("저장은 완료됐지만 화면 갱신에 실패했습니다.");
      });
    },
    onError: (e) => toast.error(e.message),
  });


  const createTransferAttachmentMut = trpc.transferAttachment.create.useMutation({
    onSuccess: async () => {
      await utils.transferAttachment.list.invalidate({ studentId });
      toast.success("전적대 공통 첨부파일 등록 완료");
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteTransferAttachmentMut = trpc.transferAttachment.delete.useMutation({
    onSuccess: async () => {
      await utils.transferAttachment.list.invalidate({ studentId });
      toast.success("전적대 공통 첨부파일 삭제 완료");
    },
    onError: (e) => toast.error(e.message),
  });


  const createSemMut = trpc.semester.create.useMutation({
    onSuccess: async () => {
      await utils.semester.list.invalidate({ studentId });
      await utils.planSemester.list.invalidate({ studentId });
      toast.success("학기 및 우리 플랜 자동 생성 완료");
      setSemDialogOpen(false);
    },
    onError: (e) => toast.error(e.message),
  });

  const updateSemMut = trpc.semester.update.useMutation({
    onSuccess: async () => {
      await utils.semester.list.invalidate({ studentId });
      await utils.student.get.invalidate({ id: studentId });
      await utils.planSemester.list.invalidate({ studentId });
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteSemMut = trpc.semester.delete.useMutation({
    onSuccess: async () => {
      await utils.semester.list.invalidate({ studentId });
      await utils.student.get.invalidate({ id: studentId });
      await utils.planSemester.list.invalidate({ studentId });
      toast.success("학기 삭제 완료");
    },
    onError: (e) => toast.error(e.message),
  });

  
const upsertPlanMut = trpc.plan.upsert.useMutation({
  onSuccess: async (result) => {
    await Promise.all([
      utils.plan.get.invalidate({ studentId }),
      utils.semester.list.invalidate({ studentId }),
      utils.planSemester.list.invalidate({ studentId }),
      utils.creditSummary.student.getSummary.invalidate({
        studentId,
      }),
    ]);

    if (result.autoGenerated) {
      toast.success("플랜 및 학기별 과목 자동 생성 완료");
    } else if (
      result.autoGenerateReason ===
      "existing_semester_count_mismatch"
    ) {
      toast.warning(
        "플랜은 저장됐지만 학기별 예정 과목 수가 달라 자동 생성하지 않았습니다."
      );
    } else {
      toast.success("플랜 저장 완료");
    }

    setEditingPlan(false);
  },
  onError: (e) => toast.error(e.message),
});


const upsertPracticeSupportByStudentMut =
  trpc.practiceSupport.upsertByStudent.useMutation({
    onError: (e) => toast.error(e.message),
  });
const deletePracticeSupportMut =
  trpc.practiceSupport.delete.useMutation({
    onSuccess: async () => {
      await utils.practiceSupport.listByStudent.invalidate({ studentId });
    },
    onError: (e) => toast.error(e.message),
  });

  const [editingPlan, setEditingPlan] = useState(false);
  const [planForm, setPlanForm] = useState({
  desiredCourse: "",
  finalEducation: "",
  totalTheorySubjects: "",

  requiredMajorCount: "",
  electiveMajorCount: "",
  liberalCount: "",
  generalCount: "",

  hasPractice: false,
practiceRequiredSelection: "",
 practiceHours: "",
practiceSemesterLabel: "",
practiceDate: "",
practiceArranged: false,
  practiceStatus: "미섭외",
  specialNotes: "",
  practiceAddress: "",
practiceCourse: "",
});

  const [semDialogOpen, setSemDialogOpen] = useState(false);
  const [semForm, setSemForm] = useState({
  semesterOrder: "",
  semesterLabel: "",
  plannedMonth: "",
  plannedInstitutionId: "",
  plannedSubjectCount: "",
  plannedAmount: "",
});
  

const [refundDialogOpen, setRefundDialogOpen] = useState(false);

    const [refundForm, setRefundForm] = useState({
  semesterId: "",
  refundAmount: "",
  refundDate: new Date().toISOString().slice(0, 10),
  reason: "",
  refundType: "부분환불",
  attachmentName: "",
  attachmentUrl: "",
});

const resetRefundForm = () => {
  setRefundForm({
    semesterId: selectedSemester?.id ? String(selectedSemester.id) : "",
    refundAmount: "",
    refundDate: new Date().toISOString().slice(0, 10),
    reason: "",
    refundType: "부분환불",
    attachmentName: "",
    attachmentUrl: "",
  });
};

const closeRefundDialog = () => {
  setRefundDialogOpen(false);
};

const organizationSlug =
  (user as any)?.organizationSlug ||
  (user as any)?.organization?.slug ||
  "";

const withOrgPath = (path: string) => {
  const cleanPath = String(path || "").trim();

  if (!cleanPath) return organizationSlug ? `/${organizationSlug}` : "/";

  if (!organizationSlug) return cleanPath;

  if (cleanPath === "/") {
    return `/${organizationSlug}`;
  }

  if (cleanPath.startsWith(`/${organizationSlug}/`)) {
    return cleanPath;
  }

  return `/${organizationSlug}${cleanPath.startsWith("/") ? cleanPath : `/${cleanPath}`}`;
};

const safeNavigate = (path: string) => {
  const cleanPath = String(path || "").trim();

  if (/^\/?\d+$/.test(cleanPath)) {
    setLocation(withOrgPath(`/students/${cleanPath.replace("/", "")}`));
    return;
  }

  setLocation(withOrgPath(cleanPath));
};

  const [editingRefundId, setEditingRefundId] = useState<number | null>(null);
  const [editRefundForm, setEditRefundForm] = useState({
  semesterId: "",
  refundAmount: "",
  refundDate: "",
  reason: "",
  refundType: "부분환불",
  attachmentName: "",
  attachmentUrl: "",
});

   const createRefundMut = trpc.refund.create.useMutation({
  onError: (e) => toast.error(e.message),
});

  const updateRefundMut = trpc.refund.update.useMutation({
    onSuccess: async () => {
      await utils.refund.listByStudent.invalidate({ studentId });
      toast.success("환불 수정 완료");
      setEditingRefundId(null);
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteRefundMut = trpc.refund.delete.useMutation({
    onSuccess: async () => {
      await utils.refund.listByStudent.invalidate({ studentId });
      toast.success("환불 삭제 완료");
    },
    onError: (e) => toast.error(e.message),
  });

  const userMap = new Map(allUsers?.map((u: any) => [u.id, u.name || "이름없음"]) ?? []);

const administrativeTimeline =
  administrativeSummary?.administrativeTimeline ?? null;

const administrativeProcedures =
  administrativeSummary?.administrativeProcedures ?? [];

const administrativeRequirements =
  administrativeSummary?.requirements ?? null;

const administrativeIssues =
  administrativeSummary?.issues ?? [];

const administrativeRiskSummary =
  administrativeSummary?.riskSummary ?? null;

const qualificationOverride =
  qualificationOverrideResult?.override ?? null;

const usingQualificationEngine =
  !qualificationOverride;

const systemDegreeRequirement =
  (
    administrativeRequirements
      ?.degree ||
    null
  ) as Record<string, any> | null;

const degreeRequirementPreviewMatches =
  degreeRequirementPreview
    ?.degreeTrackType ===
  qualificationOverrideForm
    .degreeTrackType;

const shouldShowDegreeCalculator =
  degreeRequirementPreviewMatches
    ? degreeRequirementPreview
        ?.requiresNewDegreeTrack ===
      true
    : qualificationOverrideForm
        .degreeTrackType ===
        "auto" ||
      qualificationOverrideForm
        .degreeTrackType ===
        "none"
    ? systemDegreeRequirement
        ?.requiresNewDegreeTrack ===
      true
    : true;

const getAdministrativeProcedure = (
  procedureType: string
) => {
  return (
    administrativeProcedures.find(
      (row: any) =>
        String(
          row.procedureType ||
          ""
        ) ===
        procedureType
    ) || null
  );
};

const saveAdministrativeProcedure =
  async (
    procedureType:
      | "learner_registration"
      | "credit_recognition"
      | "degree_application"
      | "qualification_application",

    nextStatus:
      | "not_started"
      | "in_progress"
      | "completed"
      | "review_required",

    nextMemo?: string
  ) => {
    if (isReadOnly) {
      toast.error(
        "담당자 또는 호스트만 수정할 수 있습니다."
      );
      return;
    }

    const current =
      getAdministrativeProcedure(
        procedureType
      );

    await upsertAdministrativeProcedureMut.mutateAsync({
      studentId,

      procedureType,

      status:
        nextStatus,

      reportedDate:
        current?.reportedDate ??
        null,

      evidenceSummary:
        current?.evidenceSummary ??
        null,

      referenceType:
        current?.referenceType ??
        null,

      referenceId:
        current?.referenceId ??
        null,

      memo:
        nextMemo !==
        undefined
          ? nextMemo.trim() ||
            null
          : current?.memo ??
            null,
    });
  };

const openQualificationOverrideEditor = () => {
  degreeTrackUserChangedRef.current =
    false;

  const systemQualificationDetails =
    (
      administrativeRequirements
        ?.qualification
        ?.details ||
      {}
    ) as Record<string, any>;

  const systemDegree =
    (
      administrativeRequirements
        ?.degree ||
      {}
    ) as Record<string, any>;

  const systemRequiredSubjects =
    systemQualificationDetails
      .requiredSubjects !== null &&
    systemQualificationDetails
      .requiredSubjects !== undefined
      ? Number(
          systemQualificationDetails
            .requiredSubjects
        )
      : null;

  const systemElectiveSubjects =
    systemQualificationDetails
      .electiveSubjects !== null &&
    systemQualificationDetails
      .electiveSubjects !== undefined
      ? Number(
          systemQualificationDetails
            .electiveSubjects
        )
      : null;

  const systemTotalSubjects =
    systemQualificationDetails
      .totalSubjects !== null &&
    systemQualificationDetails
      .totalSubjects !== undefined
      ? Number(
          systemQualificationDetails
            .totalSubjects
        )
      : systemRequiredSubjects !== null &&
        systemElectiveSubjects !== null
      ? systemRequiredSubjects +
        systemElectiveSubjects
      : null;

  setQualificationOverrideForm({
    requirementProfileKey:
      qualificationOverride
        ?.requirementProfileKey ||
      "auto",

    requiredMajorRequiredSubjects:
      qualificationOverride
        ?.requiredMajorRequiredSubjects !== null &&
      qualificationOverride
        ?.requiredMajorRequiredSubjects !== undefined
        ? String(
            qualificationOverride
              .requiredMajorRequiredSubjects
          )
        : systemRequiredSubjects !== null
        ? String(systemRequiredSubjects)
        : "",

    requiredMajorElectiveSubjects:
      qualificationOverride
        ?.requiredMajorElectiveSubjects !== null &&
      qualificationOverride
        ?.requiredMajorElectiveSubjects !== undefined
        ? String(
            qualificationOverride
              .requiredMajorElectiveSubjects
          )
        : systemElectiveSubjects !== null
        ? String(systemElectiveSubjects)
        : "",

    requiredTotalSubjects:
      qualificationOverride
        ?.requiredTotalSubjects !== null &&
      qualificationOverride
        ?.requiredTotalSubjects !== undefined
        ? String(
            qualificationOverride
              .requiredTotalSubjects
          )
        : systemTotalSubjects !== null
        ? String(systemTotalSubjects)
        : "",

    requiredLiberalSubjects:
      qualificationOverride
        ?.requiredLiberalSubjects !== null &&
      qualificationOverride
        ?.requiredLiberalSubjects !== undefined
        ? String(
            qualificationOverride
              .requiredLiberalSubjects
          )
        : "",

    requiredGeneralSubjects:
      qualificationOverride
        ?.requiredGeneralSubjects !== null &&
      qualificationOverride
        ?.requiredGeneralSubjects !== undefined
        ? String(
            qualificationOverride
              .requiredGeneralSubjects
          )
        : "",

    requiredTotalCredits:
      qualificationOverride
        ?.requiredTotalCredits !== null &&
      qualificationOverride
        ?.requiredTotalCredits !== undefined
        ? String(
            qualificationOverride
              .requiredTotalCredits
          )
        : systemDegree
            ?.requiredTotalCredits !== null &&
          systemDegree
            ?.requiredTotalCredits !== undefined
        ? String(
            systemDegree
              .requiredTotalCredits
          )
        : "",

    requiredMajorCredits:
      qualificationOverride
        ?.requiredMajorCredits !== null &&
      qualificationOverride
        ?.requiredMajorCredits !== undefined
        ? String(
            qualificationOverride
              .requiredMajorCredits
          )
        : systemDegree
            ?.requiredMajorCredits !== null &&
          systemDegree
            ?.requiredMajorCredits !== undefined
        ? String(
            systemDegree
              .requiredMajorCredits
          )
        : "",

    requiredLiberalCredits:
      qualificationOverride
        ?.requiredLiberalCredits !== null &&
      qualificationOverride
        ?.requiredLiberalCredits !== undefined
        ? String(
            qualificationOverride
              .requiredLiberalCredits
          )
        : systemDegree
            ?.requiredLiberalCredits !== null &&
          systemDegree
            ?.requiredLiberalCredits !== undefined
        ? String(
            systemDegree
              .requiredLiberalCredits
          )
        : "",

    degreeTrackType:
      qualificationOverride
        ?.degreeTrackType ||
      "auto",

    additionalQualificationKeys:
      (() => {
        try {
          const parsed =
            JSON.parse(
              String(
                qualificationOverride
                  ?.additionalQualificationKeysJson ||
                "[]"
              )
            );

          return Array.isArray(parsed)
            ? parsed
            : [];
        } catch {
          return [];
        }
      })(),

    degreeApplicationOverride:
      qualificationOverride
        ?.degreeApplicationOverride ||
      "auto",

    memo:
      String(
        qualificationOverride
          ?.memo ||
        ""
      ),
  });

  setQualificationOverrideEditing(
    true
  );

  setQualificationOverrideDialogOpen(
    true
  );
};

const parseOverrideNumber = (
  value: string
) => {
  const normalized =
    String(
      value ||
      ""
    ).trim();

  if (!normalized) {
    return null;
  }

  const numberValue =
    Number(
      normalized
    );

  if (
    !Number.isFinite(
      numberValue
    ) ||
    numberValue < 0
  ) {
    return null;
  }

  return Math.floor(
    numberValue
  );
};

const saveQualificationOverride =
  async () => {
    if (isReadOnly) {
      toast.error(
        "담당자 또는 호스트만 수정할 수 있습니다."
      );
      return;
    }

    const systemQualificationDetails =
      (
        administrativeRequirements
          ?.qualification
          ?.details ||
        {}
      ) as Record<string, any>;

    const systemDegree =
      (
        administrativeRequirements
          ?.degree ||
        {}
      ) as Record<string, any>;

    const systemRequiredSubjects =
      Number.isFinite(
        Number(
          systemQualificationDetails
            .requiredSubjects
        )
      )
        ? Number(
            systemQualificationDetails
              .requiredSubjects
          )
        : null;

    const systemElectiveSubjects =
      Number.isFinite(
        Number(
          systemQualificationDetails
            .electiveSubjects
        )
      )
        ? Number(
            systemQualificationDetails
              .electiveSubjects
          )
        : null;

    const systemTotalSubjects =
      Number.isFinite(
        Number(
          systemQualificationDetails
            .totalSubjects
        )
      )
        ? Number(
            systemQualificationDetails
              .totalSubjects
          )
        : systemRequiredSubjects !== null &&
          systemElectiveSubjects !== null
        ? systemRequiredSubjects +
          systemElectiveSubjects
        : null;

    const makeNumberOverride = (
      formValue: string,
      systemValue:
        | number
        | null
        | undefined
    ) => {
      const parsed =
        parseOverrideNumber(
          formValue
        );

      if (parsed === null) {
        return null;
      }

      const normalizedSystemValue =
        systemValue !== null &&
        systemValue !== undefined &&
        Number.isFinite(
          Number(systemValue)
        )
          ? Number(systemValue)
          : null;

      if (
        normalizedSystemValue !== null &&
        parsed ===
          normalizedSystemValue
      ) {
        return null;
      }

      return parsed;
    };

    await saveQualificationOverrideMut.mutateAsync({
      studentId,

      requirementProfileKey:
        null,

      requiredMajorRequiredSubjects:
        makeNumberOverride(
          qualificationOverrideForm
            .requiredMajorRequiredSubjects,
          systemRequiredSubjects
        ),

      requiredMajorElectiveSubjects:
        makeNumberOverride(
          qualificationOverrideForm
            .requiredMajorElectiveSubjects,
          systemElectiveSubjects
        ),

      requiredTotalSubjects:
        makeNumberOverride(
          qualificationOverrideForm
            .requiredTotalSubjects,
          systemTotalSubjects
        ),

      requiredLiberalSubjects:
        parseOverrideNumber(
          qualificationOverrideForm
            .requiredLiberalSubjects
        ),

      requiredGeneralSubjects:
        parseOverrideNumber(
          qualificationOverrideForm
            .requiredGeneralSubjects
        ),

      requiredTotalCredits:
  makeNumberOverride(
    qualificationOverrideForm
      .requiredTotalCredits,

    degreeRequirementPreview &&
    degreeRequirementPreview
      .degreeTrackType ===
      qualificationOverrideForm
        .degreeTrackType
      ? degreeRequirementPreview
          .requiredTotalCredits
      : systemDegree
          ?.requiredTotalCredits
  ),

requiredMajorCredits:
  makeNumberOverride(
    qualificationOverrideForm
      .requiredMajorCredits,

    degreeRequirementPreview &&
    degreeRequirementPreview
      .degreeTrackType ===
      qualificationOverrideForm
        .degreeTrackType
      ? degreeRequirementPreview
          .requiredMajorCredits
      : systemDegree
          ?.requiredMajorCredits
  ),

requiredLiberalCredits:
  makeNumberOverride(
    qualificationOverrideForm
      .requiredLiberalCredits,

    degreeRequirementPreview &&
    degreeRequirementPreview
      .degreeTrackType ===
      qualificationOverrideForm
        .degreeTrackType
      ? degreeRequirementPreview
          .requiredLiberalCredits
      : systemDegree
          ?.requiredLiberalCredits
  ),

      degreeTrackType:
        qualificationOverrideForm
          .degreeTrackType ===
        "auto"
          ? null
          : qualificationOverrideForm
              .degreeTrackType as
              | "none"
              | "associate"
              | "bachelor"
              | "second_major_associate"
              | "second_major_bachelor",

      additionalQualificationKeys:
        qualificationOverrideForm
          .additionalQualificationKeys,

      degreeApplicationOverride:
        qualificationOverrideForm
          .degreeApplicationOverride ===
        "auto"
          ? null
          : qualificationOverrideForm
              .degreeApplicationOverride as
              | "required"
              | "not_required",

      memo:
        qualificationOverrideForm
          .memo.trim() ||
        null,
    });

    setQualificationOverrideEditing(
      false
    );

    setQualificationOverrideDialogOpen(
      false
    );
  };

const resetQualificationOverride =
  async () => {
    if (isReadOnly) {
      toast.error(
        "담당자 또는 호스트만 수정할 수 있습니다."
      );
      return;
    }

    const ok =
      window.confirm(
        "담당자 수정값을 모두 삭제하고 공통엔진 자동계산으로 되돌리시겠습니까?"
      );

    if (!ok) {
      return;
    }

    await resetQualificationOverrideMut.mutateAsync({
      studentId,
    });

    setQualificationOverrideEditing(
      false
    );

setQualificationOverrideDialogOpen(
  false
);
  };

const qualificationDetails =
  (
    administrativeRequirements
      ?.qualification
      ?.details ||
    {}
  ) as Record<
    string,
    any
  >;

const administrativeCourseKey =
  String(
    administrativeRequirements
      ?.courseKey ||
    ""
  );

const isSocialWorkerAdministrative =
  administrativeCourseKey ===
  "social_worker_2";

const plannedCourseKey = String(plan?.desiredCourse || student?.course || "")
  .replace(/\s/g, "");

const isSocialWorkerPlan =
  isSocialWorkerAdministrative ||
  plannedCourseKey === "사복" ||
  plannedCourseKey === "사회복지사2급";

const savedDegreeApplication = qualificationOverride?.degreeApplicationOverride;

const manualScheduleRows = (semesters ?? []).map((semester) => {
  const month = String(semester.plannedMonth ?? "").replace(/-/g, "");

  return {
    plannedMonth: `${month.slice(0, 4)}-${month.slice(4, 6)}`,
    semesterLabel: String(semester.semesterLabel ?? ""),
  };
});

const canPreviewSavedManualSchedule =
  Boolean(plan) &&
  !isSocialWorkerPlan &&
  savedDegreeApplication === "required" &&
  manualScheduleRows.length > 0 &&
  manualScheduleRows.every(
    (row) =>
      /^20\d{2}-(0[1-9]|1[0-2])$/.test(row.plannedMonth) &&
      /^20\d{2}년 [12]학기$/.test(row.semesterLabel),
  );

const savedManualSchedule = trpc.plan.previewManualSchedule.useQuery(
  {
    requiresDegreeApplication: true,
    semesters: manualScheduleRows,
  },
  { enabled: canPreviewSavedManualSchedule },
);

const requiredMajorTarget =
  Number(
    qualificationDetails
      .requiredSubjects ??
    0
  );

const requiredMajorCompleted =
  Number(
    qualificationDetails
      .completedRequiredSubjects ??
    0
  );

const electiveMajorTarget =
  Number(
    qualificationDetails
      .electiveSubjects ??
    0
  );

const electiveMajorCompleted =
  Number(
    qualificationDetails
      .completedElectiveSubjects ??
    0
  );

const duplicateSubjectCount =
  Number(
    administrativeRiskSummary
      ?.duplicateSubjectCount ??
    0
  );

const currentAdministrativeLawVersion =
  String(
    administrativeRequirements
      ?.qualification
      ?.lawVersion ||
    qualificationDetails
      .lawVersion ||
    ""
  );

const getAdministrativeTimelineText =
  (
    procedureType: string
  ) => {
    if (
      procedureType ===
      "learner_registration"
    ) {
      const label =
        administrativeTimeline
          ?.learnerRegistration
          ?.nextAvailableWindow
          ?.label;

      return label
        ? `다음 신청 가능 ${label}`
        : "신청 가능 시기 계산 중";
    }

    if (
      procedureType ===
      "credit_recognition"
    ) {
      const label =
        administrativeTimeline
          ?.creditRecognition
          ?.nextAvailableWindow
          ?.label;

      return label
        ? `예상 신청시기 ${label}`
        : "신청 가능 시기 계산 중";
    }

    if (
      procedureType ===
      "degree_application"
    ) {
      const label =
        administrativeTimeline
          ?.degree
          ?.applicationWindow
          ?.label;

      return label
        ? `예상 신청기간 ${label}`
        : "학위신청 일정 계산 중";
    }

    if (
      procedureType ===
      "qualification_application"
    ) {
      const date =
        administrativeTimeline
          ?.qualification
          ?.earliestEstimatedDate;

      return date
        ? `예상 신청 가능 ${date}`
        : administrativeTimeline
            ?.qualification
            ?.message ||
          "자격증 신청시기 계산 중";
    }

    return "";
  };

  const sortedSemesters = useMemo(() => {
    return [...(semesters || [])].sort(
      (a: any, b: any) => Number(a.semesterOrder) - Number(b.semesterOrder)
    );
  }, [semesters]);

const semesterLabelOptions = useMemo(() => {
  return buildSemesterLabelOptions();
}, []);

  const semesterMetaMap = useMemo(() => {
    return new Map(sortedSemesters.map((sem: any) => [Number(sem.semesterOrder), sem]));
  }, [sortedSemesters]);

    const groupedPlanSemesters = useMemo(() => {
    const map = new Map<number, any[]>();

    for (const semester of sortedSemesters) {
      const semesterNo = Number(semester.semesterOrder);
      if (Number.isInteger(semesterNo) && semesterNo > 0) {
        map.set(semesterNo, []);
      }
    }

    for (const row of planSemesterList ?? []) {
      const semesterNo = Number(row.semesterNo || 1);
      const rows = map.get(semesterNo) ?? [];
      rows.push(row);
      map.set(semesterNo, rows);
    }

    return Array.from(map.entries())
      .sort(([left], [right]) => left - right)
      .map(([semesterNo, rows]) => ({
        semesterNo,
        rows: rows.sort(
          (left, right) => Number(left.sortOrder || 0) - Number(right.sortOrder || 0),
        ),
      }));
  }, [planSemesterList, sortedSemesters]);

const planAnnualSubjectWarnings = useMemo(() => {
  const yearMap: Record<string, Record<string, number>> = {};

  (groupedPlanSemesters || []).forEach((group: any) => {
    const semMeta = semesterMetaMap.get(Number(group.semesterNo));
    const label = String(semMeta?.semesterLabel || "").trim();

    const yearMatch = label.match(/(\d{4})년/);
    const termMatch = label.match(/([12])학기/);

    if (!yearMatch) return;

    const year = yearMatch[1];
    const term = termMatch ? `${termMatch[1]}학기` : `${group.semesterNo}학기`;

   if (!yearMap[year]) {
  yearMap[year] = {};
}

const validRows =
  (group.rows || []).filter(
    (row: any) =>
      row.retakeRequired !==
      true
  );

yearMap[year][term] =
  (yearMap[year][term] || 0) +
  validRows.length;
  });

  return Object.entries(yearMap)
    .map(([year, terms]) => {
      const total = Object.values(terms).reduce((sum, count) => sum + count, 0);

      return {
        year,
        terms,
        total,
        exceeded: total > 14,
      };
    })
    .filter((row) => row.exceeded);
}, [groupedPlanSemesters, semesterMetaMap]);

  const selectedSemester = useMemo(() => {
    return sortedSemesters.find(
      (s: any) => Number(s.semesterOrder) === Number(selectedSemesterOrder)
    );
  }, [sortedSemesters, selectedSemesterOrder]);

const planRequirementCounts = useMemo(() => {
  const counts = {
    requiredMajor: 0,
    electiveMajor: 0,
    liberal: 0,
    general: 0,
    total: 0,
  };

  (planSemesterList || []).forEach((row: any) => {
  if (
    row.retakeRequired ===
    true
  ) {
    return;
  }

  const type =
    String(
      row.planRequirementType ||
      ""
    ).trim();

  if (type === "전공필수") {
    counts.requiredMajor += 1;
  }

  if (type === "전공선택") {
    counts.electiveMajor += 1;
  }

  if (type === "교양") {
    counts.liberal += 1;
  }

  if (type === "일반") {
    counts.general += 1;
  }
});

  counts.total =
    counts.requiredMajor +
    counts.electiveMajor +
    counts.liberal +
    counts.general;

  return counts;
}, [planSemesterList]);

const approvedRefundAmountMap = useMemo(() => {
  const map: Record<number, number> = {};

  (refundList || []).forEach((row: any) => {
    if (row.approvalStatus !== "승인") return;

    const semesterId = Number(row.semesterId || 0);
    if (!semesterId) return;

    map[semesterId] = (map[semesterId] || 0) + toNumber(row.refundAmount);
  });

  return map;
}, [refundList]);

const pendingRefundAmountMap = useMemo(() => {
  const map: Record<number, number> = {};

  (refundList || []).forEach((row: any) => {
    if (row.approvalStatus !== "대기") return;

    const semesterId = Number(row.semesterId || 0);
    if (!semesterId) return;

    map[semesterId] = (map[semesterId] || 0) + toNumber(row.refundAmount);
  });

  return map;
}, [refundList]);

const selectedPracticeSupport = useMemo(() => {
  const rows = practiceSupportList || [];
  if (!rows.length) return null;

  const targetCourse = String(plan?.desiredCourse || student?.course || "")
    .trim()
    .split(",")[0]
    ?.trim();

  if (targetCourse) {
    const matched = rows.find(
      (row: any) => String(row.course || "").trim() === targetCourse
    );

    if (matched) return matched;
  }

  return rows[0] ?? null;
}, [practiceSupportList, plan?.desiredCourse, student?.course]);

const isPlanSummaryWritten = useMemo(() => {
  if (!plan) return false;

  const desiredCourse = String(plan.desiredCourse || "").trim();
  const finalEducation = String(plan.finalEducation || "").trim();
  const totalTheorySubjects = Number(plan.totalTheorySubjects || 0);

  return (
  !!desiredCourse &&
  !!finalEducation &&
  totalTheorySubjects > 0 &&
 !!normalizePracticeSelection((plan as any)?.hasPractice)
);
}, [plan]);


  const lastSemester = useMemo(() => {
    if (!sortedSemesters.length) return null;
    return sortedSemesters[sortedSemesters.length - 1];
  }, [sortedSemesters]);

  const isSelectedLastSemester = useMemo(() => {
    if (!selectedSemester || !lastSemester) return false;
    return Number(selectedSemester.id) === Number(lastSemester.id);
  }, [selectedSemester, lastSemester]);

  const selectedSemesterStatus = useMemo(() => {
    if (!selectedSemester) return "등록";
    return selectedSemester.status || "등록";
  }, [selectedSemester]);

const isApprovedSemester = selectedSemester?.approvalStatus === "승인";

const displayStudentStatus = useMemo(() => {
  if (!isApprovedSemester) return "등록예정";
  if (selectedSemester?.status === "등록 종료") return "등록 종료";
  return "등록";
}, [isApprovedSemester, selectedSemester]);

const canFinalizeRegistrationStatus = isApprovedSemester && isSelectedLastSemester;

  useEffect(() => {
    if (!sortedSemesters.length) {
      setSelectedSemesterOrder(1);
      return;
    }

    const exists = sortedSemesters.some(
      (s: any) => Number(s.semesterOrder) === Number(selectedSemesterOrder)
    );

    if (!exists) {
      setSelectedSemesterOrder(Number(sortedSemesters[0].semesterOrder));
    }
  }, [sortedSemesters, selectedSemesterOrder]);

useEffect(() => {
  if (studentLoading) return;
  if (refundDialogOpen) return;
  if (createRefundMut.isPending || uploadingRefund) return;

  const tab = new URLSearchParams(window.location.search).get("tab") || "";
  const tabKey = `${studentId}:${tab}:${location}`;

  if (!tab || lastHandledTabRef.current === tabKey) return;

  lastHandledTabRef.current = tabKey;

  if (tab === "semester") {
  scrollToSection(semesterSectionRef.current);
  return;
}

  if (tab === "private-certificate") {
  scrollToSection(
    privateCertificateSectionRef.current || planSummarySectionRef.current
  );
  return;
}

if (tab === "practice-support") {
  scrollToSection(
    practiceSupportSectionRef.current || planSummarySectionRef.current
  );
  return;
}

if (tab === "refund") {
  if (refundSectionRef.current) {
    scrollToSection(refundSectionRef.current);
  } else {
    scrollToSection(semesterSectionRef.current);
  }
}
}, [
  location,
  studentId,
  studentLoading,
  requestedPrivateCertList.length,
  selectedPracticeSupport?.id,
  refundDialogOpen,
  createRefundMut.isPending,
  uploadingRefund,
]);

  const moveToPlanSemester = (semesterNo: number) => {
    const el = planSectionRefs.current[semesterNo];
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

const scrollToSection = (el: HTMLDivElement | null) => {
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
};

const triggerSectionHighlight = (
  key: "" | "semester" | "private-certificate" | "practice-support" | "refund"
) => {
  return;
};

  const getInstitutionName = (institutionId: any) => {
    if (!institutionId) return "";
    return (
      institutionList?.find((inst: any) => Number(inst.id) === Number(institutionId))?.name || ""
    );
  };

const courseOptions = useMemo(() => {
  const fromStudent = String(student?.course || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

  const fromPlan = String(plan?.desiredCourse || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

  const fallback = [
    "사회복지사2급",
    "보육교사",
    "평생교육사",
    "건강가정사",
    "한국어교원",
    "청소년지도사",
    "산업기사/기사",
    "전문학사/학사",
    "기타",
  ];

  return Array.from(new Set([...fromStudent, ...fromPlan, ...fallback]));
}, [student?.course, plan?.desiredCourse]);

const getRegisteredCourses = (sem: any): string[] => {
  if (Array.isArray(sem?.registeredCourses)) {
    return sem.registeredCourses
      .map((x: any) => String(x || "").trim())
      .filter(Boolean);
  }

  try {
    const parsed = JSON.parse(String(sem?.registeredCoursesJson || "[]"));
    if (!Array.isArray(parsed)) return [];
    return parsed.map((x: any) => String(x || "").trim()).filter(Boolean);
  } catch {
    return sem?.primaryCourse ? [String(sem.primaryCourse).trim()] : [];
  }
};

const openCourseDialog = (sem: any) => {
  if (!sem) {
    toast.error("학기 정보가 없습니다.");
    return;
  }

  const currentCourses = getRegisteredCourses(sem);

  setCourseDialogSemester(sem);
  setSelectedRegisteredCourses(currentCourses);
  setPrimaryRegisteredCourse(
    String(sem?.primaryCourse || currentCourses[0] || "").trim()
  );
  setCourseDialogOpen(true);
};

const toggleRegisteredCourse = (course: string) => {
  setSelectedRegisteredCourses((prev) => {
    const exists = prev.includes(course);

    if (exists) {
      const next = prev.filter((x) => x !== course);

      if (primaryRegisteredCourse === course) {
        setPrimaryRegisteredCourse(next[0] || "");
      }

      return next;
    }

    const next = [...prev, course];

    if (!primaryRegisteredCourse) {
      setPrimaryRegisteredCourse(course);
    }

    return next;
  });
};

const saveRegisteredCourses = async () => {
if (isReadOnly) {
  toast.error("담당자 또는 호스트만 수정할 수 있습니다.");
  return;
}
  if (!courseDialogSemester) {
    toast.error("학기 정보가 없습니다.");
    return;
  }

  const cleaned = selectedRegisteredCourses
    .map((x) => String(x || "").trim())
    .filter(Boolean);

  if (!cleaned.length) {
    toast.error("최소 1개 과정은 선택해야 합니다.");
    return;
  }

  const primary = cleaned.includes(primaryRegisteredCourse)
    ? primaryRegisteredCourse
    : cleaned[0];

  updateSemMut.mutate(
    {
      id: Number(courseDialogSemester.id),
      primaryCourse: primary,
      registeredCourses: cleaned,
    } as any,
    {
      onSuccess: async () => {
        await utils.semester.list.invalidate({ studentId });
        await utils.student.get.invalidate({ id: studentId });
        toast.success("학기별 등록 과정이 저장되었습니다.");
        setCourseDialogOpen(false);
        setCourseDialogSemester(null);
      },
      onError: (e) => toast.error(e.message),
    }
  );
};

  const getSemesterTitle = (semMeta: any, semesterNo: number) => {
  const dateText =
    semMeta?.actualStartDate
      ? formatDate(semMeta.actualStartDate)
      : semMeta?.plannedMonth
      ? formatPlannedMonth(semMeta.plannedMonth)
      : "";

  const instText =
    semMeta?.actualInstitution ||
    getInstitutionName(semMeta?.actualInstitutionId) ||
    semMeta?.plannedInstitution ||
    getInstitutionName(semMeta?.plannedInstitutionId) ||
    "";

  const courseText = getRegisteredCourses(semMeta).join(", ");

  return `${semesterNo}학기${dateText ? ` (${dateText})` : ""}${instText ? ` (${instText})` : ""}${courseText ? ` · ${courseText}` : ""}`;
};

  const handleSemFieldBlur = async (
  semId: number,
  field: string,
  value: string
) => {
  if (isReadOnly) return;

  const payload: any = { id: semId };

  if (field === "plannedSubjectCount" || field === "actualSubjectCount") {
    const subjectCount = value ? parseInt(value, 10) : 0;

    if (
      !Number.isInteger(subjectCount) ||
      subjectCount < 0 ||
      subjectCount > 20
    ) {
      toast.error("과목 수는 0~20개까지만 입력할 수 있습니다.");
      return;
    }

    payload[field] = subjectCount;
  } else {
    payload[field] = value || undefined;
  }

  updateSemMut.mutate(payload, {
    onSuccess: async () => {
      await utils.semester.list.invalidate({ studentId });
      await utils.planSemester.list.invalidate({ studentId });
    },
  });
};

  const handleSelectedSemesterStatusChange = (nextStatus: "등록" | "등록 종료") => {
if (isReadOnly) {
  toast.error("담당자 또는 호스트만 수정할 수 있습니다.");
  return;
}
    if (!selectedSemester) {
      toast.error("선택된 학기가 없습니다.");
      return;
    }

    if (!isSelectedLastSemester) {
      toast.error("마지막 학기에서만 등록 종료할 수 있습니다.");
      return;
    }
  if (!isApprovedSemester) {
  toast.error("해당 학기 승인 완료 후에만 등록 상태를 변경할 수 있습니다.");
  return;
}

    updateSemMut.mutate(
      {
        id: selectedSemester.id,
        status: nextStatus,
      } as any,
      {
        onSuccess: async () => {
          await utils.semester.list.invalidate({ studentId });
          await utils.student.get.invalidate({ id: studentId });
          await utils.student.list.invalidate();

          updateStudentMut.mutate({
            id: studentId,
            status: nextStatus,
          } as any);
        },
        onError: (e) => toast.error(e.message),
      }
    );
  };

  const startEditPlan = () => {
  setPlanForm({
    desiredCourse: plan?.desiredCourse || "",
    finalEducation: plan?.finalEducation || "",
    totalTheorySubjects: plan?.totalTheorySubjects?.toString() || "",

    requiredMajorCount: String((plan as any)?.requiredMajorCount ?? ""),
    electiveMajorCount: String((plan as any)?.electiveMajorCount ?? ""),
    liberalCount: String((plan as any)?.liberalCount ?? ""),
    generalCount: String((plan as any)?.generalCount ?? ""),

    hasPractice: normalizePracticeSelection((plan as any)?.hasPractice) === "required",
practiceRequiredSelection: normalizePracticeSelection((plan as any)?.hasPractice),
    practiceHours: plan?.practiceHours?.toString() || "",

practiceSemesterLabel:
  selectedPracticeSupport?.practiceSemesterLabel ||
  plan?.practiceSemesterLabel ||
  selectedSemester?.semesterLabel ||
  getCurrentAcademicSemesterLabel(),

practiceDate: plan?.practiceDate || "",
    practiceArranged: plan?.practiceArranged || false,
    practiceStatus:
      selectedPracticeSupport?.coordinationStatus ||
      (plan as any)?.practiceStatus ||
      "미섭외",
    specialNotes: plan?.specialNotes || "",
     practiceAddress:
      selectedPracticeSupport?.inputAddress ??
      plan?.practiceAddress ??
      "",
practiceCourse: ALL_PRACTICE_COURSES_VALUE,
  });

  setEditingPlan(true);
};
 
const savePlan = async () => {
if (isReadOnly) {
  toast.error("담당자 또는 호스트만 수정할 수 있습니다.");
  return;
}
  try {
    const totalTheorySubjects = toNumber(planForm.totalTheorySubjects);
    const requiredMajorCount = toNumber(planForm.requiredMajorCount);
    const electiveMajorCount = toNumber(planForm.electiveMajorCount);
    const liberalCount = toNumber(planForm.liberalCount);
    const generalCount = toNumber(planForm.generalCount);

        const sum =
      requiredMajorCount +
      electiveMajorCount +
      liberalCount +
      generalCount;

    if (ENABLE_PLAN_REQUIREMENT && sum !== totalTheorySubjects) {
      toast.error(
        `총 이론 과목 수(${totalTheorySubjects})와 분류 합계(${sum})가 일치하지 않습니다.`
      );
      return;
    }

    await upsertPlanMut.mutateAsync({
      studentId,
      desiredCourse: planForm.desiredCourse || undefined,
      finalEducation: planForm.finalEducation || undefined,
      totalTheorySubjects: planForm.totalTheorySubjects
        ? parseInt(planForm.totalTheorySubjects)
        : 0,

      requiredMajorCount: planForm.requiredMajorCount
        ? parseInt(planForm.requiredMajorCount)
        : 0,
      electiveMajorCount: planForm.electiveMajorCount
        ? parseInt(planForm.electiveMajorCount)
        : 0,
      liberalCount: planForm.liberalCount
        ? parseInt(planForm.liberalCount)
        : 0,
      generalCount: planForm.generalCount
        ? parseInt(planForm.generalCount)
        : 0,

      hasPractice: planForm.hasPractice,
      practiceHours: planForm.practiceHours
        ? parseInt(planForm.practiceHours)
        : undefined,
      practiceDate: planForm.practiceDate || undefined,
      practiceArranged: planForm.practiceArranged,
      practiceStatus: (planForm.practiceStatus as any) || undefined,
      practiceSemesterLabel: planForm.hasPractice
        ? planForm.practiceSemesterLabel.trim() || null
        : null,
      practiceAddress: planForm.hasPractice
        ? planForm.practiceAddress.trim() || null
        : null,
      specialNotes: planForm.specialNotes || undefined,
    });

if (canRequestPractice && planForm.practiceRequiredSelection === "not_required") {
  const rows = practiceSupportList || [];

  for (const row of rows as any[]) {
    if (!row?.id) continue;

    await deletePracticeSupportMut.mutateAsync({
      id: Number(row.id),
    });
  }
}

    if (canRequestPractice && planForm.hasPractice) {
      if (!student) {
        throw new Error("학생 정보를 찾을 수 없습니다.");
      }
if (!planForm.practiceSemesterLabel?.trim()) {
  throw new Error("실습 필요 선택 시 학기구분은 필수입니다.");
}
if (!planForm.practiceDate?.trim()) {
  throw new Error("실습 필요 선택 시 실습 예정일은 필수입니다.");
}

      if (!planForm.desiredCourse?.trim()) {
        throw new Error("희망과정을 먼저 입력해주세요.");
      }

const rawPracticeCourses =
  planForm.practiceCourse &&
  planForm.practiceCourse !== ALL_PRACTICE_COURSES_VALUE
    ? [planForm.practiceCourse]
    : String(planForm.desiredCourse || student.course || "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);

const practiceCourses = Array.from(new Set(rawPracticeCourses));

if (!practiceCourses.length) {
  throw new Error("실습 희망과정을 선택해주세요.");
}

for (const practiceCourse of practiceCourses) {
  await upsertPracticeSupportByStudentMut.mutateAsync({
    studentId,
    semesterId: null,
    assigneeId: Number(student.assigneeId || 0),
    clientName: String(student.clientName || "").trim(),
    phone: String(student.phone || "").trim(),
    course: practiceCourse,
    inputAddress:
      String(planForm.practiceAddress || (student as any)?.address || "").trim() || null,
    detailAddress: String((student as any)?.detailAddress || "").trim() || null,
    assigneeName: null,
    managerName: null,

practiceSemesterLabel:
  planForm.practiceSemesterLabel || null,

practiceHours: planForm.practiceHours
  ? Number(planForm.practiceHours)
  : null,

practiceDate: planForm.practiceDate || null,
    includeEducationCenter: true,
    includePracticeInstitution: true,
    coordinationStatus:
      planForm.practiceStatus === "섭외중" || planForm.practiceStatus === "섭외완료"
        ? planForm.practiceStatus
        : "미섭외",
  });
}

}

await Promise.all([
  utils.plan.get.invalidate({ studentId }),
  utils.practiceSupport.listByStudent.invalidate({ studentId }),
  utils.semester.list.invalidate({ studentId }),
  utils.planSemester.list.invalidate({ studentId }),
  utils.creditSummary.student.getSummary.invalidate({
    studentId,
  }),
  utils.student.get.invalidate({ id: studentId }),
]);

    toast.success("플랜 및 실습 정보 저장 완료");
    setEditingPlan(false);
  } catch (e: any) {
    toast.error(e.message || "플랜 저장 중 오류가 발생했습니다.");
  }
};

  const openAddSemester = () => {
  const lastSemester =
    sortedSemesters.length > 0
      ? [...sortedSemesters].sort(
          (a: any, b: any) =>
            Number(b.semesterOrder || 0) -
            Number(a.semesterOrder || 0)
        )[0]
      : null;

  const nextOrder = lastSemester
    ? Number(lastSemester.semesterOrder || 0) + 1
    : 1;

  const nextSemesterLabel = lastSemester?.semesterLabel
    ? getNextSemesterLabel(lastSemester.semesterLabel)
    : getCurrentAcademicSemesterLabel();

  setSemForm({
    semesterOrder: String(nextOrder),
    semesterLabel: nextSemesterLabel,
    plannedMonth: "",
    plannedInstitutionId: "",
    plannedSubjectCount: "",
    plannedAmount: "",
  });

  setSemDialogOpen(true);
};

  const handleAddSemester = () => {
if (isReadOnly) {
  toast.error("담당자 또는 호스트만 수정할 수 있습니다.");
  return;
}
    const selectedInstitution = institutionList?.find(
      (inst: any) => Number(inst.id) === Number(semForm.plannedInstitutionId)
    );

    createSemMut.mutate({
      studentId,
      semesterOrder: parseInt(semForm.semesterOrder),
semesterLabel: semForm.semesterLabel || null,
      plannedMonth: semForm.plannedMonth || undefined,
      plannedInstitutionId: semForm.plannedInstitutionId
        ? Number(semForm.plannedInstitutionId)
        : undefined,
      plannedInstitution: selectedInstitution?.name || undefined,
      plannedSubjectCount: semForm.plannedSubjectCount
        ? parseInt(semForm.plannedSubjectCount)
        : undefined,
      plannedAmount: semForm.plannedAmount || undefined,
    } as any);
  };

  const planTotals = useMemo(() => {
    let major = 0;
    let liberal = 0;
    let general = 0;

    (planSemesterList || []).forEach((row: any) => {
      const c = Number(row.credits || 3);
      if (row.planCategory === "전공") major += c;
      if (row.planCategory === "교양") liberal += c;
      if (row.planCategory === "일반") general += c;
    });

    return {
      major,
      liberal,
      general,
      total: major + liberal + general,
    };
  }, [planSemesterList]);

  const transferTotals = useMemo(() => {
    let major = 0;
    let liberal = 0;
    let general = 0;

    (transferSubjectList || []).forEach((row: any) => {
      const c = Number(row.credits || 0);
      if (row.transferCategory === "전공") major += c;
      if (row.transferCategory === "교양") liberal += c;
      if (row.transferCategory === "일반") general += c;
    });

    return {
      major,
      liberal,
      general,
      total: major + liberal + general,
    };
  }, [transferSubjectList]);

  const finalTotals = useMemo(() => {
    const major = planTotals.major + transferTotals.major;
    const liberal = planTotals.liberal + transferTotals.liberal;
    const general = planTotals.general + transferTotals.general;

    return {
      major,
      liberal,
      general,
      total: major + liberal + general,
    };
  }, [planTotals, transferTotals]);

   const paymentSummaryCard = useMemo(() => {
    const totalRequired = (sortedSemesters || []).reduce(
      (sum: number, sem: any) => sum + toNumber(sem.plannedAmount),
      0
    );

    const totalPaid = (sortedSemesters || []).reduce((sum: number, sem: any) => {
      if (!sem.isCompleted) return sum;
      return sum + toNumber(sem.actualAmount);
    }, 0);

    const totalApprovedRefund = (refundList || []).reduce((sum: number, row: any) => {
      if (row.approvalStatus !== "승인") return sum;
      return sum + toNumber(row.refundAmount);
    }, 0);

    const netPaid = totalPaid - totalApprovedRefund;
    const remaining = Math.max(totalRequired - netPaid, 0);

    return {
      totalRequired,
      totalPaid,
      totalApprovedRefund,
      netPaid,
      remaining,
    };
  }, [sortedSemesters, refundList]);

  const registrationSummary = useMemo(() => {
  const sem = selectedSemester;
  const approvedRefund = sem?.id ? approvedRefundAmountMap[Number(sem.id)] || 0 : 0;

  return {
    status: student?.status || "",
    startDate: sem?.actualStartDate || "",
    paymentAmount: Math.max(0, toNumber(sem?.actualAmount) - approvedRefund),
    approvedRefundAmount: approvedRefund,
    subjectCount: sem?.actualSubjectCount ?? "",
    paymentDate: sem?.actualPaymentDate || "",
    institution:
      sem?.actualInstitution ||
      (sem?.actualInstitutionId ? getInstitutionName(sem.actualInstitutionId) : ""),
  };
}, [selectedSemester, student, institutionList, approvedRefundAmountMap]);

  const registrationInstitutionId = useMemo(() => {
    return selectedSemester?.actualInstitutionId || "";
  }, [selectedSemester]);

  const handleAddPlanSubject = (semesterNo: number) => {
if (isReadOnly) {
  toast.error("담당자 또는 호스트만 수정할 수 있습니다.");
  return;
}
    const current = (planSemesterList || []).filter(
      (x: any) => Number(x.semesterNo) === Number(semesterNo)
    );
    if (current.length >= 8) {
      toast.error("우리 플랜은 학기당 최대 8과목까지 등록할 수 있습니다.");
      return;
    }

if (ENABLE_PLAN_REQUIREMENT) {
  const currentRequired =
  (planSemesterList || []).filter(
    (x: any) =>
      x.retakeRequired !==
        true &&
      String(
        x.planRequirementType ||
        ""
      ) ===
        "전공선택"
  ).length;

  const targetRequired = Number((plan as any)?.electiveMajorCount ?? 0);

  if (currentRequired >= targetRequired) {
    toast.error("전공선택 허용 개수를 초과했습니다.");
    return;
  }
}

    createPlanSemesterMut.mutate(
      {
        studentId,
        semesterNo,
        subjectName: `${semesterNo}학기 새 과목${current.length + 1}`,
        category: "전공",
        requirementType: "전공선택",
        sortOrder: current.length,
settlementIncluded: true,
      } as any,
      {
        onSuccess: async () => {
  const sem = (semesters || []).find(
    (s: any) => Number(s.semesterOrder) === Number(semesterNo)
  );

  if (sem?.id) {
    await updateSemMut.mutateAsync({
      id: Number(sem.id),
      plannedSubjectCount: current.length + 1,
    } as any);
  }

  await utils.semester.list.invalidate({ studentId });
  await utils.planSemester.list.invalidate({ studentId });
  toast.success("우리 플랜 과목 추가 완료");
},
      }
    );
  };

  const handlePlanSemesterBlur = (id: number, field: string, value: any) => {
if (isReadOnly) return;
    const payload: any = { id };

    if (field === "semesterNo" || field === "sortOrder") {
      payload[field] = value ? Number(value) : undefined;
    } else {
      payload[field] = value;
    }

    updatePlanSemesterMut.mutate(payload);
  };




const handlePlanCategoryChange = async (
  row: any,
  nextCategory: string
) => {
  if (isReadOnly) return;

  const rowId = Number(row.id);

  if (savingPlanRowIdsRef.current.has(rowId)) return;

  const previousCategory = row.planCategory;
  const previousRequirementType = row.planRequirementType;

  if (previousCategory === nextCategory) return;

  const nextRequirementType =
    nextCategory === "교양"
      ? "교양"
      : nextCategory === "일반"
        ? "일반"
        : row.planRequirementType === "전공필수"
          ? "전공필수"
          : "전공선택";

  setPlanRowSaving(rowId, true);

  try {
    // 기존 목록 조회가 새 선택값을 덮어쓰지 않도록 취소
    await utils.planSemester.list.cancel({ studentId });

    // 선택한 값을 화면에 먼저 반영
    utils.planSemester.list.setData(
      { studentId },
      (old) =>
        old?.map((item) =>
          Number(item.id) === rowId
            ? {
                ...item,
                planCategory: nextCategory,
                planRequirementType: nextRequirementType,
              }
            : item
        )
    );

    await updatePlanSemesterMut.mutateAsync({
      id: rowId,
      category: nextCategory as "전공" | "교양" | "일반",
      requirementType: nextRequirementType as
        | "전공필수"
        | "전공선택"
        | "교양"
        | "일반",
    });
  } catch (error) {
    // 실패하면 서버에 저장된 실제 데이터로 복구
    await utils.planSemester.list.invalidate({ studentId });
  } finally {
    setPlanRowSaving(rowId, false);
  }
};




const handlePlanRequirementTypeChange = async (
  row: any,
  nextType: "전공필수" | "전공선택"
) => {
  if (isReadOnly) return;

  const rowId = Number(row.id);

  if (savingPlanRowIdsRef.current.has(rowId)) return;

  const previousType = row.planRequirementType;

  if (previousType === nextType) return;

  // 기존 허용 개수 검사 유지
  if (!canChangeRequirementType(nextType, rowId)) {
    toast.error(`${nextType} 허용 개수를 초과했습니다.`);
    return;
  }

  setPlanRowSaving(rowId, true);

  try {
    // 진행 중인 목록 조회 취소
    await utils.planSemester.list.cancel({ studentId });

    // 서버 응답 전에 화면 변경
    utils.planSemester.list.setData(
      { studentId },
      (old) =>
        old?.map((item) =>
          Number(item.id) === rowId
            ? {
                ...item,
                planRequirementType: nextType,
              }
            : item
        )
    );

    // 기존 DB 저장 방식 유지
    await updatePlanSemesterMut.mutateAsync({
      id: rowId,
      requirementType: nextType,
    });
  } catch (error) {
    // 저장 실패 시 서버의 실제 값으로 복구
    await utils.planSemester.list.invalidate({ studentId });
  } finally {
    setPlanRowSaving(rowId, false);
  }
};



const handlePlanSettlementIncludedChange = (row: any, checked: boolean) => {
  if (isReadOnly) {
    toast.error("담당자 또는 호스트만 수정할 수 있습니다.");
    return;
  }

  updatePlanSemesterMut.mutate(
    {
      id: Number(row.id),
      settlementIncluded: checked,
    } as any,
    {
      onSuccess: async () => {
        await utils.planSemester.list.invalidate({ studentId });
        toast.success(checked ? "정산포함으로 변경되었습니다." : "정산제외로 변경되었습니다.");
      },
    }
  );
};

const handlePlanRetakeRequiredChange = (
  row: any,
  checked: boolean
) => {
  if (isReadOnly) {
    toast.error(
      "담당자 또는 호스트만 수정할 수 있습니다."
    );
    return;
  }

  updatePlanSemesterMut.mutate(
    {
      id:
        Number(
          row.id
        ),

      retakeRequired:
        checked,
    } as any,
    {
      onSuccess:
        async () => {
          await utils.planSemester.list.invalidate({
            studentId,
          });

          toast.success(
            checked
              ? "재수강 필요 과목으로 변경되었습니다."
              : "재수강 상태가 해제되었습니다."
          );
        },
    }
  );
};

  const handleAddTransferSubjects = async () => {
if (isReadOnly) {
  toast.error("담당자 또는 호스트만 수정할 수 있습니다.");
  return;
}
    const count = Math.max(1, Math.min(100, Number(transferAddCount) || 1));
    const currentLen = transferSubjectList?.length ?? 0;

    if (currentLen + count > 100) {
      toast.error("전적대 과목은 최대 100개까지 등록할 수 있습니다.");
      return;
    }

    bulkCreateTransferSubjectMut.mutate({
      studentId,
      count,
      schoolName: "전적대",
    });
  };

const canChangeRequirementType = (nextType: string, rowId: number) => {
  if (!ENABLE_PLAN_REQUIREMENT) return true;

  const rows =
  (planSemesterList || []).filter(
    (row: any) =>
      Number(row.id) !==
        Number(rowId) &&
      row.retakeRequired !==
        true
  );

  const currentCount = rows.filter(
    (row: any) => String(row.planRequirementType || "") === String(nextType)
  ).length;

  const limitMap: Record<string, number> = {
    "전공필수": Number((plan as any)?.requiredMajorCount ?? 0),
    "전공선택": Number((plan as any)?.electiveMajorCount ?? 0),
    "교양": Number((plan as any)?.liberalCount ?? 0),
    "일반": Number((plan as any)?.generalCount ?? 0),
  };

  return currentCount + 1 <= (limitMap[nextType] ?? 0);
};

  const handleTransferBlur = (id: number, field: string, value: any) => {
if (isReadOnly) return;
    const payload: any = { id };

    if (field === "credits" || field === "sortOrder") {
      payload[field] = value ? Number(value) : 0;
    } else {
      payload[field] = value;
    }

    updateTransferSubjectMut.mutate(payload);
  };

    const handleTransferAttachment = async (row: any, file: File) => {
if (isReadOnly) {
  toast.error("담당자 또는 호스트만 수정할 수 있습니다.");
  return;
}
    try {
      setUploadingTransferRowId(row.id);

      const uploaded = await uploadFile(file);

      updateTransferSubjectMut.mutate(
        {
          id: row.id,
          attachmentName: uploaded.fileName,
          attachmentUrl: uploaded.fileUrl,
        } as any,
        {
          onSuccess: async () => {
            await utils.transferSubject.list.invalidate({ studentId });
            toast.success("첨부파일이 저장되었습니다.");
          },
        }
      );
    } catch (e: any) {
      toast.error(e.message || "첨부 업로드에 실패했습니다.");
    } finally {
      setUploadingTransferRowId(null);
    }
  };

  const clearTransferAttachment = (row: any) => {
if (isReadOnly) {
  toast.error("담당자 또는 호스트만 수정할 수 있습니다.");
  return;
}
    updateTransferSubjectMut.mutate(
      {
        id: row.id,
        attachmentName: "",
        attachmentUrl: "",
      } as any,
      {
        onSuccess: async () => {
          await utils.transferSubject.list.invalidate({ studentId });
          toast.success("첨부파일이 해제되었습니다.");
        },
      }
    );
  };

  const requirementBadgeClass = (type?: string | null) => {
    if (type === "전공필수") return "bg-red-50 text-red-600 border border-red-200";
    if (type === "전공선택") return "bg-white text-black border border-gray-300";
    if (type === "교양") return "bg-blue-50 text-blue-600 border border-blue-200";
    if (type === "일반") return "bg-gray-50 text-gray-600 border border-gray-200";
    return "bg-gray-50 text-gray-600 border border-gray-200";
  };

 const handleCopyPlannedToActual = (sem: any) => {
if (isReadOnly) {
  toast.error("담당자 또는 호스트만 수정할 수 있습니다.");
  return;
}
  const actualStartDate = normalizePlannedMonthToDate(sem.plannedMonth);
const today = new Date().toISOString().slice(0, 10);

  updateSemMut.mutate(
    {
      id: sem.id,
      actualStartDate: actualStartDate || undefined,
      actualInstitutionId: sem.plannedInstitutionId || undefined,
      actualSubjectCount: sem.plannedSubjectCount ?? undefined,
      actualAmount: sem.plannedAmount || undefined,
	actualPaymentDate: today,
    } as any,
    {
      onSuccess: async () => {
        await utils.semester.list.invalidate({ studentId });
        await utils.student.get.invalidate({ id: studentId });
        await utils.plan.get.invalidate({ studentId });
       toast.success("예정 정보와 결제일을 실제 결제 정보로 복사했습니다.");
      },
    }
  );
};

  const focusPlanField = (key: string) => {
    const el = planFieldRefs.current[key];
    if (!el) return;
    window.requestAnimationFrame(() => el.focus());
  };

  const focusTransferField = (key: string) => {
    const el = transferFieldRefs.current[key];
    if (!el) return;
    window.requestAnimationFrame(() => el.focus());
  };

  const handlePlanNameKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    semesterNo: number,
    rowIndex: number,
    groupRows: any[]
  ) => {
    if (e.key !== "Tab" && e.key !== "Enter") return;
    e.preventDefault();

    const nextIndex = rowIndex + 1;
    if (nextIndex < groupRows.length) {
      focusPlanField(`plan-name-${semesterNo}-${nextIndex}`);
      return;
    }

    toast.message("마지막 과목입니다.");
  };

  const cycleSelectValue = (
    e: React.KeyboardEvent<HTMLSelectElement>,
    values: string[],
    currentValue: string,
    onChange: (next: string) => void
  ) => {
    if (e.key !== "Tab") return;
    e.preventDefault();

    const idx = values.indexOf(currentValue);
    const nextIdx = e.shiftKey
      ? (idx - 1 + values.length) % values.length
      : (idx + 1) % values.length;

    onChange(values[nextIdx]);
  };

 useEffect(() => {
  if (!subjectCatalogList?.length) {
    setSelectedCatalogId(null);
    return;
  }

  const exists = subjectCatalogList.some(
    (item: any) => Number(item.id) === Number(selectedCatalogId)
  );

  if (!exists) {
    setSelectedCatalogId(Number(subjectCatalogList[0].id));
  }
}, [subjectCatalogList, selectedCatalogId]);

  const currentSemesterPlanCount = useMemo(() => {
  if (!templateDialogSemesterNo) return 0;
  return (planSemesterList || []).filter(
    (row: any) => Number(row.semesterNo) === Number(templateDialogSemesterNo)
  ).length;
}, [planSemesterList, templateDialogSemesterNo]);

const templateSelectableCount = 8;

  const filteredTemplateList = useMemo(() => {
  return (subjectCatalogItemList || [])
    .filter(
      (row: any) =>
        String(row.requirementType || "").trim() === String(templateTab || "").trim()
    )
    .sort((a: any, b: any) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));
}, [subjectCatalogItemList, templateTab]);

const selectedTemplateRows = useMemo(() => {
  const idSet = new Set(selectedTemplateIds.map((x) => Number(x)));
  return (subjectCatalogItemList || []).filter((row: any) =>
    idSet.has(Number(row.id))
  );
}, [subjectCatalogItemList, selectedTemplateIds]);  

const existingPlanSubjectMap = useMemo(() => {
  const map = new Map<string, number>();

  (planSemesterList || []).forEach((row: any) => {
  if (
    row.retakeRequired ===
    true
  ) {
    return;
  }

  const key =
    String(
      row.subjectName ||
      ""
    )
      .trim()
      .replace(
        /\s+/g,
        " "
      );

  if (!key) {
    return;
  }

  if (!map.has(key)) {
    map.set(
      key,
      Number(
        row.semesterNo
      )
    );
  }
});

  return map;
}, [planSemesterList]);

  const toggleTemplateSubject = (id: number) => {
    const numericId = Number(id);
    const already = selectedTemplateIds.includes(numericId);

    if (already) {
      setSelectedTemplateIds((prev) => prev.filter((x) => x !== numericId));
      return;
    }

   if (selectedTemplateIds.length >= 8) {
  toast.error("일괄 등록은 최대 8과목까지 선택할 수 있습니다.");
  return;
}

    setSelectedTemplateIds((prev) => [...prev, numericId]);
  };

  const openTemplateDialog = (semesterNo: number) => {
if (isReadOnly) {
  toast.error("담당자 또는 호스트만 수정할 수 있습니다.");
  return;
}
  setTemplateDialogSemesterNo(semesterNo);
  setTemplateDialogOpen(true);
  setSelectedTemplateIds([]);
  setTemplateTab("전공필수");

  if (subjectCatalogList?.length) {
    setSelectedCatalogId(Number(subjectCatalogList[0].id));
  } else {
    toast.error("등록된 학점은행제 과정이 없습니다.");
  }
};

  if (studentLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!student) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => safeNavigate("/students")} className="gap-2">
          <ArrowLeft className="h-4 w-4" /> 목록으로
        </Button>
        <p className="text-muted-foreground text-center py-20">학생 정보를 찾을 수 없습니다.</p>
      </div>
    );
  }

  const statusColor = (s: string) => {
  switch (s) {
    case "등록":
      return "bg-emerald-100 text-emerald-700";
    case "등록예정":
      return "bg-amber-100 text-amber-700";
    case "종료":
    case "등록 종료":
      return "bg-gray-200 text-gray-600";
    default:
      return "bg-gray-100 text-gray-700";
  }
};

const getCountStatusClass = (current: number, target: number) => {
  if (current === target) return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (current > target) return "border-red-200 bg-red-50 text-red-700";
  return "border-amber-200 bg-amber-50 text-amber-700";
};

  return (
    <div className="space-y-6">
{isReadOnly && (
  <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
    이 학생 상세페이지는 담당자 또는 호스트만 수정할 수 있습니다. 현재 계정은 읽기 전용입니다.
  </div>
)}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => safeNavigate("/students")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>

        <div className="flex-1">
          <h1 className="text-2xl font-bold tracking-tight">{student.clientName}</h1>
          <p className="text-muted-foreground mt-0.5 text-sm">
  {(selectedSemester
    ? getRegisteredCourses(selectedSemester).join(", ") || student.course
    : student.course)}{" "}
  · 담당: {userMap.get(student.assigneeId) || "-"}
</p>
        </div>

        <div className="flex items-center gap-2">
<Button
  variant="outline"
  size="sm"
  disabled={
    isReadOnly ||
    qualificationOverrideLoading
  }
  onClick={
    openQualificationOverrideEditor
  }
>
  취득요건 설정
</Button>
<Button
  variant="outline"
  size="sm"
  onClick={() => setStudentAuditDialogOpen(true)}
>
  학생기록부
</Button>
{/*
<Button
  variant="outline"
  size="sm"
  onClick={() => safeNavigate(`/students/${studentId}/summary`)}
>
  학점 요약
</Button>
*/}
  <Badge className={statusColor(displayStudentStatus)}>
    {displayStudentStatus}
  </Badge>

  <Badge
  className={
    selectedSemester?.approvalStatus === "승인"
      ? "bg-emerald-100 text-emerald-700"
      : selectedSemester?.approvalStatus === "불승인"
      ? "bg-red-100 text-red-700"
      : "bg-amber-100 text-amber-700"
  }
>
  {selectedSemester?.approvalStatus || "요청전"}
</Badge>
</div>
      </div>

      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
  {studentInfoTab === "administrative"
    ? "행정절차 / 자격증 신청 관리"
    : selectedSemester?.approvalStatus === "승인"
    ? `매출 보고 / 등록 정보 - ${selectedSemesterOrder}학기`
    : `예정 결제 / 승인대기 정보 - ${selectedSemesterOrder}학기`}
</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-4 flex-wrap">
            {sortedSemesters.map((sem: any) => (
              <Button
                key={sem.id}
                type="button"
                size="sm"
                variant={
  studentInfoTab === "semester" &&
  Number(selectedSemesterOrder) === Number(sem.semesterOrder)
    ? "default"
    : "outline"
}
                onClick={() => {
  setSelectedSemesterOrder(Number(sem.semesterOrder));
  setStudentInfoTab("semester");
}}
              >
                {sem.semesterOrder}학기
              </Button>
                       ))}

            <Button
              type="button"
              size="sm"
              variant={
                studentInfoTab === "administrative"
                  ? "default"
                  : "outline"
              }
              onClick={() => setStudentInfoTab("administrative")}
            >
              행정절차
            </Button>
          </div>

{studentInfoTab === "semester" ? (
  <>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-3">
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">이름</p>
              <EditableCell value={student.clientName} onBlur={() => {}} disabled />
            </div>

            <div>
              <p className="text-xs text-muted-foreground mb-0.5">연락처</p>
              <EditableCell value={formatPhone(student.phone)} onBlur={() => {}} disabled />
            </div>

            <div>
  <p className="text-xs text-muted-foreground mb-0.5">등록 과정</p>
  <EditableCell
    value={
      selectedSemester
        ? getRegisteredCourses(selectedSemester).join(", ") || student.course
        : student.course
    }
    onBlur={() => {}}
    disabled
  />
</div>

            <div>
              <p className="text-xs text-muted-foreground mb-0.5">상태</p>

              {canFinalizeRegistrationStatus && !isReadOnly ? (
  <Select
    value={selectedSemesterStatus || "등록"}
    onValueChange={(v) =>
      handleSelectedSemesterStatusChange(v as "등록" | "등록 종료")
    }
  >
    <SelectTrigger className="h-8 text-sm">
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      <SelectItem value="등록">등록</SelectItem>
      <SelectItem value="등록 종료">등록 종료</SelectItem>
    </SelectContent>
  </Select>
) : (
  <div className="h-8 px-3 rounded-md border bg-muted/30 text-sm flex items-center text-black">
    {displayStudentStatus}
  </div>
)}

             {!canFinalizeRegistrationStatus && (
  <p className="text-[11px] text-muted-foreground mt-1">
    {!isApprovedSemester
      ? "해당 학기 승인 완료 후 마지막 학기에서만 등록 종료할 수 있습니다."
      : "마지막 학기에서만 등록 종료할 수 있습니다."}
  </p>
)}
            </div>

            <div>
              <p className="text-xs text-muted-foreground mb-0.5">개강 날짜</p>
              <EditableCell
                value={registrationSummary.startDate ? formatDate(registrationSummary.startDate) : ""}
                onBlur={() => {}}
                type="date"
                disabled
              />
            </div>

            <div>
              <p className="text-xs text-muted-foreground mb-0.5">
                {selectedSemesterOrder}학기 결제 금액
              </p>
              <EditableCell
                value={
                  registrationSummary.paymentAmount
                    ? Number(registrationSummary.paymentAmount).toLocaleString() + "원"
                    : ""
                }
                onBlur={() => {}}
                disabled
              />
            </div>

{registrationSummary.approvedRefundAmount > 0 && (
  <p className="mt-1 text-[11px] text-red-600">
    환불 -{registrationSummary.approvedRefundAmount.toLocaleString()}원
  </p>
)}
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">과목 수</p>
              <EditableCell
                value={registrationSummary.subjectCount?.toString() || ""}
                onBlur={() => {}}
                disabled
              />
            </div>

            <div>
              <p className="text-xs text-muted-foreground mb-0.5">결제 일자</p>
              <EditableCell
                value={registrationSummary.paymentDate ? formatDate(registrationSummary.paymentDate) : ""}
                onBlur={() => {}}
                type="date"
                disabled
              />
            </div>

            <div>
              <p className="text-xs text-muted-foreground mb-0.5">교육원</p>
              <div className="h-8 px-3 rounded-md border bg-muted/30 text-sm flex items-center text-black">
                {registrationInstitutionId
                  ? institutionList?.find(
                      (inst: any) => Number(inst.id) === Number(registrationInstitutionId)
                    )?.name || "-"
                  : "-"}
              </div>
            </div>

           <div>
  <p className="text-xs text-muted-foreground mb-0.5">총 학기 수</p>
  <EditableCell
    value={sortedSemesters.length ? String(sortedSemesters.length) : "0"}
    onBlur={() => {}}
    disabled
  />
</div>

<div>
  <p className="text-xs text-muted-foreground mb-0.5">학생 아이디</p>
  <EditableCell
    value={String((student as any)?.studentLoginId || "")}
    disabled={isReadOnly}
    onBlur={(value) => {
      updateStudentMut.mutate({
        id: studentId,
        studentLoginId: value.trim() || null,
      } as any);
    }}
  />
</div>
          </div>

          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
  학기표의 입력완료 체크는 입력 상태 표시용입니다. 최종 등록 확정과 매출 반영은 승인관리에서 승인된 뒤 처리됩니다.
</div>
<div className="mt-4 pt-4 border-t grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-blue-50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">총 결제예정 금액</p>
              <p className="text-lg font-bold text-blue-700">
                {paymentSummaryCard.totalRequired.toLocaleString()}원
              </p>
            </div>
            <div className={`${isApprovedSemester ? "bg-emerald-50" : "bg-amber-50"} rounded-lg p-3`}>
  <p className="text-xs text-muted-foreground">
    {isApprovedSemester ? "수납 완료 금액" : "입력된 결제 금액"}
  </p>
  <p
    className={`text-lg font-bold ${
      isApprovedSemester ? "text-emerald-700" : "text-amber-700"
    }`}
  >
    {paymentSummaryCard.netPaid.toLocaleString()}원
  </p>
</div>
                       <div className="bg-red-50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">승인 환불 금액</p>
              <p className="text-lg font-bold text-red-600">
                {paymentSummaryCard.totalApprovedRefund > 0
                  ? `-${paymentSummaryCard.totalApprovedRefund.toLocaleString()}원`
                  : "0원"}
              </p>
            </div>
            <div className="bg-amber-50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">잔여 금액</p>
              <p className="text-lg font-bold text-amber-700">
                {paymentSummaryCard.remaining.toLocaleString()}원
              </p>
            </div>
          </div>
            </>
          ) : (
            <div className="space-y-5">
  {administrativeSummaryLoading ||
  qualificationOverrideLoading ? (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
    </div>
  ) : (
    <>
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-slate-900">
                자격요건 적용 기준
              </p>

              <Badge
                className={
                  usingQualificationEngine
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-blue-100 text-blue-700"
                }
              >
                {usingQualificationEngine
                  ? "공통엔진 자동 계산"
                  : "담당자 수정값 적용 중"}
              </Badge>
            </div>

            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
              {currentAdministrativeLawVersion && (
                <span>
                  적용 기준:{" "}
                  <strong className="text-slate-800">
                    {currentAdministrativeLawVersion === "old"
                      ? "구법"
                      : currentAdministrativeLawVersion === "current"
                      ? "신법"
                      : currentAdministrativeLawVersion}
                  </strong>
                </span>
              )}

              {isSocialWorkerAdministrative && (
                <>
                  <span>
                    필수과목:{" "}
                    <strong className="text-slate-800">
                      {requiredMajorTarget}
                    </strong>
                  </span>

                  <span>
                    선택과목:{" "}
                    <strong className="text-slate-800">
                      {electiveMajorTarget}
                    </strong>
                  </span>
                </>
              )}

              <span>
                학위신청:{" "}
                <strong className="text-slate-800">
                  {administrativeTimeline
                    ?.degree
                    ?.required
                    ? "필요"
                    : "해당 없음"}
                </strong>
              </span>
            </div>
          </div>

          {!qualificationOverrideEditing && (
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isReadOnly}
                onClick={
                  openQualificationOverrideEditor
                }
              >
                수정
              </Button>

              {!usingQualificationEngine && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={
                    isReadOnly ||
                    resetQualificationOverrideMut.isPending
                  }
                  onClick={
                    resetQualificationOverride
                  }
                >
                  자동계산으로 되돌리기
                </Button>
              )}
            </div>
          )}
        </div>

        {qualificationOverrideEditing && (
          <div className="mt-4 border-t border-slate-200 pt-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div>
                <Label className="text-xs">
                  적용 기준
                </Label>

                <Select
                  value={
                    qualificationOverrideForm
                      .requirementProfileKey
                  }
                  onValueChange={(value) =>
                    setQualificationOverrideForm(
                      (prev) => ({
                        ...prev,
                        requirementProfileKey:
                          value,
                      })
                    )
                  }
                >
                  <SelectTrigger className="mt-1 h-9">
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent>
                    <SelectItem value="auto">
                      공통엔진 자동
                    </SelectItem>

                    <SelectItem value="current">
                      신법
                    </SelectItem>

                    <SelectItem value="old">
                      구법
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs">
                  전공필수 과목 수
                </Label>

                <Input
                  type="number"
                  min={0}
                  className="mt-1 h-9"
                  placeholder="자동계산"
                  value={
                    qualificationOverrideForm
                      .requiredMajorRequiredSubjects
                  }
                  onChange={(e) =>
                    setQualificationOverrideForm(
                      (prev) => ({
                        ...prev,
                        requiredMajorRequiredSubjects:
                          e.target.value,
                      })
                    )
                  }
                />
              </div>

              <div>
                <Label className="text-xs">
                  전공선택 과목 수
                </Label>

                <Input
                  type="number"
                  min={0}
                  className="mt-1 h-9"
                  placeholder="자동계산"
                  value={
                    qualificationOverrideForm
                      .requiredMajorElectiveSubjects
                  }
                  onChange={(e) =>
                    setQualificationOverrideForm(
                      (prev) => ({
                        ...prev,
                        requiredMajorElectiveSubjects:
                          e.target.value,
                      })
                    )
                  }
                />
              </div>

              <div>
                <Label className="text-xs">
                  교양 과목 수
                </Label>

                <Input
                  type="number"
                  min={0}
                  className="mt-1 h-9"
                  placeholder="자동계산"
                  value={
                    qualificationOverrideForm
                      .requiredLiberalSubjects
                  }
                  onChange={(e) =>
                    setQualificationOverrideForm(
                      (prev) => ({
                        ...prev,
                        requiredLiberalSubjects:
                          e.target.value,
                      })
                    )
                  }
                />
              </div>

              <div>
                <Label className="text-xs">
                  일반 과목 수
                </Label>

                <Input
                  type="number"
                  min={0}
                  className="mt-1 h-9"
                  placeholder="자동계산"
                  value={
                    qualificationOverrideForm
                      .requiredGeneralSubjects
                  }
                  onChange={(e) =>
                    setQualificationOverrideForm(
                      (prev) => ({
                        ...prev,
                        requiredGeneralSubjects:
                          e.target.value,
                      })
                    )
                  }
                />
              </div>

              <div>
                <Label className="text-xs">
                  총 필요학점
                </Label>

                <Input
                  type="number"
                  min={0}
                  className="mt-1 h-9"
                  placeholder="자동계산"
                  value={
                    qualificationOverrideForm
                      .requiredTotalCredits
                  }
                  onChange={(e) =>
                    setQualificationOverrideForm(
                      (prev) => ({
                        ...prev,
                        requiredTotalCredits:
                          e.target.value,
                      })
                    )
                  }
                />
              </div>

              <div>
                <Label className="text-xs">
                  학위신청
                </Label>

                <Select
                  value={
                    qualificationOverrideForm
                      .degreeApplicationOverride
                  }
                  onValueChange={(value) =>
                    setQualificationOverrideForm(
                      (prev) => ({
                        ...prev,
                        degreeApplicationOverride:
                          value,
                      })
                    )
                  }
                >
                  <SelectTrigger className="mt-1 h-9">
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent>
                    <SelectItem value="auto">
                      공통엔진 자동
                    </SelectItem>

                    <SelectItem value="required">
                      필요
                    </SelectItem>

                    <SelectItem value="not_required">
                      해당 없음
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="md:col-span-2">
                <Label className="text-xs">
                  수정 사유 / 메모
                </Label>

                <Input
                  className="mt-1 h-9"
                  value={
                    qualificationOverrideForm
                      .memo
                  }
                  onChange={(e) =>
                    setQualificationOverrideForm(
                      (prev) => ({
                        ...prev,
                        memo:
                          e.target.value,
                      })
                    )
                  }
                  placeholder="예외 적용 사유가 있다면 입력"
                />
              </div>
            </div>

            <p className="mt-3 text-[11px] text-slate-500">
              비워둔 값은 공통엔진 계산값을 그대로 사용합니다.
            </p>

            <div className="mt-3 flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setQualificationOverrideEditing(
                    false
                  )
                }
              >
                취소
              </Button>

              <Button
                type="button"
                size="sm"
                disabled={
                  isReadOnly ||
                  saveQualificationOverrideMut.isPending
                }
                onClick={
                  saveQualificationOverride
                }
              >
                {saveQualificationOverrideMut.isPending
                  ? "저장 중..."
                  : "저장"}
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3">
        {(
          [
            {
              type:
                "learner_registration",
              title:
                "학습자등록",
            },

            {
              type:
                "credit_recognition",
              title:
                "학점인정 신청",
            },

            ...(
              administrativeTimeline
                ?.degree
                ?.required
                ? [
                    {
                      type:
                        "degree_application",
                      title:
                        "학위신청",
                    },
                  ]
                : []
            ),

            {
              type:
                "qualification_application",
              title:
                "자격증 신청",
            },
          ] as const
        ).map((item) => {
          const procedure =
            getAdministrativeProcedure(
              item.type
            );

          const currentStatus =
            (
              procedure?.status ||
              "not_started"
            ) as
              | "not_started"
              | "in_progress"
              | "completed"
              | "review_required";

          return (
            <div
              key={item.type}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">
                      {item.title}
                    </p>

                    <Badge
                      className={
                        currentStatus ===
                        "completed"
                          ? "bg-emerald-100 text-emerald-700"
                          : currentStatus ===
                            "in_progress"
                          ? "bg-blue-100 text-blue-700"
                          : currentStatus ===
                            "review_required"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-slate-100 text-slate-600"
                      }
                    >
                      {
                        ADMINISTRATIVE_STATUS_LABELS[
                          currentStatus
                        ]
                      }
                    </Badge>
                  </div>

                  <p className="mt-1 text-xs text-slate-500">
                    {getAdministrativeTimelineText(
                      item.type
                    )}
                  </p>

                  {procedure
                    ?.statusChangedAt && (
                    <p className="mt-1 text-[11px] text-slate-400">
                      {formatDateTime(
                        procedure.statusChangedAt
                      )}
                      {" · "}
                                            {procedure.referenceType ===
                      "student_portal"
                        ? `${
                            String(
                              student?.clientName ||
                              "등록회원"
                            ).trim() ||
                            "등록회원"
                          } 회원 · 업무포털 완료`
                        : procedure.sourceType ===
                            "KAKAO_AI"
                          ? "카카오 AI 상태 변경"
                          : procedure.sourceType ===
                              "SYSTEM_AI"
                            ? "시스템 AI 상태 변경"
                            : procedure.statusChangedBy
                              ? `${
                                  userMap.get(
                                    Number(
                                      procedure.statusChangedBy
                                    )
                                  ) ||
                                  "담당자"
                                } 상태 변경`
                              : procedure.sourceType ===
                                  "SYSTEM"
                                ? "시스템 상태 변경"
                                : "상태 변경"}
                    </p>
                  )}
                </div>

                <div className="w-full md:w-[150px]">
                  <Select
                    value={
                      currentStatus
                    }
                    disabled={
                      isReadOnly ||
                      upsertAdministrativeProcedureMut.isPending
                    }
                    onValueChange={(value) =>
                      saveAdministrativeProcedure(
                        item.type,
                        value as
                          | "not_started"
                          | "in_progress"
                          | "completed"
                          | "review_required"
                      )
                    }
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>

                    <SelectContent>
                      <SelectItem value="not_started">
                        미진행
                      </SelectItem>

                      <SelectItem value="in_progress">
                        진행중
                      </SelectItem>

                      <SelectItem value="completed">
                        완료
                      </SelectItem>

                      <SelectItem value="review_required">
                        확인필요
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="mt-3">
                <Label className="text-[11px] text-slate-500">
                  담당자 메모
                </Label>

                <Textarea
                  key={`${item.type}-${procedure?.updatedAt || "new"}`}
                  defaultValue={
                    String(
                      procedure?.memo ||
                      ""
                    )
                  }
                  disabled={
                    isReadOnly ||
                    upsertAdministrativeProcedureMut.isPending
                  }
                  rows={2}
                  className="mt-1 resize-none text-sm"
                  placeholder="필요한 내용을 자유롭게 기록하세요."
                  onBlur={(e) => {
                    const nextMemo =
                      e.target.value.trim();

                    const currentMemo =
                      String(
                        procedure?.memo ||
                        ""
                      ).trim();

                    if (
                      nextMemo ===
                      currentMemo
                    ) {
                      return;
                    }

                    saveAdministrativeProcedure(
                      item.type,
                      currentStatus,
                      nextMemo
                    );
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              위험도 검사
            </p>

            <p className="mt-1 text-xs text-slate-500">
              공통엔진과 과목 마스터 기준으로 현재 설계를 확인합니다.
            </p>
          </div>

          <Badge
            className={
              administrativeRiskSummary
                ?.riskLevel ===
              "danger"
                ? "bg-red-100 text-red-700"
                : administrativeRiskSummary
                    ?.riskLevel ===
                  "warning"
                ? "bg-amber-100 text-amber-700"
                : "bg-emerald-100 text-emerald-700"
            }
          >
            {administrativeRiskSummary
              ?.riskLevel ===
            "danger"
              ? "위험"
              : administrativeRiskSummary
                  ?.riskLevel ===
                "warning"
              ? "주의"
              : "정상"}
          </Badge>
        </div>

        {isSocialWorkerAdministrative ? (
          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">
                필수
              </p>

              <p className="mt-1 text-base font-bold text-slate-900">
                {requiredMajorCompleted}
                <span className="mx-1 text-slate-400">
                  /
                </span>
                {requiredMajorTarget}
              </p>
            </div>

            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">
                선택
              </p>

              <p className="mt-1 text-base font-bold text-slate-900">
                {electiveMajorCompleted}
                <span className="mx-1 text-slate-400">
                  /
                </span>
                {electiveMajorTarget}
              </p>
            </div>

            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">
                중복
              </p>

              <p
                className={`mt-1 text-base font-bold ${
                  duplicateSubjectCount >
                  0
                    ? "text-red-600"
                    : "text-slate-900"
                }`}
              >
                {duplicateSubjectCount}
                건
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">
                자격요건 과목
              </p>

              <p className="mt-1 text-base font-bold text-slate-900">
                {Number(
                  administrativeRequirements
                    ?.qualification
                    ?.completedSubjects ??
                  0
                )}
                <span className="mx-1 text-slate-400">
                  /
                </span>
                {Number(
                  administrativeRequirements
                    ?.qualification
                    ?.requiredSubjects ??
                  0
                )}
              </p>
            </div>

            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">
                중복
              </p>

              <p
                className={`mt-1 text-base font-bold ${
                  duplicateSubjectCount >
                  0
                    ? "text-red-600"
                    : "text-slate-900"
                }`}
              >
                {duplicateSubjectCount}
                건
              </p>
            </div>
          </div>
        )}
      </div>
    </>
  )}
</div>
          )}
        </CardContent>
      </Card>

      <div ref={semesterSectionRef}>
  <Card
    className={`border-0 shadow-sm transition-all duration-500 ${
      highlightSection === "semester"
        ? "ring-2 ring-blue-400 bg-blue-50/40"
        : ""
    }`}
  >
    <CardHeader className="flex flex-row items-center justify-between pb-3">
      <CardTitle className="text-base">학기별 예정표 / 결제표</CardTitle>
          <div className="flex gap-2">
  {canRequestPrivateCertificate && (
  <Button
    variant="outline"
    size="sm"
    disabled={isReadOnly}
    onClick={() => {
      setSelectedPrivateCertNames([]);
      setPrivateCertDialogOpen(true);
    }}
    className="gap-1 text-blue-600 border-blue-200 hover:bg-blue-50"
  >
    민간자격증 요청
  </Button>
)}

<Button
  variant="outline"
  size="sm"
disabled={isReadOnly}
  onClick={() => openCourseDialog(selectedSemester || sortedSemesters[0])}
  className="gap-1 text-violet-600 border-violet-200 hover:bg-violet-50"
>
  등록 과정 추가/수정
</Button>

  <Button
  variant="outline"
  size="sm"
disabled={isReadOnly}
  onClick={() => {
  setRefundForm((prev) => ({
    ...prev,
    semesterId: selectedSemester?.id ? String(selectedSemester.id) : "",
  }));
  setRefundDialogOpen(true);
}}
  className="gap-1 text-red-600 border-red-200 hover:bg-red-50"
>
  환불 등록
</Button>

  <Button variant="outline" size="sm" onClick={openAddSemester} disabled={isReadOnly} className="gap-1">
    <Plus className="h-3.5 w-3.5" /> 학기 추가
  </Button>
</div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
<th className="px-3 py-2 text-left font-medium text-muted-foreground w-[130px]">
  학기 구분
</th>
                  <th className="px-3 py-2 text-left font-medium text-muted-foreground w-[60px]">학기</th>
                  <th className="px-3 py-2 text-left font-medium text-muted-foreground">예정 개강월</th>
                  <th className="px-3 py-2 text-left font-medium text-muted-foreground">예정 교육원</th>
                  <th className="px-3 py-2 text-left font-medium text-muted-foreground">예정 과목수</th>
                  <th className="px-3 py-2 text-left font-medium text-muted-foreground">예정 금액</th>
                  <th className="px-3 py-2 text-left font-medium text-primary">실제 개강일</th>
                  <th className="px-3 py-2 text-left font-medium text-primary">실제 교육원</th>
                  <th className="px-3 py-2 text-left font-medium text-primary">실제 과목수</th>
                  <th className="px-3 py-2 text-left font-medium text-primary">실제 금액</th>
                  <th className="px-3 py-2 text-left font-medium text-primary">결제일</th>
                  <th className="px-3 py-2 text-center font-medium text-muted-foreground w-[70px]">입력완료</th>
                  <th className="px-3 py-2 text-right font-medium text-muted-foreground w-[130px]">관리</th>
                </tr>
              </thead>
              <tbody>
                {!semesters || semesters.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="px-4 py-8 text-center text-muted-foreground">
                      등록된 학기가 없습니다.
                    </td>
                  </tr>
                ) : (
  semesters.map((sem: any) => {
    const approvedRefundAmount = approvedRefundAmountMap[Number(sem.id)] || 0;
    const pendingRefundAmount = pendingRefundAmountMap[Number(sem.id)] || 0;

    const displayPlannedAmount = Math.max(
      0,
      toNumber(sem.plannedAmount) - approvedRefundAmount
    );

    const displayActualAmount = Math.max(
      0,
      toNumber(sem.actualAmount) - approvedRefundAmount
    );

    return (
      <tr key={sem.id} className={`border-b last:border-0 ${sem.isCompleted ? "bg-emerald-50/50" : ""}`}>
                      <td className="px-1 py-0.5">
  <Select
    value={String(sem.semesterLabel || "")}
    disabled={isReadOnly}
    onValueChange={(value) =>
      updateSemMut.mutate({
        id: Number(sem.id),
        semesterLabel: value,
      } as any)
    }
  >
    <SelectTrigger className="h-8 w-[130px] text-sm">
      <SelectValue placeholder="학기 구분" />
    </SelectTrigger>
    <SelectContent>
      {semesterLabelOptions.map((label) => (
        <SelectItem key={label} value={label}>
          {label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
</td>

<td className="px-3 py-1.5 font-medium text-sm whitespace-nowrap">
  {sem.semesterOrder}학기
</td>

                      <td className="px-1 py-0.5">
                        <EditableCell
                          value={sem.plannedMonth ? (sem.plannedMonth.length === 6 ? sem.plannedMonth.slice(0, 4) + "-" + sem.plannedMonth.slice(4) : sem.plannedMonth) : ""}
                          onBlur={(v) => handleSemFieldBlur(sem.id, "plannedMonth", v)}
disabled={isReadOnly}
                        />
                      </td>

                      <td className="px-1 py-0.5">
                        <Select
                          value={sem.plannedInstitutionId ? String(sem.plannedInstitutionId) : ""}
		disabled={isReadOnly}
                          onValueChange={(v) =>
                            updateSemMut.mutate({
                              id: sem.id,
                              plannedInstitutionId: Number(v),
                            } as any)
                          }
                        >
                          <SelectTrigger className="h-8 text-sm">
                            <SelectValue placeholder="교육원 선택" />
                          </SelectTrigger>
                          <SelectContent>
                            {(institutionList || []).map((inst: any) => (
                              <SelectItem key={inst.id} value={String(inst.id)}>
                                {inst.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>

                      <td className="px-1 py-0.5">
                        <EditableCell
  value={sem.plannedSubjectCount?.toString() || ""}
  onBlur={(v) =>
    handleSemFieldBlur(sem.id, "plannedSubjectCount", v)
  }
  disabled={isReadOnly}
  type="number"
/>
                      </td>

                      <td className="px-1 py-0.5">
                        <div className="space-y-1">
  <EditableCell
    value={displayPlannedAmount ? displayPlannedAmount.toLocaleString() : ""}
    onBlur={(v) => {
      const nextValue = v.replace(/[^0-9]/g, "");
      const nextGross = toNumber(nextValue) + approvedRefundAmount;
      handleSemFieldBlur(sem.id, "plannedAmount", String(nextGross));
    }}
disabled={isReadOnly}
  />
  {approvedRefundAmount > 0 && (
    <div className="text-[11px] text-red-600">
      환불 -{approvedRefundAmount.toLocaleString()}원
    </div>
  )}
  {pendingRefundAmount > 0 && (
    <div className="text-[11px] text-amber-600">
      승인대기 {pendingRefundAmount.toLocaleString()}원
    </div>
  )}
</div>
                      </td>

                      <td className="px-1 py-0.5">
                        <EditableCell
                          value={sem.actualStartDate ? (typeof sem.actualStartDate === "string" ? sem.actualStartDate.slice(0, 10) : new Date(sem.actualStartDate).toISOString().slice(0, 10)) : ""}
                          onBlur={(v) => handleSemFieldBlur(sem.id, "actualStartDate", v)}
	disabled={isReadOnly}
                          type="date"
                          className="text-primary"
                        />
                      </td>

                      <td className="px-1 py-0.5">
                        <Select
                          value={sem.actualInstitutionId ? String(sem.actualInstitutionId) : ""}
		disabled={isReadOnly}
                          onValueChange={(v) =>
                            updateSemMut.mutate({
                              id: sem.id,
                              actualInstitutionId: Number(v),
                            } as any)
                          }
                        >
                          <SelectTrigger className="h-8 text-sm text-primary">
                            <SelectValue placeholder="교육원 선택" />
                          </SelectTrigger>
                          <SelectContent>
                            {(institutionList || []).map((inst: any) => (
                              <SelectItem key={inst.id} value={String(inst.id)}>
                                {inst.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>

                      <td className="px-1 py-0.5">
                        <EditableCell
  value={sem.actualSubjectCount?.toString() || ""}
  onBlur={(v) =>
    handleSemFieldBlur(sem.id, "actualSubjectCount", v)
  }
  disabled={isReadOnly}
  type="number"
  className="text-primary"
/>
                      </td>

                      <td className="px-1 py-0.5">
                        <div className="space-y-1">
  <EditableCell
    value={displayActualAmount ? displayActualAmount.toLocaleString() : ""}
    onBlur={(v) => {
      const nextValue = v.replace(/[^0-9]/g, "");
      const nextGross = toNumber(nextValue) + approvedRefundAmount;
      handleSemFieldBlur(sem.id, "actualAmount", String(nextGross));
    }}
disabled={isReadOnly}
    className="text-primary font-medium"
  />
  {approvedRefundAmount > 0 && (
    <div className="text-[11px] text-red-600">
      환불 -{approvedRefundAmount.toLocaleString()}원
    </div>
  )}
  {pendingRefundAmount > 0 && (
    <div className="text-[11px] text-amber-600">
      승인대기 {pendingRefundAmount.toLocaleString()}원
    </div>
  )}
</div>
                      </td>

                      <td className="px-1 py-0.5">
                        <EditableCell
                          value={sem.actualPaymentDate ? (typeof sem.actualPaymentDate === "string" ? sem.actualPaymentDate.slice(0, 10) : new Date(sem.actualPaymentDate).toISOString().slice(0, 10)) : ""}
                          onBlur={(v) => handleSemFieldBlur(sem.id, "actualPaymentDate", v)}
		disabled={isReadOnly}
                          type="date"
                          className="text-primary"
                        />
                      </td>

                      <td className="px-3 py-1.5 text-center">
 <div
  title={
    sem.approvalStatus === "승인" && user?.role !== "host"
      ? "승인 완료된 학기의 입력완료 체크는 호스트만 해제할 수 있습니다."
      : "입력완료는 학기 정보 입력 여부만 표시합니다. 등록 확정 및 매출 반영은 승인관리 승인 후 처리됩니다."
  }
>
   <Checkbox
  checked={!!sem.isCompleted}
  disabled={
    isReadOnly ||
    (
      sem.approvalStatus === "승인" &&
      user?.role !== "host"
    )
  }
  onCheckedChange={(checked) => {
    const nextChecked = !!checked;

    // 승인된 학기의 입력완료 해제는 호스트만 가능
    if (
      sem.approvalStatus === "승인" &&
      sem.isCompleted &&
      !nextChecked &&
      user?.role !== "host"
    ) {
      toast.error(
        "승인 완료된 학기의 입력완료 체크는 호스트만 해제할 수 있습니다."
      );
      return;
    }

    const hasRequiredPlanSummary =
      !!String(plan?.desiredCourse || "").trim() &&
      !!String(plan?.finalEducation || "").trim() &&
      Number(plan?.totalTheorySubjects || 0) > 0 &&
      !!normalizePracticeSelection((plan as any)?.hasPractice);

    if (nextChecked && !hasRequiredPlanSummary) {
      toast.error(
        "입력완료 처리 전에 플랜 요약의 희망과정, 최종학력, 총 이론 과목 수, 실습 필요 여부를 먼저 작성해주세요."
      );

      scrollToSection(planSummarySectionRef.current);
      setEditingPlan(true);
      return;
    }

    if (nextChecked && toNumber(sem.actualAmount) <= 0) {
      toast.error(
        "입력완료 처리하려면 실제 금액을 먼저 입력해주세요."
      );
      return;
    }

    updateSemMut.mutate(
      {
        id: sem.id,
        isCompleted: nextChecked,
        approvalStatus: nextChecked ? "대기" : "요청전",
      } as any,
      {
        onSuccess: () => {
          toast.success(
            nextChecked
              ? "학기 입력완료로 표시되었습니다. 승인관리에서 이 학기만 승인/불승인 처리할 수 있습니다."
              : "학기 입력완료가 해제되었습니다."
          );
        },
      }
    );
  }}
/>
  </div>
</td>

                      <td className="px-2 py-1.5 text-right">
                        <div className="flex items-center justify-end gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title="우리 플랜으로 이동"
                            onClick={() => moveToPlanSemester(Number(sem.semesterOrder))}
                          >
                            <ArrowLeft className="h-3 w-3 text-violet-500 rotate-180" />
                          </Button>

                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title="예정표 가져오기"
		disabled={isReadOnly}
                            onClick={() => handleCopyPlannedToActual(sem)}
                          >
                            <Copy className="h-3 w-3 text-blue-500" />
                          </Button>

<Button
  variant="ghost"
  size="icon"
  className="h-7 w-7"
  title="등록 과정 설정"
disabled={isReadOnly}
  onClick={() => openCourseDialog(sem)}
>
  <Pencil className="h-3 w-3 text-violet-500" />
</Button>

                          {!sem.isLocked && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-destructive hover:text-destructive"
			disabled={isReadOnly}
                              onClick={() => {
                                if (confirm("삭제하시겠습니까?")) deleteSemMut.mutate({ id: sem.id });
                              }}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
);
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
</div>

      <div ref={planSummarySectionRef}>
  <Card
    className={`border-0 shadow-sm transition-all duration-500 ${
      highlightSection === "private-certificate" ||
      highlightSection === "practice-support"
        ? "ring-2 ring-violet-400 bg-violet-50/30"
        : ""
    }`}
  >
    <CardHeader className="flex flex-row items-center justify-between pb-3">
      <CardTitle className="text-base">플랜 요약</CardTitle>
          {!editingPlan ? (
            <Button
  variant="outline"
  size="sm"
  onClick={startEditPlan}
  disabled={isReadOnly}
  className="gap-1"
>
              {plan ? "수정" : "작성"}
            </Button>
          ) : (
            <div className="flex gap-2">
  <Button variant="outline" size="sm" onClick={() => setEditingPlan(false)}>
    취소
  </Button>

  <Button
    size="sm"
    onClick={savePlan}
    disabled={isReadOnly || upsertPlanMut.isPending}
    className="gap-1"
  >
    <Save className="h-3.5 w-3.5" /> 저장
  </Button>
</div>
          )}
        </CardHeader>

        <CardContent>
          {!editingPlan ? (
            plan ? (
              <div className="space-y-3">
  <div className="bg-muted/50 rounded-lg p-4 text-sm">
    <p>
  <span className="font-medium">희망과정:</span> {plan.desiredCourse || "-"} ·{" "}
  <span className="font-medium">최종학력:</span> {plan.finalEducation || "-"} ·{" "}
 <span className="font-medium">총 과목수:</span>{" "}
{plannedTotalSubjectCount != null ? `${plannedTotalSubjectCount}과목` : "-"} ·{" "}
  {ENABLE_PLAN_REQUIREMENT && (
  <>
    <span className="font-medium">전공필수:</span> {(plan as any)?.requiredMajorCount ?? 0} ·{" "}
    <span className="font-medium">전공선택:</span> {(plan as any)?.electiveMajorCount ?? 0} ·{" "}
    <span className="font-medium">교양:</span> {(plan as any)?.liberalCount ?? 0} ·{" "}
    <span className="font-medium">일반:</span> {(plan as any)?.generalCount ?? 0} ·{" "}
  </>
)}
  <span className="font-medium">실습:</span> {plan.hasPractice ? "있음" : "없음"} ·{" "}
  <span className="font-medium">특이사항:</span> {plan.specialNotes || "없음"}
</p>
  </div>


{ENABLE_PLAN_REQUIREMENT && (
<div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
  <div
  className={`rounded-lg border px-3 py-2 ${getCountStatusClass(
    planRequirementCounts.requiredMajor,
    Number((plan as any)?.requiredMajorCount ?? 0)
  )}`}
>
    <div className="text-muted-foreground">전공필수</div>
    <div className="font-semibold">
      {planRequirementCounts.requiredMajor} / {(plan as any)?.requiredMajorCount ?? 0}
    </div>
  </div>

  <div
  className={`rounded-lg border px-3 py-2 ${getCountStatusClass(
  planRequirementCounts.electiveMajor,
  Number((plan as any)?.electiveMajorCount ?? 0)
)}`}
>
    <div className="text-muted-foreground">전공선택</div>
    <div className="font-semibold">
      {planRequirementCounts.electiveMajor} / {(plan as any)?.electiveMajorCount ?? 0}
    </div>
  </div>

  <div
  className={`rounded-lg border px-3 py-2 ${getCountStatusClass(
  planRequirementCounts.liberal,
  Number((plan as any)?.liberalCount ?? 0)
)}`}
>
    <div className="text-muted-foreground">교양</div>
    <div className="font-semibold">
      {planRequirementCounts.liberal} / {(plan as any)?.liberalCount ?? 0}
    </div>
  </div>
<div
  className={`rounded-lg border px-3 py-2 ${getCountStatusClass(
  planRequirementCounts.general,
  Number((plan as any)?.generalCount ?? 0)
)}`}
>
    <div className="text-muted-foreground">일반</div>
    <div className="font-semibold">
      {planRequirementCounts.general} / {(plan as any)?.generalCount ?? 0}
    </div>
  </div>

  <div
  className={`rounded-lg border px-3 py-2 ${getCountStatusClass(
  planRequirementCounts.total,
  Number((plan as any)?.totalTheorySubjects ?? 0)
)}`}
>
    <div className="text-muted-foreground">총 이론 과목</div>
    <div className="font-semibold">
      {planRequirementCounts.total} / {(plan as any)?.totalTheorySubjects ?? 0}
    </div>
  </div>
</div>
)}

{canRequestPrivateCertificate && requestedPrivateCertList.length > 0 && (
  <div
  ref={privateCertificateSectionRef}
  className={`rounded-lg p-4 text-sm border transition-all duration-500 ${
    highlightSection === "private-certificate"
      ? "bg-violet-100 border-violet-400 ring-2 ring-violet-300"
      : "bg-violet-50 border-violet-100"
  }`}
>
    <p className="font-medium text-violet-700 mb-2">민간자격증 요청확인</p>

    <div className="flex flex-wrap gap-2">
      {requestedPrivateCertList.map((item: any) => (
        <div
          key={item.id}
          className="inline-flex items-center gap-2 px-2 py-1 rounded-md bg-white border border-violet-200 text-xs"
        >
          <span className="text-violet-700">{item.certificateName}</span>

          <Badge className="bg-violet-100 text-violet-700 border border-violet-200">
            {item.requestStatus}
          </Badge>

          {isAdmin && (
            <button
              type="button"
              className="text-muted-foreground hover:text-destructive"
              onClick={() => {
                if (confirm("민간자격증 요청을 삭제하시겠습니까?")) {
                  deletePrivateCertificateRequestMut.mutate({ id: item.id });
                }
              }}
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      ))}
    </div>

    <p className="text-xs text-violet-700/80 mt-2">
      요청된 민간자격증 내역입니다.
    </p>
  </div>
)} 

{plan.hasPractice && !canRequestPractice && (
  <div className="rounded-lg bg-blue-50 p-4 text-sm">
    <p className="mb-2 font-medium text-blue-700">실습 정보</p>
    <p>실습 예정일 · {plan.practiceDate || "-"}</p>
    <p>학기 구분 · {plan.practiceSemesterLabel || "-"}</p>
    <p>주소 · {plan.practiceAddress || "-"}</p>
    <p>
      실습 시간 ·{" "}
      {plan.practiceHours != null ? `${plan.practiceHours}시간` : "-"}
    </p>
  </div>
)}

{plan.hasPractice && canRequestPractice && (
  <div
    ref={practiceSupportSectionRef}
    className={`rounded-lg p-4 text-sm transition-all duration-500 ${
      highlightSection === "practice-support"
        ? "bg-blue-100 ring-2 ring-blue-300"
        : "bg-blue-50"
    }`}
  >
    <div className="flex items-center justify-between gap-2 mb-3">
      <div>
        <p className="font-medium text-blue-700">실습 정보</p>
        <p className="text-xs text-blue-700/70 mt-1">
          과정별 실습 요청 내역입니다. 같은 과정은 재요청 시 덮어쓰기, 다른 과정은 신규 요청으로 관리됩니다.
        </p>
      </div>

      <Badge variant="outline" className="bg-white">
        {(practiceSupportList || []).length || 0}건
      </Badge>
    </div>

    {(practiceSupportList || []).length > 0 ? (
      <div className="grid gap-2">
        {(practiceSupportList || []).map((row: any) => (
          <div
            key={row.id}
            className="rounded-lg border border-blue-100 bg-white px-3 py-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-slate-900">
                {row.course || "실습 과정 미지정"}
              </div>

              <Badge
                className={
                  row.coordinationStatus === "섭외완료"
                    ? "bg-emerald-100 text-emerald-700"
                    : row.coordinationStatus === "섭외중"
                    ? "bg-amber-100 text-amber-700"
                    : "bg-slate-100 text-slate-700"
                }
              >
                {row.coordinationStatus || "미섭외"}
              </Badge>
            </div>

            <div className="mt-2 grid gap-1 text-xs text-slate-600 md:grid-cols-2">
              <div>
                <span className="font-medium">실습 시간:</span>{" "}
                {row.practiceHours
                  ? `${row.practiceHours}시간`
                  : plan.practiceHours
                  ? `${plan.practiceHours}시간`
                  : "-"}
              </div>

              <div>
                <span className="font-medium">실습 예정일:</span>{" "}
                {row.practiceDate || plan.practiceDate || "-"}
              <div>
                <span className="font-medium">학기 구분:</span>{" "}
                {row.practiceSemesterLabel || "-"}
              </div>
              </div>

              <div className="md:col-span-2">
                <span className="font-medium">주소:</span>{" "}
                {row.inputAddress ||
                  row.detailAddress ||
                  (student as any)?.address ||
                  (student as any)?.detailAddress ||
                  "-"}
              </div>

              <div>
                <span className="font-medium">담당자:</span>{" "}
                {row.managerName ||
                  row.assigneeName ||
                  userMap.get(student.assigneeId) ||
                  "-"}
              </div>
            </div>
          </div>
        ))}
      </div>
    ) : (
      <div className="rounded-lg border border-dashed border-blue-200 bg-white px-3 py-3 text-xs text-slate-500">
        아직 실습배정지원센터로 요청된 실습이 없습니다. 플랜 수정에서 실습 필요를 선택하고 저장하면 요청됩니다.
      </div>
    )}
  </div>
)} 
</div>
            ) : (
              <p className="text-sm text-muted-foreground py-4 text-center">
                아직 플랜이 작성되지 않았습니다.
              </p>
            )
          ) : (
            <div className="grid gap-4">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <Label className="text-xs">희망과정</Label>
                  <Input
                    value={planForm.desiredCourse}
		disabled={isReadOnly}
                    onChange={(e) => setPlanForm({ ...planForm, desiredCourse: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">최종학력</Label>
                  <Input
                    value={planForm.finalEducation}
		disabled={isReadOnly}
                    onChange={(e) => setPlanForm({ ...planForm, finalEducation: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">총 이론 과목 수</Label>
                  <Input
                    type="number"
                    value={planForm.totalTheorySubjects}
		disabled={isReadOnly}
                    onChange={(e) => setPlanForm({ ...planForm, totalTheorySubjects: e.target.value })}
                  />
                </div>
{ENABLE_PLAN_REQUIREMENT && (
<div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4">
  <div className="space-y-2">
    <Label>전공필수</Label>
    <Input
      type="number"
      min={0}
      value={planForm.requiredMajorCount}
disabled={isReadOnly}
      onChange={(e) =>
        setPlanForm((prev) => ({
          ...prev,
          requiredMajorCount: e.target.value,
        }))
      }
      placeholder="0"
    />
  </div>

  <div className="space-y-2">
    <Label>전공선택</Label>
    <Input
      type="number"
      min={0}
      value={planForm.electiveMajorCount}
disabled={isReadOnly}
      onChange={(e) =>
        setPlanForm((prev) => ({
          ...prev,
          electiveMajorCount: e.target.value,
        }))
      }
      placeholder="0"
    />
  </div>

  <div className="space-y-2">
    <Label>교양</Label>
    <Input
      type="number"
      min={0}
      value={planForm.liberalCount}
disabled={isReadOnly}
      onChange={(e) =>
        setPlanForm((prev) => ({
          ...prev,
          liberalCount: e.target.value,
        }))
      }
      placeholder="0"
    />
  </div>

  <div className="space-y-2">
    <Label>일반</Label>
    <Input
      type="number"
      min={0}
      value={planForm.generalCount}
disabled={isReadOnly}
      onChange={(e) =>
        setPlanForm((prev) => ({
          ...prev,
          generalCount: e.target.value,
        }))
      }
      placeholder="0"
    />
  </div>
</div>
)}
              </div>

              <div className="space-y-2">
  <Label className="text-xs">실습 여부</Label>

  <div className="flex items-center gap-6">
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
  <button
    type="button"
    disabled={isReadOnly}
    onClick={() =>
      setPlanForm((prev) => ({
        ...prev,
        practiceRequiredSelection: "required",
        hasPractice: true,
        practiceStatus: prev.practiceStatus || "미섭외",
      }))
    }
    className={`rounded-xl border p-4 text-left transition ${
      planForm.practiceRequiredSelection === "required"
        ? "border-blue-400 bg-blue-50 ring-2 ring-blue-100"
        : "border-slate-200 bg-white hover:bg-slate-50"
    } ${isReadOnly ? "opacity-60 cursor-not-allowed" : ""}`}
  >
    <div className="flex items-center gap-2">
      <Check
        className={`h-4 w-4 ${
          planForm.practiceRequiredSelection === "required"
            ? "text-blue-600"
            : "text-slate-300"
        }`}
      />
      <span className="font-bold text-sm">실습 필요</span>
    </div>
        <p className="mt-2 text-xs text-muted-foreground">
      {canRequestPractice
        ? "실습배정지원센터로 요청을 보내고 섭외 상태를 관리합니다."
        : "플랜에 실습 시간과 예정일을 저장합니다."}
    </p>
  </button>

  <button
    type="button"
    disabled={isReadOnly}
    onClick={() =>
      setPlanForm((prev) => ({
        ...prev,
        practiceRequiredSelection: "not_required",
        hasPractice: false,
        practiceStatus: "미섭외",
        practiceHours: "",
        practiceDate: "",
        practiceAddress: "",
        practiceArranged: false,
      }))
    }
    className={`rounded-xl border p-4 text-left transition ${
      planForm.practiceRequiredSelection === "not_required"
        ? "border-emerald-400 bg-emerald-50 ring-2 ring-emerald-100"
        : "border-slate-200 bg-white hover:bg-slate-50"
    } ${isReadOnly ? "opacity-60 cursor-not-allowed" : ""}`}
  >
    <div className="flex items-center gap-2">
      <X
        className={`h-4 w-4 ${
          planForm.practiceRequiredSelection === "not_required"
            ? "text-emerald-600"
            : "text-slate-300"
        }`}
      />
      <span className="font-bold text-sm">실습 불필요</span>
    </div>
    <p className="mt-2 text-xs text-muted-foreground">
      실습 요청을 생성하지 않고 플랜 요약만 저장합니다.
    </p>
  </button>
</div>
  </div>

  {!planForm.practiceRequiredSelection && (
    <p className="text-xs text-amber-600">
      입력완료 체크 전 실습 필요 여부를 선택해야 합니다.
    </p>
  )}
</div>

{planForm.practiceRequiredSelection === "required" && (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-6 border-l-2 border-blue-200">
        {canRequestPractice && (
      <div className="md:col-span-2">
        <p className="text-xs text-muted-foreground">
          실습교육원/실습기관 선택은 실습배정지원센터에서 진행됩니다.
        </p>
      </div>
    )}

{canRequestPractice && (
<div className="space-y-2">
  <Label>실습 요청 과정</Label>
  <Select
    value={planForm.practiceCourse}
    onValueChange={(value) =>
      setPlanForm((prev) => ({
        ...prev,
        practiceCourse: value,
      }))
    }
    disabled={isReadOnly}
  >
    <SelectTrigger>
      <SelectValue placeholder="실습 요청 과정 선택" />
    </SelectTrigger>
    <SelectContent>
  <SelectItem value={ALL_PRACTICE_COURSES_VALUE}>
    희망과정 전체 요청
  </SelectItem>

  {courseOptions.map((course) => (
    <SelectItem key={course} value={course}>
      {course}
    </SelectItem>
  ))}
</SelectContent>
  </Select>

  <p className="text-xs text-muted-foreground">
        같은 과정으로 다시 요청하면 기존 실습 요청을 덮어쓰고, 다른 과정은 신규 요청으로 생성됩니다.
  </p>
</div>
)}

    <div className="space-y-1">
      <Label className="text-xs">실습 시간</Label>
      <Input
        type="number"
        value={planForm.practiceHours}
disabled={isReadOnly}
        onChange={(e) =>
          setPlanForm({ ...planForm, practiceHours: e.target.value })
        }
        placeholder="시간"
      />
    </div>

    <div className="space-y-1 md:col-span-2">
      <Label className="text-xs">주소</Label>
      <Input
        value={planForm.practiceAddress}
disabled={isReadOnly}
        onChange={(e) =>
          setPlanForm({ ...planForm, practiceAddress: e.target.value })
        }
        placeholder="실습 진행 지역 입력 (상세주소 X) ..."
      />
    </div>

<div className="space-y-1">
  <Label className="text-xs">학기구분</Label>

  <Select
    value={planForm.practiceSemesterLabel}
    onValueChange={(value) =>
      setPlanForm((prev) => ({
        ...prev,
        practiceSemesterLabel: value,
      }))
    }
    disabled={isReadOnly}
  >
    <SelectTrigger>
      <SelectValue placeholder="학기구분 선택" />
    </SelectTrigger>

    <SelectContent>
      {semesterLabelOptions.map((label) => (
        <SelectItem key={label} value={label}>
          {label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
</div>

<div className="space-y-1">
      <Label className="text-xs">실습 예정일</Label>
      <Input
        value={planForm.practiceDate}
disabled={isReadOnly}
        onChange={(e) =>
          setPlanForm({ ...planForm, practiceDate: e.target.value })
        }
        placeholder="예: 2026-06"
      />
    </div>

    <div className="space-y-1">
      <Label className="text-xs">섭외 상태</Label>
      <select
  disabled={isReadOnly}
        className="w-full h-9 px-3 text-sm border rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-primary"
        value={planForm.practiceStatus}
        onChange={(e) =>
          setPlanForm({
            ...planForm,
            practiceStatus: e.target.value,
            practiceArranged: e.target.value === "섭외완료",
          })
        }
      >
        <option value="미섭외">미섭외</option>
        <option value="섭외중">섭외중</option>
        <option value="섭외완료">섭외완료</option>
      </select>
    </div>
  </div>
)}

              <div className="space-y-1">
                <Label className="text-xs">특이사항</Label>
                <Textarea
                  value={planForm.specialNotes}
disabled={isReadOnly}
                  onChange={(e) => setPlanForm({ ...planForm, specialNotes: e.target.value })}
                  rows={2}
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>
</div>

      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">학생 플랜</CardTitle>
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="space-y-4">
            <div>
  <h3 className="font-semibold text-sm">
    우리 플랜 (학점은행제 / 과목당 3학점 고정)
  </h3>

  <p className="text-xs text-muted-foreground mt-1">
    학기별 예정표에서 학기를 추가하면 과목 수 기준으로 자동 생성됩니다.
  </p>

  <p className="text-xs text-muted-foreground mt-1">
    과목명 입력칸에서 Enter / Tab 누르면 다음 과목명으로 이동합니다.
  </p>

  <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
    <div className="font-semibold text-slate-700">※ 학점은행제 과목 수 기준</div>
    <div className="mt-1 space-y-0.5">
      <p>- 학기당 최대 8과목</p>
      <p>- 연간 최대 14과목</p>
      <p>- 연도 변경 시 과목 수 제한은 초기화됩니다.</p>
    </div>
    <div className="mt-2 text-[11px] text-slate-500">
      예: 2025년 1학기 8과목 + 2025년 2학기 6과목 가능 / 8과목 + 8과목은 초과
    </div>
  </div>

  {planAnnualSubjectWarnings.length > 0 && (
    <div className="mt-2 space-y-1">
      {planAnnualSubjectWarnings.map((warning) => (
        <div
          key={warning.year}
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          <div className="font-semibold">
            ⚠ {warning.year}년도 우리플랜 과목 수가 {warning.total}과목입니다.
          </div>
          <div className="mt-1">
            학점은행제 기준상 연간 최대 14과목을 초과했습니다.
          </div>
          <div className="mt-1 text-[11px]">
            {Object.entries(warning.terms)
              .map(([term, count]) => `${term} ${count}과목`)
              .join(" / ")}
          </div>
        </div>
      ))}
    </div>
  )}
</div>

            {groupedPlanSemesters.length === 0 ? (
              <div className="border rounded-lg p-6 text-sm text-muted-foreground text-center">
                등록된 학기 플랜이 없습니다.
              </div>
            ) : (
              groupedPlanSemesters.map((group) => {
                const semMeta = semesterMetaMap.get(group.semesterNo);

                return (
                  <div
                    key={group.semesterNo}
                    ref={(el) => {
                      planSectionRefs.current[group.semesterNo] = el;
                    }}
                    className="border rounded-lg overflow-hidden"
                  >
                    <div className="flex items-center justify-between px-4 py-3 bg-muted/40 border-b">
                      <div className="font-medium">{getSemesterTitle(semMeta, group.semesterNo)}</div>

                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleAddPlanSubject(group.semesterNo)}
                          disabled={isReadOnly || group.rows.length >= 8}
                        >
                          과목 추가
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openTemplateDialog(group.semesterNo)}
disabled={isReadOnly}
>
  일괄 등록
</Button>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b bg-white">
                            <th className="px-3 py-2 text-left font-medium text-muted-foreground">과목명</th>
                            <th className="px-3 py-2 text-left font-medium text-muted-foreground w-[110px]">구분</th>
                            <th className="px-3 py-2 text-left font-medium text-muted-foreground w-[130px]">타입</th>
                            <th className="px-3 py-2 text-center font-medium text-muted-foreground w-[70px]">학점</th>
                            <th className="px-3 py-2 text-right font-medium text-muted-foreground w-[70px]">관리</th>
                          </tr>
                        </thead>
                        <tbody>
                          {group.rows.map((row: any, rowIndex: number) => (
                            <tr
  key={row.id}
  className="border-b last:border-0"
>
                              <td className="px-2 py-1">
  <Input
    key={`plan-name-${row.id}-${row.subjectName || ""}`}
    ref={(el) => {
      planFieldRefs.current[`plan-name-${group.semesterNo}-${rowIndex}`] = el;
    }}
    defaultValue={row.subjectName || ""}
    disabled={isReadOnly}
    className={`h-8 ${row.planRequirementType === "전공필수" ? "text-red-600 font-medium" : ""}`}
    onBlur={(e) => handlePlanSemesterBlur(row.id, "subjectName", e.target.value)}
    onKeyDown={(e) => handlePlanNameKeyDown(e, group.semesterNo, rowIndex, group.rows)}
  />

  {/실습|무료/.test(String(row.subjectName || "")) && (
  <label className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
    <input
      type="checkbox"
      disabled={isReadOnly || updatePlanSemesterMut.isPending}
      checked={row.settlementIncluded !== false}
      onChange={(e) =>
        handlePlanSettlementIncludedChange(row, e.target.checked)
      }
    />
    <span
      className={
        row.settlementIncluded === false
          ? "text-red-600 font-medium"
          : "text-muted-foreground"
      }
    >
      {row.settlementIncluded === false ? "정산 제외" : "정산 포함"}
    </span>
  </label>
)}
{/재수강/.test(
  String(row.subjectName || "")
) && (
  <label className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
    <input
      type="checkbox"
      disabled={
        isReadOnly ||
        updatePlanSemesterMut.isPending
      }
      checked={
        row.retakeRequired ===
        true
      }
      onChange={(e) =>
        handlePlanRetakeRequiredChange(
          row,
          e.target.checked
        )
      }
    />

    <span
      className={
        row.retakeRequired ===
        true
          ? "text-orange-600 font-medium"
          : "text-muted-foreground"
      }
    >
      {row.retakeRequired ===
      true
        ? "재수강 적용"
        : "재수강"}
    </span>
  </label>
)}
</td>

                              <td className="px-2 py-1">
                                <select
			disabled={isReadOnly || savingPlanRowIds.has(Number(row.id))}
                                  ref={(el) => {
                                    planFieldRefs.current[`plan-category-${group.semesterNo}-${rowIndex}`] = el;
                                  }}
                                  className="w-full h-8 px-2 text-sm border rounded bg-white"
                                  value={row.planCategory || "전공"}
                                  
onChange={(e) => {
  handlePlanCategoryChange(row, e.target.value);
}}

                                  
                                  onKeyDown={(e) =>
                                    cycleSelectValue(
                                      e,
                                      ["전공", "교양", "일반"],
                                      row.planCategory || "전공",
                                      (next) => {
                                        handlePlanCategoryChange(row, next);
                                      }
                                    )
                                  }


                                >
                                  <option value="전공">전공</option>
                                  <option value="교양">교양</option>
                                  <option value="일반">일반</option>
                                </select>
                              </td>

                              <td className="px-2 py-1">
                                {row.planCategory === "전공" ? (
                                  <select
			disabled={isReadOnly || savingPlanRowIds.has(Number(row.id))}
                                    ref={(el) => {
                                      planFieldRefs.current[`plan-type-${group.semesterNo}-${rowIndex}`] = el;
                                    }}
                                    className={`w-full h-8 px-2 text-sm rounded ${requirementBadgeClass(row.planRequirementType)}`}
                                    value={row.planRequirementType || "전공선택"}
                                    
onChange={(e) => {
  handlePlanRequirementTypeChange(
    row,
    e.target.value as "전공필수" | "전공선택"
  );
}}

                                    
onKeyDown={(e) =>
  cycleSelectValue(
    e,
    ["전공필수", "전공선택"],
    row.planRequirementType || "전공선택",
    (next) => {
      handlePlanRequirementTypeChange(
        row,
        next as "전공필수" | "전공선택"
      );
    }
  )
}

                                  >
                                    <option value="전공필수">전공필수</option>
                                    <option value="전공선택">전공선택</option>
                                  </select>
                                ) : (
                                  <div
                                    className={`w-full h-8 px-2 text-sm rounded border flex items-center ${requirementBadgeClass(row.planCategory)}`}
                                  >
                                    {row.planCategory}
                                  </div>
                                )}
                              </td>

                              <td className="px-3 py-2 text-center font-medium text-black">3</td>

                              <td className="px-2 py-1 text-right">
                                <Button
                                  variant="ghost"
                                  size="icon"
			disabled={isReadOnly}
                                  className="h-7 w-7 text-destructive hover:text-destructive"
                                  onClick={() => {
                                    if (confirm("과목을 삭제하시겠습니까?")) {
                                      deletePlanSemesterMut.mutate(
                                        { id: row.id },
                                        {
                                          onSuccess: async () => {
  const sem = (semesters || []).find(
    (s: any) => Number(s.semesterOrder) === Number(group.semesterNo)
  );

  const nextCount = Math.max(0, group.rows.length - 1);

  if (sem?.id) {
    await updateSemMut.mutateAsync({
      id: Number(sem.id),
      plannedSubjectCount: nextCount,
    } as any);
  }

  await utils.semester.list.invalidate({ studentId });
  await utils.planSemester.list.invalidate({ studentId });
  toast.success("우리 플랜 과목 삭제 완료");
},
                                        }
                                      );
                                    }
                                  }}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {plan && (
            <section className="mb-4 space-y-2 rounded-lg border bg-muted/30 p-4 text-sm">
              <h3 className="font-semibold">설계 결과</h3>

              {isSocialWorkerPlan ? (
                <>
                  <p>
                    설계 안전검사 ·{" "}
                    {administrativeSummaryLoading
                      ? "확인 중"
                      : !administrativeRiskSummary
                        ? "확인 필요"
                        : administrativeRiskSummary.riskLevel === "danger"
                          ? "위험"
                          : administrativeRiskSummary.riskLevel === "warning"
                            ? "주의"
                            : "현재 확인된 이상 없음"}
                  </p>
                  <p>
                    자격증 신청 예상월 ·{" "}
                    {administrativeTimeline?.qualification?.earliestEstimatedDate
                      ?.slice(0, 7) || "계산에 필요한 일정 확인"}
                  </p>
                  {administrativeTimeline?.degree?.applicationWindow?.label && (
                    <p>
                      학위 신청 예상 기간 ·{" "}
                      {administrativeTimeline.degree.applicationWindow.label}
                    </p>
                  )}
                </>
              ) : (
                <p>
                  학위 신청 예상 기간 ·{" "}
                  {qualificationOverrideLoading || savedManualSchedule.isFetching
                    ? "확인 중"
                    : savedDegreeApplication === "not_required"
                      ? "학위 신청 없음"
                      : savedManualSchedule.data?.degreeApplicationWindow?.label ||
                        "학위 신청 여부 또는 예정 학기표 확인"}
                </p>
              )}
            </section>
          )}

          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h3 className="font-semibold text-sm">전적대 / 이전 이수과목</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  최대 100과목까지 등록 가능하며 학점은 직접 입력합니다.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap justify-end">
                <Input
                  className="h-8 w-20"
                  value={transferAddCount}
                  onChange={(e) => setTransferAddCount(e.target.value.replace(/[^0-9]/g, ""))}
                />
                <Button
  size="sm"
  variant="outline"
  onClick={handleAddTransferSubjects}
  disabled={isReadOnly}
>
  일괄 추가
</Button>
                <>
  <input
    id="transfer-common-file"
    type="file"
    className="hidden"
    accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.hwp"
    onChange={async (e) => {
  const input = e.currentTarget;
  const file = input.files?.[0];
  if (!file) return;

  try {
    setUploadingTransferCommon(true);
    const uploaded = await uploadFile(file);

    createTransferAttachmentMut.mutate({
      studentId,
      fileName: uploaded.fileName,
      fileUrl: uploaded.fileUrl,
    });
  } catch (err: any) {
    toast.error(err.message || "공통 첨부 업로드에 실패했습니다.");
  } finally {
    setUploadingTransferCommon(false);
    input.value = "";
  }
}}
  />

  <Button
    size="sm"
    variant="outline"
    onClick={() => {
      const el = document.getElementById("transfer-common-file") as HTMLInputElement | null;
      el?.click();
    }}
    disabled={isReadOnly || uploadingTransferCommon}
  >
    {uploadingTransferCommon ? "업로드중..." : "첨부 추가"}
  </Button>
</>
              </div>
            </div>

            {!!transferAttachmentList?.length && (
              <div className="flex flex-wrap gap-2">
                {transferAttachmentList.map((file: any) => (
                  <div
                    key={file.id}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border bg-white text-sm"
                  >
                    <a
                      href={file.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-600 underline"
                    >
                      {file.fileName}
                    </a>

                    <Button
                      variant="ghost"
                      size="icon"
		disabled={isReadOnly}
                      className="h-6 w-6 text-destructive"
                      onClick={() => {
                        if (confirm("첨부파일을 삭제하시겠습니까?")) {
                          deleteTransferAttachmentMut.mutate({ id: file.id });
                        }
                      }}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <div className="border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40">
                      <th className="px-3 py-2 text-left font-medium text-muted-foreground">학교명</th>
                      <th className="px-3 py-2 text-left font-medium text-muted-foreground">과목명</th>
                      <th className="px-3 py-2 text-left font-medium text-muted-foreground w-[110px]">구분</th>
                      <th className="px-3 py-2 text-left font-medium text-muted-foreground w-[130px]">타입</th>
                      <th className="px-3 py-2 text-center font-medium text-muted-foreground w-[80px]">학점</th>
                      <th className="px-3 py-2 text-center font-medium text-muted-foreground w-[130px]">첨부파일</th>
                      <th className="px-3 py-2 text-right font-medium text-muted-foreground w-[150px]">관리</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!transferSubjectList || transferSubjectList.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                          등록된 전적대 과목이 없습니다.
                        </td>
                      </tr>
                    ) : (
                      transferSubjectList.map((row: any, rowIndex: number) => (
                        <tr key={row.id} className="border-b last:border-0">
                          <td className="px-2 py-1">
                            <Input
                              ref={(el) => {
                                transferFieldRefs.current[`transfer-school-${rowIndex}`] = el;
                              }}
                              defaultValue={row.schoolName || ""}
                              className="h-8"
                              onBlur={(e) => handleTransferBlur(row.id, "schoolName", e.target.value)}
                            />
                          </td>

                          <td className="px-2 py-1">
                            <Input
                              ref={(el) => {
                                transferFieldRefs.current[`transfer-subject-${rowIndex}`] = el;
                              }}
                              defaultValue={row.subjectName || ""}
                              className="h-8"
                              onBlur={(e) => handleTransferBlur(row.id, "subjectName", e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === "Tab") {
                                  e.preventDefault();
                                  focusTransferField(`transfer-subject-${rowIndex + 1}`);
                                }
                              }}
                            />
                          </td>

                          <td className="px-2 py-1">
                            <select
                              className="w-full h-8 px-2 text-sm border rounded bg-white"
                              value={row.transferCategory || "전공"}
                              onChange={(e) => {
                                const next = e.target.value;
                                handleTransferBlur(row.id, "category", next);

                                if (next === "교양") {
                                  handleTransferBlur(row.id, "requirementType", "교양");
                                } else if (next === "일반") {
                                  handleTransferBlur(row.id, "requirementType", "일반");
                                } else {
                                  handleTransferBlur(
                                    row.id,
                                    "requirementType",
                                    row.transferRequirementType === "전공필수" ? "전공필수" : "전공선택"
                                  );
                                }
                              }}
                              onKeyDown={(e) =>
                                cycleSelectValue(
                                  e,
                                  ["전공", "교양", "일반"],
                                  row.transferCategory || "전공",
                                  (next) => {
                                    handleTransferBlur(row.id, "category", next);

                                    if (next === "교양") {
                                      handleTransferBlur(row.id, "requirementType", "교양");
                                    } else if (next === "일반") {
                                      handleTransferBlur(row.id, "requirementType", "일반");
                                    } else {
                                      handleTransferBlur(
                                        row.id,
                                        "requirementType",
                                        row.transferRequirementType === "전공필수" ? "전공필수" : "전공선택"
                                      );
                                    }
                                  }
                                )
                              }
                            >
                              <option value="전공">전공</option>
                              <option value="교양">교양</option>
                              <option value="일반">일반</option>
                            </select>
                          </td>

                          <td className="px-2 py-1">
                            <select
                              className={`w-full h-8 px-2 text-sm rounded ${requirementBadgeClass(row.transferRequirementType)}`}
                              value={row.transferRequirementType || "전공선택"}
                              onChange={(e) => handleTransferBlur(row.id, "requirementType", e.target.value)}
                              onKeyDown={(e) => {
                                const list =
                                  row.transferCategory === "전공"
                                    ? ["전공필수", "전공선택"]
                                    : row.transferCategory === "교양"
                                    ? ["교양"]
                                    : ["일반"];

                                cycleSelectValue(
                                  e,
                                  list,
                                  row.transferRequirementType || list[0],
                                  (next) => handleTransferBlur(row.id, "requirementType", next)
                                );
                              }}
                            >
                              {row.transferCategory === "전공" && (
                                <>
                                  <option value="전공필수">전공필수</option>
                                  <option value="전공선택">전공선택</option>
                                </>
                              )}
                              {row.transferCategory === "교양" && <option value="교양">교양</option>}
                              {row.transferCategory === "일반" && <option value="일반">일반</option>}
                            </select>
                          </td>

                          <td className="px-2 py-1">
                            <Input
                              defaultValue={row.credits?.toString() || ""}
                              className="h-8 text-center"
                              onBlur={(e) => handleTransferBlur(row.id, "credits", e.target.value)}
                            />
                          </td>

                          <td className="px-2 py-1 text-center">
  {row.attachmentUrl ? (
    <a
      href={row.attachmentUrl}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-sm text-blue-600 underline"
      onClick={(e) => e.stopPropagation()}
    >
      <Paperclip className="h-3.5 w-3.5" />
      {row.attachmentName || "파일보기"}
    </a>
  ) : (
    <>
      <input
        id={`transfer-row-file-${row.id}`}
        type="file"
        className="hidden"
        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.hwp"
        onChange={async (e) => {
  e.stopPropagation();
  const input = e.currentTarget;
  const file = input.files?.[0];
  if (!file) return;

  try {
    await handleTransferAttachment(row, file);
  } finally {
    input.value = "";
  }
}}
      />

      <Button
        variant="outline"
        size="sm"
        disabled={isReadOnly || uploadingTransferRowId === row.id}
        onClick={(e) => {
          e.stopPropagation();
          const el = document.getElementById(
            `transfer-row-file-${row.id}`
          ) as HTMLInputElement | null;
          el?.click();
        }}
      >
        {uploadingTransferRowId === row.id ? "업로드중..." : "첨부"}
      </Button>
    </>
  )}
</td>

                          <td className="px-2 py-1 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <>
  <input
    id={`transfer-row-file-change-${row.id}`}
    type="file"
    className="hidden"
    accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.hwp"
    onChange={async (e) => {
  e.stopPropagation();
  const input = e.currentTarget;
  const file = input.files?.[0];
  if (!file) return;

  try {
    await handleTransferAttachment(row, file);
  } finally {
    input.value = "";
  }
}}
  />

  <Button
    variant="ghost"
    size="sm"
    disabled={isReadOnly || uploadingTransferRowId === row.id}
    onClick={(e) => {
      e.stopPropagation();
      const el = document.getElementById(
        `transfer-row-file-change-${row.id}`
      ) as HTMLInputElement | null;
      el?.click();
    }}
  >
    {uploadingTransferRowId === row.id ? "업로드중..." : row.attachmentUrl ? "변경" : "등록"}
  </Button>
</>

                              {row.attachmentUrl && (
                                <Button
                                  variant="ghost"
                                  size="sm"
			disabled={isReadOnly}
                                  className="text-muted-foreground"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    clearTransferAttachment(row);
                                  }}
                                >
                                  해제
                                </Button>
                              )}

                              <Button
                                variant="ghost"
                                size="icon"
		disabled={isReadOnly}
                                className="h-7 w-7 text-destructive hover:text-destructive"
                                onClick={() => {
                                  if (confirm("전적대 과목을 삭제하시겠습니까?")) {
                                    deleteTransferSubjectMut.mutate({ id: row.id });
                                  }
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <div className="rounded-lg border bg-blue-50 p-4">
              <div className="font-semibold text-sm text-blue-700 mb-2">우리 플랜</div>
              <div className="text-sm space-y-1">
                <div>전공: <span className="font-medium">{planTotals.major}학점</span></div>
                <div>교양: <span className="font-medium">{planTotals.liberal}학점</span></div>
                <div>일반: <span className="font-medium">{planTotals.general}학점</span></div>
                <div className="pt-1 border-t">총합: <span className="font-bold">{planTotals.total}학점</span></div>
              </div>
            </div>

            <div className="rounded-lg border bg-amber-50 p-4">
              <div className="font-semibold text-sm text-amber-700 mb-2">전적대</div>
              <div className="text-sm space-y-1">
                <div>전공: <span className="font-medium">{transferTotals.major}학점</span></div>
                <div>교양: <span className="font-medium">{transferTotals.liberal}학점</span></div>
                <div>일반: <span className="font-medium">{transferTotals.general}학점</span></div>
                <div className="pt-1 border-t">총합: <span className="font-bold">{transferTotals.total}학점</span></div>
              </div>
            </div>

            <div className="rounded-lg border bg-emerald-50 p-4">
              <div className="font-semibold text-sm text-emerald-700 mb-2">최종 합계</div>
              <div className="text-sm space-y-1">
                <div>전공: <span className="font-medium">{finalTotals.major}학점</span></div>
                <div>교양: <span className="font-medium">{finalTotals.liberal}학점</span></div>
                <div>일반: <span className="font-medium">{finalTotals.general}학점</span></div>
                <div className="pt-1 border-t">총합: <span className="font-bold">{finalTotals.total}학점</span></div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={templateDialogOpen} onOpenChange={setTemplateDialogOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {templateDialogSemesterNo ? `${templateDialogSemesterNo}학기 일괄 등록` : "일괄 등록"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid md:grid-cols-[180px_1fr] gap-4">
              <div className="space-y-2">
                <Label className="text-sm">과정 선택</Label>
<Select
  value={selectedCatalogId ? String(selectedCatalogId) : ""}
  onValueChange={(v) => {
    setSelectedCatalogId(Number(v));
    setSelectedTemplateIds([]);
    setTemplateTab("전공필수");
  }}
>
  <SelectTrigger className="h-9 text-sm">
    <SelectValue placeholder="과정 선택" />
  </SelectTrigger>
  <SelectContent>
    {(subjectCatalogList || []).map((item: any) => (
      <SelectItem key={item.id} value={String(item.id)}>
        {item.name}
      </SelectItem>
    ))}
  </SelectContent>
</Select>

                <div className="rounded-lg border bg-muted/30 p-3 text-xs space-y-1">
                  <div>현재 학기 기존 과목: <span className="font-medium">{currentSemesterPlanCount}</span>개</div>
<div>선택 가능 과목: <span className="font-medium">최대 8개</span></div>
<div>선택 과목: <span className="font-medium">{selectedTemplateIds.length}</span>개</div>
<div className="text-[11px] text-muted-foreground">
  등록 시 현재 학기 과목은 선택한 마스터 과목으로 덮어써집니다.
</div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {(["전공필수", "전공선택", "교양", "일반"] as TemplateTabType[]).map((tab) => (
                    <Button
                      key={tab}
                      type="button"
                      size="sm"
                      variant={templateTab === tab ? "default" : "outline"}
                      onClick={() => setTemplateTab(tab)}
                    >
                      {tab}
                    </Button>
                  ))}
                </div>

                <div className="border rounded-lg overflow-hidden">
                  <div className="max-h-[360px] overflow-y-auto">
                   {!subjectCatalogItemList || !subjectCatalogList?.length ? (
  <div className="p-6 text-sm text-center text-muted-foreground">
    등록된 과정/과목 마스터가 없습니다.
  </div>
) : filteredTemplateList.length === 0 ? (
                      <div className="p-6 text-sm text-center text-muted-foreground">
                        선택한 과정 / 구분의 과목이 없습니다.
                      </div>
                    ) : (
                      <div className="divide-y">
                       {filteredTemplateList.map((row: any) => {
  const checked = selectedTemplateIds.includes(Number(row.id));

  const existingSemesterNo = existingPlanSubjectMap.get(
    String(row.subjectName || "").trim().replace(/\s+/g, " ")
  );

  const isDuplicatedInOtherSemester =
    existingSemesterNo !== undefined &&
    Number(existingSemesterNo) !== Number(templateDialogSemesterNo);

  const disabled =
    (!checked && selectedTemplateIds.length >= templateSelectableCount) ||
    isDuplicatedInOtherSemester;

                          return (
                           
<label
  key={row.id}
  className={`flex items-center gap-3 px-4 py-3 text-sm transition-colors ${
    checked
      ? "bg-green-50 dark:bg-green-950/30"
      : "hover:bg-muted/40"
  } ${
    disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
  }`}
>

  <Checkbox
    checked={checked}
    disabled={disabled}
    onCheckedChange={() => {
      if (isDuplicatedInOtherSemester) {
        toast.error(`이미 ${existingSemesterNo}학기에 등록된 과목입니다.`);
        return;
      }
      toggleTemplateSubject(Number(row.id));
    }}
  
  />

  <span className="flex-1 min-w-0">
    {row.subjectName}
  </span>

{checked && (

  <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-900/50 dark:text-green-300">
    ✓ 선택됨
  </span>
)}


  {isDuplicatedInOtherSemester && (
    <span className="text-xs text-red-500">
      이미 {existingSemesterNo}학기 등록
    </span>
  )}
</label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {!!selectedTemplateRows.length && (
                  <div className="rounded-lg border bg-blue-50 p-3">
                    <div className="text-sm font-medium text-blue-700 mb-2">
                      선택된 과목 ({selectedTemplateRows.length}/{templateSelectableCount})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {selectedTemplateRows.map((row: any) => (
                        <div
                          key={row.id}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border text-xs"
                        >
                          <span>{row.subjectName}</span>
                          <button
                            type="button"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => toggleTemplateSubject(Number(row.id))}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
  variant="outline"
  onClick={() => {
    setPrivateCertDialogOpen(false);
    setSelectedPrivateCertNames([]);
    setPrivateCertAddress("");
    setPrivateCertDetailAddress("");
  }}
>
  취소
</Button>
            <Button
  onClick={applySubjectCatalogItemsToSemester}
  disabled={
    createPlanSemesterMut.isPending ||
    deletePlanSemesterMut.isPending ||
    selectedTemplateIds.length === 0
  }
>
  등록
</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={semDialogOpen} onOpenChange={setSemDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>학기 추가</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label className="text-xs">학기 순서</Label>
                <Input
                  type="number"
                  value={semForm.semesterOrder}
                  onChange={(e) => setSemForm({ ...semForm, semesterOrder: e.target.value })}
                />
              </div>
<div className="space-y-2">
  <Label>학기 구분</Label>
  <Select
    value={semForm.semesterLabel}
    onValueChange={(value) =>
      setSemForm({ ...semForm, semesterLabel: value })
    }
  >
    <SelectTrigger>
      <SelectValue placeholder="학기 구분 선택" />
    </SelectTrigger>
    <SelectContent>
      {semesterLabelOptions.map((label) => (
        <SelectItem key={label} value={label}>
          {label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
</div>
              <div className="space-y-1">
                <Label className="text-xs">개강 예정월</Label>
                <Input
                  value={semForm.plannedMonth}
                  onChange={(e) => setSemForm({ ...semForm, plannedMonth: e.target.value })}
                  placeholder="예: 2026-09"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label className="text-xs">교육원</Label>
                <Select
                  value={semForm.plannedInstitutionId}
                  onValueChange={(v) => setSemForm({ ...semForm, plannedInstitutionId: v })}
                >
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder="교육원 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {(institutionList || []).map((inst: any) => (
                      <SelectItem key={inst.id} value={String(inst.id)}>
                        {inst.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">과목 수</Label>
<Input
  type="number"
  min={0}
  max={20}
  value={semForm.plannedSubjectCount}
  onChange={(e) => {
    const value = e.target.value;

    if (value === "") {
      setSemForm({
        ...semForm,
        plannedSubjectCount: "",
      });
      return;
    }

    const count = parseInt(value, 10);

    if (count > 20) {
      toast.error("과목 수는 최대 20개까지 입력할 수 있습니다.");
      return;
    }

    setSemForm({
      ...semForm,
      plannedSubjectCount: value,
    });
  }}
/>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">예정 금액</Label>
              <Input
                value={semForm.plannedAmount}
                onChange={(e) => setSemForm({ ...semForm, plannedAmount: e.target.value })}
                placeholder="예: 500000"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSemDialogOpen(false)}>취소</Button>
            <Button onClick={handleAddSemester} disabled={isReadOnly || createSemMut.isPending}>
  추가
</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

          {isAdmin && refundList && refundList.length > 0 && (
  <div ref={refundSectionRef}>
  <Card
    className={`border-0 shadow-sm transition-all duration-500 ${
      highlightSection === "refund"
        ? "ring-2 ring-red-400 bg-red-50/30"
        : ""
    }`}
  >
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-red-600">환불 요청 / 내역</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-red-50/50">
                    <th className="px-4 py-2 text-left font-medium text-muted-foreground">환불일</th>
<th className="px-4 py-2 text-sm text-left">대상 학기</th>
                    <th className="px-4 py-2 text-left font-medium text-muted-foreground">유형</th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">환불 금액</th>
                    <th className="px-4 py-2 text-left font-medium text-muted-foreground">사유</th>
                    <th className="px-4 py-2 text-center font-medium text-muted-foreground">첨부</th>
                    <th className="px-4 py-2 text-center font-medium text-muted-foreground">상태</th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground w-[100px]">관리</th>
                  </tr>
                </thead>
                <tbody>
                  {refundList.map((r: any) => (
                    <tr key={r.id} className="border-b last:border-0">
                      {editingRefundId === r.id ? (
                        <>
                          <td className="px-3 py-1.5">
                            <Input
                              type="date"
                              className="h-8 text-sm"
                              value={editRefundForm.refundDate}
                              onChange={(e) =>
                                setEditRefundForm({ ...editRefundForm, refundDate: e.target.value })
                              }
                            />
                          </td>
                          <td className="px-3 py-1.5">
                            <select
                              className="w-full h-8 px-2 text-sm border rounded bg-white"
                              value={editRefundForm.refundType}
                              onChange={(e) =>
                                setEditRefundForm({ ...editRefundForm, refundType: e.target.value })
                              }
                            >
                              <option value="부분환불">부분환불</option>
                              <option value="전액환불">전액환불</option>
                              <option value="환불후재등록">환불후재등록</option>
                              <option value="교육원이동">교육원이동</option>
                            </select>
                          </td>
                          <td className="px-3 py-1.5">
                            <Input
                              className="h-8 text-sm text-right"
                              value={editRefundForm.refundAmount}
                              onChange={(e) =>
                                setEditRefundForm({
                                  ...editRefundForm,
                                  refundAmount: e.target.value.replace(/[^0-9]/g, ""),
                                })
                              }
                            />
                          </td>
                          <td className="px-3 py-1.5">
                            <Input
                              className="h-8 text-sm"
                              value={editRefundForm.reason}
                              onChange={(e) =>
                                setEditRefundForm({ ...editRefundForm, reason: e.target.value })
                              }
                              placeholder="사유"
                            />
                          </td>
                          <td className="px-3 py-1.5">
  <div className="space-y-2">
    <input
      id={`refund-edit-file-${r.id}`}
      type="file"
      className="hidden"
      accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.hwp"
      onChange={async (e) => {
  const input = e.currentTarget;
  const file = input.files?.[0];
  if (!file) return;

  try {
    setUploadingRefundEditId(r.id);
    const uploaded = await uploadFile(file);

    setEditRefundForm((prev) => ({
      ...prev,
      attachmentName: uploaded.fileName,
      attachmentUrl: uploaded.fileUrl,
    }));

    toast.success("첨부파일 업로드 완료");
  } catch (err: any) {
    toast.error(err.message || "첨부 업로드 실패");
  } finally {
    setUploadingRefundEditId(null);
    input.value = "";
  }
}}
    />

    <Button
      type="button"
      variant="outline"
      size="sm"
      className="w-full"
      disabled={uploadingRefundEditId === r.id}
      onClick={() => {
        const el = document.getElementById(
          `refund-edit-file-${r.id}`
        ) as HTMLInputElement | null;
        el?.click();
      }}
    >
      {uploadingRefundEditId === r.id ? "업로드중..." : "파일 첨부"}
    </Button>

    {editRefundForm.attachmentUrl ? (
      <a
        href={editRefundForm.attachmentUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 text-xs text-blue-600 underline break-all"
      >
        <Paperclip className="h-3.5 w-3.5" />
        {editRefundForm.attachmentName || "첨부파일"}
      </a>
    ) : (
      <span className="text-xs text-muted-foreground">첨부파일 없음</span>
    )}
  </div>
</td>
	

                          <td className="px-4 py-2 text-center">
                            <Badge
                              className={
                                r.approvalStatus === "승인"
                                  ? "bg-emerald-100 text-emerald-700 text-[10px]"
                                  : r.approvalStatus === "불승인"
                                  ? "bg-red-100 text-red-700 text-[10px]"
                                  : "bg-amber-100 text-amber-700 text-[10px]"
                              }
                            >
                              {r.approvalStatus || "대기"}
                            </Badge>
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-emerald-600"
                                onClick={() => {
                                  if (!editRefundForm.refundAmount) {
                                    toast.error("금액을 입력하세요");
                                    return;
                                  }
                                  updateRefundMut.mutate({
                                    id: r.id,
                                    refundAmount: editRefundForm.refundAmount,
semesterId: editRefundForm.semesterId ? Number(editRefundForm.semesterId) : null,
                                    refundDate: editRefundForm.refundDate,
                                    reason: editRefundForm.reason || undefined,
                                    refundType: editRefundForm.refundType || undefined,
                                    attachmentName: editRefundForm.attachmentName || undefined,
                                    attachmentUrl: editRefundForm.attachmentUrl || undefined,
                                  } as any);
                                }}
                                disabled={updateRefundMut.isPending}
                              >
                                <Check className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => setEditingRefundId(null)}
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-4 py-2 text-sm">
                            {r.refundDate
                              ? typeof r.refundDate === "string"
                                ? r.refundDate.slice(0, 10)
                                : new Date(r.refundDate).toISOString().slice(0, 10)
                              : "-"}
                          </td>
<td className="px-4 py-2 text-sm">
  {r.semesterId
    ? (() => {
        const sem = sortedSemesters.find(
          (x: any) => Number(x.id) === Number(r.semesterId)
        );
        return sem ? `${sem.semesterOrder}학기` : "-";
      })()
    : "-"}
</td>
                          <td className="px-4 py-2 text-sm">{r.refundType || "-"}</td>
                          <td className="px-4 py-2 text-right text-red-600 font-medium">
                            -{Number(r.refundAmount).toLocaleString()}원
                          </td>
                          <td className="px-4 py-2 text-sm text-muted-foreground">{r.reason || "-"}</td>
                          <td className="px-4 py-2 text-center">
                            {r.attachmentUrl ? (
                              <a
                                href={r.attachmentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-blue-600 underline"
                              >
                                <Paperclip className="h-3.5 w-3.5" />
                                {r.attachmentName || "첨부파일"}
                              </a>
                            ) : (
                              <span className="text-xs text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="px-4 py-2 text-center">
                            <Badge
                              className={
                                r.approvalStatus === "승인"
                                  ? "bg-emerald-100 text-emerald-700 text-[10px]"
                                  : r.approvalStatus === "불승인"
                                  ? "bg-red-100 text-red-700 text-[10px]"
                                  : "bg-amber-100 text-amber-700 text-[10px]"
                              }
                            >
                              {r.approvalStatus || "대기"}
                            </Badge>
                          </td>
                          <td className="px-2 py-2 text-right">
                            <div className="flex items-center justify-end gap-0.5">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                title="수정"
                                onClick={() => {
                                  setEditingRefundId(r.id);
                                  setEditRefundForm({
                                    refundAmount: r.refundAmount?.toString() || "",
semesterId: r.semesterId ? String(r.semesterId) : "",
                                    refundDate: r.refundDate
                                      ? typeof r.refundDate === "string"
                                        ? r.refundDate.slice(0, 10)
                                        : new Date(r.refundDate).toISOString().slice(0, 10)
                                      : "",
                                    reason: r.reason || "",
                                    refundType: r.refundType || "부분환불",
                                    attachmentName: r.attachmentName || "",
                                    attachmentUrl: r.attachmentUrl || "",
                                  });
                                }}
                              >
                                <Pencil className="h-3 w-3 text-blue-500" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive hover:text-destructive"
                                title="삭제"
                                onClick={() => {
                                  if (confirm("환불 요청을 삭제하시겠습니까?")) {
                                    deleteRefundMut.mutate({ id: r.id });
                                  }
                                }}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
</div>
      )}

           {!isAdmin && refundList && refundList.length > 0 && (
  <div ref={refundSectionRef}>
  <Card
    className={`border-0 shadow-sm transition-all duration-500 ${
      highlightSection === "refund"
        ? "ring-2 ring-red-400 bg-red-50/30"
        : ""
    }`}
  >
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-red-600">환불 요청 / 내역</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-red-50/50">
                    <th className="px-4 py-2 text-left font-medium text-muted-foreground">환불일</th>
                    <th className="px-4 py-2 text-left font-medium text-muted-foreground">유형</th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">환불 금액</th>
                    <th className="px-4 py-2 text-left font-medium text-muted-foreground">사유</th>
                    <th className="px-4 py-2 text-center font-medium text-muted-foreground">첨부</th>
                    <th className="px-4 py-2 text-center font-medium text-muted-foreground">상태</th>
                  </tr>
                </thead>
                <tbody>
                  {refundList.map((r: any) => (
                    <tr key={r.id} className="border-b last:border-0">
                      <td className="px-4 py-2 text-sm">
                        {r.refundDate
                          ? typeof r.refundDate === "string"
                            ? r.refundDate.slice(0, 10)
                            : new Date(r.refundDate).toISOString().slice(0, 10)
                          : "-"}
                      </td>
                      <td className="px-4 py-2 text-sm">{r.refundType || "-"}</td>
                      <td className="px-4 py-2 text-right text-red-600 font-medium">
                        -{Number(r.refundAmount).toLocaleString()}원
                      </td>
                      <td className="px-4 py-2 text-sm text-muted-foreground">{r.reason || "-"}</td>
                      <td className="px-4 py-2 text-center">
                        {r.attachmentUrl ? (
                          <a
                            href={r.attachmentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-blue-600 underline"
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                            {r.attachmentName || "첨부파일"}
                          </a>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-center">
                        <Badge
                          className={
                            r.approvalStatus === "승인"
                              ? "bg-emerald-100 text-emerald-700 text-[10px]"
                              : r.approvalStatus === "불승인"
                              ? "bg-red-100 text-red-700 text-[10px]"
                              : "bg-amber-100 text-amber-700 text-[10px]"
                          }
                        >
                          {r.approvalStatus || "대기"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
</div>
      )}
	     {/* 민간자격증 요청 Dialog */}
<Dialog
  open={canRequestPrivateCertificate && privateCertDialogOpen}
  onOpenChange={setPrivateCertDialogOpen}
>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>민간자격증 요청</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid md:grid-cols-[180px_1fr] gap-4">
              <div className="space-y-2">
                <Label className="text-sm">민간자격증</Label>

                <div className="rounded-lg border bg-muted/30 p-3 text-xs space-y-1">
                  <div>
                    선택 가능 자격증: <span className="font-medium">제한 없음</span>
                  </div>
                  <div>
                    선택 자격증: <span className="font-medium">{selectedPrivateCertNames.length}</span>개
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    원하는 민간자격증을 선택 후 요청 버튼을 누르면 플랜 요약에 요청 내역이 표시됩니다.
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="border rounded-lg overflow-hidden">
                  <div className="max-h-[360px] overflow-y-auto">
                    <div className="divide-y">
                      {!privateCertificateOptions.length ? (
  <div className="p-6 text-sm text-center text-muted-foreground">
    등록된 민간자격증 마스터가 없습니다.
  </div>
) : (
  privateCertificateOptions.map((item: any) => {
    const name = String(item.name || "");
    const checked = selectedPrivateCertNames.includes(name);

    return (
      <label
        key={item.id}
        className="flex items-center gap-3 px-4 py-3 text-sm cursor-pointer"
      >
        <Checkbox
          checked={checked}
          onCheckedChange={() => togglePrivateCert(name)}
        />
        <span className="flex-1">{name}</span>
      </label>
    );
  })
)}
                    </div>
                  </div>
                </div>

                {!!selectedPrivateCertNames.length && (
                  <div className="rounded-lg border bg-violet-50 p-3">
                    <div className="text-sm font-medium text-violet-700 mb-2">
                      선택된 민간자격증 ({selectedPrivateCertNames.length})
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {selectedPrivateCertNames.map((name) => (
                        <div
                          key={name}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border text-xs"
                        >
                          <span>{name}</span>
                          <button
                            type="button"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => togglePrivateCert(name)}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
<div className="rounded-lg border p-4 space-y-3">
  <div className="grid gap-2">
    <Label className="text-sm">주소</Label>
    <Input
      value={privateCertAddress}
      onChange={(e) => setPrivateCertAddress(e.target.value)}
      placeholder="예: 서울 도봉구 ..."
    />
  </div>

  <div className="grid gap-2">
    <Label className="text-sm">상세주소</Label>
    <Input
      value={privateCertDetailAddress}
      onChange={(e) => setPrivateCertDetailAddress(e.target.value)}
      placeholder="상세주소 입력"
    />
  </div>

  <div className="text-[11px] text-muted-foreground">
    입력한 주소가 이번 민간자격증 요청들에 함께 저장됩니다.
  </div>
</div>

              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setPrivateCertDialogOpen(false);
                setSelectedPrivateCertNames([]);
              }}
            >
              취소
            </Button>

            <Button
  onClick={submitPrivateCertRequest}
  disabled={
  isReadOnly ||
  createPrivateCertificateRequestMut.isPending ||
  selectedPrivateCertNames.length === 0
}
>
  요청
</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

       
  <Dialog
  open={refundDialogOpen}
  onOpenChange={(nextOpen) => {
    if (!nextOpen && (createRefundMut.isPending || uploadingRefund)) return;
    setRefundDialogOpen(nextOpen);
  }}
>
  <DialogContent className="max-w-md">
    <DialogHeader>
      <DialogTitle>환불 요청 등록</DialogTitle>
      <DialogDescription className="sr-only">
        환불 유형, 대상 학기, 금액, 사유, 첨부파일을 입력하고 환불 요청을 등록합니다.
      </DialogDescription>
    </DialogHeader>

          <div className="grid gap-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">환불 유형</Label>
              <select
                className="w-full h-9 px-3 text-sm border rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                value={refundForm.refundType}
                onChange={(e) =>
                  setRefundForm({ ...refundForm, refundType: e.target.value })
                }
              >
                <option value="부분환불">부분환불</option>
                <option value="전액환불">전액환불</option>
                <option value="환불후재등록">환불후재등록</option>
                <option value="교육원이동">교육원이동</option>
              </select>
            </div>

<div className="space-y-1">
  <Label className="text-xs">환불 대상 학기</Label>
  <Select
    value={refundForm.semesterId}
    onValueChange={(v) =>
      setRefundForm((prev) => ({
        ...prev,
        semesterId: v,
      }))
    }
  >
    <SelectTrigger>
      <SelectValue placeholder="학기 선택" />
    </SelectTrigger>
    <SelectContent>
      {sortedSemesters.map((sem: any) => (
        <SelectItem key={sem.id} value={String(sem.id)}>
          {sem.semesterOrder}학기
          {sem.actualStartDate
            ? ` (${formatDate(sem.actualStartDate)})`
            : sem.plannedMonth
            ? ` (${formatPlannedMonth(sem.plannedMonth)})`
            : ""}
          {sem.actualInstitution ||
          (sem.actualInstitutionId
            ? ` / ${getInstitutionName(sem.actualInstitutionId)}`
            : sem.plannedInstitutionId
            ? ` / ${getInstitutionName(sem.plannedInstitutionId)}`
            : "")
            ? ` / ${
                sem.actualInstitution ||
                getInstitutionName(sem.actualInstitutionId) ||
                getInstitutionName(sem.plannedInstitutionId)
              }`
            : ""}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
</div>

            <div className="space-y-1">
              <Label className="text-xs">환불 금액</Label>
              <Input
                value={refundForm.refundAmount}
                onChange={(e) =>
                  setRefundForm({
                    ...refundForm,
                    refundAmount: e.target.value.replace(/[^0-9]/g, ""),
                  })
                }
                placeholder="예: 300000"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">환불 일자</Label>
              <Input
                type="date"
                value={refundForm.refundDate}
                onChange={(e) =>
                  setRefundForm({ ...refundForm, refundDate: e.target.value })
                }
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">사유</Label>
              <Textarea
                value={refundForm.reason}
                onChange={(e) =>
                  setRefundForm({ ...refundForm, reason: e.target.value })
                }
                rows={2}
                placeholder="환불 사유"
              />
            </div>

            <div className="space-y-2">
  <Label className="text-xs">첨부파일</Label>

  <input
    id="refund-create-file"
    type="file"
    className="hidden"
    accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.hwp"
    onChange={async (e) => {
  const input = e.currentTarget;
  const file = input.files?.[0];
  if (!file) return;

  try {
    setUploadingRefund(true);
    const uploaded = await uploadFile(file);

    setRefundForm((prev) => ({
      ...prev,
      attachmentName: uploaded.fileName,
      attachmentUrl: uploaded.fileUrl,
    }));

    toast.success("첨부파일 업로드 완료");
  } catch (err: any) {
    toast.error(err.message || "첨부 업로드 실패");
  } finally {
    setUploadingRefund(false);
    input.value = "";
  }
}}
  />

  <div className="flex items-center gap-2 flex-wrap">
    <Button
      type="button"
      variant="outline"
      onClick={() => {
        const el = document.getElementById("refund-create-file") as HTMLInputElement | null;
        el?.click();
      }}
      disabled={uploadingRefund}
    >
      {uploadingRefund ? "업로드중..." : "파일 첨부"}
    </Button>

    {refundForm.attachmentUrl ? (
      <a
        href={refundForm.attachmentUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 text-sm text-blue-600 underline"
      >
        <Paperclip className="h-3.5 w-3.5" />
        {refundForm.attachmentName || "첨부파일"}
      </a>
    ) : (
      <span className="text-xs text-muted-foreground">첨부파일 없음</span>
    )}
  </div>
</div>

            <div className="rounded-lg border bg-amber-50 px-3 py-2 text-xs text-amber-700">
              등록 시 바로 차감되지 않고, 관리자 승인 후 환불 금액이 반영됩니다.
            </div>
          </div>

          <DialogFooter>
            <Button
  variant="outline"
  onClick={closeRefundDialog}
  disabled={createRefundMut.isPending || uploadingRefund}
>
  취소
</Button>
           <Button
  variant="destructive"
  onClick={async () => {
    if (!refundForm.refundAmount) {
      toast.error("환불 금액을 입력하세요.");
      return;
    }

    if (!refundForm.semesterId) {
      toast.error("환불 대상 학기를 선택해주세요.");
      return;
    }

    try {
  await createRefundMut.mutateAsync({
    studentId,
    semesterId: Number(refundForm.semesterId),
    refundAmount: refundForm.refundAmount,
    refundDate: refundForm.refundDate,
    reason: refundForm.reason || undefined,
    refundType: refundForm.refundType || undefined,
    attachmentName: refundForm.attachmentName || undefined,
    attachmentUrl: refundForm.attachmentUrl || undefined,
  } as any);

  
closeRefundDialog();
resetRefundForm();

await Promise.all([
  utils.refund.listByStudent.invalidate({ studentId }),
  utils.student.get.invalidate({ id: studentId }),
  utils.semester.list.invalidate({ studentId }),
]);

toast.success("환불 요청 등록 완료");

} catch (e) {
  // onError에서 toast 처리
}
  }}
  disabled={isReadOnly || createRefundMut.isPending || uploadingRefund}
>
  환불 요청 등록
</Button>
          </DialogFooter>
        </DialogContent>
        </Dialog>

<Dialog open={courseDialogOpen} onOpenChange={setCourseDialogOpen}>
  <DialogContent className="max-w-lg">
    <DialogHeader>
      <DialogTitle>
        {courseDialogSemester?.semesterOrder || "-"}학기 등록 과정 설정
      </DialogTitle>
    </DialogHeader>

    <div className="space-y-4">
      <div className="text-sm text-muted-foreground">
        학기별 등록 과정을 추가/삭제할 수 있고, 대표 과정을 변경할 수 있습니다.
      </div>

      <div className="space-y-2 max-h-[320px] overflow-auto">
        {courseOptions.map((course) => {
          const checked = selectedRegisteredCourses.includes(course);

          return (
            <label
              key={course}
              className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border bg-white"
            >
              <div className="flex items-center gap-2">
                <Checkbox
                  checked={checked}
		disabled={isReadOnly}
                  onCheckedChange={() => toggleRegisteredCourse(course)}
                />
                <span className="text-sm">{course}</span>
              </div>

              {checked && (
                <button
                  type="button"
		  disabled={isReadOnly}
                  className={`text-xs px-2 py-1 rounded border ${
                    primaryRegisteredCourse === course
                      ? "bg-violet-100 text-violet-700 border-violet-200"
                      : "bg-gray-50 text-gray-600 border-gray-200"
                  }`}
                  onClick={() => setPrimaryRegisteredCourse(course)}
                >
                  대표과정
                </button>
              )}
            </label>
          );
        })}
      </div>

      <div className="text-xs text-muted-foreground">
        대표과정은 상단 등록 과정 표시 기준으로 사용됩니다.
      </div>
    </div>

    <DialogFooter>
      <Button
        variant="outline"
        onClick={() => {
          setCourseDialogOpen(false);
          setCourseDialogSemester(null);
        }}
      >
        취소
      </Button>
      <Button onClick={saveRegisteredCourses} disabled={isReadOnly}>
  저장
</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
<Dialog
  open={qualificationOverrideDialogOpen}
  onOpenChange={(open) => {
    setQualificationOverrideDialogOpen(open);

    if (!open) {
      setQualificationOverrideEditing(false);
    }
  }}
>
  <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
    <DialogHeader>
      <DialogTitle>
        취득요건 설정
      </DialogTitle>

      <DialogDescription>
        등록자포탈에 적용할 자격증 및 학위 취득요건을 설정합니다.
        비워둔 값은 공통엔진 자동계산 기준을 사용합니다.
      </DialogDescription>
    </DialogHeader>

    <div className="space-y-6">

      {/* 자격증 취득요건 */}
      <div className="rounded-lg border p-4">
        <div className="mb-3">
          <div className="font-semibold">
            자격증 취득요건
          </div>

          <p className="text-xs text-muted-foreground mt-1">
            등록자포탈의 자격증 취득현황 계산 기준입니다.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <Label>
              필수과목
            </Label>

            <Input
              type="number"
              min={0}
              className="mt-1"
              placeholder="예: 10"
              value={
                qualificationOverrideForm
                  .requiredMajorRequiredSubjects
              }
              onChange={(e) =>
                setQualificationOverrideForm(
                  (prev) => ({
                    ...prev,
                    requiredMajorRequiredSubjects:
                      e.target.value,
                  })
                )
              }
            />
          </div>

          <div>
            <Label>
              선택과목
            </Label>

            <Input
              type="number"
              min={0}
              className="mt-1"
              placeholder="예: 7"
              value={
                qualificationOverrideForm
                  .requiredMajorElectiveSubjects
              }
              onChange={(e) =>
                setQualificationOverrideForm(
                  (prev) => ({
                    ...prev,
                    requiredMajorElectiveSubjects:
                      e.target.value,
                  })
                )
              }
            />
          </div>

          <div>
            <Label>
              총 자격과목
            </Label>

            <Input
              type="number"
              min={0}
              className="mt-1"
              placeholder="예: 17"
              value={
                qualificationOverrideForm
                  .requiredTotalSubjects
              }
              onChange={(e) =>
                setQualificationOverrideForm(
                  (prev) => ({
                    ...prev,
                    requiredTotalSubjects:
                      e.target.value,
                  })
                )
              }
            />
          </div>
        </div>
      </div>

<div className="rounded-lg border p-4">
  <div className="mb-3">
    <div className="font-semibold">
      추가 학위
    </div>

    <p className="mt-1 text-xs text-muted-foreground">
      고졸은 시스템에서 전문학사 과정을 자동 적용합니다.
      그 외 추가 학위가 필요한 경우 선택해주세요.
    </p>
  </div>

  <Select
  value={
    qualificationOverrideForm
      .degreeTrackType
  }
  disabled={
    degreeRequirementPreviewLoading
  }
  onValueChange={(value) => {
    degreeTrackUserChangedRef.current =
      true;

    setQualificationOverrideForm(
      (prev) => ({
        ...prev,

        degreeTrackType:
          value,
      })
    );
  }}
>
    <SelectTrigger>
      <SelectValue />
    </SelectTrigger>

    <SelectContent>
      <SelectItem value="auto">
        시스템 자동
      </SelectItem>

      <SelectItem value="none">
        추가 학위 없음
      </SelectItem>

      <SelectItem value="associate">
        전문학사
      </SelectItem>

      <SelectItem value="bachelor">
        학사
      </SelectItem>

      <SelectItem value="second_major_associate">
        타전공 전문학사
      </SelectItem>

      <SelectItem value="second_major_bachelor">
        타전공 학사
      </SelectItem>
    </SelectContent>
  </Select>
</div>


      {/* 학위 취득요건 */}
     {shouldShowDegreeCalculator && (
  <div className="rounded-lg border p-4">
        <div className="mb-3">
          <div className="font-semibold">
            학위 취득요건
          </div>

          <p className="text-xs text-muted-foreground mt-1">
            학위가 필요한 회원의 포탈 학점 진행률 계산 기준입니다.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <Label>
              총 필요학점
            </Label>

            <Input
              type="number"
              min={0}
              className="mt-1"
              placeholder="예: 80"
              value={
                qualificationOverrideForm
                  .requiredTotalCredits
              }
              onChange={(e) =>
                setQualificationOverrideForm(
                  (prev) => ({
                    ...prev,
                    requiredTotalCredits:
                      e.target.value,
                  })
                )
              }
            />
          </div>

          <div>
            <Label>
              전공 필요학점
            </Label>

            <Input
              type="number"
              min={0}
              className="mt-1"
              placeholder="예: 45"
              value={
                qualificationOverrideForm
                  .requiredMajorCredits
              }
              onChange={(e) =>
                setQualificationOverrideForm(
                  (prev) => ({
                    ...prev,
                    requiredMajorCredits:
                      e.target.value,
                  })
                )
              }
            />
          </div>

          <div>
            <Label>
              교양 필요학점
            </Label>

            <Input
              type="number"
              min={0}
              className="mt-1"
              placeholder="예: 15"
              value={
                qualificationOverrideForm
                  .requiredLiberalCredits
              }
              onChange={(e) =>
                setQualificationOverrideForm(
                  (prev) => ({
                    ...prev,
                    requiredLiberalCredits:
                      e.target.value,
                  })
                )
              }
            />
          </div>
        </div>

        <div className="mt-4">
          <Label>
            학위신청
          </Label>

          <Select
            value={
              qualificationOverrideForm
                .degreeApplicationOverride
            }
            onValueChange={(value) =>
              setQualificationOverrideForm(
                (prev) => ({
                  ...prev,
                  degreeApplicationOverride:
                    value,
                })
              )
            }
          >
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="auto">
                공통엔진 자동
              </SelectItem>

              <SelectItem value="required">
                필요
              </SelectItem>

              <SelectItem value="not_required">
                해당 없음
              </SelectItem>
            </SelectContent>
          </Select>
      </div>
    </div>
)}

<div className="rounded-lg border p-4">
  <div className="mb-3">
    <div className="font-semibold">
      추가 자격증
    </div>

    <p className="mt-1 text-xs text-muted-foreground">
      주 과정 외에 함께 관리할 자격증을 선택합니다.
    </p>
  </div>

  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
    {[
      {
        key: "healthy_family",
        label: "건강가정사",
      },
      {
        key: "lifelong_educator",
        label: "평생교육사",
      },
      {
        key: "childcare_teacher",
        label: "보육교사",
      },
      {
        key: "korean_language_teacher",
        label: "한국어교원",
      },
    ].map((item) => {
      const checked =
        qualificationOverrideForm
          .additionalQualificationKeys
          .includes(item.key);

      return (
        <label
          key={item.key}
          className="flex cursor-pointer items-center gap-2 rounded-md border p-3"
        >
          <Checkbox
            checked={checked}
            onCheckedChange={(nextChecked) => {
              setQualificationOverrideForm(
                (prev) => ({
                  ...prev,

                  additionalQualificationKeys:
                    nextChecked
                      ? Array.from(
                          new Set([
                            ...prev.additionalQualificationKeys,
                            item.key,
                          ])
                        )
                      : prev.additionalQualificationKeys.filter(
                          (key) =>
                            key !== item.key
                        ),
                })
              );
            }}
          />

          <span className="text-sm font-medium">
            {item.label}
          </span>
        </label>
      );
    })}
  </div>
</div>

{/* 메모 */}
      <div>
        <Label>
          메모
        </Label>

        <Textarea
          className="mt-1"
          placeholder="설정 사유 또는 특이사항"
          value={
            qualificationOverrideForm.memo
          }
          onChange={(e) =>
            setQualificationOverrideForm(
              (prev) => ({
                ...prev,
                memo:
                  e.target.value,
              })
            )
          }
        />
      </div>

      <p className="text-xs text-muted-foreground">
        비워둔 항목은 공통엔진의 자동 계산값을 사용합니다.
      </p>

</div>


    <DialogFooter className="gap-2">
      {!usingQualificationEngine && (
        <Button
          type="button"
          variant="outline"
          disabled={
            isReadOnly ||
            resetQualificationOverrideMut.isPending
          }
          onClick={
            resetQualificationOverride
          }
        >
          자동계산으로 되돌리기
        </Button>
      )}

      <Button
        type="button"
        variant="outline"
        onClick={() =>
          setQualificationOverrideDialogOpen(
            false
          )
        }
      >
        취소
      </Button>

      <Button
  type="button"
  disabled={
    isReadOnly ||
    saveQualificationOverrideMut.isPending ||
    degreeRequirementPreviewLoading
  }
  onClick={
    saveQualificationOverride
  }
>
  {degreeRequirementPreviewLoading
    ? "학위요건 계산 중..."
    : saveQualificationOverrideMut.isPending
    ? "저장 중..."
    : "취득요건 저장"}
</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
<Dialog open={studentAuditDialogOpen} onOpenChange={setStudentAuditDialogOpen}>
  <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
    <DialogHeader>
      <DialogTitle>학생기록부</DialogTitle>
      <DialogDescription>
        학생 상세페이지 수정, 삭제, 입력완료 체크 기록입니다.
      </DialogDescription>
    </DialogHeader>

    {studentAuditLoading ? (
      <div className="py-8 text-center text-sm text-muted-foreground">
        기록을 불러오는 중...
      </div>
    ) : !studentAuditLogs.length ? (
      <div className="py-8 text-center text-sm text-muted-foreground">
        아직 기록이 없습니다.
      </div>
    ) : (
      <div className="space-y-3">
        {studentAuditLogs.map((log: any) => {
          const created = log.createdAt ? new Date(log.createdAt) : null;

          return (
            <div key={log.id} className="rounded-lg border p-3 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-medium text-sm">
                    {log.title || `${log.entityType} ${log.action}`}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    수정자: {log.actorName || `사용자 #${log.actorUserId || "-"}`} · 권한: {log.actorRole || "-"}
                  </div>
                </div>

                <div className="text-xs text-muted-foreground whitespace-nowrap">
                  {created ? formatDate(created) : "-"}{" "}
                  {created
                    ? created.toLocaleTimeString("ko-KR", {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })
                    : ""}
                </div>
              </div>

              {log.diffJson && Object.keys(log.diffJson || {}).length > 0 && (
                <div className="rounded-md bg-muted/40 p-2 text-xs space-y-1">
                  {Object.entries(log.diffJson || {}).map(([key, value]: any) => (
                    <div key={key} className="grid grid-cols-[130px_1fr] gap-2">
                      <div className="font-medium text-muted-foreground">
                        {key}
                      </div>
                      <div className="break-all">
                        <span className="text-red-600">
                          {String(value?.before ?? "-")}
                        </span>
                        <span className="mx-2 text-muted-foreground">→</span>
                        <span className="text-blue-600">
                          {String(value?.after ?? "-")}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    )}
  </DialogContent>
</Dialog>
    </div>
  );
}