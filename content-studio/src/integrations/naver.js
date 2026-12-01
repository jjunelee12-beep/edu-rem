
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { mkdir, writeFile, readFile, rename } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

export const profile = resolve(process.env.NAVER_PROFILE_DIR || '.naver-private/profile');

export async function openBrowser() {
    await mkdir(profile, { recursive: true });

    const cloud = process.env.STUDIO_CLOUD === '1';

const browserEnv = Object.fromEntries(
    Object.entries(process.env).filter(([key]) =>
        [
            'PATH',
            'HOME',
            'USER',
            'LOGNAME',
            'LANG',
            'LC_ALL',
            'TZ',
            'PLAYWRIGHT_BROWSERS_PATH'
        ].includes(key)
    )
);
    if (!cloud) {
        await mkdir(resolve('.naver-private'), { recursive: true });
        await writeFile(resolve('.naver-private/.gitignore'), '*\n!.gitignore\n');
    }

    if (cloud) {
        const dir = resolve(profile, 'Default');
        await mkdir(dir, { recursive: true, mode: 0o700 });
        const path = resolve(dir, 'Preferences');
        let prefs = {};
        try { prefs = JSON.parse(await readFile(path, 'utf8')); }
        catch (error) { if (error.code !== 'ENOENT') throw error; }
        prefs.credentials_enable_service = false;
        prefs.profile = { ...prefs.profile, password_manager_enabled: false };
        await writeFile(path + '.withwave-tmp', JSON.stringify(prefs), { mode: 0o600 });
        await rename(path + '.withwave-tmp', path);
    }
        try {
        if (cloud) {
            console.log('[ContentStudio][Chromium] Starting browser', {
                uid: process.getuid?.(),
                gid: process.getgid?.(),
                sandbox: process.env.NAVER_CHROMIUM_SANDBOX !== '0',
                profile,
                executable: chromium.executablePath(),
                platform: process.platform,
                arch: process.arch
            });
        }

        const context = await chromium.launchPersistentContext(profile, {
            channel: cloud ? 'chromium' : 'chrome',

            chromiumSandbox: cloud
                ? process.env.NAVER_CHROMIUM_SANDBOX !== '0'
                : true,

            headless: cloud,

            ...(cloud ? {
                env: browserEnv,
                timezoneId: 'Asia/Seoul',
                locale: 'ko-KR',
                acceptDownloads: false,

                args: [
                    '--disable-dev-shm-usage',
                    '--disable-save-password-bubble'
                ]
            } : {}),

            viewport: {
                width: 1600,
                height: 1000
            }
        });

        if (cloud) {
            console.log(
                '[ContentStudio][Chromium] Browser started successfully'
            );
        }

        return context;

    } catch (error) {
        if (cloud) {
            console.error(
                '[ContentStudio][Chromium] Launch failed'
            );

            console.error(
                error instanceof Error
                    ? error.stack || error.message
                    : String(error)
            );
        }

        throw error;
    }
}

export async function ask(message) {
    if (process.env.STUDIO_CLOUD === '1') throw new Error('Manual editor correction required; cloud task stopped safely');
    const rl = createInterface({
        input: stdin,
        output: stdout
    });

    try {
        return await rl.question(message);
    } finally {
        rl.close();
    }
}

export async function editor(page) {
    await page.goto(
        'https://blog.naver.com/GoBlogWrite.naver',
        {
            waitUntil: 'domcontentloaded',
            timeout: 60000
        }
    );

    for (let i = 0; i < 30; i++) {
        if (/nid\.naver\.com/.test(page.url())) {
            throw new Error(
                'Login required: npm run naver:login'
            );
        }

        for (const f of page.frames()) {
            if (
                new URL(f.url() || 'about:blank').hostname
                !== 'blog.naver.com'
            ) {
                continue;
            }

            if (await f.locator('.se-title-text').count()) {
                return f;
            }
        }

        await page.waitForTimeout(1000);
    }

    throw new Error(
        'Editor not found; check login, account or existing draft popup'
    );
}

