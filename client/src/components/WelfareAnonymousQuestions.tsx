import { useState, type FormEvent } from "react";
import { trpc } from "@/lib/trpc";

import {
  MessageCircle,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

type Status = "pending" | "published" | "hidden";

type Draft = {
  id?: number;
  question: string;
  answer: string;
  status: Status;
};

const statusLabels: Record<Status, string> = {
  pending: "검토 대기",
  published: "공개",
  hidden: "숨김",
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-[14px] text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

export default function WelfareAnonymousQuestions() {

  const utils = trpc.useUtils();

  const [question, setQuestion] = useState("");
  const [website, setWebsite] = useState("");
  const [notice, setNotice] = useState("");

  const [manageOpen, setManageOpen] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);

  const [manageNotice, setManageNotice] = useState("");

  const [publicStack, setPublicStack] =
    useState<number[]>([]);

  const [adminStack, setAdminStack] =
    useState<number[]>([]);

  // 관리자 권한 확인
  const permission =
    trpc.welfareQuestions.canManage.useQuery(
      undefined,
      {
        retry: false,
        refetchOnWindowFocus: true,
      }
    );

  const canManage =
    permission.data?.allowed === true;

  // 공개 게시글
  const publicList =
    trpc.welfareQuestions.list.useQuery({
      beforeId: publicStack[publicStack.length - 1],
    });

  // 관리자 게시글
  const manageList =
    trpc.welfareQuestions.manageList.useQuery(
      {
        beforeId: adminStack[adminStack.length - 1],
      },
      {
        enabled: canManage && manageOpen,
        retry: false,
      }
    );

  const submit =
    trpc.welfareQuestions.submit.useMutation();

  const create =
    trpc.welfareQuestions.create.useMutation();

  const update =
    trpc.welfareQuestions.update.useMutation();

  const remove =
    trpc.welfareQuestions.remove.useMutation();

  const seedExamples =
    trpc.welfareQuestions.seedExamples.useMutation();

  const busy =
    create.isPending ||
    update.isPending ||
    remove.isPending ||
    seedExamples.isPending;

  async function refresh() {

    await Promise.all([
      utils.welfareQuestions.list.invalidate(),
      utils.welfareQuestions.manageList.invalidate(),
    ]);

  }

  // 익명 질문 등록
  async function handleSubmit(e: FormEvent) {

    e.preventDefault();

    if (
      question.trim().length < 5 ||
      submit.isPending
    ) return;

    setNotice("");

    try {

      await submit.mutateAsync({
        question: question.trim(),
        website,
      });

      setQuestion("");
      setWebsite("");

      setNotice(
        "질문이 등록되었습니다. 담당자 확인 후 게시판에 공개됩니다."
      );

    } catch (err) {

      setNotice(
        err instanceof Error
          ? err.message
          : "질문 등록에 실패했습니다."
      );

    }
  }

  // 운영자 게시글 저장
  async function handleSave(e: FormEvent) {

    e.preventDefault();

    if (!draft || !canManage || busy) return;

    setManageNotice("");

    try {

      const values = {
        question: draft.question.trim(),
        answer: draft.answer.trim(),
        status: draft.status,
      };

      if (draft.id !== undefined) {

        await update.mutateAsync({
          id: draft.id,
          ...values,
        });

      } else {

        await create.mutateAsync(values);

      }

      setDraft(null);
      setManageNotice("저장되었습니다.");

      await refresh();

    } catch (err) {

      setManageNotice(
        err instanceof Error
          ? err.message
          : "저장에 실패했습니다."
      );

    }
  }

  // 게시글 삭제
  async function handleDelete(id: number) {

    if (!canManage || busy) return;

    if (!window.confirm("게시글을 삭제하시겠습니까?")) {
      return;
    }

    try {

      await remove.mutateAsync({ id });

      if (draft?.id === id) {
        setDraft(null);
      }

      setManageNotice("삭제되었습니다.");

      await refresh();

    } catch (err) {

      setManageNotice(
        err instanceof Error
          ? err.message
          : "삭제에 실패했습니다."
      );

    }
  }

  // 기본 질문 등록
  async function handleSeed() {

    if (!canManage || busy) return;

    try {

      const result =
        await seedExamples.mutateAsync();

      setManageNotice(
  "기본 질문 " + result.added + "개가 등록되었습니다."
);

      await refresh();

    } catch (err) {

      setManageNotice(
        err instanceof Error
          ? err.message
          : "기본 질문 등록에 실패했습니다."
      );

    }
  }

  return (
    <section
      id="anonymous-questions"
      className="mt-7"
    >

      <div className="overflow-hidden rounded-[20px] border border-blue-100 bg-white shadow-sm">

        {/* 상단 배너 */}
        <div className="bg-gradient-to-br from-[#123f87] to-[#0869d8] px-4 py-5 text-white">

          <div className="flex items-start gap-3">

            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <MessageCircle size={24} />
            </span>

            <div className="min-w-0 flex-1">

              <h2 className="text-[20px] font-black !text-white">
                무엇이든 물어보세요
              </h2>

              <p className="mt-1 text-xs leading-5 text-blue-100">
                회원가입 없이 익명으로 질문할 수 있습니다.
              </p>

            </div>

          </div>

        </div>

        <div className="space-y-5 p-4">

          {/* 익명 질문 입력 */}
          <form
            onSubmit={handleSubmit}
            className="space-y-2"
          >

            <textarea
              value={question}
              onChange={e => {
                setQuestion(e.target.value);
                setNotice("");
              }}
              aria-label="익명 질문"
              placeholder="사회복지사 2급, 실습, 취업 등 궁금한 내용을 자유롭게 남겨주세요."
              className={`${inputClass} min-h-[100px] resize-y`}
              minLength={5}
              maxLength={500}
              required
            />

            {/* 자동 등록 방지용 숨김 입력창 */}
            <div
              className="absolute -left-[10000px] h-px w-px overflow-hidden"
              aria-hidden="true"
            >
              <input
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={e =>
                  setWebsite(e.target.value)
                }
              />
            </div>

            <div className="flex justify-between gap-2 text-[11px] text-slate-500">

              <span>
                이름, 전화번호 등 개인정보는 작성하지 마세요.
              </span>

              <span className="shrink-0">
                {question.length} / 500
              </span>

            </div>

            <button
              type="submit"
              disabled={
                question.trim().length < 5 ||
                submit.isPending
              }
              className="h-12 w-full rounded-xl bg-blue-600 text-[14px] font-bold !text-white disabled:opacity-50"
            >
              {submit.isPending
                ? "질문 등록 중..."
                : "익명 질문 등록하기"}
            </button>

            <p className="text-center text-[11px] text-slate-500">
              질문은 담당자 확인 후 공개됩니다.
            </p>

            {notice && (
              <div
                role="status"
                className="rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-800"
              >
                {notice}
              </div>
            )}

          </form>

          {/* 공개 게시글 목록 */}
          <div className="space-y-3">

            <h3 className="text-[15px] font-extrabold text-slate-900">
              익명 질문·답변
            </h3>

            {publicList.isLoading ? (

              <p className="py-4 text-center text-sm text-slate-500">
                질문을 불러오는 중입니다.
              </p>

            ) : publicList.isError ? (

              <button
                type="button"
                onClick={() => publicList.refetch()}
                className="text-xs font-bold text-blue-600"
              >
                목록 불러오기 실패 · 다시 시도
              </button>

            ) : !publicList.data?.items.length ? (

              <p className="py-5 text-center text-sm text-slate-500">
                아직 등록된 공개 질문이 없습니다.
              </p>

            ) : (

              publicList.data.items.map(item => (

                <article
                  key={item.id}
                  className="rounded-xl border border-slate-200 p-4"
                >

                  <div className="mb-2 flex items-center justify-between gap-2">

                    <span className="text-[11px] font-medium text-slate-500">
                      {item.source === "operator"
                        ? "운영자 Q&A"
                        : "익명"}
                    </span>

                    <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                      item.answer
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}>
                      {item.answer
                        ? "답변 완료"
                        : "답변 준비중"}
                    </span>

                  </div>

                  <p className="whitespace-pre-wrap break-words text-[14px] font-bold leading-6 text-slate-900">
                    {item.question}
                  </p>

                  {item.answer && (
                    <div className="mt-3 rounded-xl bg-blue-50 p-3">

                      <p className="mb-2 text-[11px] font-bold text-blue-700">
                        사회복지 통합지원센터 답변
                      </p>

                      <p className="whitespace-pre-wrap break-words text-[13px] leading-6 text-slate-700">
                        {item.answer}
                      </p>

                    </div>
                  )}

                </article>

              ))

            )}

            {(publicStack.length > 0 ||
              publicList.data?.nextCursor != null) && (

              <div className="flex items-center justify-center gap-4">

                <button
                  type="button"
                  aria-label="이전 페이지"
                  disabled={!publicStack.length}
                  onClick={() =>
                    setPublicStack(p => p.slice(0, -1))
                  }
                  className="rounded-lg bg-slate-100 p-2 disabled:opacity-30"
                >
                  <ChevronLeft size={18} />
                </button>

                <span className="text-xs text-slate-500">
                  {publicStack.length + 1} 페이지
                </span>

                <button
                  type="button"
                  aria-label="다음 페이지"
                  disabled={
                    publicList.data?.nextCursor == null
                  }
                  onClick={() => {
                    const cursor =
                      publicList.data?.nextCursor;

                    if (cursor != null) {
                      setPublicStack(p => [...p, cursor]);
                    }
                  }}
                  className="rounded-lg bg-slate-100 p-2 disabled:opacity-30"
                >
                  <ChevronRight size={18} />
                </button>

              </div>

            )}

          </div>

          {/* Superhost에게만 관리자 버튼 표시 */}
          {canManage && (

            <button
              type="button"
              onClick={() => {
                setManageNotice("");
                setManageOpen(true);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 py-3 text-sm font-bold text-slate-700"
            >
              <ShieldCheck size={18} />
              익명 게시판 관리
            </button>

          )}

        </div>

      </div>

      {/* Superhost 전용 관리 다이얼로그 */}
      {canManage && (

        <Dialog
          open={manageOpen}
          onOpenChange={open => {

            setManageOpen(open);

            if (!open) {
              setDraft(null);
              setManageNotice("");
            }

          }}
        >

          <DialogContent className="max-h-[90dvh] w-[calc(100%-24px)] max-w-xl overflow-y-auto rounded-2xl bg-white p-4 !text-slate-900">

            <DialogHeader>

              <DialogTitle>
                익명 게시판 관리
              </DialogTitle>

              <DialogDescription>
                Superhost 전용 질문 및 답변 관리
              </DialogDescription>

            </DialogHeader>

            <div className="grid grid-cols-2 gap-2">

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  setDraft({
                    question: "",
                    answer: "",
                    status: "published",
                  })
                }
                className="rounded-xl bg-blue-600 p-3 text-xs font-bold !text-white"
              >
                운영자 글 작성
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleSeed}
                className="rounded-xl bg-blue-50 p-3 text-xs font-bold text-blue-700"
              >
                기본 질문 3개 등록
              </button>

            </div>

            {manageNotice && (

              <p
                role="status"
                className="rounded-lg bg-blue-50 p-3 text-xs text-blue-800"
              >
                {manageNotice}
              </p>

            )}

            {/* 게시글 편집 */}
            {draft && (

              <form
                onSubmit={handleSave}
                className="space-y-3 rounded-xl border border-blue-200 p-3"
              >

                <label className="block text-xs font-bold">
                  질문

                  <textarea
                    value={draft.question}
                    onChange={e =>
                      setDraft({
                        ...draft,
                        question: e.target.value,
                      })
                    }
                    className={`${inputClass} mt-1`}
                    rows={3}
                    maxLength={500}
                    minLength={5}
                    required
                  />

                </label>

                <label className="block text-xs font-bold">
                  공식 답변

                  <textarea
                    value={draft.answer}
                    onChange={e =>
                      setDraft({
                        ...draft,
                        answer: e.target.value,
                      })
                    }
                    className={`${inputClass} mt-1`}
                    rows={5}
                    maxLength={2000}
                  />

                </label>

                <label className="block text-xs font-bold">
                  게시 상태

                  <select
                    value={draft.status}
                    onChange={e =>
                      setDraft({
                        ...draft,
                        status: e.target.value as Status,
                      })
                    }
                    className={`${inputClass} mt-1`}
                  >
                    <option value="pending">
                      검토 대기
                    </option>

                    <option value="published">
                      공개
                    </option>

                    <option value="hidden">
                      숨김
                    </option>
                  </select>

                </label>

                <div className="grid grid-cols-2 gap-2">

                  <button
                    type="submit"
                    disabled={
                      busy ||
                      draft.question.trim().length < 5
                    }
                    className="rounded-lg bg-blue-600 p-3 text-xs font-bold !text-white disabled:opacity-50"
                  >
                    저장하기
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDraft(null)}
                    className="rounded-lg bg-slate-100 p-3 text-xs font-bold text-slate-700"
                  >
                    취소
                  </button>

                </div>

              </form>

            )}

            {/* 관리자 게시글 목록 */}
            {manageList.isLoading ? (

              <p className="py-4 text-center text-sm text-slate-500">
                불러오는 중입니다.
              </p>

            ) : manageList.isError ? (

              <button
                type="button"
                onClick={() => manageList.refetch()}
                className="text-xs font-bold text-blue-600"
              >
                관리 목록 불러오기 실패 · 다시 시도
              </button>

            ) : !manageList.data?.items.length ? (

              <p className="py-4 text-center text-sm text-slate-500">
                등록된 질문이 없습니다.
              </p>

            ) : (

              manageList.data.items.map(item => (

                <article
                  key={item.id}
                  className="space-y-3 rounded-xl border border-slate-200 p-4"
                >

                  <div className="flex justify-between text-[11px] text-slate-500">

                    <span>
                      {item.source === "operator"
                        ? "운영자"
                        : "익명"}
                    </span>

                    <span>
                      {statusLabels[item.status]}
                    </span>

                  </div>

                  <p className="whitespace-pre-wrap break-words text-sm font-bold">
                    {item.question}
                  </p>

                  {item.answer && (
                    <p className="whitespace-pre-wrap break-words text-xs leading-6 text-slate-600">
                      {item.answer}
                    </p>
                  )}

                  <div className="flex gap-2">

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        setDraft({
                          id: item.id,
                          question: item.question,
                          answer: item.answer || "",
                          status: item.status,
                        })
                      }
                      className="flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700"
                    >
                      <Pencil size={14} />
                      답변·수정
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleDelete(item.id)
                      }
                      className="flex items-center gap-1 rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700"
                    >
                      <Trash2 size={14} />
                      삭제
                    </button>

                  </div>

                </article>

              ))

            )}

            <div className="flex items-center justify-center gap-3">

              <button
                type="button"
                disabled={!adminStack.length}
                onClick={() =>
                  setAdminStack(p => p.slice(0, -1))
                }
                className="rounded-lg bg-slate-100 px-3 py-2 text-xs disabled:opacity-30"
              >
                이전
              </button>

              <span className="text-xs text-slate-500">
                {adminStack.length + 1} 페이지
              </span>

              <button
                type="button"
                disabled={
                  manageList.data?.nextCursor == null
                }
                onClick={() => {

                  const cursor =
                    manageList.data?.nextCursor;

                  if (cursor != null) {
                    setAdminStack(p => [...p, cursor]);
                  }

                }}
                className="rounded-lg bg-slate-100 px-3 py-2 text-xs disabled:opacity-30"
              >
                다음
              </button>

            </div>

          </DialogContent>

        </Dialog>

      )}

    </section>
  );
}