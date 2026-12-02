import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
    openBrowser,
    editor,
    confirmPublicationOnce,
    profile
} from '../integrations/naver.js';

import * as notion from '../integrations/notion.js';
import { loadDraft } from '../integrations/notionDraft.js';
import { fillDraft, verifyDraft } from '../engines/naverEngine.js';
import {
    preparePublish,
    verifyCloudSettings
} from '../engines/naverPublish.js';

import {
    UUID,
    BLOG_ID,
    validatePlan,
    postUrl,
    validLoginPage,
    matchFeed
} from './rules.js';

import {
    readFeed,
    markActualPublished
} from './feed.js';

const pending = '원고 완료 · 검토 필요';

const reviewStates = [
    '발행 처리 중',
    '발행 결과 확인 필요',
    '예약 완료'
];

const blogId = process.env.NAVER_BLOG_ID?.trim() || '';

if (!BLOG_ID.test(blogId)) {
    throw Error('NAVER_BLOG_ID is required');
}

if (resolve(profile) !== '/data/naver-profile') {
    throw Error('NAVER_PROFILE_DIR must be /data/naver-profile');
}

let job = null;
let browser = null;
let page = null;
let prompt = null;
let inputBusy = false;
let maintenance = null;

let account = {
    blogId,
    state: 'unknown',
    lastChecked: null
};

let generation = {
    enabled: process.env.STUDIO_AUTO_GENERATE === '1',
    state: 'idle',
    lastAttempt: null
};

const waitMs = 15 * 60 * 1000;

const nowIso = () => new Date().toISOString();

const busy = () => !!maintenance || !!job?.active;

const jobError = (message) =>
    Object.assign(new Error(message), { status: 409 });

const textOf = (p, name, type = 'rich_text') =>
    (p.properties[name]?.[type] || [])
        .map(t => t.plain_text ?? t.text?.content ?? '')
        .join('');

export function snapshot(actor) {
    const copy = job
        ? { ...job, canControl: job.actor === actor }
        : null;

    if (copy) delete copy.actor;

    if (copy && !copy.canControl) {
        copy.promptId = null;
    }

    return {
        account: { ...account },
        job: copy,
        maintenance,
        generation: { ...generation },
        busy: busy()
    };
}

export function claimMaintenance(name) {
    if (busy()) return false;

    maintenance = name;

    return true;
}

export function releaseMaintenance(name) {
    if (maintenance === name) {
        maintenance = null;
    }
}

export function setGeneration(value) {
    generation = {
        ...generation,
        ...value
    };
}

export function setProgress(stage, message, extra = {}) {
    if (job) {
        Object.assign(job, {
            stage,
            message,
            ...extra
        });
    }
}

function setAccount(state) {
    account = {
        blogId,
        state,
        lastChecked: nowIso()
    };
}

function assertIdle() {
    if (busy()) {
        throw jobError('다른 작업이 진행 중입니다.');
    }
}

function assertJob(actor, data) {
    if (
        !job?.active ||
        job.actor !== actor ||
        job.id !== data.jobId ||
        !prompt ||
        prompt.id !== data.promptId
    ) {
        throw jobError(
            '만료되었거나 다른 관리자의 작업입니다. 화면을 새로고침하세요.'
        );
    }
}

async function record(id) {
    if (!UUID.test(id ?? '')) {
        throw Error('Invalid Notion ID');
    }

    const rows = await notion.history(
        await notion.source()
    );

    const row = rows.find(p => p.id === id);

    if (!row) {
        throw jobError('콘텐츠를 찾을 수 없습니다.');
    }

    return row;
}

function begin(actor, kind, contentId = null, plan = null) {
    assertIdle();

    job = {
        id: randomUUID(),
        actor,
        kind,
        contentId,
        mode: plan?.mode ?? null,
        reservedAt: plan?.value ?? null,
        title: null,
        active: true,
        stage: 'starting',
        message: '작업을 시작합니다.',
        promptId: null,
        deadline: null,
        startedAt: nowIso(),
        endedAt: null,
        uploaded: 0,
        imageCount: 0
    };

    return job;
}

async function closeBrowser() {
    const ctx = browser;

    browser = null;
    page = null;

    if (ctx) {
        await ctx.close().catch(() => {});
    }
}

