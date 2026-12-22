import { ListPagination, useListPagination } from "@/components/ListPagination";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, X, ShieldAlert, Paperclip, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { useLocation } from "wouter";

function formatCurrency(amount: number | string | null | undefined) {
  if (!amount) return "-";
  const n = typeof amount === "string" ? Number(amount) : amount;
  if (isNaN(n) || n === 0) return "-";
  return new Intl.NumberFormat("ko-KR").format(n) + "원";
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

export default function Approvals() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();

const organizationSlug =
  (user as any)?.organizationSlug ||
  (user as any)?.organization?.slug ||
  window.location.pathname.split("/").filter(Boolean)[0] ||
  "";

const withOrgPath = (path: string) => {
  const cleanPath = String(path || "").trim();

  if (!cleanPath) {
    return organizationSlug ? `/${organizationSlug}` : "/";
  }

  if (!organizationSlug) {
    return cleanPath;
  }

  if (cleanPath === "/") {
    return `/${organizationSlug}`;
  }

  if (cleanPath.startsWith(`/${organizationSlug}/`)) {
    return cleanPath;
  }

   return `/${organizationSlug}${cleanPath.startsWith("/") ? cleanPath : `/${cleanPath}`}`;
};


const enabled = user?.role === "admin" || user?.role === "host" || user?.role === "superhost";
const scopeKey = JSON.stringify([organizationSlug, user?.id]);
const pendingPager = useListPagination(scopeKey);
const approvedPager = useListPagination(scopeKey);
const rejectedPager = useListPagination(scopeKey);
const refundPager = useListPagination(scopeKey);
const pendingQuery = trpc.semester.approvalPage.useQuery({page:pendingPager.page,pageSize:pendingPager.pageSize,approvalStatus:"대기"}, {enabled});
const approvedQuery = trpc.semester.approvalPage.useQuery({page:approvedPager.page,pageSize:approvedPager.pageSize,approvalStatus:"승인"}, {enabled});
const rejectedQuery = trpc.semester.approvalPage.useQuery({page:rejectedPager.page,pageSize:rejectedPager.pageSize,approvalStatus:"불승인"}, {enabled});
const refundQuery = trpc.refund.listPendingPage.useQuery({page:refundPager.page,pageSize:refundPager.pageSize}, {enabled: enabled && user?.role !== "superhost"});
const { data: allUsers } = trpc.users.list.useQuery();
const pendingRefunds = refundQuery.data?.rows ?? [];
const pendingSemesters = pendingQuery.data?.rows ?? [];
const approvedSemesters = approvedQuery.data?.rows ?? [];
const rejectedSemesters = rejectedQuery.data?.rows ?? [];

  const approveSemesterMutation = trpc.semester.approve.useMutation({
  onSuccess: async () => {
    await Promise.all([
      Promise.all([utils.semester.listAll.invalidate(), utils.semester.listAllPage.invalidate(), utils.semester.approvalPage.invalidate(), utils.semester.listUnpaidForCurrentFilter.invalidate()]),
      Promise.all([utils.student.list.invalidate(), utils.student.listPage.invalidate()]),
      utils.dashboard.stats.invalidate(),
      utils.dashboard.totalStats.invalidate(),
      utils.settlement.report.invalidate(),
      utils.settlement.entries.invalidate(),
    ]);
    toast.success("학기 승인 상태가 변경되었습니다.");
  },
  onError: (e) => toast.error(e.message),
});

   const approveRefundMutation = trpc.refund.approve.useMutation({
 onSuccess: async () => {
  await Promise.all([
    Promise.all([utils.refund.listPending.invalidate(), utils.refund.listPendingPage.invalidate()]),
    Promise.all([utils.student.list.invalidate(), utils.student.listPage.invalidate()]),
    utils.dashboard.stats.invalidate(),
    utils.dashboard.totalStats.invalidate(),
    Promise.all([utils.semester.listAll.invalidate(), utils.semester.listAllPage.invalidate(), utils.semester.approvalPage.invalidate(), utils.semester.listUnpaidForCurrentFilter.invalidate()]),
    utils.settlement.report.invalidate(),
    utils.settlement.entries.invalidate(),
  ]);
  toast.success("환불 승인 처리되었습니다.");
},
  onError: (e) => toast.error(e.message),
});

  const rejectRefundMutation = trpc.refund.reject.useMutation({
  onSuccess: async () => {
  await Promise.all([
    Promise.all([utils.refund.listPending.invalidate(), utils.refund.listPendingPage.invalidate()]),
    Promise.all([utils.student.list.invalidate(), utils.student.listPage.invalidate()]),
    utils.dashboard.stats.invalidate(),
    utils.dashboard.totalStats.invalidate(),
    Promise.all([utils.semester.listAll.invalidate(), utils.semester.listAllPage.invalidate(), utils.semester.approvalPage.invalidate(), utils.semester.listUnpaidForCurrentFilter.invalidate()]),
    utils.settlement.report.invalidate(),
    utils.settlement.entries.invalidate(),
  ]);
  toast.success("환불 불승인 처리되었습니다.");
},
  onError: (e) => toast.error(e.message),
});

  const userMap = new Map(allUsers?.map((u: any) => [u.id, u.name || "이름없음"]) ?? []);

  const isAdminOrHost =
  user?.role === "admin" ||
  user?.role === "host" ||
  user?.role === "superhost";

const askRejectionReason = (title: string) => {
  const reason = window.prompt(`${title}\n\n불허가/반려 사유를 입력하세요.`);
  if (reason === null) return null;

  const trimmed = reason.trim();
  if (!trimmed) {
    toast.error("불허가 사유는 필수입니다.");
    return null;
  }

  return trimmed;
};

const handleRejectSemester = (sem: any) => {
  const rejectionReason = askRejectionReason("학기 불승인 처리");
  if (!rejectionReason) return;

  approveSemesterMutation.mutate({
    id: Number(sem.id),
    approvalStatus: "불승인",
    rejectionReason,
  } as any);
};

const handleRejectRefund = (r: any) => {
  const rejectionReason = askRejectionReason("환불 불승인 처리");
  if (!rejectionReason) return;

  rejectRefundMutation.mutate({
    id: Number(r.id),
    rejectionReason,
  } as any);
};

  if (!isAdminOrHost) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <ShieldAlert className="h-12 w-12 text-muted-foreground" />
        <p className="text-muted-foreground">관리자 또는 호스트만 접근할 수 있습니다.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">승인 관리</h1>
        <p className="text-muted-foreground mt-1">
  상담DB에서 등록예정으로 이관된 학생을 최종 승인/불승인 처리합니다. 학생 승인이 완료되어야 등록 확정, 매출 반영, 학기별 예정표 반영이 진행됩니다.
</p>
      </div>

      {/* 학생 승인 대기 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            학기 승인 대기
            {(pendingQuery.data?.total ?? 0) > 0 && (
              <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                {pendingQuery.data?.total ?? 0}건
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
  <tr className="border-b bg-muted/50">
    <th className="px-4 py-2.5 text-left">이름</th>
    <th className="px-4 py-2.5 text-left">연락처</th>
    <th className="px-4 py-2.5 text-left">과정</th>
    <th className="px-4 py-2.5 text-left">학기</th>
    <th className="px-4 py-2.5 text-left">개강일</th>
    <th className="px-4 py-2.5 text-left">교육원</th>
    <th className="px-4 py-2.5 text-right">결제금액</th>
    <th className="px-4 py-2.5 text-left">담당자</th>
    <th className="px-4 py-2.5 text-center">현재상태</th>
    <th className="px-4 py-2.5 text-right">처리</th>
  </tr>
</thead>
              <tbody>
                {pendingSemesters.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-muted-foreground">
                      승인 대기 학기가 없습니다.
                    </td>
                  </tr>
                ) : (
                  pendingSemesters.map((sem: any) => (
  <tr key={sem.id} className="border-b last:border-0 hover:bg-muted/20">
    <td className="px-4 py-3">
      <button
        className="font-medium text-primary hover:underline"
        onClick={() => setLocation(withOrgPath(`/students/${sem.studentId}`))}
      >
        {sem.clientName}
      </button>
    </td>
    <td className="px-4 py-3 text-muted-foreground">{sem.phone || "-"}</td>
    <td className="px-4 py-3">{sem.primaryCourse || sem.course || "-"}</td>
    <td className="px-4 py-3">{sem.semesterOrder}학기</td>
    <td className="px-4 py-3">{formatDate(sem.actualStartDate)}</td>
    <td className="px-4 py-3">
  {sem.institutionDisplayName || sem.institution || sem.actualInstitution || sem.plannedInstitution || "-"}
</td>
    <td className="px-4 py-3 text-right font-medium">
      {formatCurrency(sem.actualAmount)}
    </td>
    <td className="px-4 py-3 text-muted-foreground">
      {userMap.get(sem.assigneeId) || "-"}
    </td>
    <td className="px-4 py-3 text-center">
      <Badge className="bg-amber-100 text-amber-700 text-[10px]">등록예정</Badge>
    </td>
    <td className="px-4 py-3 text-right">
      <div className="flex items-center justify-end gap-2">
        <Button
          size="sm"
          variant="outline"
          className="gap-1 text-emerald-600 border-emerald-200 hover:bg-emerald-50 h-8"
          onClick={() =>
            approveSemesterMutation.mutate({
              id: Number(sem.id),
              approvalStatus: "승인",
            })
          }
          disabled={approveSemesterMutation.isPending}
        >
          <Check className="h-3.5 w-3.5" /> 승인
        </Button>

        <Button
          size="sm"
          variant="outline"
          className="gap-1 text-red-600 border-red-200 hover:bg-red-50 h-8"
          onClick={() => handleRejectSemester(sem)}
          disabled={approveSemesterMutation.isPending}
        >
          <X className="h-3.5 w-3.5" /> 불승인
        </Button>
      </div>
    </td>
  </tr>
))
                )}
              </tbody>
            </table>
          </div>
          <ListPagination {...pendingPager} total={pendingQuery.data?.total ?? 0} loading={pendingQuery.isFetching} error={pendingQuery.isError} />
        </CardContent>
      </Card>

      {/* 환불 승인 대기 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-red-500" />
            환불 승인 대기
            {(refundQuery.data?.total ?? 0) > 0 && (
              <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
                {refundQuery.data?.total ?? 0}건
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
<div className="px-4 py-3 text-xs text-amber-700 bg-amber-50 border-b border-amber-100">
  여기서 승인된 학생만 최종 등록으로 확정됩니다. 상세페이지의 입력완료/결제입력은 사전 입력 데이터이며, 최종 확정 기준은 승인관리 승인입니다.
</div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
  <tr className="border-b bg-muted/50">
    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">학생</th>
    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">학기</th>
    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">환불일</th>
    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">환불유형</th>
    <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">환불금액</th>
    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">사유</th>
    <th className="px-4 py-2.5 text-center font-medium text-muted-foreground">첨부</th>
    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">담당자</th>
    <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">처리</th>
  </tr>
</thead>
              <tbody>
                {!pendingRefunds?.length ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
                      환불 승인 대기 건이 없습니다.
                    </td>
                  </tr>
                ) : (
                  pendingRefunds.map((r: any) => (
                    <tr key={r.id} className="border-b last:border-0 hover:bg-muted/20">
                      <td className="px-4 py-3">
  <button
    className="font-medium text-primary hover:underline"
    onClick={() => setLocation(withOrgPath(`/students/${r.studentId}`))}
  >
    {r.clientName || `학생 #${r.studentId}`}
  </button>
</td>

<td className="px-4 py-3 text-muted-foreground">
  {r.semesterOrder
    ? `${r.semesterOrder}학기`
    : "-"}
  {(r.actualStartDate || r.plannedMonth) && (
    <div className="text-[11px] text-muted-foreground/70">
      {r.actualStartDate
        ? formatDate(r.actualStartDate)
        : r.plannedMonth
        ? String(r.plannedMonth).length === 6
          ? `${String(r.plannedMonth).slice(0, 4)}-${String(r.plannedMonth).slice(4)}`
          : String(r.plannedMonth)
        : ""}
    </div>
  )}
</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(r.refundDate)}</td>
                      <td className="px-4 py-3">{r.refundType || "-"}</td>
                      <td className="px-4 py-3 text-right font-medium text-red-600">
                        -{formatCurrency(r.refundAmount)}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{r.reason || "-"}</td>
                      <td className="px-4 py-3 text-center">
                        {r.attachmentUrl ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 gap-1"
                            onClick={() => window.open(r.attachmentUrl, "_blank")}
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                            보기
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {userMap.get(r.assigneeId) || "-"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 text-emerald-600 border-emerald-200 hover:bg-emerald-50 h-8"
                            onClick={() => 
approveRefundMutation.mutate({ id: Number(r.id) })
}
                            disabled={approveRefundMutation.isPending}
                          >
                            <Check className="h-3.5 w-3.5" /> 승인
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 text-red-600 border-red-200 hover:bg-red-50 h-8"
                            onClick={() => handleRejectRefund(r)}
                            disabled={rejectRefundMutation.isPending}
                          >
                            <X className="h-3.5 w-3.5" /> 불승인
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <ListPagination {...refundPager} total={refundQuery.data?.total ?? 0} loading={refundQuery.isFetching} error={refundQuery.isError} />
        </CardContent>
      </Card>

      {/* 승인 완료 학기 */}
<Card>
  <CardHeader className="pb-3">
    <CardTitle className="text-base flex items-center gap-2">
      학기 승인 완료
      <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
        {approvedQuery.data?.total ?? 0}건
      </Badge>
    </CardTitle>
  </CardHeader>
  <CardContent className="p-0">
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="px-4 py-2.5 text-left">이름</th>
            <th className="px-4 py-2.5 text-left">연락처</th>
            <th className="px-4 py-2.5 text-left">과정</th>
            <th className="px-4 py-2.5 text-left">학기</th>
            <th className="px-4 py-2.5 text-left">개강일</th>
            <th className="px-4 py-2.5 text-left">교육원</th>
            <th className="px-4 py-2.5 text-right">결제금액</th>
            <th className="px-4 py-2.5 text-left">담당자</th>
            <th className="px-4 py-2.5 text-center">현재상태</th>
            <th className="px-4 py-2.5 text-right">변경</th>
          </tr>
        </thead>
        <tbody>
          {approvedSemesters.length === 0 ? (
            <tr>
              <td colSpan={10} className="px-4 py-8 text-center text-muted-foreground">
                승인 완료 학기가 없습니다.
              </td>
            </tr>
          ) : (
            approvedSemesters.map((sem: any) => (
              <tr key={sem.id} className="border-b last:border-0 hover:bg-muted/20">
                <td className="px-4 py-3">
                  <button
                    className="font-medium text-primary hover:underline"
                    onClick={() => setLocation(withOrgPath(`/students/${sem.studentId}`))}
                  >
                    {sem.clientName}
                  </button>
                </td>
                <td className="px-4 py-3 text-muted-foreground">{sem.phone || "-"}</td>
                <td className="px-4 py-3">{sem.primaryCourse || sem.course || "-"}</td>
                <td className="px-4 py-3">{sem.semesterOrder}학기</td>
                <td className="px-4 py-3">{formatDate(sem.actualStartDate)}</td>
                <td className="px-4 py-3">
  {sem.institutionDisplayName || sem.institution || sem.actualInstitution || sem.plannedInstitution || "-"}
</td>
                <td className="px-4 py-3 text-right font-medium">
                  {formatCurrency(sem.actualAmount)}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {userMap.get(sem.assigneeId) || "-"}
                </td>
                <td className="px-4 py-3 text-center">
                  <Badge className="bg-emerald-100 text-emerald-700 text-[10px]">등록</Badge>
                </td>
                <td className="px-4 py-3 text-right">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-600 text-xs h-7"
                    onClick={() => handleRejectSemester(sem)}
                    disabled={approveSemesterMutation.isPending}
                  >
                    불승인으로 변경
                  </Button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
          <ListPagination {...approvedPager} total={approvedQuery.data?.total ?? 0} loading={approvedQuery.isFetching} error={approvedQuery.isError} />
  </CardContent>
</Card>

      {/* 학기 불승인 */}
{((rejectedQuery.data?.total ?? 0) > 0 || rejectedQuery.isError) && (
  <Card>
    <CardHeader className="pb-3">
      <CardTitle className="text-base flex items-center gap-2">
        학기 불승인
        <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
          {rejectedQuery.data?.total ?? 0}건
        </Badge>
      </CardTitle>
    </CardHeader>
    <CardContent className="p-0">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-4 py-2.5 text-left">이름</th>
              <th className="px-4 py-2.5 text-left">연락처</th>
              <th className="px-4 py-2.5 text-left">과정</th>
              <th className="px-4 py-2.5 text-left">학기</th>
              <th className="px-4 py-2.5 text-left">개강일</th>
              <th className="px-4 py-2.5 text-left">교육원</th>
              <th className="px-4 py-2.5 text-right">결제금액</th>
              <th className="px-4 py-2.5 text-left">담당자</th>
              <th className="px-4 py-2.5 text-center">현재상태</th>
              <th className="px-4 py-2.5 text-right">변경</th>
            </tr>
          </thead>
          <tbody>
            {rejectedSemesters.map((sem: any) => (
              <tr key={sem.id} className="border-b last:border-0 hover:bg-muted/20">
                <td className="px-4 py-3">
                  <button
                    className="font-medium text-primary hover:underline"
                    onClick={() => setLocation(withOrgPath(`/students/${sem.studentId}`))}
                  >
                    {sem.clientName}
                  </button>
                </td>
                <td className="px-4 py-3 text-muted-foreground">{sem.phone || "-"}</td>
                <td className="px-4 py-3">{sem.primaryCourse || sem.course || "-"}</td>
                <td className="px-4 py-3">{sem.semesterOrder}학기</td>
                <td className="px-4 py-3">{formatDate(sem.actualStartDate)}</td>
                <td className="px-4 py-3">
  {sem.institutionDisplayName || sem.institution || sem.actualInstitution || sem.plannedInstitution || "-"}
</td>
                <td className="px-4 py-3 text-right font-medium">
                  {formatCurrency(sem.actualAmount)}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {userMap.get(sem.assigneeId) || "-"}
                </td>
                <td className="px-4 py-3 text-center">
                  <Badge className="bg-red-100 text-red-700 text-[10px]">불승인</Badge>
                </td>
                <td className="px-4 py-3 text-right">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-emerald-600 text-xs h-7"
                    onClick={() =>
                      approveSemesterMutation.mutate({
                        id: Number(sem.id),
                        approvalStatus: "승인",
                      })
                    }
                    disabled={approveSemesterMutation.isPending}
                  >
                    승인으로 변경
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
          <ListPagination {...rejectedPager} total={rejectedQuery.data?.total ?? 0} loading={rejectedQuery.isFetching} error={rejectedQuery.isError} />
    </CardContent>
  </Card>
)}
    </div>
  );
}