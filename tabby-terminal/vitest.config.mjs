// Vitest is used only for the DOM-dependent addon tests (happy-dom). The pure
// bidi engine tests follow the project's node:test convention and live in
// `*.node.test.ts`, which the repository runs through `node --test`; exclude
// them here so the two runners do not claim the same files. This config uses
// a plain object with no imports so it loads without local node_modules.
/** @type {import('vitest/config').UserConfig} */
export default {
    test: {
        // Only the happy-dom addon test runs under vitest; everything else in
        // test/ uses the project's node:test runner.
        include: ['test/bidi/addon.test.ts'],
        environment: 'happy-dom',
    },
}