async function launch() {
    browser = await openBrowser();

    browser.setDefaultTimeout(15000);

    page = browser.pages()[0] ?? await browser.newPage();

    // HTTP 요청 차단 및 네이버 관련 페이지 이동 제한
    await browser.route('**/*', route => {
        const request = route.request();

        if (request.url().startsWith('http:')) {
            return route.abort();
        }

        if (request.isNavigationRequest()) {
            try {
                const u = new URL(request.url());

                if (
                    u.protocol !== 'https:' ||
                    u.port ||
                    !(
                        u.hostname === 'naver.com' ||
                        u.hostname.endsWith('.naver.com') ||
                        u.hostname === 'pstatic.net' ||
                        u.hostname.endsWith('.pstatic.net')
                    )
                ) {
                    return route.abort();
                }
            } catch {
                return route.abort();
            }
        }

        return route.continue();
    });

    return page;
}

function verifyAccount(frame) {
    const u = new URL(frame.url());

    if (
        u.protocol !== 'https:' ||
        u.hostname !== 'blog.naver.com' ||
        u.searchParams.get('blogId')?.toLowerCase() !==
            blogId.toLowerCase()
    ) {
        throw Error(
            '연결된 블로그 계정이 설정 계정과 다릅니다.'
        );
    }

    setAccount('connected');
}

function decision(stage, message) {
    if (prompt) {
        throw Error('Another approval is pending');
    }

    const id = randomUUID();

    setProgress(stage, message, {
        promptId: id,
        deadline: new Date(
            Date.now() + waitMs
        ).toISOString()
    });

    return new Promise(resolveDecision => {
        const timer = setTimeout(
            () => finish({ type: 'timeout' }),
            waitMs
        );

        const finish = value => {
            clearTimeout(timer);

            prompt = null;

            if (job) {
                Object.assign(job, {
                    promptId: null,
                    deadline: null
                });
            }

            resolveDecision(value);
        };

        prompt = {
            id,
            stage,
            finish
        };
    });
}

// 네이버 QR 로그인 전용
const loginUrl =
    'https://nid.naver.com/nidlogin.login?url=https%3A%2F%2Fblog.naver.com%2FGoBlogWrite.naver';

async function showQrLogin() {
    await page.goto(loginUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 30000
    });

    if (!validLoginPage(page.url())) {
        return false;
    }

    const tab = page.getByText(
        /^QR\s*코드\s*로그인$/i,
        { exact: true }
    );

    try {
        await tab.first().waitFor({
            state: 'visible',
            timeout: 5000
        });

        const visible = [];

        for (const item of await tab.all()) {
            if (await item.isVisible()) {
                visible.push(item);
            }
        }

        if (visible.length !== 1) {
            return false;
        }

        await visible[0].click({
            timeout: 5000
        });

const createQr = page.getByRole('button', {
    name: 'QR 코드 만들기',
    exact: true,
});

const mustCreateQr = await createQr
    .waitFor({ state: 'visible', timeout: 3000 })
    .then(() => true, () => false);

if (mustCreateQr) {
    if (await createQr.count() !== 1) return false;
    await createQr.click({ timeout: 5000 });
}

        return true;

    } catch {
        return false;
    }
}

async function loginIfNeeded(interactive) {
    setProgress(
        'checking_login',
        '네이버 로그인 및 블로그 계정 확인 중'
    );

    for (let attempt = 0; attempt < 6; attempt++) {
        try {
            const frame = await editor(page);

            verifyAccount(frame);

            return frame;

        } catch (error) {
            const isLogin =
                String(error.message).startsWith('Login required:') ||
                validLoginPage(page.url()) ||
                page.frames().some(
                    f => validLoginPage(f.url())
                );

            if (!isLogin) {
                setAccount('error');
                throw error;
            }

            setAccount('login_required');

            if (!interactive) {
                throw Error('네이버 재로그인이 필요합니다.');
            }

            const opened = await showQrLogin();

            const result = await decision(
                'login',
                opened
                    ? '휴대폰 네이버 앱에서 QR 코드를 스캔하고 승인한 뒤 연결 확인을 누르세요.'
                    : 'QR 화면을 자동으로 열지 못했습니다. 아래 QR 다시 열기 버튼을 사용하거나 작업을 취소하세요.'
            );

            if (result.type !== 'check') {
                throw Error(
                    '로그인 확인이 취소되었거나 만료되었습니다.'
                );
            }

            if (page.isClosed()) {
                throw Error('Login browser closed');
            }
        }
    }

    throw Error('네이버 로그인 확인 횟수를 초과했습니다.');
}

async function finish(stage, message) {
    await closeBrowser();

    if (job) {
        Object.assign(job, {
            active: false,
            stage,
            message,
            promptId: null,
            deadline: null,
            endedAt: nowIso()
        });
    }
}

