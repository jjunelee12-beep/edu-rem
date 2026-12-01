
import {
    createHmac,
    timingSafeEqual
} from 'node:crypto';

import {
    mkdir,
    open,
    unlink
} from 'node:fs/promises';

import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';

import {
    parsePreparation
} from '../src/engines/naverPublish.js';

const root = fileURLToPath(
    new URL('../', import.meta.url)
);

process.chdir(root);

const privateDir = resolve(
    root,
    '.naver-private'
);

const lockPath = resolve(
    privateDir,
    'studio-publish.lock'
);

let lock;

async function pause(message) {
    const rl = createInterface({
        input: process.stdin,
        output: process.stdout
    });

    try {
        await rl.question(message);
    } finally {
        rl.close();
    }
}

function verifyLaunchUrl(raw) {

    const secret =
        process.env.CONTENT_STUDIO_LAUNCH_SECRET?.trim();

    if (!secret || !/^[a-f0-9]{64}$/.test(secret)) {
        throw new Error(
            'CONTENT_STUDIO_LAUNCH_SECRET is missing'
        );
    }

    if (
        typeof raw !== 'string' ||
        raw.length > 2048
    ) {
        throw new Error('Invalid launch URL');
    }

    const match = /^withwave-content:\/\/publish\/([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{43})$/
        .exec(raw);

    if (!match) {
        throw new Error('Invalid launch format');
    }

    const [, encoded, signature] = match;

    const expected = createHmac(
        'sha256',
        secret
    )
        .update(encoded)
        .digest();

    const actual = Buffer.from(
        signature,
        'base64url'
    );

    if (
        expected.length !== actual.length ||
        !timingSafeEqual(expected, actual)
    ) {
        throw new Error('Invalid request signature');
    }

    const payload = JSON.parse(
        Buffer.from(
            encoded,
            'base64url'
        ).toString('utf8')
    );

    if (
        payload.version !== 1 ||
        typeof payload.id !== 'string' ||
        !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
            .test(payload.id)
    ) {
        throw new Error('Invalid content ID');
    }

    if (
        !Number.isSafeInteger(payload.expiresAt) ||
        payload.expiresAt <= Date.now() ||
        payload.expiresAt > Date.now() + 310000
    ) {
        throw new Error(
            'Request expired. Open a new request in CRM.'
        );
    }

    if (
        payload.mode !== 'now' &&
        payload.mode !== 'reserved'
    ) {
        throw new Error('Invalid publish mode');
    }

    if (payload.mode === 'reserved') {

        if (typeof payload.reservedAt !== 'string') {
            throw new Error('Invalid reservation');
        }

        parsePreparation([
            `--prepare-reserved=${payload.reservedAt}`
        ]);

    } else if (payload.reservedAt !== null) {

        throw new Error('Unexpected reservation');
    }

    return payload;
}

async function runPublisher(payload) {

    const flag =
        payload.mode === 'reserved'
            ? `--publish-reserved=${payload.reservedAt}`
            : '--publish-now';

    console.log('----------------------------------');
    console.log('WITHWAVE AI CONTENT STUDIO');
    console.log('CRM publication request confirmed');
    console.log('Content ID:', payload.id);
    console.log('Mode:', payload.mode);

    if (payload.reservedAt) {
        console.log(
            'Reservation (KST):',
            payload.reservedAt
        );
    }

    console.log('----------------------------------');

    const exitCode = await new Promise(
        (resolveResult, reject) => {

            const child = spawn(
                process.execPath,
                [
                    '--env-file=.env',
                    'scripts/naver-test.js',
                    payload.id,
                    flag,
                    '--studio-approved'
                ],
                {
                    cwd: root,
                    stdio: 'inherit',
                    shell: false,
                    windowsHide: false
                }
            );

            child.once('error', reject);

            child.once(
                'exit',
                (code) => resolveResult(code)
            );
        }
    );

    if (exitCode !== 0) {
        throw new Error(
            'Publication process exited with an error'
        );
    }
}

try {

    if (process.argv.length !== 3) {
        throw new Error('Invalid launch arguments');
    }

    const payload = verifyLaunchUrl(
        process.argv[2]
    );

    await mkdir(
        privateDir,
        { recursive: true }
    );

    try {
        lock = await open(lockPath, 'wx');

    } catch (error) {

        if (error.code === 'EEXIST') {
            throw new Error(
                'Another publication is running, or a stale lock exists.'
            );
        }

        throw error;
    }

    await lock.writeFile(
        String(process.pid)
    );

    await runPublisher(payload);

} catch (error) {

    console.error(error.message);
    process.exitCode = 1;

} finally {

    if (lock) {
        await lock.close().catch(() => {});
        await unlink(lockPath).catch(() => {});
    }

    await pause(
        'Press Enter to close this window. '
    ).catch(() => {});
}
