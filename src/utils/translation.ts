import { AccountInfo, IPublicClientApplication } from '@azure/msal-browser';
import { msalConfig } from '../authConfig';
import i18n from '../i18n/i18n';

export interface GermanTranslation {
    sourceLanguage: string;
    germanText: string | null;
}

export async function translateToGerman(
    instance: IPublicClientApplication,
    account: AccountInfo,
    text: string
): Promise<GermanTranslation> {
    const apiUri = process.env.REACT_APP_TRANSLATION_API_URI || `api://${msalConfig.auth.clientId}`;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 30000);
    try {
        const token = await instance.acquireTokenSilent({
            account,
            scopes: [`${apiUri}/Translation.Use`],
        });
        const response = await fetch('/api/translate', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token.accessToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ text }),
            signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Translation API HTTP ${response.status}`);
        const result: unknown = await response.json();
        if (!result || typeof result !== 'object' ||
            !('sourceLanguage' in result) || typeof result.sourceLanguage !== 'string' || !result.sourceLanguage ||
            !('germanText' in result) ||
            (result.sourceLanguage === 'de' ? result.germanText !== null :
                typeof result.germanText !== 'string' || !result.germanText.trim())) {
            throw new Error('Invalid translation response');
        }
        const germanText = result.germanText;
        if (germanText !== null && typeof germanText !== 'string') throw new Error('Invalid translation text');
        return { sourceLanguage: result.sourceLanguage, germanText: typeof germanText === 'string' ? germanText : null };
    } catch (error) {
        console.error('Translation failed', error instanceof Error ? error.name : 'Unknown error');
        throw new Error(i18n.t('translation.failed'));
    } finally {
        window.clearTimeout(timeout);
    }
}
