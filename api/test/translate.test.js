const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHandler, checkClaims, authenticate } = require('../translate');
const { generateKeyPair, SignJWT } = require('jose');

const env = {
    TRANSLATOR_ENDPOINT: 'https://example.cognitiveservices.azure.com/translator/text/v3.0',
    TRANSLATOR_REGION: 'switzerlandnorth',
    TRANSLATOR_KEY: 'test-only-key',
};
function context() { return { log: { error() {} } }; }
const authenticateImpl = async () => {};

test('translates plain text to German using auto detection and the configured endpoint', async () => {
    const ctx = context();
    const handler = createHandler({ env, authenticateImpl, fetchImpl: async (url, options) => {
        assert.equal(url.pathname, '/translator/text/v3.0/translate');
        assert.equal(url.searchParams.get('to'), 'de');
        assert.equal(url.searchParams.has('from'), false);
        assert.deepEqual(JSON.parse(options.body), [{ Text: 'Bonjour' }]);
        return { ok: true, json: async () => [{ detectedLanguage: { language: 'fr' }, translations: [{ to: 'de', text: 'Hallo' }] }] };
    } });
    await handler(ctx, { body: { text: 'Bonjour' } });
    assert.equal(ctx.res.status, 200);
    assert.deepEqual(ctx.res.body, { sourceLanguage: 'fr', germanText: 'Hallo' });
    assert.equal(ctx.res.headers['Cache-Control'], 'no-store');
});

test('German originals have no duplicate translation', async () => {
    const ctx = context();
    await createHandler({ env, authenticateImpl, fetchImpl: async () => ({
        ok: true, json: async () => [{ detectedLanguage: { language: 'de' }, translations: [{ to: 'de', text: 'Hallo' }] }],
    }) })(ctx, { body: { text: 'Hallo' } });
    assert.deepEqual(ctx.res.body, { sourceLanguage: 'de', germanText: null });
});

test('rejects invalid and oversized input without calling Translator', async () => {
    for (const text of ['', ' ', 42, 'a'.repeat(10001)]) {
        const ctx = context();
        await createHandler({ env, authenticateImpl, fetchImpl: async () => assert.fail('upstream called') })(ctx, { body: { text } });
        assert.equal(ctx.res.status, 400);
    }
});

test('rejects unauthenticated requests before calling Translator', async () => {
    const ctx = context();
    await createHandler({ env: { ...env, ENTRA_TENANT_ID: 'tenant', ENTRA_CLIENT_ID: 'client' },
        fetchImpl: async () => assert.fail('upstream called') })(ctx, { headers: {}, body: { text: 'Bonjour' } });
    assert.equal(ctx.res.status, 401);
});

test('requires delegated scope and the approved frontend client', () => {
    checkClaims({ scp: 'Translation.Use', azp: 'client' }, 'client');
    assert.throws(() => checkClaims({ scp: 'User.Read', azp: 'client' }, 'client'));
    assert.throws(() => checkClaims({ scp: 'Translation.Use', azp: 'other' }, 'client'));
    assert.throws(() => checkClaims({ roles: ['Translation.Use'], azp: 'client' }, 'client'));
});

test('upstream failure and invalid detection never return successful translations', async () => {
    for (const response of [
        { ok: false, status: 429 },
        { ok: true, json: async () => [{ translations: [{ to: 'de', text: 'Hallo' }] }] },
    ]) {
        const ctx = context();
        await createHandler({ env, authenticateImpl, fetchImpl: async () => response })(ctx, { body: { text: 'Bonjour' } });
        assert.ok(ctx.res.status >= 400);
        assert.equal(ctx.res.body.germanText, undefined);
    }
});

test('verifies signatures, audience, tenant, expiry and delegated API scope', async () => {
    const { publicKey, privateKey } = await generateKeyPair('RS256');
    const settings = { ENTRA_TENANT_ID: 'tenant', ENTRA_CLIENT_ID: 'client' };
    const sign = (claims = {}, audience = 'client', expiry = '5m', key = privateKey) =>
        new SignJWT({ tid: 'tenant', azp: 'client', scp: 'Translation.Use', ...claims })
            .setProtectedHeader({ alg: 'RS256' })
            .setIssuer('https://login.microsoftonline.com/tenant/v2.0')
            .setAudience(audience).setExpirationTime(expiry).sign(key);
    const request = token => ({ headers: { authorization: `Bearer ${token}` } });
    await authenticate(request(await sign()), settings, publicKey);
    await assert.rejects(authenticate(request(await sign({}, 'https://graph.microsoft.com')), settings, publicKey));
    await assert.rejects(authenticate(request(await sign({ tid: 'other' })), settings, publicKey));
    await assert.rejects(authenticate(request(await sign({ scp: 'User.Read' })), settings, publicKey));
    await assert.rejects(authenticate(request(await sign({}, 'client', '-1m')), settings, publicKey));
    const other = await generateKeyPair('RS256');
    await assert.rejects(authenticate(request(await sign({}, 'client', '5m', other.privateKey)), settings, publicKey));
});
