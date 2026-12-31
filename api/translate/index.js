const { createRemoteJWKSet, jwtVerify } = require('jose');
const { randomUUID } = require('node:crypto');

const MAX_TEXT_LENGTH = 10000;
let keySet;
let keySetTenant;

function checkClaims(payload, clientId) {
    if (typeof payload.scp !== 'string' || !payload.scp.split(' ').includes('Translation.Use') ||
        (payload.azp || payload.appid) !== clientId) {
        const error = new Error('API permission required');
        error.status = 403;
        throw error;
    }
}

async function authenticate(req, env, verificationKey) {
    const { ENTRA_TENANT_ID: tenantId, ENTRA_CLIENT_ID: clientId } = env;
    if (!tenantId || !clientId) throw new Error('Missing API authentication configuration');
    const token = /^Bearer (.+)$/i.exec(req.headers.authorization || '')?.[1];
    if (!token) {
        const error = new Error('Authentication required');
        error.status = 401;
        throw error;
    }
    if (!verificationKey && (!keySet || keySetTenant !== tenantId)) {
        keySet = createRemoteJWKSet(new URL(`https://login.microsoftonline.com/${tenantId}/discovery/v2.0/keys`));
        keySetTenant = tenantId;
    }
    let payload;
    try {
        ({ payload } = await jwtVerify(token, verificationKey || keySet, {
            algorithms: ['RS256'],
            issuer: [`https://login.microsoftonline.com/${tenantId}/v2.0`, `https://sts.windows.net/${tenantId}/`],
            audience: [clientId, env.ENTRA_API_URI || `api://${clientId}`],
            requiredClaims: ['exp', 'tid', 'scp'],
        }));
    } catch (cause) {
        const error = new Error('Invalid API access token', { cause });
        error.status = 401;
        throw error;
    }
    if (payload.tid !== tenantId) {
        const error = new Error('Invalid tenant');
        error.status = 401;
        throw error;
    }
    checkClaims(payload, clientId);
}

async function translate(text, env, fetchImpl) {
    if (!env.TRANSLATOR_ENDPOINT || !env.TRANSLATOR_KEY || !env.TRANSLATOR_REGION) {
        throw new Error('Missing Translator configuration');
    }
    const url = new URL(env.TRANSLATOR_ENDPOINT);
    if (url.protocol !== 'https:') throw new Error('Translator endpoint must use HTTPS');
    const basePath = url.pathname.replace(/\/$/, '');
    url.pathname = `${basePath.endsWith('/translate') ? basePath : `${basePath}/translate`}`;
    url.search = 'api-version=3.0&to=de&textType=plain';
    const response = await fetchImpl(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Ocp-Apim-Subscription-Key': env.TRANSLATOR_KEY,
            'Ocp-Apim-Subscription-Region': env.TRANSLATOR_REGION,
            'X-ClientTraceId': randomUUID(),
        },
        body: JSON.stringify([{ Text: text }]),
        signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) {
        const error = new Error(`Translator returned HTTP ${response.status}`);
        error.status = response.status === 429 ? 429 : 502;
        throw error;
    }
    const data = await response.json();
    const sourceLanguage = data?.[0]?.detectedLanguage?.language;
    const translation = data?.[0]?.translations?.find(item => item.to === 'de')?.text;
    if (typeof sourceLanguage !== 'string' || !sourceLanguage ||
        typeof translation !== 'string' || !translation.trim()) {
        throw new Error('Invalid Translator response');
    }
    return {
        sourceLanguage,
        germanText: sourceLanguage === 'de' ? null : translation,
    };
}

function createHandler({ env = process.env, fetchImpl = fetch, authenticateImpl = authenticate } = {}) {
    return async (context, req) => {
        const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
        try {
            await authenticateImpl(req, env);
            const text = req.body?.text;
            if (typeof text !== 'string' || !text.trim() || text.length > MAX_TEXT_LENGTH) {
                context.res = { status: 400, headers, body: { error: 'invalid_text' } };
                return;
            }
            context.res = { status: 200, headers, body: await translate(text, env, fetchImpl) };
        } catch (error) {
            // Do not log tokens, post text, credentials, or upstream response bodies.
            context.log.error('Translation request failed', { status: error.status || 502, name: error.name });
            context.res = {
                status: error.status || 502,
                headers,
                body: { error: error.status === 401 || error.status === 403 ? 'unauthorized' : 'translation_failed' },
            };
        }
    };
}

module.exports = createHandler();
module.exports.createHandler = createHandler;
module.exports.checkClaims = checkClaims;
module.exports.authenticate = authenticate;
