# redIT_Baumgartner_BildUpload

Eine moderne, responsive Web-App zur einfachen Erstellung von Posts in Microsoft Teams mit Bild-Uploads. Die App bietet eine elegante Benutzeroberfläche und unterstützt Offline-Funktionalität für nahtlose Nutzung ohne Internetverbindung.

## Features
* Microsoft Teams Integration: Authentifizierung via MSAL, Auswahl von Teams und Kanälen.
* Bild-Upload: Hochladen von Bildern in den OneDrive-Ordner "Bilder" des Teams. Thumbnails werden für schnelle Vorschau generiert.
* Unterordner-Auswahl: Optionales Auswählen eines Unterordners im "Bilder"-Verzeichnis für gezielte Uploads. (Hinweis: Der Ordner "Bilder" und die entsprechenden Unterordner müssen bereits im Kanal existieren).
* Post-Erstellung: Erstellen von Posts mit Text und bis zu 4 Bildern in ausgewählten Kanälen (weitere Bilder werden hochgeladen, aber nicht im Post angezeigt).
* Qualitätsmangel-Mirror: Optionales zusätzliches Posten im General-Kanal des Qualitätsmangel-Teams, ohne die Dateien erneut zu uploaden. Der Spiegel-Post verwendet dieselbe Darstellung wie der normale Post und verweist auf das Original im ursprünglichen Team.
* Optionale KI-Übersetzung: Die standardmässig deaktivierte Checkbox „Text ins Deutsche übersetzen“ ergänzt Originaltext, deutsche Übersetzung und KI-Hinweis im Teams-Beitrag. Azure erkennt die Ausgangssprache automatisch. Bei deutschem Original oder Beiträgen ohne Text wird keine zusätzliche Übersetzung angezeigt. Die Auswahl bleibt bei Offline-Beiträgen erhalten.
* Offline-Modus: Vollständige Vorbereitung von Posts offline, lokale Speicherung mit Dexie, halbautomatische Synchronisation bei Wiederverbindung.
* Caching: Teams und Kanäle werden für Favoriten gecached, um Offline-Zugang zu ermöglichen. Erfolgreich hochgeladene Posts werden automatisch aus dem Cache entfernt.
* Service Worker: Caching für PWA-ähnliche Erfahrung.
* Mobile-Unterstützung: MSAL verwendet Redirect für bessere Kompatibilität auf Mobilgeräten.

## Technologien
* Frontend: React 19.2.1, TypeScript 4.9.4, Material-UI (MUI) — `@mui/material` 5.10.17, `@mui/icons-material` 5.10.16, `@emotion/react` & `@emotion/styled` 11.10.5
* Authentifizierung: Microsoft Authentication Library (MSAL) — `@azure/msal-browser` 4.0.0, `@azure/msal-react` 3.0.0
* API: Microsoft Graph API für Teams, Kanäle, Mitglieder und OneDrive
* Offline-Speicherung: Dexie 4.2.1 (IndexedDB)
* Router: `react-router-dom` 6.7.0
* Build-Tool & Scripts: Create React App (`react-scripts` 5.0.1), npm
* Dev & Test: Jest 29.5.0, `@testing-library/react` 16.3.0, `@testing-library/jest-dom` 6.9.1, `@testing-library/user-event` 14.6.1, MSW 2.12.4, Puppeteer 24.32.1
* PWA & Deploy: Workbox (`workbox-cli` 7.3.0, `workbox-webpack-plugin` 7.3.0), `gh-pages` 6.3.0
* CI/CD: Azure DevOps Pipelines

## Voraussetzungen
* Node.js 18.x oder höher
* npm oder yarn
* Azure AD App-Registrierung (für MSAL)
* Zugriff auf Microsoft Teams und OneDrive im Tenant

## Konfiguration
* **authConfig.ts:** Passe Client-ID, Authority, Redirect-URI und Post-Logout-URI an.
    * Erforderliche Scopes: `User.Read`, `Team.ReadBasic.All`, `Channel.ReadBasic.All`, `ChannelMessage.Send`, `Files.ReadWrite`, `Sites.ReadWrite.All`, `TeamMember.Read.All`.
* **db.ts:** Dexie-Datenbank für Offline-Speicherung (Schema v2 inkl. Mentions & Members).
* **styles.css:** Anpassung des Designs.

## Verwendung

**Login:**

1. Klicke auf "Anmelden" und authentifiziere dich mit Microsoft.

**Team und Kanal auswählen:**

2. Wähle ein Team aus der Liste (Favoriten werden inkl. Mitglieder gecached).
3. Wähle einen Kanal.
4. (Optional) Wähle einen Unterordner (Voraussetzung: Der Ordner "Bilder" und die Unterordner müssen bereits existieren).

**Bilder hochladen und Post erstellen:**

