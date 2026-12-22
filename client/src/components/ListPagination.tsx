import { useEffect, useState } from "react";

type PageSize = 50 | 100 | 200;
type PageState = { key: string; page: number; pageSize: PageSize };
const savedPages = new Map<string, PageState>();

export function useDebouncedListValue(value: string, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function useListPagination(key: string, persistenceKey?: string) {
  const [state, setState] = useState<PageState>(() =>
    (persistenceKey && savedPages.get(persistenceKey)) || { key, page: 1, pageSize: 100 }
  );
  const page = state.key === key ? state.page : 1;
  const pageSize = state.pageSize;
  useEffect(() => {
    if (state.key !== key) setState(current => ({ ...current, key, page: 1 }));
  }, [key, state.key]);
  useEffect(() => {
    if (persistenceKey) savedPages.set(persistenceKey, { key, page, pageSize });
  }, [persistenceKey, key, page, pageSize]);
  return {
    page, pageSize,
    setPage: (next: number) => setState({ key, page: Math.max(1, next), pageSize }),
    setPageSize: (next: PageSize) => setState({ key, page: 1, pageSize: next }),
  };
}

export function ListPagination({page, pageSize, setPage, setPageSize, total, loading = false, error = false}: ReturnType<typeof useListPagination> & {total: number; loading?: boolean; error?: boolean}) {
  const maxPage = Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => {
    if (!loading && !error && page > maxPage) setPage(maxPage);
  }, [page, maxPage, loading, error, setPage]);
  const buttonClass = "rounded-md border px-3 py-1.5 text-sm disabled:opacity-40";
  return <div className="flex flex-wrap items-center justify-between gap-3 border-t px-3 py-3">
    <span className="text-xs text-muted-foreground" aria-live="polite">
      {error ? "목록 조회에 실패했습니다. 다시 시도해 주세요." : loading ? "목록 불러오는 중..." : `전체 ${total.toLocaleString()}건 · ${total ? ((page - 1) * pageSize + 1).toLocaleString() : 0}–${Math.min(page * pageSize, total).toLocaleString()}건`}
    </span>
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="페이지당 표시 건수" className="rounded-md border bg-background px-2 py-1.5 text-sm" value={pageSize} onChange={e => setPageSize(Number(e.target.value) as PageSize)}>
        {[50, 100, 200].map(size => <option key={size} value={size}>{size}개씩</option>)}
      </select>
      <button type="button" className={buttonClass} disabled={loading || page <= 1} onClick={() => setPage(1)}>처음</button>
      <button type="button" className={buttonClass} disabled={loading || page <= 1} onClick={() => setPage(page - 1)}>이전</button>
      <span className="text-sm tabular-nums">{page} / {maxPage}</span>
      <button type="button" className={buttonClass} disabled={loading || error || page >= maxPage} onClick={() => setPage(page + 1)}>다음</button>
      <button type="button" className={buttonClass} disabled={loading || error || page >= maxPage} onClick={() => setPage(maxPage)}>마지막</button>
    </div>
  </div>;
}