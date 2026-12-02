import { strictTest, test } from '@fixtures/base2.js';

test.describe('two tests', () => {
    test('Test that focuses on the core func', async ({ stockPage }) => {
        await stockPage.goto();
    });

    // strictTest monitors JS errors and HTTP statuses; the demo app has a planted 404 and JS error,
    // so this test is expected to fail. See fixtures_demo.test.ts for the same idea.
    strictTest.fail(
        'Capture console errors and networks',
        {
            annotation: {
                type: 'expected failure',
                description: 'strictTest must catch the planted 404 and JS error in the demo app',
            },
        },
        async ({ stockPage }) => {
            await stockPage.goto();
        },
    );
});