async function runConnection(interactive) {
    try {
        await launch();

        await loginIfNeeded(interactive);

        await finish(
            'done',
            '네이버 연결을 확인했습니다.'
        );

    } catch (e) {
        if (account.state !== 'login_required') {
            setAccount('error');
        }

        await finish(
            'error',
            String(e.message).slice(0, 250)
        );
    }
}

async function runPublish(id, plan) {
    let dir;
    let armed = false;
    let eligible = false;

    try {
        setProgress(
            'loading',
            'Notion 원고 및 이미지 불러오는 중'
        );

        const item = await record(id);

        if (textOf(item, '발행 상태') !== pending) {
            throw Error('발행 가능한 원고가 아닙니다.');
        }

        eligible = true;

        dir = await mkdtemp(
            join(tmpdir(), 'withwave-cloud-')
        );

        const draft = await loadDraft(dir, id);

        Object.assign(job, {
            title: draft.title,
            imageCount: draft.count
        });

        await launch();

        const frame = await loginIfNeeded(true);

        setProgress(
            'writing',
            '블로그 제목 및 본문 자동 입력 중'
        );

        await fillDraft(
            page,
            draft,
            frame,
            (message, uploaded) =>
                setProgress(
                    'writing',
                    message,
                    uploaded === undefined
                        ? {}
                        : { uploaded }
                )
        );

        setProgress(
            'settings',
            '해시태그 및 발행 설정 확인 중'
        );

        await preparePublish(frame, draft, plan);

        const approval = await decision(
            'approval',
            '원고와 공개 범위·카테고리·발행 시간을 검토한 뒤 최종 발행을 승인하세요.'
        );

        if (approval.type !== 'approve') {
            await finish(
                'cancelled',
                '최종 발행 전 취소되었습니다.'
            );

            return;
        }

        await verifyDraft(frame, draft);

        await verifyCloudSettings(frame, draft, plan);

        verifyAccount(frame);

        // 최종 발행 전 Notion 상태 잠금
        setProgress(
            'committing',
            '발행 상태를 잠그고 최종 발행 버튼을 실행합니다.'
        );

        await notion.markPublishing(id, plan);

        armed = true;

        let previousTitle = false;

        if (plan.mode === 'now') {
            try {
                previousTitle = (
                    await readFeed(blogId)
                ).some(
                    row =>
                        row.title.normalize('NFC').trim() ===
                        draft.title.normalize('NFC').trim()
                );
            } catch {
                previousTitle = true;
            }
        }

        const clickAt = Date.now();

        await confirmPublicationOnce(frame);

        await notion.markPublishUnverified(
            id,
            '최종 발행 버튼 실행 후 네이버 결과 확인 대기'
        );

        setProgress(
            'checking_result',
            '실제 네이버 발행 결과 확인 중'
        );

        if (plan.mode === 'now' && !previousTitle) {
            for (let i = 0; i < 3; i++) {
                let match = null;

                try {
                    match = matchFeed(
                        await readFeed(blogId),
                        draft.title,
                        Math.floor(clickAt / 1000) * 1000
                    );
                } catch {}

                if (match) {
                    await markActualPublished(id, match);

                    armed = false;

                    await finish(
                        'done',
                        '네이버 공개 RSS에서 게시글을 확인했습니다.'
                    );

                    return;
                }

                if (i < 2) {
                    await new Promise(
                        r => setTimeout(r, 4000)
                    );
                }
            }
        }

        const confirmation = await decision(
            'verify_result',
            plan.mode === 'reserved'
                ? '네이버 예약 목록에서 해당 제목과 예약 시간을 확인한 후 예약 완료를 확정하세요.'
                : '네이버 게시글에서 제목과 실제 발행 결과를 확인하고 게시글 주소를 입력하세요.'
        );

        if (confirmation.type !== 'confirmed') {
            await finish(
                'review_required',
                '최종 발행 여부 확인 필요. 자동 재발행하지 않습니다.'
            );

            return;
        }

        if (plan.mode === 'reserved') {
            await notion.markPublishSuccess(
                id,
                plan,
                null
            );

        } else {
            const url = postUrl(
                confirmation.url,
                blogId
            );

            if (!url) {
                throw Error(
                    '설정된 네이버 블로그의 게시글 주소가 필요합니다.'
                );
            }

            await markActualPublished(id, {
                url,
                time: confirmation.time
            });
        }

        armed = false;

        await finish(
            'done',
            plan.mode === 'reserved'
                ? '예약 등록 확인을 기록했습니다.'
                : '발행 확인을 기록했습니다.'
        );

    } catch (e) {
        // 최종 발행 이후 오류는 자동 재발행하지 않음
        if (armed) {
            await notion.markPublishUnverified(
                id,
                '발행 처리 이후 오류가 발생했습니다. 네이버에서 직접 확인하세요.'
            ).catch(() => {});

        } else if (eligible) {
            try {
                if (
                    await notion.getPublishStatus(id) ===
                    pending
                ) {
                    await notion.update(id, {
                        '오류': notion.prop(
                            '최종 발행 전 작업 중단: ' +
                            String(e.message).slice(0, 180)
                        )
                    });
                }
            } catch {}
        }

        await finish(
            armed ? 'review_required' : 'error',
            String(e.message).slice(0, 250)
        );

    } finally {
        if (dir) {
            await rm(dir, {
                recursive: true,
                force: true
            }).catch(() => {});
        }
    }
}

