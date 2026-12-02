import { useState, useRef, useEffect, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ClipboardList, Eye, Search, Loader2, Filter } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { formatPhone } from "@/lib/format";

function formatCurrency(amount: number) {
  if (!amount || amount === 0) return "-";
  return new Intl.NumberFormat("ko-KR").format(amount) + "원";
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
function isClosedStatus(status: string | null | undefined) {
  return status === "종료" || status === "등록 종료";
}

type StudentListViewState = {
  searchTerm: string;
  assigneeSearch: string;
  showCompleted: boolean;
  showFilters: boolean;
  filterApproval: string;
  filterAssignee: string;
  filterPractice: boolean;
};

const DEFAULT_STUDENT_LIST_VIEW_STATE: StudentListViewState = {
  searchTerm: "",
  assigneeSearch: "",
  showCompleted: false,
  showFilters: false,
  filterApproval: "all",
  filterAssignee: "all",
  filterPractice: false,
};

const studentListViewStateCache = new Map<
  string,
  StudentListViewState
>();

type StudentListScrollState = {
  windowTop: number;
  windowLeft: number;
  contentTop: number;
  contentLeft: number;
  tableLeft: number;
};

const studentListScrollCache = new Map<
  string,
  StudentListScrollState
>();

export default function Students() {
  const { user } = useAuth();

const organizationSlug =
  (user as any)?.organizationSlug ||
  (user as any)?.organization?.slug ||
  "";

const withOrgPath = (path: string) => {
  if (!organizationSlug) return path;
  if (path === "/") return `/${organizationSlug}`;
  if (path.startsWith(`/${organizationSlug}/`)) return path;
  return `/${organizationSlug}${path.startsWith("/") ? path : `/${path}`}`;
};
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
const [designStudentId, setDesignStudentId] = useState<number | null>(null);

const designContext = trpc.plan.getInitialDesignContext.useQuery(
  { studentId: designStudentId ?? 0 },
  {
    enabled: designStudentId !== null,
    staleTime: 0,
  },
);
  const { data: students, isLoading } =
  trpc.student.list.useQuery(undefined, {
    refetchOnMount: "always",
  });
  const { data: allUsers } = trpc.users.list.useQuery();

  const updateMut = trpc.student.update.useMutation({
    onSuccess: () => utils.student.list.invalidate(),
    onError: (e) => toast.error(e.message),
  });

  const viewStateKey = `${organizationSlug}:${user?.id ?? "unknown"}`;

const studentListRef = useRef<HTMLDivElement>(null);
const studentTableRef = useRef<HTMLDivElement>(null);
const scrollRestoredRef = useRef(false);

const getContentScrollElement = () => {
  return studentListRef.current
    ?.closest("main")
    ?.parentElement ?? null;
};

const saveStudentListScroll = () => {
  if (!user?.id) return;

  const content = getContentScrollElement();

  studentListScrollCache.set(viewStateKey, {
    windowTop: window.scrollY,
    windowLeft: window.scrollX,
    contentTop: content?.scrollTop ?? 0,
    contentLeft: content?.scrollLeft ?? 0,
    tableLeft: studentTableRef.current?.scrollLeft ?? 0,
  });
};

useEffect(() => {
  if (!user?.id || isLoading || !students) return;
  if (scrollRestoredRef.current) return;

  const saved = studentListScrollCache.get(viewStateKey);
  if (!saved) return;

  const frame = requestAnimationFrame(() => {
    const content = getContentScrollElement();

    if (content) {
      content.scrollTop = saved.contentTop;
      content.scrollLeft = saved.contentLeft;
    }

    if (studentTableRef.current) {
      studentTableRef.current.scrollLeft = saved.tableLeft;
    }

    window.scrollTo({
      top: saved.windowTop,
      left: saved.windowLeft,
      behavior: "instant",
    });

    scrollRestoredRef.current = true;
    studentListScrollCache.delete(viewStateKey);
  });

  return () => cancelAnimationFrame(frame);
}, [viewStateKey, user?.id, isLoading, students]);

const [initialViewState] = useState<StudentListViewState>(
  () =>
    studentListViewStateCache.get(viewStateKey) ??
    DEFAULT_STUDENT_LIST_VIEW_STATE
);

const [searchTerm, setSearchTerm] = useState(
  initialViewState.searchTerm
);

const [assigneeSearch, setAssigneeSearch] = useState(
  initialViewState.assigneeSearch
);

const [showCompleted, setShowCompleted] = useState(
  initialViewState.showCompleted
);

const [showFilters, setShowFilters] = useState(
  initialViewState.showFilters
);

const [filterApproval, setFilterApproval] = useState<string>(
  initialViewState.filterApproval
);

const [filterAssignee, setFilterAssignee] = useState<string>(
  initialViewState.filterAssignee
);

const [filterPractice, setFilterPractice] = useState(
  initialViewState.filterPractice
);

useEffect(() => {
  if (!user?.id) return;

  studentListViewStateCache.set(viewStateKey, {
    searchTerm,
    assigneeSearch,
    showCompleted,
    showFilters,
    filterApproval,
    filterAssignee,
    filterPractice,
  });
}, [
  viewStateKey,
  user?.id,
  searchTerm,
  assigneeSearch,
  showCompleted,
  showFilters,
  filterApproval,
  filterAssignee,
  filterPractice,
]);

  const isAdmin = user?.role === "admin" || user?.role === "host";
  const isHost = user?.role === "host";

  const userMap = useMemo(
    () => new Map(allUsers?.map((u: any) => [u.id, u.name || "이름없음"]) ?? []),
    [allUsers]
  );

  const handlePhoneInput = (v: string) => v.replace(/\D/g, "").slice(0, 11);

  const filtered = useMemo(() => {
    return (students || []).filter((s: any) => {
      if (!showCompleted && isClosedStatus(s.status)) return false;
      if (filterApproval !== "all" && s.approvalStatus !== filterApproval) return false;
      if (filterAssignee !== "all" && String(s.assigneeId) !== filterAssignee) return false;
      if (filterPractice && !(s.hasPractice && s.practiceStatus !== "섭외완료")) return false;

      const term = searchTerm.trim().toLowerCase();
      const assigneeTerm = assigneeSearch.trim().toLowerCase();
      const assigneeName = (userMap.get(s.assigneeId) || "").toLowerCase();

      const matchesSearch =
        !term ||
        s.clientName?.toLowerCase().includes(term) ||
        s.phone?.includes(term) ||
        s.course?.toLowerCase().includes(term) ||
        s.institution?.toLowerCase().includes(term);

      const matchesAssignee = !assigneeTerm || assigneeName.includes(assigneeTerm);

      return matchesSearch && matchesAssignee;
    });
  }, [
    students,
    showCompleted,
    filterApproval,
    filterAssignee,
    filterPractice,
    searchTerm,
    assigneeSearch,
    userMap,
  ]);

  const handleCellBlur = (id: number, field: string, value: string) => {
    const payload: any = { id };

    if (field === "subjectCount" || field === "totalSemesters") {
      payload[field] = value ? parseInt(value) : undefined;
    } else {
      payload[field] = value;
    }

    updateMut.mutate(payload);
  };

  return (
  <div ref={studentListRef} className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">학생 관리</h1>
          <p className="text-sm text-muted-foreground mt-1">
  상담 DB에서 상태를 "등록예정"으로 변경하면 자동으로 이관됩니다. 상세 입력 후 승인관리에서 승인되어야 최종 등록 처리됩니다.
</p>
        </div>

        <Button
          variant="outline"
          size="sm"
          className="gap-1"
          onClick={() => setShowFilters(!showFilters)}
        >
          <Filter className="h-4 w-4" /> 필터
        </Button>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <div className="relative max-w-sm flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="이름, 연락처, 과정, 교육원 검색..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-9"
          />
        </div>

        {isAdmin && (
          <Input
            placeholder="담당자 검색"
            value={assigneeSearch}
            onChange={(e) => setAssigneeSearch(e.target.value)}
            className="w-[180px] h-9"
          />
        )}

        <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
          <Checkbox
            checked={showCompleted}
            onCheckedChange={(v) => setShowCompleted(!!v)}
          />
          종료 학생 포함
        </label>
      </div>

      {showFilters && (
        <div className="border rounded-lg p-4 bg-muted/20 flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-muted-foreground">승인상태:</label>
            <select
              className="text-sm border rounded px-2 py-1 bg-white"
              value={filterApproval}
              onChange={(e) => setFilterApproval(e.target.value)}
            >
              <option value="all">전체</option>
              <option value="대기">대기</option>
              <option value="승인">승인</option>
              <option value="불승인">불승인</option>
            </select>
          </div>

          {isAdmin && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-muted-foreground">담당자:</label>
              <select
                className="text-sm border rounded px-2 py-1 bg-white"
                value={filterAssignee}
                onChange={(e) => setFilterAssignee(e.target.value)}
              >
                <option value="all">전체</option>
                {allUsers?.map((u: any) => (
                  <option key={u.id} value={String(u.id)}>
                    {u.name || "이름없음"}
                  </option>
                ))}
              </select>
            </div>
          )}

          <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
            <Checkbox
              checked={filterPractice}
              onCheckedChange={(v) => setFilterPractice(!!v)}
            />
            실습 미섭외만
          </label>

          <Button
            variant="ghost"
            size="sm"
            className="text-xs"
            onClick={() => {
              setFilterApproval("all");
              setFilterAssignee("all");
              setFilterPractice(false);
              setAssigneeSearch("");
            }}
          >
            필터 초기화
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div
  ref={studentTableRef}
  className="border rounded-lg overflow-x-auto bg-white"
>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 border-b">
                <th className="text-center px-2 py-2.5 font-medium text-muted-foreground w-[50px]">
                  No.
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground w-[80px]">
                  이름
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground w-[110px]">
                  연락처
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground w-[120px]">
                  등록과정
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground w-[90px]">
                  교육원
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground w-[100px]">
                  개강날짜
                </th>
                <th className="text-right px-3 py-2.5 font-medium text-muted-foreground w-[110px]">
                  총 결제예정
                </th>
                <th className="text-right px-3 py-2.5 font-medium text-muted-foreground w-[110px]">
                  수납금액
                </th>
                <th className="text-center px-3 py-2.5 font-medium text-muted-foreground w-[60px]">
                  상태
                </th>
                <th className="text-center px-3 py-2.5 font-medium text-muted-foreground w-[60px]">
                  승인
                </th>
                {isAdmin && (
                  <th className="text-left px-3 py-2.5 font-medium text-muted-foreground w-[90px]">
                    담당자
                  </th>
                )}
                <th className="w-[70px]"></th>
              </tr>
            </thead>

            <tbody>
              {filtered.map((s: any, idx: number) => (
                <StudentInlineRow
  key={s.id}
  item={s}
  rowNum={idx + 1}
  isAdmin={!!isAdmin}
  userMap={userMap}
  onBlur={handleCellBlur}
onDesign={setDesignStudentId}
onDetail={(id) => {
  if (user?.id) {
    studentListViewStateCache.set(viewStateKey, {
      searchTerm,
      assigneeSearch,
      showCompleted,
      showFilters,
      filterApproval,
      filterAssignee,
      filterPractice,
    });

    saveStudentListScroll();
  }

  setLocation(withOrgPath(`/students/${id}`));
}}
  handlePhoneInput={handlePhoneInput}
/>
              ))}

              {!filtered.length && (
                <tr>
                  <td
                    colSpan={isAdmin ? 12 : 11}
                    className="text-center py-8 text-muted-foreground text-sm"
                  >
                    {showCompleted
                      ? "학생 기록이 없습니다."
                      : "등록 중인 학생이 없습니다. (종료 학생 포함 체크 시 종료 학생도 표시됩니다.)"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-muted-foreground">총 {filtered.length}명 표시</p>
    <Dialog
  open={designStudentId !== null}
  onOpenChange={(open) => {
    if (!open) setDesignStudentId(null);
  }}
>
  <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-5xl">
    <DialogHeader>
      <DialogTitle>플랜 설계</DialogTitle>
      <DialogDescription>
        학생의 희망과정과 이전 이수내역을 확인해 주세요.
      </DialogDescription>
    </DialogHeader>

    {designContext.isFetching ? (
      <p role="status" className="text-sm text-muted-foreground">
        학생 정보를 불러오는 중입니다.
      </p>
    ) : designContext.isError ? (
      <div className="space-y-2">
        <p role="alert" className="text-sm text-destructive">
          {designContext.error.message}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void designContext.refetch()}
        >
          다시 불러오기
        </Button>
      </div>
    ) : designContext.data?.canCreate === false ? (
      <p role="status" className="text-sm">
        이미 등록된 설계가 있습니다. 학생 상세에서 확인해 주세요.
      </p>
       ) : designContext.data?.canCreate ? (
      <div className="space-y-4">
        <div className="rounded-md bg-muted p-3 text-sm">
          <p>희망과정 · {designContext.data.desiredCourse || "미입력"}</p>
          <p>최종학력 · {designContext.data.finalEducation || "미입력"}</p>
        </div>

        {designStudentId !== null && (
          <InitialDesignSemesterTable
            key={designStudentId}
            studentId={designStudentId}
            onSaved={(studentId) => {
              setDesignStudentId(null);
              setLocation(withOrgPath(`/students/${studentId}`));
            }}
            desiredCourse={designContext.data.desiredCourse}
            finalEducation={designContext.data.finalEducation}
            transferSubjects={designContext.data.transferSubjects}
          />
        )}
      </div>
    ) : null}
  </DialogContent>
</Dialog>
</div>
  );
}

type InitialDesignSemester = {
  key: number;
  plannedMonth: string;
  semesterLabel: string;
  institutionId: string;
  subjectCount: string;
  tuition: string;
};

function getAcademicSemesterOptions(plannedMonth: string): string[] {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(plannedMonth)) return [];

  const [year, month] = plannedMonth.split("-").map(Number);

  if (month === 5) return [`${year}년 1학기`, `${year}년 2학기`];
  if (month === 11) return [`${year}년 2학기`, `${year + 1}년 1학기`];
  if (month === 12) return [`${year + 1}년 1학기`];

  return [`${year}년 ${month < 5 ? 1 : 2}학기`];
}

function makeInitialDesignSemester(
  key: number,
  plannedMonth = "",
): InitialDesignSemester {
  const options = getAcademicSemesterOptions(plannedMonth);

  return {
    key,
    plannedMonth,
    semesterLabel: options.length === 1 ? options[0] : "",
    institutionId: "",
    subjectCount: "",
    tuition: "",
  };
}

function InitialDesignSemesterTable({
  studentId,
  onSaved,
  desiredCourse,
  finalEducation,
  transferSubjects,
}: {
  studentId: number;
  onSaved: (studentId: number) => void;
  desiredCourse: string;
  finalEducation: string;
    transferSubjects: {
    id: number;
    subjectName: string;
    completionYear: number | null;
    transferCategory: "전공" | "교양" | "일반";
    credits: number;
  }[];
}) {
  const courseKey = desiredCourse.replace(/\s/g, "");
  const isSocialWorker = courseKey === "사복" || courseKey === "사회복지사2급";
  const [targetSubjectCount, setTargetSubjectCount] = useState("");
  const calculation = trpc.socialWorkerGuide.calculatePersonal.useMutation();
  const [degreeApplication, setDegreeApplication] = useState<
    "" | "required" | "not_required"
  >("");
    const [degreeType, setDegreeType] = useState<
    "" | "associate" | "bachelor" | "second_major_associate" | "second_major_bachelor"
  >("");

      const [practiceSelection, setPracticeSelection] =
    useState<"" | "required" | "not_required">("");

  const [practiceDraft, setPracticeDraft] = useState({
    date: "",
    semesterLabel: "",
    hours: "" as "" | "120" | "160" | "240",
    address: "",
  });

  const utils = trpc.useUtils();

  const saveDesign = trpc.plan.saveInitialDesign.useMutation({
    onSuccess: ({ studentId }) => {
      void utils.student.list.invalidate();
      void utils.plan.getInitialDesignContext.invalidate({ studentId });
      toast.success("플랜을 저장했습니다.");
      onSaved(studentId);
    },
    onError: (error) => toast.error(error.message),
  });
  const { data: institutions, isLoading, isError, refetch } =
    trpc.educationInstitution.list.useQuery();
  const nextKey = useRef(2);
  const [transferDrafts, setTransferDrafts] = useState(() =>
    transferSubjects.map((row) => ({
      key: `saved-${row.id}`,
      id: row.id as number | undefined,
      subjectName: row.subjectName,
      completionYear: row.completionYear?.toString() ?? "",
      transferCategory: row.transferCategory,
      credits: String(row.credits),
    })),
  );
  const nextTransferKey = useRef(1);
  const afterTransferRef = useRef<HTMLDivElement>(null);

  function updateTransferDraft(
    key: string,
    changes: Partial<(typeof transferDrafts)[number]>,
  ) {
    setTransferDrafts((current) =>
      current.map((row) => row.key === key ? { ...row, ...changes } : row),
    );
  }

  function readTransferDrafts() {
    const currentYear = new Date().getFullYear();
    const valid = transferDrafts.every((row) =>
      row.subjectName.trim().length > 0 &&
     /^\d{4}$/.test(row.completionYear) &&
      Number(row.completionYear) >= 1950 &&
      Number(row.completionYear) <= currentYear &&
      /^\d+$/.test(row.credits) &&
      Number.isSafeInteger(Number(row.credits)) &&
      Number(row.credits) > 0
    );

    if (!valid) {
      toast.error("이전 이수과목의 과목명, 수강연도, 학점을 확인해 주세요.");
      return null;
    }

    return transferDrafts.map(({ key, ...row }) => ({
      ...row,
      subjectName: row.subjectName.trim(),
      completionYear: Number(row.completionYear),
      credits: Number(row.credits),
    }));
  }

  const [rows, setRows] = useState(() => {
    const currentMonth = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
    }).format(new Date());

    return [makeInitialDesignSemester(1, currentMonth)];
  });

  const manualScheduleRows = rows.map(({ plannedMonth, semesterLabel }) => ({
    plannedMonth,
    semesterLabel,
  }));

  const canPreviewManualSchedule =
    !isSocialWorker &&
    degreeApplication !== "" &&
    (degreeApplication === "not_required" || degreeType !== "") &&
    rows.length > 0 &&
    rows.every(
      (row) =>
        /^20\d{2}-(0[1-9]|1[0-2])$/.test(row.plannedMonth) &&
        getAcademicSemesterOptions(row.plannedMonth).includes(row.semesterLabel) &&
        row.subjectCount !== "",
    );

  const manualSchedule = trpc.plan.previewManualSchedule.useQuery(
    {
      requiresDegreeApplication: degreeApplication === "required",
      semesters: manualScheduleRows,
    },
    { enabled: canPreviewManualSchedule },
  );

  function updateRow(key: number, changes: Partial<InitialDesignSemester>) {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...changes } : row)),
    );
  }

  function calculateSocialWorkerPlan() {
    const educationByLabel = {
      고졸: "고졸",
      고등학교졸업: "고졸",
      전문대졸: "2년제",
      "2년제": "2년제",
      "2년제졸업": "2년제",
      "3년제": "3년제",
      "3년제졸업": "3년제",
      대졸: "4년제",
      "4년제": "4년제",
      "4년제졸업": "4년제",
      중퇴: "중퇴",
      대학중퇴: "중퇴",
      대학교중퇴: "중퇴",
      대학원: "대학원",
      대학원졸업: "대학원",
    } as const;

    const educationKey = finalEducation.replace(/\s/g, "");
    const education = Object.prototype.hasOwnProperty.call(
      educationByLabel,
      educationKey,
    )
      ? educationByLabel[educationKey as keyof typeof educationByLabel]
      : undefined;

    if (!education) {
      toast.error("CRM에 등록된 최종학력을 확인해 주세요.");
      return;
    }

    const first = rows[0];
    if (!first?.plannedMonth || !first.semesterLabel) {
      toast.error("첫 학기의 예정 개강월과 학기 구분을 선택해 주세요.");
      return;
    }

    const [year, month] = first.plannedMonth.split("-").map(Number);
    const startsAfterBoundary =
  (month === 5 && first.semesterLabel === `${year}년 2학기`) ||
  (month === 11 && first.semesterLabel === `${year + 1}년 1학기`);

        const completedTransfers = readTransferDrafts();
    if (!completedTransfers) return;

    const existingCredits = { major: 0, liberal: 0, general: 0 };

    for (const subject of completedTransfers) {
      if (subject.transferCategory === "전공") existingCredits.major += subject.credits;
      if (subject.transferCategory === "교양") existingCredits.liberal += subject.credits;
      if (subject.transferCategory === "일반") existingCredits.general += subject.credits;
    }

    const hasPreviousStudy = completedTransfers.length > 0;

    calculation.mutate(
      {
        startDate: `${first.plannedMonth}-${startsAfterBoundary ? "16" : "01"}`,
        finalEducation: education,
        previousStudy: hasPreviousStudy ? "yes" : "none",
        completedSubjects: completedTransfers.map((subject) => ({
          subjectName: subject.subjectName,
          completionYear: subject.completionYear,
        })),
        creditStatus: hasPreviousStudy ? "known" : "none",
        existingCredits,
        creditInputMode: "inclusive",
      },
      {
        onSuccess: (result) => {
          if (result.semesters.length === 0) return;

          setRows(
            result.semesters.map((semester) => ({
              ...makeInitialDesignSemester(
                nextKey.current++,
                semester.startDate.slice(0, 7),
              ),
              semesterLabel: semester.semesterLabel,
              subjectCount: String(semester.subjectCount),
            })),
          );
        },
      },
    );
  }

  function saveInitialPlan() {
            if (saveDesign.isPending || practiceSelection === "") return;

    if (
      practiceSelection === "required" &&
      (!practiceDraft.date || !practiceDraft.semesterLabel)
    ) {
      toast.error("실습 예정일과 학기 구분을 입력해 주세요.");
      return;
    }

    if (isSocialWorker && !calculation.data?.success) {
      toast.error("사복 자동 설계를 먼저 완료해 주세요.");
      return;
    }

    if (!desiredCourse.trim() || !finalEducation.trim()) {
      toast.error("CRM의 희망과정과 최종학력을 확인해 주세요.");
      return;
    }

    if (
      !isSocialWorker &&
      (!degreeApplication || (degreeApplication === "required" && !degreeType))
    ) {
      toast.error("학위 신청 여부와 학위 유형을 확인해 주세요.");
      return;
    }

    const transfers = readTransferDrafts();
    if (!transfers) return;

    const validRows = rows.every(
      (row) =>
        getAcademicSemesterOptions(row.plannedMonth).includes(row.semesterLabel) &&
        /^\d+$/.test(row.institutionId) &&
        Number(row.institutionId) > 0 &&
        /^[0-8]$/.test(row.subjectCount) &&
        /^\d{1,12}$/.test(row.tuition),
    );

    if (!validRows || !rows.some((row) => Number(row.subjectCount) > 0)) {
      toast.error("각 학기의 개강월, 학기 구분, 교육원, 과목수, 수강료를 확인해 주세요.");
      return;
    }

    if (!subjectAllocationMatches) {
      toast.error("입력한 총 과목수와 학기별 배정 합계를 맞춰 주세요.");
      return;
    }

    saveDesign.mutate({
      studentId,
      desiredCourse,
      finalEducation,
      expectedTotalSubjects: isSocialWorker ? undefined : targetCount,
            hasPractice: practiceSelection === "required",
      practice: practiceSelection === "required"
        ? {
            date: practiceDraft.date,
            semesterLabel: practiceDraft.semesterLabel,
            hours: practiceDraft.hours
              ? (Number(practiceDraft.hours) as 120 | 160 | 240)
              : undefined,
            address: practiceDraft.address.trim() || undefined,
          }
        : undefined,
      degreeApplication: isSocialWorker ? undefined : degreeApplication || undefined,
      degreeType: !isSocialWorker && degreeApplication === "required"
        ? degreeType || undefined
        : undefined,
      transferSubjects: transfers,
      plannedSemesters: rows.map((row) => ({
        semesterLabel: row.semesterLabel,
        plannedMonth: row.plannedMonth,
        plannedInstitutionId: Number(row.institutionId),
        plannedSubjectCount: Number(row.subjectCount),
        plannedAmount: Number(row.tuition),
      })),
    });
  }

  const totalSubjects = rows.reduce(
    (sum, row) => sum + Number(row.subjectCount),
    0,
  );

  const targetCount = Number(targetSubjectCount);
  const hasValidTargetCount =
    Number.isInteger(targetCount) && targetCount >= 1 && targetCount <= 160;
  const remainingSubjects = targetCount - totalSubjects;
  const subjectAllocationMatches =
    isSocialWorker || (hasValidTargetCount && remainingSubjects === 0);

  function fillManualSemesterTable() {
    if (!hasValidTargetCount) {
      toast.error("앞으로 수강할 총 과목수를 입력해 주세요.");
      return;
    }

    const first = rows[0];

    if (
      !first?.plannedMonth ||
      !getAcademicSemesterOptions(first.plannedMonth).includes(first.semesterLabel)
    ) {
      toast.error("첫 학기의 예정 개강월과 학기 구분을 선택해 주세요.");
      return;
    }

    // 이미 입력한 배정을 덮어쓰지 않는다.
    if (rows.length !== 1 || first.subjectCount !== "") {
      toast.error("이미 입력한 학기표가 있어요. 현재 표에서 과목수를 조정해 주세요.");
      return;
    }

    const academicTerm = first.semesterLabel.match(/^(\d{4})년 ([12])학기$/);
    if (!academicTerm) return;

    let year = Number(academicTerm[1]);
    let term = Number(academicTerm[2]);
    let remaining = targetCount;
    let allocatedThisYear = 0;
    const generated: InitialDesignSemester[] = [];

    while (remaining > 0 && generated.length < 20) {
      const count = Math.min(8, 14 - allocatedThisYear, remaining);
      const semesterLabel = `${year}년 ${term}학기`;

      // 첫 학기의 입력값은 유지하고, 이후 학기는 인정 학기 시작월을 제안한다.
      const plannedMonth =
        generated.length === 0
          ? first.plannedMonth
          : term === 1
            ? `${year - 1}-11`
            : `${year}-05`;

      const row =
        generated.length === 0
          ? first
          : makeInitialDesignSemester(nextKey.current++, plannedMonth);

      generated.push({
        ...row,
        semesterLabel,
        subjectCount: String(count),
      });

      remaining -= count;
      allocatedThisYear += count;

      if (term === 1) {
        term = 2;
      } else {
        year += 1;
        term = 1;
        allocatedThisYear = 0;
      }
    }

    if (remaining > 0) {
      toast.error("현재 학기표에 전부 배정할 수 없습니다. 총 과목수를 확인해 주세요.");
      return;
    }

    setRows(generated);
  }

  const totalTuition = rows.reduce(
    (sum, row) => sum + Number(row.tuition),
    0,
  );

  return (
    <section className="space-y-3">
      <div className="space-y-2 rounded-md border p-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-medium">전적대 / 이전 이수과목</h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={transferDrafts.length >= 100}
            onClick={() => {
              const key = `new-${nextTransferKey.current++}`;
              setTransferDrafts((current) => [
                ...current,
                {
                  key,
                  id: undefined,
                  subjectName: "",
                  completionYear: "",
                  transferCategory: "전공",
                  credits: "3",
                },
              ]);
            }}
          >
            + 과목 추가
          </Button>
        </div>

                {transferDrafts.length === 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              이전 이수과목이 있으면 과목을 추가해 주세요.
            </p>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                afterTransferRef.current?.focus({ preventScroll: true });
                afterTransferRef.current?.scrollIntoView({ block: "start" });
              }}
            >
              해당 없음 · 다음
            </Button>
          </div>
        )}

        {transferDrafts.map((row) => (
          <div
            key={row.key}
            className="grid grid-cols-2 gap-2 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]"
          >
            <Input
              aria-label="과목명"
              placeholder="과목명"
              maxLength={255}
              value={row.subjectName}
              onChange={(event) =>
                updateTransferDraft(row.key, { subjectName: event.target.value })
              }
            />
            <Input
              aria-label="수강연도"
              placeholder="수강연도"
              inputMode="numeric"
              maxLength={4}
              value={row.completionYear}
              onChange={(event) =>
                updateTransferDraft(row.key, {
                  completionYear: event.target.value.replace(/\D/g, ""),
                })
              }
            />
            <select
              aria-label="학점 구분"
              className="h-9 rounded-md border bg-background px-2"
              value={row.transferCategory}
              onChange={(event) =>
                updateTransferDraft(row.key, {
                  transferCategory: event.target.value as "전공" | "교양" | "일반",
                })
              }
            >
              <option value="전공">전공</option>
              <option value="교양">교양</option>
              <option value="일반">일반</option>
            </select>
            <Input
              aria-label="학점"
              placeholder="학점"
              inputMode="numeric"
              maxLength={3}
              value={row.credits}
              onChange={(event) =>
                updateTransferDraft(row.key, {
                  credits: event.target.value.replace(/\D/g, ""),
                })
              }
            />
            {row.id == null && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() =>
                  setTransferDrafts((current) =>
                    current.filter((item) => item.key !== row.key),
                  )
                }
              >
                제거
              </Button>
            )}
          </div>
                ))}
      </div>

      <div ref={afterTransferRef} tabIndex={-1} />

      {isSocialWorker && (
        <div className="space-y-2 rounded-md border p-3 text-sm">
          <Button
            type="button"
            size="sm"
            disabled={calculation.isPending}
            onClick={calculateSocialWorkerPlan}
          >
            {calculation.isPending ? "계산 중…" : "사복 자동 설계"}
          </Button>
          <p className="text-muted-foreground">
            첫 학기의 예정 개강월과 학기 구분으로 계산해 학기표를 채웁니다.
          </p>

          {calculation.isError && (
            <p role="alert" className="text-destructive">
              {calculation.error.message}
            </p>
          )}

          {calculation.data && (
            <div className="space-y-1">
              <p>
                설계 안전검사 ·{" "}
                {calculation.data.requiresReview ||
                calculation.data.semesterPlanningIssues.length > 0
                  ? "확인 필요"
                  : "자동 배정 기준 확인 완료"}
              </p>
              {calculation.data.semesterPlanningIssues.map((issue, index) => (
                <p key={index} className="text-muted-foreground">{issue}</p>
              ))}
              <p>
                자격증 신청 예상월 ·{" "}
                {calculation.data.expectedApplicationDate?.slice(0, 7) ||
                  "확인 필요"}
              </p>
              {calculation.data.degreeApplicationWindow && (
                <p>
                  학위 신청 예상 기간 ·{" "}
                  {calculation.data.degreeApplicationWindow.label}
                </p>
              )}
              <p className="text-muted-foreground">
                위 결과는 자동 설계를 실행한 시점의 계산값입니다.
              </p>
            </div>
          )}
        </div>
      )}

      {!isSocialWorker && (
        <label className="block space-y-2 rounded-md border p-3 text-sm">
          <span className="block font-medium">
            앞으로 수강할 과목은 총 몇 과목인가요?
          </span>
          <Input
            className="w-32"
            inputMode="numeric"
            maxLength={3}
            placeholder="예: 17"
            value={targetSubjectCount}
            onChange={(event) =>
              setTargetSubjectCount(event.target.value.replace(/\D/g, ""))
            }
          />
          <span className="block text-muted-foreground">
            실습이 필요한 과정은 실습 과목도 포함해 입력해 주세요.
          </span>
        </label>
      )}

      {!isSocialWorker && (
        <fieldset className="space-y-3 rounded-md border p-3">
          <legend className="px-1 text-sm font-medium">
            이번 과정에서 학위 신청도 하시나요?
          </legend>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={degreeApplication === "required" ? "default" : "outline"}
              aria-pressed={degreeApplication === "required"}
              onClick={() => setDegreeApplication("required")}
            >
              네, 학위도 신청해요
            </Button>

            <Button
              type="button"
              size="sm"
              variant={degreeApplication === "not_required" ? "default" : "outline"}
              aria-pressed={degreeApplication === "not_required"}
              onClick={() => {
                setDegreeApplication("not_required");
                setDegreeType("");
              }}
            >
              아니요, 학위 신청은 없어요
            </Button>
          </div>

          {degreeApplication === "required" && (
            <label className="block space-y-1 text-sm">
              <span>학위 유형</span>
              <select
                className="block h-9 w-full rounded-md border bg-background px-2 sm:w-56"
                value={degreeType}
                onChange={(event) => setDegreeType(event.target.value as typeof degreeType)}
              >
                <option value="">학위 유형 선택</option>
                <option value="associate">전문학사</option>
<option value="bachelor">학사</option>
<option value="second_major_associate">타전공 전문학사</option>
<option value="second_major_bachelor">타전공 학사</option>
              </select>
            </label>
          )}
        </fieldset>
      )}
      {(isSocialWorker ||
        (degreeApplication !== "" &&
          (degreeApplication === "not_required" || degreeType !== ""))) && (
        <>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-medium">예정 학기표</h3>
                <div className="flex flex-wrap items-center gap-2">
          {!isSocialWorker && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={rows.length !== 1 || rows[0]?.subjectCount !== ""}
              onClick={fillManualSemesterTable}
            >
              학기표 자동 배정
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={rows.length >= 20}
            onClick={() => {
              const row = makeInitialDesignSemester(nextKey.current++);
              setRows((current) => [...current, row]);
            }}
          >
            + 학기 추가
          </Button>
        </div>
      </div>

      {isError && (
        <div role="alert" className="flex items-center gap-2 text-sm">
          <span>교육원 목록을 불러오지 못했습니다.</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
          >
            다시 불러오기
          </Button>
        </div>
      )}

      <div className="overflow-x-auto rounded-md border">
        <table className="w-full min-w-[790px] text-sm">
          <thead className="bg-muted text-left">
            <tr>
              {["수강 순서", "예정 개강월", "학기 구분", "예정 교육원", "과목수", "수강료", "관리"].map(
                (label) => (
                  <th key={label} scope="col" className="px-2 py-2">
                    {label}
                  </th>
                ),
              )}
            </tr>
          </thead>

          <tbody>
            {rows.map((row, index) => {
              const options = getAcademicSemesterOptions(row.plannedMonth);
              const label = `${index + 1}학기`;

              return (
                <tr key={row.key} className="border-t">
                  <th scope="row" className="whitespace-nowrap px-2 py-2 text-left">
                    {label}
                  </th>

                  <td className="p-2">
                    <Input
                      type="month"
                      min="2000-01"
                      max="2099-12"
                      aria-label={`${label} 예정 개강월`}
                      value={row.plannedMonth}
                      onChange={(event) => {
                        const plannedMonth = event.target.value;
                        const nextOptions = getAcademicSemesterOptions(plannedMonth);

                        updateRow(row.key, {
                          plannedMonth,
                          semesterLabel: nextOptions.includes(row.semesterLabel)
                            ? row.semesterLabel
                            : nextOptions.length === 1
                              ? nextOptions[0]
                              : "",
                        });
                      }}
                    />
                  </td>

                  <td className="p-2">
                    <select
                      className="h-9 w-full rounded-md border bg-background px-2"
                      aria-label={`${label} 학기 구분`}
                      value={row.semesterLabel}
                      disabled={options.length === 0}
                      onChange={(event) =>
                        updateRow(row.key, { semesterLabel: event.target.value })
                      }
                    >
                      <option value="">학기 선택</option>
                      {options.map((option) => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </select>
                  </td>

                  <td className="p-2">
                    <select
                      className="h-9 w-full rounded-md border bg-background px-2"
                      aria-label={`${label} 예정 교육원`}
                      value={row.institutionId}
                      disabled={isLoading || isError}
                      onChange={(event) =>
                        updateRow(row.key, { institutionId: event.target.value })
                      }
                    >
                      <option value="">
                        {isLoading ? "불러오는 중" : "교육원 선택"}
                      </option>
                      {institutions?.filter((institution) => institution.isActive).map(
                        (institution) => (
                          <option key={institution.id} value={String(institution.id)}>
                            {institution.name}
                          </option>
                        ),
                      )}
                    </select>
                  </td>

                  <td className="p-2">
                    <Input
                      className="w-16"
                      inputMode="numeric"
                      aria-label={`${label} 과목수`}
                      value={row.subjectCount}
                      onChange={(event) => {
                        const subjectCount = event.target.value;
                        if (/^[0-8]?$/.test(subjectCount)) {
                          updateRow(row.key, { subjectCount });
                        }
                      }}
                    />
                  </td>

                  <td className="p-2">
                    <Input
                      className="w-32"
                      inputMode="numeric"
                      aria-label={`${label} 수강료 총액`}
                      placeholder="학기 총액"
                      value={row.tuition ? Number(row.tuition).toLocaleString("ko-KR") : ""}
                      onChange={(event) => {
                        const tuition = event.target.value.replace(/,/g, "");
                        if (/^\d{0,12}$/.test(tuition)) {
                          updateRow(row.key, { tuition });
                        }
                      }}
                    />
                  </td>

                  <td className="p-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`${label} 삭제`}
                      disabled={rows.length === 1}
                      onClick={() =>
                        setRows((current) => current.filter((item) => item.key !== row.key))
                      }
                    >
                      삭제
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

            <p className="text-right text-sm font-medium">
        {isSocialWorker ? (
  <>총 {totalSubjects}과목</>
) : !hasValidTargetCount ? (
  <>총 과목수를 입력해 주세요 · 현재 {totalSubjects}과목 배정</>
) : (
  <>
    {targetCount}과목 중 {totalSubjects}과목 배정 ·{" "}
    {remainingSubjects > 0
      ? `${remainingSubjects}과목 남음`
      : remainingSubjects < 0
        ? `${Math.abs(remainingSubjects)}과목 초과`
        : "배정 완료"}
  </>
)}
{" · "}총 수강료 {totalTuition.toLocaleString("ko-KR")}원
      </p>
            {!isSocialWorker && canPreviewManualSchedule && (
        <div className="space-y-1 rounded-md border p-3 text-sm">
          {manualSchedule.isFetching ? (
            <p role="status">예상 일정을 계산하는 중입니다.</p>
          ) : manualSchedule.isError ? (
            <p role="alert" className="text-destructive">
              {manualSchedule.error.message}
            </p>
          ) : manualSchedule.data ? (
            <>
              <p>수업 종료 예정일 · {manualSchedule.data.studyEndDate || "확인 필요"}</p>

              {degreeApplication === "required" ? (
                <p>
                  학위 신청 예상 기간 ·{" "}
                  {manualSchedule.data.degreeApplicationWindow?.label || "확인 필요"}
                </p>
              ) : (
                <p>학위 신청 없음</p>
              )}
            </>
          ) : null}
        </div>
      )}
                            <fieldset className="space-y-3 rounded-md border p-3">
            <legend className="px-1 text-sm font-medium">
              이 플랜에 실습이 필요한가요?
            </legend>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={practiceSelection === "required" ? "default" : "outline"}
                aria-pressed={practiceSelection === "required"}
                onClick={() => setPracticeSelection("required")}
              >
                실습 필요
              </Button>
              <Button
                type="button"
                size="sm"
                variant={practiceSelection === "not_required" ? "default" : "outline"}
                aria-pressed={practiceSelection === "not_required"}
                onClick={() => setPracticeSelection("not_required")}
              >
                실습 불필요
              </Button>
            </div>

            {practiceSelection === "required" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-sm">
                  <span>실습 예정월</span>
                  <Input
                    type="month"
                    value={practiceDraft.date}
                    onChange={(event) => {
                      const date = event.target.value;
                      const options = getAcademicSemesterOptions(date);

                      setPracticeDraft((previous) => ({
                        ...previous,
                        date,
                        semesterLabel: options.length === 1 ? options[0] : "",
                      }));
                    }}
                  />
                </label>

                <label className="space-y-1 text-sm">
                  <span>실습 학기 구분</span>
                  <select
                    className="block h-9 w-full rounded-md border bg-background px-2"
                    value={practiceDraft.semesterLabel}
                    disabled={!practiceDraft.date}
                    onChange={(event) => setPracticeDraft((previous) => ({
                      ...previous,
                      semesterLabel: event.target.value,
                    }))}
                  >
                    <option value="">학기 선택</option>
                    {getAcademicSemesterOptions(practiceDraft.date).map((label) => (
                      <option key={label} value={label}>{label}</option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-sm">
                  <span>실습시간 (선택)</span>
                  <select
                    className="block h-9 w-full rounded-md border bg-background px-2"
                    value={practiceDraft.hours}
                    onChange={(event) => setPracticeDraft((previous) => ({
                      ...previous,
                      hours: event.target.value as typeof previous.hours,
                    }))}
                  >
                    <option value="">미입력</option>
                    <option value="120">120시간</option>
                    <option value="160">160시간</option>
                    <option value="240">240시간</option>
                  </select>
                </label>

                <label className="space-y-1 text-sm">
                  <span>실습 주소 (선택)</span>
                  <Input
                    value={practiceDraft.address}
                    maxLength={500}
                    onChange={(event) => setPracticeDraft((previous) => ({
                      ...previous,
                      address: event.target.value,
                    }))}
                  />
                </label>
              </div>
            )}
          </fieldset>

          <div className="flex justify-end">
            <Button
              type="button"
              disabled={
                                practiceSelection === "" ||
                !subjectAllocationMatches ||
                saveDesign.isPending ||
                calculation.isPending
              }
              onClick={saveInitialPlan}
            >
              {saveDesign.isPending ? "저장 중…" : "플랜 저장"}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

function StudentInlineRow({
  item,
  rowNum,
  isAdmin,
  userMap,
onBlur,
onDesign,
onDetail,
  handlePhoneInput,
}: {
  item: any;
  rowNum: number;
  isAdmin: boolean;
  userMap: Map<number, string>;
  onBlur: (id: number, field: string, value: string) => void;
onDesign: (id: number) => void;
onDetail: (id: number) => void;
  handlePhoneInput: (v: string) => string;
}) {
  const isCompleted = isClosedStatus(item.status);
  const totalRequired = Number(item.totalRequired || 0);
  const paidAmount = Number(item.paidAmount || 0);
  const approvedRefundAmount = Number(item.approvedRefundAmount || 0);
  const netPaidAmount = Number(item.netPaidAmount || paidAmount - approvedRefundAmount || 0);

const displayStatus =
  item.approvalStatus === "승인"
    ? item.status || "등록"
    : item.status === "등록"
    ? "등록예정"
    : item.status || "등록예정";

  const approvalColor = (s: string) => {
    switch (s) {
      case "승인":
        return "bg-emerald-100 text-emerald-700";
      case "불승인":
        return "bg-red-100 text-red-700";
      default:
        return "bg-amber-100 text-amber-700";
    }
  };

  return (
    <tr className={`border-b hover:bg-muted/20 group ${isCompleted ? "bg-gray-50" : ""}`}>
      <td className="px-2 py-1.5 text-center text-xs text-muted-foreground font-mono">
        {rowNum}
      </td>

      <td className="px-1 py-0.5">
        <EditableCell
          value={item.clientName || ""}
          onBlur={(v) => onBlur(item.id, "clientName", v)}
          disabled
        />
      </td>

      <td className="px-1 py-0.5">
        <EditableCell
          value={formatPhone(item.phone)}
          onBlur={(v) => onBlur(item.id, "phone", v.replace(/\D/g, ""))}
          transform={handlePhoneInput}
          maxLength={11}
          disabled
        />
      </td>

      <td className="px-1 py-0.5">
        <EditableCell
          value={item.course || ""}
          onBlur={(v) => onBlur(item.id, "course", v)}
          disabled
        />
      </td>

      <td className="px-1 py-0.5">
        <EditableCell
          value={item.institution || ""}
          onBlur={(v) => onBlur(item.id, "institution", v)}
          disabled
        />
      </td>

      <td className="px-3 py-1.5 text-sm text-black">{formatDate(item.startDate)}</td>
      <td className="px-3 py-1.5 text-sm text-right font-medium text-black">
        {formatCurrency(totalRequired)}
      </td>
      <td
  className={`px-3 py-1.5 text-sm text-right font-medium ${
    item.approvalStatus === "승인" ? "text-emerald-600" : "text-amber-600"
  }`}
  title={
    approvedRefundAmount > 0
      ? `수납 ${formatCurrency(paidAmount)} / 환불 ${formatCurrency(approvedRefundAmount)} / 실수납 ${formatCurrency(netPaidAmount)}`
      : undefined
  }
>
  {formatCurrency(netPaidAmount)}
</td>

      <td className="px-2 py-1.5 text-center">
  <Badge
    className={
      displayStatus === "등록 종료" || displayStatus === "종료"
        ? "bg-gray-200 text-gray-600 text-[10px]"
        : displayStatus === "등록예정"
        ? "bg-amber-100 text-amber-700 text-[10px]"
        : "bg-emerald-100 text-emerald-700 text-[10px]"
    }
  >
    {displayStatus}
  </Badge>
</td>

      <td className="px-2 py-1.5 text-center">
        <Badge className={`${approvalColor(item.approvalStatus)} text-[10px]`}>
          {item.approvalStatus || "대기"}
        </Badge>
      </td>

      {isAdmin && (
        <td className="px-3 py-1.5 text-xs text-muted-foreground">
          {userMap.get(item.assigneeId) || "-"}
        </td>
      )}

      <td className="px-1 py-0.5">
  <div className="flex items-center gap-0.5">
{Number(item.canCreateInitialDesign) === 1 && (
  <Button
    type="button"
    variant="ghost"
    size="icon"
    className="h-7 w-7"
    title="플랜 설계"
    aria-label="플랜 설계"
    onClick={() => onDesign(item.id)}
  >
    <ClipboardList className="h-3.5 w-3.5" />
  </Button>
)}
    <button
      className="p-1 hover:bg-muted rounded transition-colors"
      onClick={() => onDetail(item.id)}
      title="상세보기"
    >
      <Eye className="h-3.5 w-3.5 text-muted-foreground" />
    </button>
  </div>
</td>

    </tr>
  );
}

function EditableCell({
  value,
  onBlur,
  type = "text",
  transform,
  maxLength,
  disabled = false,
}: {
  value: string;
  onBlur: (v: string) => void;
  type?: string;
  transform?: (v: string) => string;
  maxLength?: number;
  disabled?: boolean;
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

  const handleBlur = () => {
    setEditing(false);
    if (localVal !== value) onBlur(localVal);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") (e.target as HTMLInputElement).blur();
    if (e.key === "Escape") {
      setLocalVal(value);
      setEditing(false);
    }
  };

  if (editing && !disabled) {
    return (
      <input
        ref={inputRef}
        type={type}
        className="w-full px-2 py-1.5 text-sm border rounded bg-white text-black focus:outline-none focus:ring-1 focus:ring-primary"
        value={localVal}
        onChange={(e) =>
          setLocalVal(transform ? transform(e.target.value) : e.target.value)
        }
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        maxLength={maxLength}
        onClick={(e) => e.stopPropagation()}
      />
    );
  }

  return (
    <div
      className={`px-2 py-1.5 text-sm text-black rounded min-h-[32px] flex items-center ${
        disabled ? "cursor-not-allowed" : "cursor-text hover:bg-muted/30"
      }`}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) setEditing(true);
      }}
      title={disabled ? "이 항목은 수정할 수 없습니다." : value || ""}
    >
      {value || <span className="text-muted-foreground/40">-</span>}
    </div>
  );
}