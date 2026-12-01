
import { guard, editor, allowPublishSettingsOnce, ask } from '../integrations/naver.js';
import {enableRichClipboard,pasteRichBlock,finishRichParagraph,verifyRichBody} from './naverRich.js';

// 공백 및 보이지 않는 문자 제거
export const normalize = s =>
    String(s ?? '')
        .replace(/\s+/g, '')
        .replace(/[\u200b-\u200d\ufeff]/g, '');

// 네이버 스마트에디터 기본 안내 문구
const PLACEHOLDERS = new Set([
    normalize('제목'),
    normalize('글감과 함께 나의 일상을 기록해보세요!'),
    normalize('글감과 함께 나의 일상을 기록해 보세요!'),
    normalize('내용을 입력하세요.')
]);

// 실제 입력된 텍스트만 추출
async function readText(locator) {
    const texts = await locator.evaluateAll(elements =>
        elements.map(element => {
            const clone = element.cloneNode(true);

            clone.querySelectorAll(
                '.se-placeholder, [data-placeholder="true"]'
            ).forEach(node => node.remove());

            return clone.textContent ?? '';
        })
    );

    return normalize(texts.join(''));
}

// 빈 에디터 확인용 안내 문구 검사
async function readInitialText(locator) {
    const value = await readText(locator);

    return PLACEHOLDERS.has(value) ? '' : value;
}

// Verify the actual title paragraph, excluding editor placeholders.
async function readTitle(title) {
    const raw = await title.locator('p.se-text-paragraph:visible').evaluateAll(ps => ps.map(p => {
        const clone = p.cloneNode(true);
        clone.querySelectorAll('.se-placeholder, [data-placeholder="true"]').forEach(n => n.remove());
        return clone.textContent ?? '';
    }).join(''));
    const value = normalize(raw);
    return PLACEHOLDERS.has(value) ? '' : value;
}

async function ensureTitle(page, title, desired) {
    const expected = normalize(desired);
    if (!expected || /[\r\n]/.test(desired)) throw Error('Invalid draft title');
    const current = await readTitle(title);
    if (current === expected) return;
    if (!current) {
        try {
            const target = title.locator('p.se-text-paragraph:visible');
            if (await target.count() !== 1) throw Error('Unique visible title paragraph not found');
            await page.bringToFront();
            await target.scrollIntoViewIfNeeded();
            await target.click({ timeout: 5000 });
            const focus = await title.evaluate(el => {
                const doc = el.ownerDocument;
                const node = doc.getSelection()?.anchorNode;
                return { caretInside: !!node && el.contains(node), activeTag: doc.activeElement?.tagName };
            });
            console.log('Title focus:', JSON.stringify(focus));
            if (focus.caretInside && !await readTitle(title)) {
                await page.keyboard.insertText(desired);
                for (let i = 0; i < 15; i++) {
                    if (await readTitle(title) === expected) return;
                    await page.waitForTimeout(200);
                }
            }
        } catch (e) { console.warn('Title focus diagnostic:', e.message); }
    }
    console.log('Expected title (normalized):', JSON.stringify(expected));
    console.log('Actual title (normalized):', JSON.stringify(await readTitle(title)));
    console.log('Title needs manual correction in this same browser:', desired);
    while (true) {
        if ((await ask('Enter the exact title in the browser, then type CHECK (or EXIT): ')).trim() !== 'CHECK') throw Error('Title correction cancelled');
        const actual = await readTitle(title);
        console.log('Actual title (normalized):', JSON.stringify(actual));
        if (actual === expected) return;
        console.log('Title mismatch; correct it before typing CHECK again.');
    }
}

