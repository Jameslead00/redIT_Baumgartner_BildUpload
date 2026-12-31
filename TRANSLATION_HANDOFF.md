# Teams post translation: handoff

Last updated: 2026-12-31

## Implementation update

Implemented locally: unchecked opt-in checkbox; automatic source detection with
German-only output; original + translation + disclaimer; shared online/offline
sync; cached translation results; failed-draft retry; authenticated managed
Function; production API deployment configuration and focused tests.

The scope is now agreed: any supported source language, always German output,
no extra translation for German originals, and no translation unless the
author checks the checkbox. Old drafts remain untranslated by default.

Azure deployment and a real tenant/Translator/Teams smoke test are still
pending. Verify the existing scope's administrator consent and add backend
`ENTRA_TENANT_ID` and `ENTRA_CLIENT_ID`. If the Application ID URI is not
`api://<client-id>`, configure `ENTRA_API_URI` and the frontend build variable
`REACT_APP_TRANSLATION_API_URI` consistently. See the configuration section in
[README.md](./README.md). No key values are recorded here.

The sections below describe the earlier planning session for context.

### Local verification

- The existing production build (`CI=true npm run build`) passed.
- Application source type-check passed with a temporary compiler compatibility
  override (`ignoreDeprecations: 5.0`) and tests excluded.
- 83 frontend tests passed across seven related suites using temporary Jest
  compatibility overrides. The default Jest environment fails before running
  tests with the installed dependencies, and the existing i18n suite separately
  fails because its test setup replaces the URL constructor. These unrelated
  repository configurations were not changed.
- Seven backend tests passed, including signed JWT verification and negative
  authentication cases.
- Real Azure/Teams smoke testing has not been performed.

## Goal

Automatically translate text posted to Teams through this app. Each post should
contain the original text, the translation, and a clear AI-translation
disclaimer. Preserve the existing attachments and mentions. This does not
cover messages written directly in Teams.

## Completed

- The user created an Azure Translator resource.
- The user added Translator environment variables to the Azure Static Web App.
  Their exact names, values, region, and environment have not been verified.
- The user located the app's existing Microsoft Entra registration and added the
  delegated API scope `Translation.Use` under **Expose an API**.
- The agreed approach is a managed Azure Function in the existing Static Web
  App, using the existing Entra registration rather than a separate one.

At the end of the December 30 session, no feature code had been changed. Azure
configuration was reported by the user, not verified from this environment.

## Proposed flow

1. The app saves the original post and attachments locally, as it does today.
2. When online, the app calls an authenticated `/api/translate` Function.
3. The Function calls Azure Translator using server-side configuration. Never
   put the Translator key in frontend code, source control, or this document.
4. The app posts the original, translation, and disclaimer together through
   Microsoft Graph. Reuse the same translation for the quality-team mirror.
5. Offline drafts are translated when they are synchronized.

Managed Static Web Apps Functions do not support managed identity, so the
proposed initial configuration uses a server-side Translator key. The Function
must validate an access token intended for the API, including its signature,
issuer, tenant, audience, expiry, and `Translation.Use` scope. Admin consent
may be required. Do not rely on a Graph token or frontend login state alone.

## Before implementation

- Confirm target languages, behavior for other or mixed languages, and whether
  authors can post without translation if the service fails. Recommended
  default: retain the draft and show a retry option.
- Confirm the Translator resource's approved region, processing endpoint,
  pricing tier, and the names of the Static Web App environment variables.
  Do not record or share key values.
- Verify the existing app registration's Application ID URI and scope, and
  arrange any required administrator consent.
- Confirm how staging will access an API. Production uses Azure Static Web
  Apps, but the current PR pipeline deploys the frontend to GitHub Pages.

## Implementation notes

- [`src/ui-components/TeamsList.tsx`](./src/ui-components/TeamsList.tsx)
  contains separate immediate and offline sync paths. Use a shared workflow so
  both translate consistently; retain failed drafts and report failures
  accurately. The current offline path clears its in-memory list and reports
  success even when individual syncs fail.
- [`src/ui-components/PostMessage.tsx`](./src/ui-components/PostMessage.tsx)
  builds the Teams HTML for the primary and mirror posts. Escape original and
  translated text, preserve line breaks, keep mentions outside translation, and
  account for the existing message payload-size limit.
- [`src/db.ts`](./src/db.ts) stores offline posts. Decide how to persist the
  translation and sync progress, and define behavior for existing drafts.
- Translate before uploads and posting. Store successful translation results
  for retries. A timeout after sending a Teams message can leave its outcome
  unknown; don't automatically retry such a post as if it definitely failed.
- Update [`azure-pipelines.yml`](./azure-pipelines.yml) to deploy the managed
  API; its production `api_location` is currently empty. Managed Function app
  settings may be available to staging environments, so review access and
  environment separation.
- Test online and offline posts, file-only posts, mentions, attachments,
  translation failures, retries, uncertain post outcomes, and mirror failures.
  Configure monitoring without logging post text and consider a budget alert.

## References

- [Azure Translator API](https://learn.microsoft.com/en-us/azure/ai-services/translator/text-translation/reference/v3/translate)
- [Translator regions and processing](https://learn.microsoft.com/en-us/azure/ai-services/translator/region-support)
- [Static Web Apps managed Functions](https://learn.microsoft.com/en-us/azure/static-web-apps/apis-functions)
- [Static Web Apps application settings](https://learn.microsoft.com/en-us/azure/static-web-apps/application-settings)
