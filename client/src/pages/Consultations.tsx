import { ListPagination, useListPagination, useDebouncedListValue } from "@/components/ListPagination";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Trash2, Search, Upload, FileText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { formatPhone } from "@/lib/format";

const MAX_BULK_CONSULTATIONS = 500;

function toISODate(v: string) {
  const s = (v ?? "").trim();
  if (!s) return "";

  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  const m1 = s.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
  if (m1) {
    const y = m1[1];
    const mm = String(Number(m1[2])).padStart(2, "0");
    const dd = String(Number(m1[3])).padStart(2, "0");
    return `${y}-${mm}-${dd}`;
  }

  const m2 = s.match(/^(\d{1,2})\s*월\s*(\d{1,2})\s*일$/);
  if (m2) {
    const now = new Date();
    const y = now.getFullYear();
    const mm = String(Number(m2[1])).padStart(2, "0");
    const dd = String(Number(m2[2])).padStart(2, "0");
    return `${y}-${mm}-${dd}`;
  }

  return new Date().toISOString().slice(0, 10);
}

function autoResize(el: HTMLTextAreaElement) {
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
}

export default function Consultations() {
  const { user } = useAuth();

  const role = String(user?.role ?? "").toLowerCase();
const isHost = role === "host";
const isAdmin = role === "admin";

// 조회 범위 선택 버튼
const canViewOrganizationDb = isHost;
const canViewTeamDb = isAdmin;
const canSelectDbScope = canViewOrganizationDb || canViewTeamDb;

// 모든 필드 수정·담당자 변경·삭제는 HOST만 가능
const canManageAll = isHost;
const canOverrideRegisteredStatus = isHost;

  const [showAll, setShowAll] = useState(false);
const [showRegistered, setShowRegistered] = useState(false);

   const utils = trpc.useUtils();

  const { data: usersList } = trpc.users.list.useQuery(undefined, {
  enabled: isHost || isAdmin,
});

  const createMut = trpc.consultation.create.useMutation({
    onSuccess: () => {
      Promise.all([utils.consultation.list.invalidate(), utils.consultation.listPage.invalidate()]);
      toast.success("상담 등록 완료");
    },
    onError: (e) => toast.error(e.message),
  });

   const bulkCreateMut = trpc.consultation.bulkCreate.useMutation({
    onSuccess: (data: any) => {
      Promise.all([utils.consultation.list.invalidate(), utils.consultation.listPage.invalidate()]);
      toast.success(`${data?.count ?? 0}건 일괄 등록 완료`);
      setBulkPasteText("");
      setBulkPreviewRows([]);
      setShowBulkPaste(false);
    },
    onError: (e) => toast.error(e.message),
  });

    const importCsvMut = trpc.consultation.importCsv.useMutation({
    onSuccess: (data: any) => {
      Promise.all([utils.consultation.list.invalidate(), utils.consultation.listPage.invalidate()]);
      toast.success(`${data?.count ?? 0}건 CSV 임포트 완료`);
    },
    onError: (e) => toast.error(e.message),
  });

   const updateMut = trpc.consultation.update.useMutation({
    onSuccess: () => {
      Promise.all([utils.consultation.list.invalidate(), utils.consultation.listPage.invalidate()]);
      Promise.all([utils.student.list.invalidate(), utils.student.listPage.invalidate()]);
    },
    onError: (e) => toast.error(e.message),
  });

 const deleteMut = trpc.consultation.delete.useMutation({
  onSuccess: () => {
    Promise.all([utils.consultation.list.invalidate(), utils.consultation.listPage.invalidate()]);
    Promise.all([utils.student.list.invalidate(), utils.student.listPage.invalidate()]);
    toast.success("상담 및 연결된 학생/정산 데이터 삭제 완료");
  },
  onError: (e) => toast.error(e.message),
});

  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [assigneeSearch, setAssigneeSearch] = useState("");
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [csvHasHeader, setCsvHasHeader] = useState(true);

  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [bulkPasteText, setBulkPasteText] = useState("");
  const [bulkPreviewRows, setBulkPreviewRows] = useState<any[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const normalizePhoneInput = (value: string) => {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits.slice(0, 11);
};

  const getUserName = (id: number) => {
    const found = (usersList ?? []).find((u: any) => Number(u.id) === Number(id));
    return (found?.name ?? "").trim() || "-";
  };

  const [newRow, setNewRow] = useState({
    consultDate: new Date().toISOString().slice(0, 10),
    channel: "",
    clientName: "",
    phone: "",
    finalEducation: "",
    desiredCourse: "",
    notes: "",
    status: "상담중",
  });

  const fillInputsFromPaste = (text: string) => {
    const firstLine = text.replace(/\r/g, "").split("\n")[0] ?? "";
    const cols = firstLine.split("\t");

    if (cols.length < 2) return false;

    const get = (idx: number) => cols[idx] ?? "";

    const next = {
      consultDate: toISODate(String(get(0)).trim()),
      channel: String(get(1)),
      clientName: String(get(2)),
      phone: normalizePhoneInput(String(get(3))),
      finalEducation: String(get(4)),
      desiredCourse: String(get(5)),
      notes: String(get(6)),
      status: newRow.status || "상담중",
    };

    const looksLikeHeader =
      String(next.consultDate).includes("상담") ||
      String(next.channel).includes("문의") ||
      String(next.clientName).includes("이름") ||
      String(next.phone).includes("연락처");

    if (looksLikeHeader) return false;

    setNewRow((prev) => ({ ...prev, ...next }));
    return true;
  };

  const parseBulkPasteText = (text: string) => {
    const lines = String(text || "")
      .replace(/\r/g, "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    return lines
      .map((line) => {
        const cols = line.split("\t");
        return {
          channel: String(cols[0] ?? "").trim(),
          clientName: String(cols[1] ?? "").trim(),
          phone: normalizePhoneInput(String(cols[2] ?? "").trim()),
          finalEducation: String(cols[3] ?? "").trim(),
          desiredCourse: String(cols[4] ?? "").trim(),
          notes: String(cols[5] ?? "").trim(),
        };
      })
      .filter(
        (row) =>
          row.channel ||
          row.clientName ||
          row.phone ||
          row.finalEducation ||
          row.desiredCourse ||
          row.notes
      );
  };

  const handleBulkPreview = () => {
    if (!bulkPasteText.trim()) {
      toast.error("붙여넣은 내용이 없습니다");
      return;
    }

    const rows = parseBulkPasteText(bulkPasteText);

    if (!rows.length) {
      toast.error(
        "붙여넣기 형식을 확인하세요. 문의경로~상담내역 6열 탭 구분이어야 합니다."
      );
      return;
    }

    const first = rows[0];
    const looksLikeHeader =
      first &&
      (first.channel.includes("문의경로") ||
        first.clientName.includes("이름") ||
        first.phone.includes("연락처") ||
        first.finalEducation.includes("최종학력") ||
        first.desiredCourse.includes("희망과정") ||
        first.notes.includes("상담내역"));

    const finalRows = looksLikeHeader ? rows.slice(1) : rows;

if (finalRows.length > MAX_BULK_CONSULTATIONS) {
  toast.error(
    `상담DB 일괄등록은 서버 안정성을 위해 1회 최대 ${MAX_BULK_CONSULTATIONS}건까지만 가능합니다. 현재 ${finalRows.length}건입니다.`
  );
  setBulkPreviewRows([]);
  return;
}

setBulkPreviewRows(finalRows);
toast.success(`${finalRows.length}건 미리보기 생성`);
  };

  const handleBulkSave = () => {
    if (!bulkPreviewRows.length) {
      toast.error("먼저 미리보기를 실행하세요");
      return;
    }

    const validRows = bulkPreviewRows.filter(
  (row) => row.phone
);

if (!validRows.length) {
  toast.error("연락처가 있는 행이 없습니다");
  return;
}

if (validRows.length > MAX_BULK_CONSULTATIONS) {
  toast.error(
    `상담DB 일괄등록은 서버 안정성을 위해 1회 최대 ${MAX_BULK_CONSULTATIONS}건까지만 가능합니다. 현재 유효 데이터는 ${validRows.length}건입니다.`
  );
  return;
}

bulkCreateMut.mutate({
      rows: validRows.map((row) => ({
        consultDate: new Date().toISOString().slice(0, 10),
        channel: row.channel,
        clientName: row.clientName,
        phone: row.phone,
        finalEducation: row.finalEducation,
        desiredCourse: row.desiredCourse,
        notes: row.notes,
        status: "상담중",
      })),
    } as any);
  };

  const handleConsultDatePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text");
    if (!text || !text.includes("\t")) return;
    e.preventDefault();

    const ok = fillInputsFromPaste(text);
    if (ok) toast.success("붙여넣기 완료");
    else toast.error("형식 확인: 상담일~상담내역(7칸, 탭구분)");
  };

  const handleAdd = () => {
  if (!newRow.phone) {
    toast.error("연락처는 필수입니다");
    return;
  }

    createMut.mutate({
      ...newRow,
      finalEducation: newRow.finalEducation ?? "",
    });

    setNewRow({
      consultDate: new Date().toISOString().slice(0, 10),
      channel: "",
      clientName: "",
      phone: "",
      finalEducation: "",
      desiredCourse: "",
      notes: "",
      status: "상담중",
    });
     setShowAdd(false);
  };


  const debouncedSearch = useDebouncedListValue(search);
  const debouncedAssignee = useDebouncedListValue(assigneeSearch);
  const pageFilters = {
    showAll: canSelectDbScope && showAll, showRegistered, search: debouncedSearch,
    assigneeFilterIds: debouncedAssignee ? (usersList ?? []).filter((u: any) => getUserName(Number(u.id)).toLowerCase().includes(debouncedAssignee.toLowerCase())).map((u: any) => Number(u.id)) : undefined,
  };
  const pager = useListPagination(JSON.stringify([user?.id, pageFilters]));
  const pageQuery = trpc.consultation.listPage.useQuery({ ...pageFilters, page: pager.page, pageSize: pager.pageSize });
  const { isLoading } = pageQuery;
  const filtered = pageQuery.data?.rows ?? [];

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      setCsvText(text);
      setShowCsvImport(true);
    };
    reader.readAsText(file, "UTF-8");
    e.target.value = "";
  };

  const handleCsvImport = () => {
   if (!csvText.trim()) {
  toast.error("CSV 내용이 없습니다");
  return;
}

const csvLines = csvText
  .replace(/\r/g, "")
  .split("\n")
  .map((line) => line.trim())
  .filter(Boolean);

const dataCount = Math.max(csvLines.length - (csvHasHeader ? 1 : 0), 0);

if (dataCount > MAX_BULK_CONSULTATIONS) {
  toast.error(
    `CSV 임포트는 서버 안정성을 위해 1회 최대 ${MAX_BULK_CONSULTATIONS}건까지만 가능합니다. 현재 ${dataCount}건입니다.`
  );
  return;
}

importCsvMut.mutate({ csvText, hasHeader: csvHasHeader } as any);
    setCsvText("");
    setShowCsvImport(false);
  };

  const handleCellBlur = (id: number, field: string, value: any) => {
  if (!id || typeof id !== "number") return;
  if (value === undefined) return;

  const normalizedValue =
    field === "phone" ? normalizePhoneInput(String(value ?? "")) : value;

  updateMut.mutate({ id, [field]: normalizedValue } as any);
};

  const reassignConsultationMut = trpc.consultation.reassign.useMutation({
    onSuccess: () => {
      toast.success("담당자 변경 완료");
      Promise.all([utils.consultation.list.invalidate(), utils.consultation.listPage.invalidate()]);
      Promise.all([utils.student.list.invalidate(), utils.student.listPage.invalidate()]);
      Promise.all([utils.semester.listAll.invalidate(), utils.semester.listAllPage.invalidate(), utils.semester.approvalPage.invalidate()]);
    },
    onError: (e) => toast.error(e.message),
  });

 const handleStatusChange = (id: number, newStatus: string) => {
  if (newStatus === "등록") {
    toast.error("등록 상태는 승인관리 승인 후 자동으로 변경됩니다.");
    return;
  }

  if (newStatus === "등록예정") {
    if (
      !confirm(
        "상태를 '등록예정'으로 변경하면 학생관리 탭으로 이관되고, 승인관리 승인 후 최종 등록 처리됩니다. 계속하시겠습니까?"
      )
    )
      return;
  }

  if (!id) return;
  if (!newStatus) return;

  updateMut.mutate({ id, status: newStatus } as any);
};


  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">상담 DB</h1>
          <p className="text-sm text-muted-foreground mt-1">
  상담일 클릭 후 Ctrl+V → 상담일~상담내역(7칸) 자동 채움 (공란 유지)
  {" / 상태를 '등록예정'으로 변경하면 학생관리로 이관되고, 승인관리 승인 후 최종 '등록' 처리됩니다."}
  {isHost
  ? " / 기본은 개인 DB, 체크 시 전체 DB 조회"
  : isAdmin
    ? " / 기본은 개인 DB, 체크 시 팀 DB 조회"
    : ""}
