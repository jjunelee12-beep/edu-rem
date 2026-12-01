import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDraft } from '../src/integrations/notionDraft.js';
import { openBrowser, ask, editor } from '../src/integrations/naver.js';
import { fillDraft, saveDraft } from '../src/engines/naverEngine.js';
import {
    parsePreparation,
    preparePublish,
    executePublication
} from '../src/engines/naverPublish.js';

const dir = await mkdtemp(join(tmpdir(), 'withwave-naver-'));
let context;
try {
    const args = process.argv.slice(2);

const publishing = args.some(
    arg =>
        arg === '--publish-now' ||
        arg.startsWith('--publish-reserved=')
);

const preparationArgs = args.map(arg => {
    if (arg === '--publish-now') {
        return '--prepare-now';
    }

    if (arg.startsWith('--publish-reserved=')) {
        return arg.replace(
            '--publish-reserved=',
            '--prepare-reserved='
        );
    }

    return arg;
});

const preparation = parsePreparation(preparationArgs);
    const id = process.argv.slice(2).find(a => !a.startsWith('--')); 
    const draft = await loadDraft(dir, id);
    console.log('Notion draft:', draft.title, 'Images:', draft.count, 'ID:', draft.id);
    const fromStudio =
    process.argv.includes('--studio-approved') &&
    !!id &&
    publishing &&
    !!preparation;

if (!fromStudio) {
    if (
        (await ask('Use this draft? Type YES: ')).trim()
        !== 'YES'
    ) {
        throw Error('Cancelled');
    }
} else {
    console.log(
        'Draft selected from Superhost.'
    );
}
    context = await openBrowser();
    const page = context.pages()[0] ?? await context.newPage();
    let frame;
    while (!frame) {
        try {
            frame = await editor(page);
        } catch (error) {
            if (!error.message.startsWith('Login required:')) throw error;
            console.log('Login required. Complete login and verification manually in this browser.');
            console.log('Do not bypass browser security warnings.');
            const answer = (await ask('After login, type CHECK (or EXIT): ')).trim();
            if (answer !== 'CHECK') throw Error('Cancelled; no editor input');
        }
    }
    console.log('Editor access confirmed. Starting input in the same browser.');
    const filled = await fillDraft(page, draft, frame);
    if (preparation) {
    await preparePublish(filled, draft, preparation);

    if (publishing) {
        await executePublication(
            filled,
            draft,
            preparation
        );
    } else {
        console.log(
            'Settings preparation only; no final publish clicked.'
        );
    }
} else if (process.argv.includes('--save')) {
        if ((await ask('Review editor. Type SAVE to save draft: ')).trim() === 'SAVE') {
            await saveDraft(filled);
        }
    } else {
        console.log('Dry run: no save button clicked');
    }
    await ask('Inspect browser, then press Enter to close. ');
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    if (context) await ask('Inspect browser, then press Enter to close. ');
} finally {
    try { if (context) await context.close(); }
    finally { await rm(dir, { recursive: true, force: true }); }
}