4. Wähle Bilder aus.
5. Füge optional Text hinzu.
6. Optional: Erwähne Personen über das Dropdown-Menü (@Name).
7. Optional: Aktiviere die Checkbox „Auch im Qualitätsmangel-Team posten“, wenn der Beitrag zusätzlich im General-Kanal des Qualitätsmangel-Teams erscheinen soll.
8. Klicke "Datei(en) hochladen" – Bilder werden gecached und automatisch hochgeladen/gepostet. Alle Bilder erscheinen direkt im Teams-Post. Wenn der Mirror aktiviert ist, wird der Beitrag im Qualitätsmangel-Team ohne zweite Datei-Uploads veröffentlicht und verweist auf das Original im ursprünglichen Team.

## Offline-Modus:

* Bei fehlender Internetverbindung oder nicht eingeloggt: Vollständiges Formular verfügbar.
* Eingaben (inkl. Bilder und Mentions) werden lokal gespeichert.
* Bei Wiederverbindung: Button "Upload (n) cached post(s)" erscheint – klicke zum manuellen Synchronisieren.

**Offline-Funktionalität**

* Speicherung: Posts, Bilder und Metadaten werden in IndexedDB (Dexie) gespeichert.
* Sync: Bei Online/Login werden Bilder zu OneDrive hochgeladen und Posts in Teams erstellt (automatisch für Online, manuell für Offline).
* Caching: Favorisierte Teams, Kanäle und Unterordner sind offline verfügbar. Erfolgreich hochgeladene Posts werden aus dem Cache entfernt.
* Hinweise: App zeigt Warnungen für Offline-Status und erfordert Text für Offline-Speicherung.

## Deployment
### Translation API

The managed Azure Function in `api/` is deployed alongside the production Static
Web App. It uses Node.js 22 and Translator's standard text translation API v3.
No separate Function App is required. Do not place Translator keys in frontend
variables or commit local credentials.

Configure these **backend** environment variables in the Static Web App:

| Variable | Value |
| --- | --- |
| `TRANSLATOR_ENDPOINT` | Approved Translator base endpoint; for Swiss processing use the resource-specific `https://<resource>.cognitiveservices.azure.com/translator/text/v3.0` endpoint |
| `TRANSLATOR_REGION` | Resource region, e.g. `switzerlandnorth` |
| `TRANSLATOR_KEY` | Translator key, stored only server-side |
| `ENTRA_TENANT_ID` | Existing app registration's tenant ID |
| `ENTRA_CLIENT_ID` | Existing frontend app registration's client ID |
| `ENTRA_API_URI` | Optional; defaults to `api://<ENTRA_CLIENT_ID>`. Set if the existing Application ID URI differs |

Expose the delegated scope `Translation.Use` on the existing Entra registration
and arrange administrator consent for the frontend to request it. The frontend
requests this scope separately from Graph scopes. If the Application ID URI is
not the default, set the **frontend build variable**
`REACT_APP_TRANSLATION_API_URI` to that URI too.

The Function validates JWT signature, tenant, issuer, audience, expiry, scope,
and caller client ID itself. Its Functions `authLevel: anonymous` does not mean
unauthenticated translation is allowed. MSAL sign-in is independent of Static
Web Apps' `/.auth` sign-in, so an SWA `authenticated` route rule is not a
replacement for this token validation.

Requests send only the original text, limited to 10,000 characters, to Azure.
Unsupported languages, authentication errors and service failures keep drafts
available via the retry button. Translations are cached with the draft. If
Teams delivery is uncertain after a network failure, the app stops automatic
reposting and asks the author to check Teams. The quality-team mirror reuses
the translation and retains its existing best-effort behavior.

Run backend tests with `npm ci --prefix api && npm test --prefix api`.
For local development, use the Azure Static Web Apps CLI with the frontend and
`api/` folder, and put backend settings in an ignored `api/local.settings.json`
file. Managed API routes are not hosted by the GitHub Pages PR deployment;
use an Azure staging environment to test translations end to end.

Before enabling production use, verify consent, approved processing region,
and the endpoint configuration. Enable Application Insights without recording
post text, and set cost alerts. API keys remain in managed Function settings;
managed Functions do not support managed identity.

**Azure Static Web Apps (empfohlen)**

1. Erstelle eine Static Web App in Azure Portal.
2. Verbinde mit Azure DevOps-Repo.
3. Konfiguriere Build: `npm run build`, Output: `build`.
4. Pipeline in ADO: Verwende die bereitgestellte YAML für automatischen Build und Deploy.

**GitHub Pages (alternativ)**

1. Baue die App: `npm run build`.
2. Pushe build zu einem GitHub-Repo (`gh-pages` Branch).
3. Aktiviere GitHub Pages für den Branch.

## Lizenz
Proprietär – für internen Gebrauch des Clients. Keine Weiterverbreitung ohne Genehmigung.