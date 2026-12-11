# Zebra TechDocs Evidence Capture and Assistant

From the repository root, build the unpacked Chrome extension with the shared classroom modules:

```sh
node extension/techdocs-maintenance/build-assistant.mjs /tmp/zebra-techdocs-extension
```

The Classroom end-to-end QA workflow also builds and uploads an installable `zebra-techdocs-extension` artifact after the extension regression suite passes. Download that artifact from the successful [Classroom QA run](https://github.com/Tmkbs/zebra-evidence-framework/actions/workflows/classroom-qa.yml), extract it, then load the extracted directory with **Load unpacked**.

1. At `chrome://extensions`, enable Developer mode and load the output directory with **Load unpacked**.
2. Open a supported, authorized public Zebra TechDocs article or public Zebra Developer forum topic. The popup reports the exact destination before collection. Check the public-content box and click **Capture this page**.
3. Inspect the text, then click **Save JSON locally**. The extension does not retain a capture after the popup closes. Chrome downloads, not the popup status, confirm that a file was written.
4. Import the downloaded JSON through the separately reviewed local framework intake. The capture and save flow runs locally.

## Ask about an article

On a supported versioned TechDocs article, confirm the public-page checkbox and click **Use this article**. The assistant extracts the product and documentation edition from the validated official article URL, and uses the captured title in the widget. **Check sources (offline)** uses the existing curated evidence cards. Coverage depends on the selected article and edition.

For a device in use, enter the version or build the device reports. For a planned setup, enter the target devices and software. Select the applicability checkbox once you have confirmed that the open documentation edition applies. The planner can request missing details before any online request. To use a different documentation edition, open that article and launch the extension there.

## Try the team's DataWedge case

Open the [team reader](https://zebra-techdocs-practicum.vercel.app/document-reader/dw62-intent-receiver/index.html#receiving-app-intent-filter) and click the extension. The case panel shows the archived report, the official Intent Output section, the proposed clarification and the reported release. **Continue in local Ask & Guide** opens the shared case workspace directly. Start the local review app first; the page is anchored at the case register so the team can load the published r62 register and open the canonical Team Reader case. It leaves official-source applicability unconfirmed. The pilot matches this reviewed case only.

## Generate a narrated technical explanation

Install Node 20+, Python with Pillow, FFmpeg/ffprobe and eSpeak NG (or eSpeak). From the repository root run `npm run enterprise` in a shell with `ZEBRA_MODEL_MODE=off`, then open the [Soft Scan Trigger article](https://techdocs.zebra.com/datawedge/6-8/guide/api/softscantrigger/). Click the extension and choose **Open the local video generator**. In Ask & Guide, confirm public material, select **Offline guidance · no model**, then select **Generate narrated MP4**. Play or save the clip and its captions. The renderer uses checked storyboards and source cards for supported questions. The DataWedge Intent Output case above is for the case handoff.

## Connect a local review server

The extension sends guided requests only to `http://127.0.0.1:3000`. The server must be configured with the exact extension ID shown at `chrome://extensions` and a local review access code. The server accepts a browser preflight only from that paired extension and only for the `POST` method and the `Content-Type` and `X-Review-Access` headers; it does not enable wildcard CORS.

### Northwestern development

For campus development, set the extension ID and a local review access code, then start the campus runner:

```sh
export ZEBRA_REVIEW_EXTENSION_ID='replace-with-extension-id'
export AI_REVIEW_ACCESS_TOKEN="$(openssl rand -hex 24)"
npm run campus
```

Replace the extension ID placeholder with the exact value from `chrome://extensions`. Enter the generated `AI_REVIEW_ACCESS_TOKEN` into the popup and confirm the widget's approved-material checkbox. The campus model requires the existing Northwestern network access.

### Zebra-approved enterprise gateway

For a customer-side pilot, use only a gateway and model approved by Zebra. Inject any provider credential through the customer's secret manager; do not place it in source files, extension storage or a committed shell script.

```sh
export ZEBRA_MODEL_MODE=enterprise
export ZEBRA_MODEL_APPROVED_ORIGIN='https://approved-gateway.example'
export ZEBRA_MODEL_BASE_URL='https://approved-gateway.example/v1'
export ZEBRA_MODEL_NAME='approved-model'
# Inject ZEBRA_MODEL_API_KEY through approved secret management if required.
export ZEBRA_REVIEW_EXTENSION_ID='replace-with-extension-id'
export AI_REVIEW_ACCESS_TOKEN="$(openssl rand -hex 24)"
npm run enterprise
```

Replace the example origin, model and extension ID with values approved for the customer's environment. Enter the generated `AI_REVIEW_ACCESS_TOKEN` into the extension popup. A successful local connection is not evidence of gateway authorization, answer accuracy, device validation or customer acceptance.

**Ask assistant** sends the question, user-entered context and version details, and official source URL to the local review endpoint. Captured page blocks and the title are used locally; the server retrieves public source material through the existing evidence engine.

## Scope, provenance and failure behavior

- Active tab access and top-frame scripting use the existing capture path. The extension-page network policy permits only HTTP loopback port 3000, and the server requires an explicitly paired extension ID and the existing review access code for guidance. The extension has no background worker or persistent storage.
- Top frame only, isolated execution, same tab and document path verified before collection. Exact Zebra HTTPS hosts, strict public article-style paths, no queries, credentials or alternate authorities; hashes are not retained. Generic pages may contain account-dependent text despite a public-looking URL. Do not use this extension on private pages.
- TechDocs captures bounded, visible article text; forum capture requires a uniquely identifiable original post body and excludes replies and attachments. Visible restricted pages, password fields and obvious secret-like or opaque forum values fail closed. Heuristics are not exhaustive. Inspect text before exporting or using it. Do not distribute credentials, device/user identifiers or private material.
- Emits zebra-doc-capture/v1 with source_url, captured_at (UTC), title, source_kind, blocks and truncated. Blocks carry plain text, optional safe section anchor, and heading level where applicable. No page HTML, scripts, images, credential or navigable site mirror are saved. Limits: 120 blocks, 3,500 UTF-8 bytes per block, 49,152 UTF-8 bytes aggregate block text, 512 UTF-8 bytes title. The truncation flag describes known capture limits, not guaranteed site completeness.
- The existing November 12 extension spike was selection-based and used persistent storage. This separate candidate keeps structured document capture and local handoff while reducing permissions. It draws the exact-target and explicit user-action principles from the pinned read-only AgentContinue integration notes, without reusing native, administrative, remote or account operations.

## Verification

From the repository root, run `npm --prefix extension/techdocs-maintenance test` for capture, documentation scope, version clarification, offline evidence, guided payload and local pairing regression checks. The server pairing test runs against a loopback HTTP server with upstream calls disabled. For live acceptance, open the [Soft Scan Trigger article](https://techdocs.zebra.com/datawedge/6-8/guide/api/softscantrigger/) in Chrome and confirm that the offline card renders, a device question without a reported build asks for one, and a paired online request on the campus network returns quoted evidence and a completed candidate answer.