// Default: block the editor publish button. Inspection mode permits only
// the first click on that button, then blocks further clicks in this frame.
export async function guard(frame) {
    await frame.evaluate(() => {
        const key = '__withwavePublishGuardV2';
        if (window[key]) {
            window[key].mode = 'blocked';
            return;
        }
        const state = { mode: 'blocked' };
        window[key] = state;
        document.addEventListener('click', e => {
            const isPublish = e.target instanceof Element &&
                e.target.closest('button[data-click-area="tpb.publish"]');
            if (state.mode === 'inspect-once' && isPublish) {
                state.mode = 'inspection-locked';
                return;
            }
            const control = e.target instanceof Element && e.target.closest('button, [role="button"], input[type="submit"], a');
            const label = control && (control.innerText || control.value || control.getAttribute('aria-label') || '').trim();
            const finalPublish = label === '발행' || label === '예약 발행' || label === '예약발행';
            const approvedButton =
    e.target instanceof Element &&
    e.target.closest('button[class*="confirm_btn__"]');

if (
    state.mode === 'confirm-once' &&
    approvedButton &&
    finalPublish &&
    !isPublish
) {
    state.mode = 'confirmation-used';
    return;
}

if (
    state.mode === 'inspection-locked' ||
    state.mode === 'confirmation-used' ||
    isPublish ||
    finalPublish
) {
    e.preventDefault();
    e.stopImmediatePropagation();
}
        }, true);
    });
}

export async function allowPublishSettingsOnce(frame) {
    const selector = 'button[data-click-area="tpb.publish"]';
    const button = frame.locator(selector);

    console.log('Checking publish button...');
    console.log('Editor frame:', frame.url());

    for (const currentFrame of frame.page().frames()) {
        const matches = currentFrame.locator(selector);

        console.log('Publish button diagnostic:', {
            url: currentFrame.url(),
            count: await matches.count()
        });
    }

    await button.waitFor({
        state: 'visible',
        timeout: 10000
    });

    if (await button.count() !== 1 || !await button.isEnabled()) {
        throw new Error('Unique enabled publish settings button not found');
    }

    await frame.evaluate(() => {
        const state = window.__withwavePublishGuardV2;

        if (!state || state.mode !== 'blocked') {
            throw new Error('Publish guard not ready');
        }

        state.mode = 'inspect-once';
    });

    console.log('Publish settings button confirmed.');
}

// Settings preparation allows normal controls, never a final publish click.
export async function openPublishPreparation(frame) {
    await allowPublishSettingsOnce(frame);
    await frame.locator('button[data-click-area="tpb.publish"]').click();
    await frame.evaluate(() => {
        const state = window.__withwavePublishGuardV2;
        if (!state || state.mode !== 'inspection-locked') throw Error('Publish guard not ready');
        state.mode = 'prepare';
        document.addEventListener('submit', e => {
            if (state.mode === 'prepare') { e.preventDefault(); e.stopImmediatePropagation(); }
        }, true);
    });
}

export async function confirmPublicationOnce(frame) {
    const button = frame.locator(
        'button[class*="confirm_btn__"]'
    );

    await button.waitFor({
        state: 'visible',
        timeout: 10000
    });

    if (
        await button.count() !== 1 ||
        !await button.isEnabled()
    ) {
        throw new Error('Final publish button unavailable');
    }

    if ((await button.innerText()).trim() !== '발행') {
        throw new Error('Unexpected final publish button');
    }

    await frame.evaluate(() => {
        const state = window.__withwavePublishGuardV2;

        if (!state || state.mode !== 'prepare') {
            throw new Error('Publish guard not ready');
        }

        state.mode = 'confirm-once';
    });

    try {
        await button.click({ timeout: 10000 });
    } finally {
        await frame.evaluate(() => {
            const state = window.__withwavePublishGuardV2;

            if (state) {
                state.mode = 'confirmation-used';
            }
        }).catch(() => {});
    }

    console.log('Final publish button clicked once.');
}