// 원고 자동 입력
export async function fillDraft(page, draft, readyFrame, onProgress = () => {}) {
    const f = readyFrame ?? await editor(page);

    // 기존 자동 발행 방지 기능 유지
    await guard(f);

    // 도움말 패널 닫기
    const help = f.locator('.se-help-panel-close-button');

    if (await help.isVisible()) {
        await help.click();
    }

    // 기존 임시저장 원고 확인
    const popup = f.locator('.se-popup-button-cancel');

    if (await popup.isVisible()) {
        throw new Error(
            'Existing draft popup: resolve manually before retrying'
        );
    }

    const body = f.locator(
        '.se-section-text p.se-text-paragraph'
    );

    const title = f.locator('.se-section-documentTitle .se-title-text:visible');

    const imageSelector = '.se-component.se-image';

    await body.first().waitFor({
        timeout: 30000
    });

    await title.waitFor({
        timeout: 30000
    });

    // 실제 기존 제목 및 본문 확인
    const existingTitle = await readTitle(title);
    const existingBody = await readInitialText(body);

    const existingImages = await f
        .locator(imageSelector)
        .count();

    // 이미지 외 기존 콘텐츠 확인
    const existingMedia = await f.locator([
        '.se-component.se-video',
        '.se-component.se-file',
        '.se-component.se-table',
        '.se-component.se-oglink',
        '.se-component.se-sticker',
        '.se-component.se-quotation',
        '.se-component.se-map',
        '.se-component.se-horizontalLine'
    ].join(',')).count();

    console.log('Checking editor contents...');

    console.log(
        'Existing title:',
        existingTitle ? 'Detected' : 'Empty'
    );

    console.log(
        'Existing body:',
        existingBody ? 'Detected' : 'Empty'
    );

    console.log('Existing images:', existingImages);
    console.log('Existing media:', existingMedia);

    // 기존 게시글 보호
    if (
        existingTitle ||
        existingBody ||
        existingImages > 0 ||
        existingMedia > 0
    ) {
        throw new Error(
            'Editor not empty; open a new blank draft manually'
        );
    }

    console.log('Blank editor confirmed.');

    // Verify title before any body work, then verify again after all uploads.
    await ensureTitle(page, title, draft.title);
    console.log('Initial title verified:', draft.title);
    onProgress('제목 입력 및 검증 완료', 0);

    // V2.4 rich formatting is opt-in per draft, old drafts keep the original input path.
    if (draft.rich) await enableRichClipboard(page,f);
    // 본문 입력 시작
    await body.first().click();

    let expected = '';
    let imageCount = 0;
    let textCount = 0;

    for (const item of draft.items) {

        // 이미지 입력
        if (item.type === 'image') {
            const before = await f
                .locator(imageSelector)
                .count();

            const imageButton = f.locator(
                'button.se-image-toolbar-button'
            );

            await imageButton.waitFor({
                timeout: 15000
            });

            // Re-focus the final body paragraph before every upload.
            // Never retry an uncertain upload automatically.
            await body.last().click({ timeout: 10000 });
            await page.keyboard.press('End');
            await imageButton.scrollIntoViewIfNeeded();
            await imageButton.click({ trial: true, timeout: 10000 });
            console.log(`Opening photo chooser ${imageCount + 1}/${draft.count}`);

            try {
                const [chooser] = await Promise.all([
                    page.waitForEvent('filechooser', { timeout: 15000 }),
                    imageButton.click({ timeout: 10000 })
                ]);
                console.log('Photo chooser opened');
                await chooser.setFiles(item.path);
                await f.locator(imageSelector).nth(before).waitFor({
                    state: 'visible', timeout: 60000
                });
                // A visible component alone does not guarantee that its image loaded.
                const picture = f.locator(imageSelector).nth(before).locator('img');
                await picture.first().waitFor({ state: 'visible', timeout: 30000 });
                const deadline = Date.now() + 30000;
                let loaded = false;
                while (Date.now() < deadline) {
                    loaded = await picture.first().evaluate(img => img.complete && img.naturalWidth > 0);
                    if (loaded) break;
                    await page.waitForTimeout(300);
                }
                if (!loaded) throw Error('Image did not finish loading');
                if (await f.locator(imageSelector).count() !== before + 1) {
                    throw Error('Unexpected image count; inspect editor manually');
                }
            } catch (error) {
                const diagnostics = await imageButton.evaluateAll(buttons => buttons.map(b => ({
                    disabled: b.disabled,
                    ariaDisabled: b.getAttribute('aria-disabled'),
                    expanded: b.getAttribute('aria-expanded'),
                    className: b.className
                }))).catch(() => []);
                const fileInputs = await f.locator('input[type="file"]').evaluateAll(inputs => inputs.map(el => ({
                    accept: el.accept, multiple: el.multiple, disabled: el.disabled
                }))).catch(() => []);
                console.error('Photo toolbar diagnostics:', JSON.stringify(diagnostics));
                console.error('File input diagnostics:', JSON.stringify(fileInputs));
                console.error('Image count:', await f.locator(imageSelector).count().catch(() => -1));
                throw new Error(`Photo ${imageCount + 1} stopped: ${error.message}. No automatic retry.`);
            }

            imageCount++;
            console.log(`Uploaded ${imageCount}/${draft.count}`);
            onProgress(`이미지 업로드 ${imageCount}/${draft.count}`, imageCount);
            await body.last().click({ timeout: 10000 });
            await page.keyboard.press('End');

        } else {

            // 본문 및 소제목 입력
            const text = String(item.text ?? '');

            if (!text.trim()) {
                continue;
            }

            if (draft.rich) {
                await pasteRichBlock(page,f,item);
                // A single block must enter the editor exactly once. Never retry an uncertain paste.
                const desired=normalize(expected+text);
                let accepted=false;
                for(let i=0;i<20;i++){
                    if(await readText(body)===desired){accepted=true;break;}
                    await page.waitForTimeout(150);
                }
                if(!accepted)throw Error('Rich text paste did not match; no automatic retry or publish');
                await finishRichParagraph(page,f);
            } else {
                const lines = text.split('\n');
                for (const [i, line] of lines.entries()) {
                    if (i > 0) await page.keyboard.press('Enter');
                    await page.keyboard.insertText(line);
                }
                await page.keyboard.press('Enter');
            }
            expected += text;
            textCount++;

            console.log(
                `Text block ${textCount} inserted`
            );
            onProgress(`본문 ${textCount}개 블록 입력`, imageCount);
        }
    }

    await ensureTitle(page, title, draft.title);
    console.log('Final title verified:', draft.title);

    // 최종 입력 결과 검증
    const actualTitle = await readTitle(title);
    const actualBody = await readText(body);

    const actualImages = await f
        .locator(imageSelector)
        .count();

    const titleValid =
        actualTitle === normalize(draft.title);

    const bodyValid =
        actualBody === normalize(expected);

    const imagesValid =
        actualImages === draft.count;

    console.log('------------------------------');
    console.log('Editor verification');
    console.log('Title:', titleValid ? 'OK' : 'FAIL');
    if (!titleValid) console.log('Actual title:', JSON.stringify(actualTitle), 'Expected:', JSON.stringify(normalize(draft.title)));
    console.log('Body:', bodyValid ? 'OK' : 'FAIL');
    console.log(
        `Images: ${actualImages}/${draft.count}`
    );
    console.log('------------------------------');

    if (!titleValid || !bodyValid || !imagesValid) {
        throw new Error(
            'Editor verification mismatch; no save clicked'
        );
    }

    if(draft.rich){await verifyRichBody(body,draft);console.log('V2.4 formatting and clickable link verified');}
    console.log('Editor text and image count verified');
    onProgress('제목·본문·이미지 검증 완료', imageCount);

    if (process.argv.includes('--inspect-publish')) {
        if (process.argv.includes('--save')) {
            throw new Error('Do not combine --inspect-publish and --save');
        }
        await allowPublishSettingsOnce(f);
        console.log('Inspection only: click the top publish button ONCE to open settings.');
        console.log('Do not confirm publication or use keyboard shortcuts. Capture the settings screen.');
    }

    return f;
}

// 임시저장
export async function saveDraft(frame) {
    const button = frame
        .locator('button[class*="save_btn"]')
        .filter({
            hasText: '저장'
        });

    if (await button.count() !== 1) {
        throw new Error(
            'Unique save button not found'
        );
    }

    await button.click();

    console.log(
        'Save clicked; verify saved draft in Naver manually'
    );
}

// Cloud runner checks the article again immediately before final approval.
export async function verifyDraft(frame, draft) {
    const title = frame.locator('.se-section-documentTitle .se-title-text:visible');
    const body = frame.locator('.se-section-text p.se-text-paragraph');
    const expected = draft.items.filter(i => i.type !== 'image').map(i => String(i.text ?? '')).join('');
    if (await readTitle(title) !== normalize(draft.title) ||
        await readText(body) !== normalize(expected) ||
        await frame.locator('.se-component.se-image').count() !== draft.count) {
        throw new Error('Final editor verification failed');
    }
    if(draft.rich)await verifyRichBody(body,draft);
}