</p>
        </div>

        <div className="flex gap-2 flex-wrap">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.tsv,.txt"
            className="hidden"
            onChange={handleCsvFile}
          />

          <Button
            variant="outline"
            size="sm"
            className="gap-1"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-4 w-4" /> CSV 임포트
          </Button>

          <Button
            variant="outline"
            size="sm"
            className="gap-1"
            onClick={() => setShowBulkPaste(true)}
          >
            <FileText className="h-4 w-4" /> 일괄등록
          </Button>

          <Button onClick={() => setShowAdd(true)} size="sm" className="gap-1">
            <Plus className="h-4 w-4" /> 새 상담
          </Button>
        </div>
      </div>

      <Dialog
  open={showCsvImport}
  onOpenChange={(nextOpen) => {
    setShowCsvImport(nextOpen);
  }}
>
  <DialogContent className="max-w-2xl">
    <DialogHeader>
      <DialogTitle className="flex items-center gap-2">
        <FileText className="h-5 w-5" /> CSV 파일 임포트
      </DialogTitle>
      <DialogDescription className="sr-only">
        CSV 내용을 확인하고 상담 데이터를 임포트합니다.
      </DialogDescription>
    </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              열 순서: 상담일,문의경로,이름,연락처,최종학력,희망과정,상담내역,상태(옵션)
            </p>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={csvHasHeader}
                onChange={(e) => setCsvHasHeader(e.target.checked)}
                className="rounded"
              />
              첫 행은 헤더 (건너뛰기)
            </label>
            <textarea
              className="w-full h-48 px-3 py-2 text-sm border rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary font-mono"
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="CSV 내용 미리보기..."
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCsvImport(false)}>
              취소
            </Button>
            <Button onClick={handleCsvImport} disabled={importCsvMut.isPending}>
              {importCsvMut.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : null}
              임포트
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

     <Dialog
  open={showBulkPaste}
  onOpenChange={(nextOpen) => {
    setShowBulkPaste(nextOpen);
  }}
