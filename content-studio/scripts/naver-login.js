
import {
    openBrowser,
    ask,
    editor
} from '../src/integrations/naver.js';

const context = await openBrowser();

try {
    const page = context.pages()[0]
        ?? await context.newPage();

    await page.goto('https://www.naver.com', {
        waitUntil: 'domcontentloaded'
    });

    console.log('네이버에 직접 로그인해 주세요.');

    while (true) {
        const answer = await ask(
            '로그인 완료 후 CHECK 입력 (종료: EXIT): '
        );

        if (answer.trim().toUpperCase() === 'EXIT') {
            break;
        }

        if (answer.trim().toUpperCase() !== 'CHECK') {
            continue;
        }

        try {
            console.log('블로그 글쓰기 접근 확인 중...');

            await editor(page);

            console.log('블로그 에디터 접근 성공!');

            await ask(
                '화면 확인 후 Enter를 눌러 종료하세요: '
            );

            break;

        } catch (error) {
            console.log(error.message);
            console.log(
                '브라우저에서 로그인 및 인증 상태를 확인해 주세요.'
            );
        }
    }

} finally {
    await context.close();
}
