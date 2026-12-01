// Settings preparation and legacy local CLI execution.
export function parsePreparation(args, now = Date.now()) {
    const flags = args.filter(a => a === '--prepare-now' || a.startsWith('--prepare-reserved='));
    if (!flags.length) return null;
    if (flags.length !== 1 || args.some(a => ['--save','--inspect-publish'].includes(a))) throw Error('Conflicting publish modes');
    if (flags[0] === '--prepare-now') return { mode: 'now' };
    const value = flags[0].split('=')[1];
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
    if (!match) throw Error('Use --prepare-reserved=YYYY-MM-DDTHH:mm (KST)');
    const [,year,month,day,hour,minute] = match;

if (!['00', '10', '20', '30', '40', '50'].includes(minute)) {
    throw new Error(
        'Reservation minutes must be 00, 10, 20, 30, 40 or 50'
    );
}

const stamp = Date.parse(value + ':00+09:00');
    const local = Number.isFinite(stamp) ? new Date(stamp + 9*3600000).toISOString().slice(0,16) : '';
    if (local !== value || stamp <= now) throw Error('Invalid or past KST reservation');
    return {mode:'reserved',value,year,month,day,hour,minute};
}
export function tagsFromDraft(draft) {
    const last = draft.items.at(-1);
    if (!last || last.type !== 'paragraph') return [];
    const text = String(last.text).trim();
    if (!/^#[^\s#]+(?:\s+#[^\s#]+)*$/.test(text)) return [];
    return [...new Set(text.split(/\s+/).map(t=>t.slice(1)))].slice(0,30);
}
async function uniqueVisible(locator, label) {
    const visible = [];
    for (let i=0;i<await locator.count();i++) if(await locator.nth(i).isVisible()) visible.push(locator.nth(i));
    if (visible.length !== 1) throw Error(`${label}: expected one visible control, found ${visible.length}`);
    return visible[0];
}
async function chooseRadio(frame, label) {
    const radioIds = {
        '현재': 'radio_time1',
        '예약': 'radio_time2'
    };

    const id = radioIds[label];

    if (!id) {
        throw new Error(`Unsupported radio option: ${label}`);
    }

    const radio = frame.locator(`#${id}`);

    const radioLabel = frame.locator(
        `label[for="${id}"]`
    );

    await radioLabel.waitFor({
        state: 'visible',
        timeout: 10000
    });

    if (
        await radio.count() !== 1 ||
        await radioLabel.count() !== 1
    ) {
        throw new Error(`${label}: radio control not found`);
    }

    if (!await radio.isChecked()) {
        await radioLabel.click({
            timeout: 10000
        });
    }

    for (let i = 0; i < 20; i++) {
        if (await radio.isChecked()) {
            console.log(`Publish mode selected: ${label}`);
            return;
        }

        await frame.page().waitForTimeout(200);
    }

    throw new Error(`${label}: selection verification failed`);
}

async function setTags(frame,draft) {
    const tags=tagsFromDraft(draft);
    if(!tags.length) throw Error('No standalone hashtag paragraph found');
    const input=await uniqueVisible(frame.locator('#tag-input'),'Tag input');
    if(await input.inputValue()) throw Error('Tag input already contains text');
    const existing=await input.evaluate(el=>el.parentElement.parentElement.innerText);
    for(const tag of tags) {
        if(existing.includes('#'+tag)) continue;
        await input.fill(tag); await input.press('Enter');
        if(await input.inputValue()) throw Error('Tag did not commit: '+tag);
    }
    const result=await input.evaluate(el=>el.parentElement.parentElement.innerText);
    const actual=new Set((result.match(/#[^\s#]+/g)||[]).map(t=>t.slice(1)));
    if(tags.some(t=>!actual.has(t))) throw Error('Tag chips not verified; inspect manually');
    console.log('Verified tags:',tags.join(', '));
}
async function selectTime(frame, value, max, name) {
    const selectors = {
        hour: 'select[class*="hour_option__"]',
        minute: 'select[class*="minute_option__"]'
    };

    const selector = selectors[name];

    if (!selector) {
        throw new Error(`Unsupported time control: ${name}`);
    }

    const control = frame.locator(selector);

    await control.waitFor({
        state: 'visible',
        timeout: 10000
    });

    if (await control.count() !== 1) {
        throw new Error(`${name}: control not uniquely identified`);
    }

    const formatted = String(value).padStart(2, '0');

    const options = await control.locator('option').evaluateAll(
        elements => elements.map(option => ({
            label: option.textContent.trim(),
            value: option.value,
            disabled: option.disabled
        }))
    );

    const target = options.find(
        option =>
            option.label === formatted &&
            !option.disabled
    );

    if (!target) {
        throw new Error(`${name}: requested value unavailable`);
    }

    await control.selectOption({
        value: target.value
    });

    const selected = await control
        .locator('option:checked')
        .innerText();

    if (selected.trim() !== formatted) {
        throw new Error(`${name}: verification failed`);
    }

    console.log(`Reservation ${name} verified: ${formatted}`);
}
async function setDate(frame, plan) {
    const formatted = `${plan.year}. ${plan.month}. ${plan.day}`;

    const dateInput = frame.locator(
        'input[class*="input_date__"]'
    );

    await dateInput.waitFor({
        state: 'visible',
        timeout: 10000
    });

    if (await dateInput.count() !== 1) {
        throw new Error('Date input not uniquely identified');
    }

    const normalizeDate = value =>
        String(value).replace(/\D/g, '');

    console.log('Current reservation date:', await dateInput.inputValue());
    console.log('Requested reservation date:', formatted);

    if (
        normalizeDate(await dateInput.inputValue()) ===
        normalizeDate(formatted)
    ) {
        return;
    }

    await dateInput.click();

    const monthText =
        `${plan.year}년 ${Number(plan.month)}월`;

    const month = frame.getByText(monthText, {
        exact: true
    });

    if (!(await month.first().isVisible().catch(() => false))) {
        const shown = frame.getByText(/^\d{4}년\s*\d{1,2}월$/, { exact: true });
        await shown.first().waitFor({ state: 'visible', timeout: 5000 });
        const current = await uniqueVisible(shown, 'Current calendar month');
        const match = /^(\d{4})년\s*(\d{1,2})월$/.exec((await current.innerText()).trim());
        if (!match) throw Error('Calendar month could not be read');
        const gap = Number(plan.year) * 12 + Number(plan.month) - (Number(match[1]) * 12 + Number(match[2]));
        if (gap !== 0 && gap !== 1) throw Error('Only this month and next month are supported');
        if (gap === 1) {
            // Do not guess an unlabelled arrow or click by coordinates.
            const next = await uniqueVisible(frame.getByRole('button', { name: /^(다음 달|다음달|다음 월|다음월|next month)$/i }), 'Next calendar month');
            await next.click({ timeout: 5000 });
        }
    }
    await month.first().waitFor({ state: 'visible', timeout: 5000 });
    await uniqueVisible(month, 'Calendar month');

    const day = await uniqueVisible(
        frame.getByRole('button', {
            name: String(Number(plan.day)),
            exact: true
        }),
        'Calendar day'
    );

    await day.click();

    for (let i = 0; i < 20; i++) {
        const actual = await dateInput.inputValue();

        if (
            normalizeDate(actual) ===
            normalizeDate(formatted)
        ) {
            console.log('Reservation date verified:', actual);
            return;
        }

        await frame.page().waitForTimeout(200);
    }

    throw new Error(
        'Reservation date verification failed'
    );
}
async function diagnostics(frame) {
    // Only visible controls and safe attributes: no cookies, input values or article body.
    const list=await frame.locator('button, select, input, [role="radio"], [role="button"]').evaluateAll(els=>els.filter(e=>e.getClientRects().length && (e.closest('[class*="publish"], [class*="Publish"], [class*="layer"], [class*="Layer"]')||e.id==='tag-input')).map(e=>({tag:e.tagName,id:e.id,role:e.getAttribute('role'),type:e.getAttribute('type'),name:e.getAttribute('name'),className:typeof e.className==='string'?e.className:'',label:(e.getAttribute('aria-label')||e.getAttribute('title')||(e.tagName==='BUTTON'?e.innerText:'' )||'').slice(0,100),options:e.tagName==='SELECT'?Array.from(e.options).map(o=>o.textContent.trim()):undefined})).slice(0,100));
    console.log('Publish control diagnostics:',JSON.stringify(list,null,2));
}
export async function preparePublish(frame,draft,plan) {
    const {openPublishPreparation} = await import('../integrations/naver.js');
    await openPublishPreparation(frame);
    try {
        await frame.getByText('발행 시간',{exact:true}).waitFor({timeout:10000});
        await chooseRadio(frame,plan.mode==='now'?'현재':'예약');
        if(plan.mode==='reserved') {
            await setDate(frame,plan);
            await selectTime(frame,plan.hour,23,'hour');
            await selectTime(frame,plan.minute,59,'minute');
            console.log('Reservation settings selected (KST):',plan.value);
        }
        await setTags(frame,draft);
        console.log('Review category, visibility, sharing and reservation settings manually. No final publish click.');
    } catch(error) {
        await diagnostics(frame).catch(()=>{});
        throw Error('Publish preparation stopped: '+error.message+'; no final publish clicked');
    }
}

export async function executePublication(frame, draft, plan) {
    const { confirmPublicationOnce, ask } =
        await import('../integrations/naver.js');

    const {
        markPublishing,
        markPublishUnverified,
        markPublishSuccess
    } = await import('../integrations/notion.js');

    const verifySettings = async () => {
        const radioId =
            plan.mode === 'reserved'
                ? '#radio_time2'
                : '#radio_time1';

        if (!await frame.locator(radioId).isChecked()) {
            throw new Error('Publication mode mismatch');
        }

        if (plan.mode === 'reserved') {
            const date = await frame
                .locator('input[class*="input_date__"]')
                .inputValue();

            const hour = await frame
                .locator('select[class*="hour_option__"] option:checked')
                .innerText();

            const minute = await frame
                .locator('select[class*="minute_option__"] option:checked')
                .innerText();

            const expectedDate =
                plan.year + plan.month + plan.day;

            if (
                date.replace(/\D/g, '') !== expectedDate ||
                hour.trim() !== plan.hour ||
                minute.trim() !== plan.minute
            ) {
                throw new Error('Reservation settings mismatch');
            }

            if (Date.parse(plan.value + ':00+09:00') <= Date.now()) {
                throw new Error('Reservation time has passed');
            }
        }
    };

    await verifySettings();

    console.log('------------------------------');
    console.log('Publication confirmation');
    console.log('Title:', draft.title);
    console.log('Mode:', plan.mode);
    console.log('Schedule:', plan.value ?? 'Immediate');
    console.log('------------------------------');

    const approval = await ask(
        'Review the editor and settings. Type PUBLISH to confirm: '
    );

    if (approval.trim() !== 'PUBLISH') {
        console.log('Publication cancelled.');
        return;
    }

    await verifySettings();

    await markPublishing(draft.id, plan);

    try {
        await confirmPublicationOnce(frame);

        await markPublishUnverified(
            draft.id,
            'Final button clicked; awaiting result verification'
        );

        const result = await ask(
            'Check the Naver publication result. Type SUCCESS only if confirmed: '
        );

        if (result.trim() !== 'SUCCESS') {
            console.log('Publication result requires verification.');
            return;
        }

        await markPublishSuccess(draft.id, plan, null);

        console.log(
            plan.mode === 'reserved'
                ? 'Reservation confirmed in Notion.'
                : 'Publication confirmed in Notion.'
        );

    } catch (error) {
        await markPublishUnverified(
            draft.id,
            error.message
        ).catch(() => {});

        throw error;
    }
}

export async function verifyCloudSettings(frame, draft, plan) {
    const radioId = plan.mode === 'reserved' ? '#radio_time2' : '#radio_time1';
    if (!await frame.locator(radioId).isChecked()) throw Error('Publication mode mismatch');
    if (plan.mode === 'reserved') {
        const date = await frame.locator('input[class*="input_date__"]').inputValue();
        const hour = await frame.locator('select[class*="hour_option__"] option:checked').innerText();
        const minute = await frame.locator('select[class*="minute_option__"] option:checked').innerText();
        if (date.replace(/\D/g, '') !== plan.year + plan.month + plan.day || hour.trim() !== plan.hour || minute.trim() !== plan.minute || Date.parse(plan.value + ':00+09:00') <= Date.now()) throw Error('Reservation verification failed');
    }
    if (!await frame.locator('#open_public').isChecked()) throw Error('Public visibility is not selected');
    const input = await uniqueVisible(frame.locator('#tag-input'), 'Tag input');
    const actual = new Set(((await input.evaluate(el => el.parentElement.parentElement.innerText)).match(/#[^\s#]+/g) || []).map(t => t.slice(1)));
    if (tagsFromDraft(draft).some(t => !actual.has(t))) throw Error('Tag verification failed');
}
