import { translateToGerman } from '../utils/translation';
import { IPublicClientApplication, AccountInfo } from '@azure/msal-browser';

describe('translateToGerman', () => {
    const account = {} as AccountInfo;
    const acquireTokenSilent = jest.fn();
    const instance = { acquireTokenSilent } as unknown as IPublicClientApplication;

    beforeEach(() => {
        acquireTokenSilent.mockResolvedValue({ accessToken: 'api-token' });
        global.fetch = jest.fn();
        jest.spyOn(console, 'error').mockImplementation(() => {});
    });
    afterEach(() => jest.restoreAllMocks());

    test('uses a separate API scope and sends only original text', async () => {
        (fetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => ({ sourceLanguage: 'fr', germanText: 'Hallo' }) });
        expect(await translateToGerman(instance, account, 'Bonjour')).toEqual({ sourceLanguage: 'fr', germanText: 'Hallo' });
        expect(acquireTokenSilent).toHaveBeenCalledWith(expect.objectContaining({
            scopes: ['api://d260df73-58a1-48d2-8dc5-5890dd909b52/Translation.Use'],
        }));
        expect(fetch).toHaveBeenCalledWith('/api/translate', expect.objectContaining({
            body: JSON.stringify({ text: 'Bonjour' }),
            headers: expect.objectContaining({ Authorization: 'Bearer api-token' }),
        }));
    });

    test('accepts German detection without a translation', async () => {
        (fetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => ({ sourceLanguage: 'de', germanText: null as string | null }) });
        expect(await translateToGerman(instance, account, 'Hallo')).toEqual({ sourceLanguage: 'de', germanText: null });
    });

    test.each([
        { ok: false, status: 503 },
        { ok: true, json: async () => ({ sourceLanguage: 'fr', germanText: null as string | null }) },
        { ok: true, json: async () => ({ sourceLanguage: 'de', germanText: 'duplicate' }) },
    ])('surfaces errors rather than posting untranslated text', async response => {
        (fetch as jest.Mock).mockResolvedValue(response);
        await expect(translateToGerman(instance, account, 'Bonjour')).rejects.toThrow('Übersetzung fehlgeschlagen');
    });
});