>
  <DialogContent className="max-w-5xl">
    <DialogHeader>
      <DialogTitle className="flex items-center gap-2">
        <FileText className="h-5 w-5" /> 상담DB 일괄등록
      </DialogTitle>
      <DialogDescription className="sr-only">
        탭 구분 텍스트를 붙여넣고 상담 데이터를 일괄 등록합니다.
      </DialogDescription>
    </DialogHeader>

          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              엑셀에서 아래 순서대로 복사해서 붙여넣으세요.
              <br />
              <b>문의경로 → 이름 → 연락처 → 최종학력 → 희망과정 → 상담내역</b>
            </p>

            <textarea
              className="w-full h-40 px-3 py-2 text-sm border rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary font-mono"
              value={bulkPasteText}
              onChange={(e) => setBulkPasteText(e.target.value)}
              placeholder={`맘카페\김철수\t01012345678\t대학교졸업\t사회복지사\t상담 내역`}
            />

            <div className="flex gap-2">
              <Button variant="outline" onClick={handleBulkPreview}>
                미리보기
              </Button>
              <Button
                onClick={handleBulkSave}
                disabled={bulkCreateMut.isPending || bulkPreviewRows.length === 0}
              >
                {bulkCreateMut.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1" />
                ) : null}
                저장
              </Button>
            </div>

            <div className="border rounded-lg overflow-auto max-h-[320px] bg-white">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50 border-b">
                    <th className="text-left px-3 py-2">문의경로</th>
                    <th className="text-left px-3 py-2">이름</th>
                    <th className="text-left px-3 py-2">연락처</th>
                    <th className="text-left px-3 py-2">최종학력</th>
                    <th className="text-left px-3 py-2">희망과정</th>
                    <th className="text-left px-3 py-2">상담내역</th>
                  </tr>
                </thead>
                <tbody>
                  {bulkPreviewRows.length ? (
                    bulkPreviewRows.map((row, idx) => (
                      <tr key={idx} className="border-b align-top">
                        <td className="px-3 py-2">{row.channel || "-"}</td>
                        <td className="px-3 py-2">{row.clientName || "-"}</td>
                        <td className="px-3 py-2">
                          {formatPhone(row.phone) || "-"}
                        </td>
                        <td className="px-3 py-2">{row.finalEducation || "-"}</td>
                        <td className="px-3 py-2">{row.desiredCourse || "-"}</td>
                        <td className="px-3 py-2 whitespace-pre-wrap">
                          {row.notes || "-"}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={6}
                        className="text-center py-8 text-muted-foreground"
                      >
                        미리보기 데이터가 없습니다.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowBulkPaste(false);
                setBulkPasteText("");
                setBulkPreviewRows([]);
              }}
            >
              닫기
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="이름, 연락처, 최종학력, 과정, 상담내역 검색..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 h-9"
        />
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {(isHost || isAdmin) && (
  <Input
    placeholder={isAdmin ? "팀원 검색" : "담당자 검색"}
    value={assigneeSearch}
    onChange={(e) => setAssigneeSearch(e.target.value)}
    className="w-[180px]"
  />
)}

<label className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
  <input
    type="checkbox"
    checked={showRegistered}
    onChange={(e) => setShowRegistered(e.target.checked)}
  />
  등록자 보기
</label>

        {canSelectDbScope && (
  <label className="flex items-center gap-2 text-sm text-muted-foreground ml-1">
    <input
      type="checkbox"
      checked={showAll}
      onChange={(e) => setShowAll(e.target.checked)}
    />

    {isHost ? "전체 DB 보기" : "팀 DB 보기"}
  </label>
)}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="border rounded-lg overflow-x-auto bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 border-b">
                <th className="text-center px-2 py-2.5 font-medium text-muted-foreground w-[50px]">
                  No.
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground w-[120px]">
                  상담일
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground w-[140px]">
                  문의경로
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground w-[100px]">
                  이름
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground w-[130px]">
                  연락처
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground w-[110px]">
                  최종학력
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground w-[160px]">
                  희망과정
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground min-w-[280px]">
                  상담내역
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground w-[90px]">
                  상태
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground w-[90px]">
                  담당자
                </th>
                <th className="w-[40px]"></th>
              </tr>
            </thead>

            <tbody>
              {showAdd && (
                <tr className="border-b bg-blue-50/30 align-top">
                  <td className="px-2 py-2 text-center text-xs text-muted-foreground">
                    -
                  </td>

                  <td className="px-1 py-2">
                    <input
                      type="date"
                      className="w-full px-2 py-1.5 text-sm border rounded bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                      value={newRow.consultDate}
                      onPaste={handleConsultDatePaste}
                      onChange={(e) =>
                        setNewRow({ ...newRow, consultDate: e.target.value })
                      }
                    />
                  </td>

                  <td className="px-1 py-2">
                    <input
                      className="w-full px-2 py-1.5 text-sm border rounded bg-white focus:outline-none focus:ring-1 focus:ring-primary whitespace-nowrap"
                      placeholder="경로 입력"
                      value={newRow.channel}
                      onChange={(e) =>
                        setNewRow({ ...newRow, channel: e.target.value })
                      }
                    />
                  </td>

                  <td className="px-1 py-2">
                    <input
                      className="w-full px-2 py-1.5 text-sm border rounded bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                      placeholder="이름"
                      value={newRow.clientName}
                      onChange={(e) =>
                        setNewRow({ ...newRow, clientName: e.target.value })
                      }
                    />
                  </td>

                  <td className="px-1 py-2">
                    <input
  className="w-full px-2 py-1.5 text-sm border rounded bg-white focus:outline-none focus:ring-1 focus:ring-primary"
  placeholder="010-1234-5678"
  inputMode="numeric"
  value={formatPhone(newRow.phone)}
  onChange={(e) =>
    setNewRow({
      ...newRow,
      phone: normalizePhoneInput(e.target.value),
    })
  }
  maxLength={20}
/>
                  </td>

                  <td className="px-1 py-2">
                    <input
                      className="w-full px-2 py-1.5 text-sm border rounded bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                      placeholder="최종학력"
                      value={newRow.finalEducation}
                      onChange={(e) =>
                        setNewRow({
                          ...newRow,
                          finalEducation: e.target.value,
                        })
                      }
                    />
                  </td>

                  <td className="px-1 py-2">
                    <input
                      className="w-full px-2 py-1.5 text-sm border rounded bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                      placeholder="희망과정"
                      value={newRow.desiredCourse}
                      onChange={(e) =>
                        setNewRow({
                          ...newRow,
                          desiredCourse: e.target.value,
                        })
                      }
                    />
                  </td>

                  <td className="px-1 py-2">
                    <AutoGrowTextarea
                      value={newRow.notes}
                      placeholder="상담내역"
                      onChange={(v) => setNewRow({ ...newRow, notes: v })}
                      className="w-full text-sm border rounded bg-white focus:outline-none focus:ring-1 focus:ring-primary px-2 py-1.5"
                    />
                  </td>

                  <td className="px-1 py-2">
                    <input
                      className="w-full px-2 py-1.5 text-sm border rounded bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                      value={newRow.status}
                      onChange={(e) =>
                        setNewRow({ ...newRow, status: e.target.value })
                      }
                    />
                  </td>

                  <td className="px-3 py-2 text-xs text-muted-foreground whitespace-nowrap">
                    {user?.name || "-"}
                  </td>

                  <td className="px-1 py-2">
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={handleAdd}
                      >
                        저장
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-1 text-xs text-muted-foreground"
                        onClick={() => setShowAdd(false)}
                      >
                        취소
                      </Button>
                    </div>
                  </td>
                </tr>
              )}

              {filtered.map((item: any, idx: number) => (
                <InlineRow
  key={item.id}
  item={item}
  rowNum={(pager.page - 1) * pager.pageSize + idx + 1}
  canManageAll={canManageAll}
  isHost={isHost}
currentUserId={Number(user?.id || 0)}
currentUserName={String(user?.name || "")}
canOverrideRegisteredStatus={canOverrideRegisteredStatus}
                  usersList={usersList || []}
                  getUserName={getUserName}
                  onBlur={handleCellBlur}
                  onStatusChange={handleStatusChange}
                  onDelete={(id) => {
  if (!canManageAll) return;

  if (
    confirm(
      "이 상담을 삭제하면 연결된 학생 / 학기 / 실습 / 민간자격증 / 환불 / 정산 데이터까지 모두 함께 삭제됩니다.\n\n정말 삭제하시겠습니까?"
    )
  ) {
    deleteMut.mutate({ id } as any);
  }
}}
                  onReassign={(id, assigneeId) =>
                    reassignConsultationMut.mutate({ id, assigneeId })
                  }
                  normalizePhoneInput={normalizePhoneInput}
                />
              ))}

              {!filtered.length && !showAdd && (
                <tr>
                  <td
                    colSpan={11}
                    className="text-center py-8 text-muted-foreground text-sm"
                  >
                    상담 기록이 없습니다.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <ListPagination {...pager} total={pageQuery.data?.total ?? 0} loading={pageQuery.isFetching} error={pageQuery.isError} />
    </div>
  );
}

function InlineRow({
  item,
  rowNum,
  canManageAll,
  isHost,
  currentUserId,
  currentUserName,
  canOverrideRegisteredStatus,
  usersList,
  getUserName,
  onBlur,
  onStatusChange,
  onDelete,
  onReassign,
  normalizePhoneInput,
}: {
  item: any;
  rowNum: number;
  canManageAll: boolean;
isHost: boolean;
currentUserId: number;
currentUserName: string;
canOverrideRegisteredStatus: boolean;
  usersList: any[];
  getUserName: (id: number) => string;
  onBlur: (id: number, field: string, value: string) => void;
  onStatusChange: (id: number, status: string) => void;
  onDelete: (id: number) => void;
  onReassign: (id: number, assigneeId: number) => void;
  normalizePhoneInput: (v: string) => string;
}) {
  const dateStr = item.consultDate
    ? typeof item.consultDate === "string"
      ? item.consultDate.slice(0, 10)
      : new Date(item.consultDate).toISOString().slice(0, 10)
    : "";

  const isRegistered = item.status === "등록";
const isPendingRegister = item.status === "등록예정";

const isOwnConsultation =
  Number(item.assigneeId) === Number(currentUserId);

// 상담일·문의경로·연락처
// HOST만 수정 가능
const canEditCoreFields = isHost;

// 이름
// HOST는 항상 수정 가능
// ADMIN / STAFF는 본인 상담이며 값이 비어 있을 때만 최초 입력 가능
const canEditClientName =
  isHost ||
  (
    isOwnConsultation &&
    !String(item.clientName || "").trim()
  );

// 최종학력
const canEditFinalEducation =
  isHost ||
  (
    isOwnConsultation &&
    !String(item.finalEducation || "").trim()
  );

// 희망과정
const canEditDesiredCourse =
  isHost ||
  (
    isOwnConsultation &&
    !String(item.desiredCourse || "").trim()
  );

// 상담내역·상태
// HOST 또는 해당 상담 담당자 본인만 수정 가능
const canEditNotesAndStatus =
  isHost || isOwnConsultation;

const canDelete = canManageAll;

  return (
    <tr
  className={`border-b hover:bg-muted/20 group align-top ${
    isRegistered
      ? "bg-emerald-50/30"
      : isPendingRegister
      ? "bg-amber-50/40"
      : ""
  }`}
>
      <td className="px-2 py-2 text-center text-xs text-muted-foreground font-mono">
        {rowNum}
      </td>

      <td className="px-1 py-2">
        <EditableCell
          value={dateStr}
          onBlur={(v) => onBlur(item.id, "consultDate", v)}
          type="date"
          disabled={!canEditCoreFields}
        />
      </td>

      <td className="px-1 py-2">
        <EditableCell
          value={item.channel || ""}
          onBlur={(v) => onBlur(item.id, "channel", v)}
          className="whitespace-nowrap"
          disabled={!canEditCoreFields}
        />
      </td>

      <td className="px-1 py-2">
        <EditableCell
  value={item.clientName || ""}
  onBlur={(v) => onBlur(item.id, "clientName", v)}
  disabled={!canEditClientName}
/>
      </td>

      <td className="px-1 py-2">
        <EditableCell
  value={formatPhone(item.phone)}
  onBlur={(v) => onBlur(item.id, "phone", normalizePhoneInput(v))}
  transform={normalizePhoneInput}
  maxLength={20}
  disabled={!canEditCoreFields}
/>
      </td>

      <td className="px-1 py-2">
  <EditableCell
    value={item.finalEducation || ""}
    onBlur={(v) => onBlur(item.id, "finalEducation", v)}
    disabled={!canEditFinalEducation}
  />
</td>

      <td className="px-1 py-2">
        <EditableCell
          value={item.desiredCourse || ""}
          onBlur={(v) => onBlur(item.id, "desiredCourse", v)}
          disabled={!canEditDesiredCourse}
        />
      </td>

      <td className="px-1 py-2">
        
<div className="space-y-1.5">
  {Array.isArray(item.duplicateOwners) &&
    item.duplicateOwners.length > 0 && (
      <div className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs text-amber-900">
        <div className="font-semibold mb-1">
          ⚠ 중복 상담 회원
        </div>

        <div className="text-amber-800">
          동일한 연락처로 등록된 상담이 있습니다.
        </div>

        {item.duplicateOwners.map(
          (
            owner: {
              teamName: string;
              assigneeName: string;
            },
            index: number
          ) => (
            <div key={index} className="mt-1 font-medium">
              {owner.teamName} · {owner.assigneeName}
            </div>
          )
        )}
      </div>
    )}

  <InlineNotesCell
    value={item.notes || ""}
    onCommit={(v) => onBlur(item.id, "notes", v)}
    disabled={!canEditNotesAndStatus}
  />
</div>

      </td>

      <td className="px-1 py-2">
        <StatusCell
  value={item.status || "상담중"}
  onChange={(v) => onStatusChange(item.id, v)}
  locked={
    !canEditNotesAndStatus ||
    (item.status === "등록" &&
      !canOverrideRegisteredStatus)
  }
/>
      </td>

      <td className="px-3 py-2 text-xs text-muted-foreground whitespace-nowrap">
        {canManageAll ? (
          <select
            className="text-xs border rounded px-2 py-1 bg-white"
            value={String(item.assigneeId)}
            onChange={(e) => onReassign(item.id, Number(e.target.value))}
          >
            {usersList.map((u: any) => (
              <option key={u.id} value={u.id}>
                {u.name || "이름없음"}
              </option>
            ))}
          </select>
        ) : (
  Number(item.assigneeId) === Number(currentUserId)
    ? currentUserName || "-"
    : getUserName(Number(item.assigneeId))
)}
      </td>

      <td className="px-1 py-2">
        <button
          className={`transition-opacity p-1 rounded ${
            canDelete
              ? "opacity-0 group-hover:opacity-100 hover:bg-red-50"
              : "cursor-not-allowed"
          }`}
          onClick={() => canDelete && onDelete(item.id)}
          disabled={!canDelete}
          title={canDelete ? "삭제" : "호스트만 삭제할 수 있습니다."}
        >
          <Trash2
            className={`h-3.5 w-3.5 ${
              canDelete ? "text-red-400" : "text-gray-300"
            }`}
          />
        </button>
      </td>
    </tr>
  );
}

function StatusCell({
  value,
  onChange,
  locked = false,
}: {
  value: string;
  onChange: (v: string) => void;
  locked?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const statuses = ["상담중", "상담완료", "등록예정", "보류", "미등록"];

  const statusColor = (s: string) => {
  switch (s) {
    case "등록":
      return "bg-emerald-100 text-emerald-700";
    case "등록예정":
      return "bg-amber-100 text-amber-700";
    case "상담완료":
      return "bg-blue-100 text-blue-700";
    case "보류":
      return "bg-orange-100 text-orange-700";
    case "미등록":
      return "bg-gray-200 text-gray-600";
    default:
      return "bg-indigo-100 text-indigo-700";
  }
};

  if (editing) {
    return (
      <div className="relative">
        <select
          className="w-full px-2 py-1 text-sm border rounded bg-white focus:outline-none focus:ring-1 focus:ring-primary"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setEditing(false);
          }}
          onBlur={() => setEditing(false)}
          autoFocus
        >
          {statuses.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
  <div
    className={`px-1 py-1 ${locked ? "cursor-not-allowed" : "cursor-pointer"}`}
    onClick={() => {
      if (!locked) setEditing(true);
    }}
    title={locked ? "승인 완료 상태는 여기서 변경할 수 없습니다." : ""}
  >
    <Badge className={`${statusColor(value)} text-[11px] font-normal`}>
      {value}
    </Badge>
  </div>
);
}

function EditableCell({
  value,
  onBlur,
  type = "text",
  transform,
  maxLength,
  className,
  disabled = false,
}: {
  value: string;
  onBlur: (v: string) => void;
  type?: string;
  transform?: (v: string) => string;
  maxLength?: number;
  className?: string;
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
    const next = localVal ?? "";
    if (next !== (value ?? "")) onBlur(next);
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
        className={`w-full px-2 py-1.5 text-sm border rounded bg-white text-black focus:outline-none focus:ring-1 focus:ring-primary ${
          className ?? ""
        }`}
        value={localVal}
        onChange={(e) =>
          setLocalVal(transform ? transform(e.target.value) : e.target.value)
        }
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        maxLength={maxLength}
      />
    );
  }

  return (
    <div
      className={`px-2 py-1.5 text-sm text-black rounded min-h-[32px] flex items-center ${
        disabled ? "cursor-not-allowed" : "cursor-text hover:bg-muted/30"
      } ${className ?? ""}`}
      onClick={() => {
        if (!disabled) setEditing(true);
      }}
      title={
  disabled
    ? "일반 항목은 호스트만 수정할 수 있습니다."
    : value || ""
}
    >
      {value || <span className="text-muted-foreground/40">-</span>}
    </div>
  );
}

function InlineNotesCell({
  value,
  onCommit,
  disabled = false,
}: {
  value: string;
  onCommit: (v: string) => void;
  disabled?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [local, setLocal] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => setLocal(value), [value]);

  useEffect(() => {
    if (editing && ref.current) {
      ref.current.focus();
      autoResize(ref.current);
    }
  }, [editing]);

  const commit = () => {
    setEditing(false);
    if (local !== value) onCommit(local);
  };

  if (!editing || disabled) {
  return (
    <div
      className={`px-2 py-1.5 text-sm rounded min-h-[32px] whitespace-pre-wrap ${
        disabled
          ? "cursor-not-allowed"
          : "cursor-text hover:bg-muted/30"
      }`}
      onClick={() => {
        if (!disabled) {
          setEditing(true);
        }
      }}
      title={
        disabled
          ? "본인 담당 상담만 수정할 수 있습니다."
          : "클릭하여 편집"
      }
    >
        {value ? value : <span className="text-muted-foreground/40">-</span>}
      </div>
    );
  }

  return (
    <textarea
      ref={ref}
      className="w-full text-sm border rounded bg-white focus:outline-none focus:ring-1 focus:ring-primary px-2 py-1.5 resize-none"
      value={local}
      onChange={(e) => {
        setLocal(e.target.value);
        autoResize(e.target);
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setLocal(value);
          setEditing(false);
        }
      }}
      placeholder="상담내역 입력..."
      rows={1}
    />
  );
}

function AutoGrowTextarea({
  value,
  onChange,
  className,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
  placeholder?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (ref.current) autoResize(ref.current);
  }, [value]);

  return (
    <textarea
      ref={ref}
      className={`resize-none ${className ?? ""}`}
      value={value}
      placeholder={placeholder}
      rows={1}
      onChange={(e) => {
        onChange(e.target.value);
        autoResize(e.target);
      }}
    />
  );
}