async function manualAction(actor, data) {
    assertIdle();

    maintenance = 'notion_update';

    try {
        const p = await record(data.contentId);

        const status = textOf(p, '발행 상태');

        if (
            data.type === 'exclude' ||
            data.type === 'restore'
        ) {
            const expected =
                data.type === 'exclude'
                    ? pending
                    : '발행 제외';

            if (status !== expected) {
                throw jobError(
                    '변경 가능한 상태가 아닙니다.'
                );
            }

            await notion.update(p.id, {
                '발행 상태': notion.prop(
                    data.type === 'exclude'
                        ? '발행 제외'
                        : pending
                ),
                '오류': {
                    rich_text: []
                }
            });

        } else {
            if (
                !reviewStates.includes(status) ||
                data.confirmed !== true
            ) {
                throw jobError(
                    '실제 네이버 결과 확인이 필요합니다.'
                );
            }

            if (data.result === 'published') {
                const url = postUrl(
                    data.url,
                    blogId
                );

                if (!url) {
                    throw Error(
                        '유효한 네이버 게시글 주소를 입력하세요.'
                    );
                }

                let match = null;

                try {
                    match = (
                        await readFeed(blogId)
                    ).find(
                        r =>
                            r.url === url &&
                            r.title.trim() ===
                            textOf(
                                p,
                                '제목',
                                'title'
                            ).trim()
                    );
                } catch {}

                if (match) {
                    await markActualPublished(
                        p.id,
                        match
                    );

                } else {
                    const stamp = Date.parse(
                        (data.publishedAt || '') +
                        ':00+09:00'
                    );

                    if (
                        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(
                            data.publishedAt ?? ''
                        ) ||
                        !Number.isFinite(stamp) ||
                        stamp > Date.now()
                    ) {
                        throw Error(
                            '실제 발행 날짜 및 시간을 입력하세요.'
                        );
                    }

                    await markActualPublished(
                        p.id,
                        {
                            url,
                            time: stamp
                        }
                    );
                }

            } else if (data.result === 'reserved') {
                if (
                    !p.properties['예약 발행일']?.date?.start
                ) {
                    throw Error(
                        '예약 발행일 기록이 없습니다.'
                    );
                }

                await notion.update(p.id, {
                    '발행 상태': notion.prop('예약 완료'),
                    '오류': {
                        rich_text: []
                    }
                });

            } else if (data.result === 'not_published') {
                await notion.update(p.id, {
                    '발행 상태': notion.prop(pending),
                    '오류': {
                        rich_text: []
                    },
                    '예약 발행일': {
                        date: null
                    },
                    '실제 발행일': {
                        date: null
                    },
                    '네이버 URL': {
                        url: null
                    }
                });

            } else {
                throw Error(
                    'Invalid reconciliation result'
                );
            }
        }

    } finally {
        maintenance = null;
    }

    return snapshot(actor);
}

export async function screen(actor, data) {
    assertJob(actor, data);

    if (
        ![
            'login',
            'approval',
            'verify_result'
        ].includes(prompt.stage) ||
        !page ||
        page.isClosed()
    ) {
        throw jobError(
            '확인 가능한 브라우저가 없습니다.'
        );
    }

    const jpeg = await page.screenshot({
        type: 'jpeg',
        quality: 65,
        timeout: 10000,
        animations: 'disabled'
    });

    assertJob(actor, data);

    return {
        image: jpeg.toString('base64'),
        width: 1600,
        height: 1000,
        capturedAt: nowIso()
    };
}

export async function action(actor, data) {
    if (
        !data ||
        typeof data !== 'object' ||
        typeof data.type !== 'string'
    ) {
        throw Error('Invalid request');
    }

    if (
        data.type === 'connect' ||
        data.type === 'check'
    ) {
        begin(actor, 'connection');

        void runConnection(
            data.type === 'connect'
        );

        return snapshot(actor);
    }

    if (data.type === 'disconnect') {
        assertIdle();

        maintenance = 'disconnect';

        try {
            await closeBrowser();

            await rm(profile, {
                recursive: true,
                force: true
            });

            await mkdir(profile, {
                recursive: true,
                mode: 0o700
            });

            setAccount('unknown');

        } finally {
            maintenance = null;
        }

        return snapshot(actor);
    }

    if (data.type === 'start') {
        if (!UUID.test(data.contentId ?? '')) {
            throw Error('Invalid content ID');
        }

        const plan = validatePlan(
            data.mode,
            data.reservedAt ?? null
        );

        begin(
            actor,
            'publish',
            data.contentId,
            plan
        );

        void runPublish(
            data.contentId,
            plan
        );

        return snapshot(actor);
    }

    if (
        [
            'exclude',
            'restore',
            'reconcile'
        ].includes(data.type)
    ) {
        return manualAction(actor, data);
    }

    assertJob(actor, data);

    if (inputBusy) {
        throw jobError(
            '이전 입력 처리 중입니다.'
        );
    }

    // QR 로그인 전용: 비밀번호 입력 및 원격 키보드 제거
    if (data.type === 'input') {
        if (!page || page.isClosed()) {
            throw jobError(
                'Browser unavailable'
            );
        }

        const stage = prompt.stage;

        inputBusy = true;

        try {
            if (
                data.inputType === 'scroll' &&
                [
                    'approval',
                    'verify_result'
                ].includes(stage)
            ) {
                if (
                    !Number.isFinite(data.dy) ||
                    Math.abs(data.dy) > 1000
                ) {
                    throw Error('Invalid scroll');
                }

                await page.mouse.move(
                    800,
                    600
                );

                await page.mouse.wheel(
                    0,
                    data.dy
                );

            } else {
                throw jobError(
                    'QR 전용 로그인에서는 원격 입력을 지원하지 않습니다.'
                );
            }

        } finally {
            inputBusy = false;
        }

        return snapshot(actor);
    }

    // QR 코드 만료 시 새 QR 코드 표시
    if (data.type === 'refresh_qr') {
        if (
            prompt.stage !== 'login' ||
            !page ||
            page.isClosed() ||
            !validLoginPage(page.url())
        ) {
            throw jobError(
                '네이버 로그인 화면에서만 QR을 다시 열 수 있습니다. 인증이 끝났다면 연결 확인을 누르세요.'
            );
        }

        inputBusy = true;

        try {
            const opened = await showQrLogin();

            assertJob(actor, data);

            if (!opened) {
                throw jobError(
                    'QR 화면을 열지 못했습니다. 작업을 취소하고 다시 연결하세요.'
                );
            }

            setProgress(
                'login',
                '새 QR 코드를 휴대폰으로 스캔하고 승인한 뒤 연결 확인을 누르세요.'
            );

        } finally {
            inputBusy = false;
        }

        return snapshot(actor);
    }

    if (data.type === 'cancel') {
        prompt.finish({
            type: 'cancel'
        });

        return snapshot(actor);
    }

    if (
        data.type === 'check_login' &&
        prompt.stage === 'login'
    ) {
        prompt.finish({
            type: 'check'
        });

        return snapshot(actor);
    }

    if (
        data.type === 'approve' &&
        prompt.stage === 'approval'
    ) {
        prompt.finish({
            type: 'approve'
        });

        return snapshot(actor);
    }

    if (
        data.type === 'confirm_result' &&
        prompt.stage === 'verify_result'
    ) {
        if (data.confirmed !== true) {
            throw Error(
                '실제 결과를 확인해 주세요.'
            );
        }

        if (
            job.mode === 'now' &&
            !postUrl(data.url, blogId)
        ) {
            throw Error(
                '유효한 네이버 게시글 주소가 필요합니다.'
            );
        }

        let time = null;

        if (job.mode === 'now') {
            time = Date.parse(
                (data.publishedAt || '') +
                ':00+09:00'
            );

            if (
                !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(
                    data.publishedAt ?? ''
                ) ||
                !Number.isFinite(time) ||
                time > Date.now() ||
                time < Date.parse(job.startedAt) - 60000
            ) {
                throw Error(
                    '실제 발행 날짜 및 시간이 필요합니다.'
                );
            }
        }

        prompt.finish({
            type: 'confirmed',
            url: data.url ?? null,
            time
        });

        return snapshot(actor);
    }

    throw jobError(
        '현재 단계에서 허용되지 않는 작업입니다.'
    );
}

export async function shutdown() {
    if (prompt) {
        prompt.finish({
            type: 'cancel'
        });
    }

    await closeBrowser();
}