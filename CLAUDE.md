# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

`consultame-sdk` is a TypeScript library that builds the SOAP/XML envelopes and cryptographic
inputs needed to integrate with **SIFEN** (Sistema Integrado de Facturación Electrónica Nacional
de Paraguay). It does **not** perform HTTP requests to SIFEN — it builds XML (consult envelopes,
the full Documento Electrónico, the nomination, cancel and invalidation events), extracts certs/keys from `.p12`/`.pfx`
files, signs XML (XMLDSig via `xml-crypto`) and generates the QR code embedded in a *signed*
electronic document. The consuming application is responsible for sending to SIFEN.

Public `SifenService` methods: `consultRuc`, `consultDocument`, `consultBatch`,
`obtainDigitalSign`, `generateDocument`, `signedXml` (async), `generateQr` (async),
`nominationInvoice`, `generateBatch`, `cancelInvoice` and `invalidationInvoice`.

The full public API, DTOs, error cases and the exact QR-generation algorithm are documented in
`README.md` (in Spanish) — read it before changing any of them, since their wire formats must
match the SIFEN Manual Técnico exactly. Keep the README in sync when adding or changing a public
method.

## Commands

Package manager is **pnpm** (see `pnpm-lock.yaml` / `pnpm-workspace.yaml`).

- `pnpm build` — `tsup` (dual CJS+ESM bundle) then `pnpm build:types` (`.d.ts` via `tsc`)
- `pnpm build:types` — emit only type declarations (`tsc --emitDeclarationOnly --declarationMap`)
- `pnpm dev` — `tsup --watch`
- `pnpm typecheck` — `tsc --noEmit`
- `pnpm play` — run `src/index.ts` directly with `tsx`, for manual/ad-hoc testing
- `pnpm play:watch` — same, in watch mode

There is no test suite configured (`pnpm test` just exits with an error) and no lint script —
rely on `pnpm typecheck` and manual verification via `pnpm play` against real/sample SIFEN
payloads.

## Architecture

Hexagonal architecture (ports & adapters) around the single business module `sifen`:

```
applications  → SifenService (public facade) + DTOs consumed from outside
      ↓ orchestrates
domain        → useCases (one class per operation) + SifenRepository (the port, an interface)
      ↓ implemented by
infrastructure → SifenPersistence (the adapter), implements SifenRepository
```

Call flow for every operation (e.g. `consultRuc`): `SifenService` → `XxxUseCase.execute(dto)` →
`SifenRepository` port → resolved at construction time to `SifenPersistence` → persistence calls
into shared utility functions/classes to actually build the XML.

- `domain` has no external dependencies — it only knows the `SifenRepository` contract and
  use-case orchestration.
- `infrastructure` holds all concrete details (XML assembly, `node-forge`, `fs`).
- `applications` is the only layer exported publicly (`src/index.ts` exports `SifenService`).
- `shared/` holds cross-cutting utilities/DTOs used by `infrastructure` (not part of the public API).

`SifenService` is instantiated with no arguments and wires up its own use cases and
`SifenPersistence` internally — there is no DI container.

All operations declared on `SifenRepository` are implemented and exposed on `SifenService` — there
are no stubs left. (`invalidationInvoice` used to be one; it is now fully wired, and both its
use case and DTO are exported from their barrels.)

Naming quirk: the cancel operation is `SifenService.cancelInvoice`, but the port/adapter method is
`cancelationInvoice`, the use case is `CancelDocumentUseCase` (file `cancelDocument.useCase.ts`,
**not** exported from `domain/useCases/index.ts` — imported by path in `sifen.service.ts`) and the
DTO is `CancelInvoiceDto` (file `cancelDocument.dto.ts`, exported from the barrel). Don't rename
without a breaking-change decision.

### XML generation pattern

XML is never built with string templates for anything non-trivial. The pattern used throughout
is: build up a plain JS object mirroring the target XML shape (attributes go under a `$` key,
text content under `_`), then serialize it once with `xml2js.Builder().buildObject(...)`. Simple
one-off SOAP envelopes (`consultRuc`/`consultDocument`/`consultBatch`) are still built as raw
template strings in `functions.utils.ts` and then passed through `normalizeXML` to collapse them
to a single line (required before signing). `generateSendBatchXml` (`generateBatch`) is also a raw
template string, but `SifenPersistence.generateBatch` does **not** normalize it and `dto.xml` is
inserted verbatim into `<xDE>` (no validation, compression or encoding).

### Nomination event (`nominationInvoice`)

`generateNominationInvoiceXml` (in `functions.utils.ts`) builds the `rEnviEventoDe` SOAP envelope
with an `rGEveNom` event that attaches receptor data to an already-issued document (by CDC). It
follows the `xml2js.Builder` pattern above and returns already-normalized, **unsigned** XML (so
`SifenPersistence.nominationInvoice` does not call `normalizeXML` again).

- `validateNominationInvoice` runs first and throws descriptive `Error`s (CDC = 44 digits,
  motivo 5–500 chars, razón social 4–255, B2B/B2C/B2F ⇄ contribuyente/país consistency, required
  fields per receptor type). Keep new rules there, next to the SIFEN error codes they cite (4475, 4476).
- Like `Documento`, lookups use `.find(...)!` on `PAISES`, `TIPOS_DOCUMENTOS`, `DEPARTAMENTOS`,
  `DISTRICTOS`, `CIUDADES`, so an unknown code throws.
- `NominationInvoiceDto` extends `GenerateIdDto`; `id` is used both as `dId` and as the `Id` of `rEve`.
  The district field is spelled `idDistricto` (sic) — don't "fix" it without a breaking-change decision.
- In B2F (`idTipoOperacion = 4`) departamento/distrito/ciudad are intentionally omitted, mirroring `gDatRec` in `Documento`.

### Cancel event (`cancelInvoice`)

`generateCancelInvoiceXml` (in `functions.utils.ts`) builds the `rEnviEventoDe` envelope with an
`rGeVeCan` event (`Id` = CDC, `mOtEve` = motivo) via the `xml2js.Builder` pattern. The inner
`dEvReg` event is normalized, but the outer SOAP template keeps its line breaks. Output is
**unsigned**; `dFecFirma` is the current time and `dVerFor` is `150`.

Known gaps (not yet decided — don't silently "fix"): there is no `validateXxx` step like
`validateNominationInvoice` (CDC length / motivo length are not checked), and `rEve`'s `Id`
attribute is hardcoded to `1` instead of `dto.id` (`id` is only used as `dId`).

### Invalidation event (`invalidationInvoice`)

`generateInvalidationInvoiceXml` (in `functions.utils.ts`) is a near-copy of
`generateCancelInvoiceXml`: same `rEnviEventoDe` envelope, same `gGroupGesEve > rGesEve > rEve`
skeleton, but the event is `rGeVeInu` — it invalidates a **range** of document numbers (not one CDC)
that were never issued. Fields: `dNumTim` (timbrado, left-padded to 8), `dEst` (3), `dPunExp` (3),
`dNumIn` / `dNumFin` (`desde` / `hasta`, 7), `iTiDE` (`tipoDocumento`) and `mOtEve` (`motivo`, trimmed).
Padding uses `leftZero`. Output is **unsigned**, the inner `dEvReg` is normalized while the outer SOAP
template keeps its line breaks; `dFecFirma` is the current time and `dVerFor` is `150`.

Flow: `SifenService.invalidationInvoice` → `InvalidationInvoiceUseCase` (exported from the barrel) →
`SifenRepository.invalidationInvoice` → `SifenPersistence.invalidationInvoice` (try/catch that logs and
rethrows). Unlike the cancel event, the port/adapter name matches the service method.

Known gaps (same as cancel — not yet decided, don't silently "fix"): no `validateXxx` step (range
`desde <= hasta`, motivo length 5–500, valid `tipoDocumento` are not checked) and `rEve`'s `Id` attribute
is hardcoded to `1` instead of `dto.id` (`id` is only used as `dId`). `timbrado` is a `string` while the
other numeric fields are `number`.

### `Documento` (full electronic document generation)

`src/shared/clases/documento.ts` (`Documento` class) builds the complete Documento Electrónico
(`rDE`) XML — Factura, Autofactura, Nota de Crédito/Débito, or Remisión — per the SIFEN Manual
Técnico. It's invoked via `SifenService.generateDocument()` →
`GenerateDocumentUseCase` → `SifenPersistence.generateDocument()`.

- State is accumulated on the instance in `this.jsonFactura` (typed `any`) as the object is
  built up section by section (`generateRTE`, `generateDatosOperacion`, `generateTimbrado`,
  `generateDatosGenerales`, `generateDatosEspecificosPorTipoDE`, `generateDatosDetalleDocumento`,
  `generateTotaleDocumentoElectronico`, etc.), mirroring the SIFEN field-group naming (`gDatGralOpe`,
  `gDtipDE`, `gCamItem`, ...). Methods are arrow-function instance properties (not prototype
  methods) so `this` stays bound without manual `.bind()`.
- `idTipoDocumento` (1=Factura, 4=Autofactura, 5/6=Nota Crédito/Débito, 7=Remisión) gates which
  branches run throughout the class — most section-generator methods take it and switch behavior
  on it. When adding a new document type or field, follow this existing branching style rather
  than introducing a different structure.
- The CDC (`documentoElectronicoId`) is always generated by `generateDocumentoElectronicoId`.
- `generateDocumentoElectronico` returns `{ xml, cdc }` (`GenerateDocumentoElectronicoResultDto`, in
  `documento.dto.ts`), and that shape is propagated unchanged through `SifenPersistence.generateDocument`,
  `SifenRepository`, `GenerateDocumentUseCase` and `SifenService.generateDocument` (a breaking change
  from the old plain-`string` return).
- Line-item math (unit prices, discounts, IVA breakdown per item) is delegated to the sibling
  `DetalleDocumento` class (`src/shared/clases/detalleDocumento.ts`); document-level totals are
  aggregated afterwards in `Documento.generateTotaleDocumentoElectronico`.
- Lookup tables (departamentos, ciudades, monedas, tipos de documento, etc.) live in
  `src/shared/utils/dictionary.utils.ts` and are matched with `.find(item => item.codigo === x)!`
  — a missing code throws (non-null assertion), so any new codigo passed in must exist in the
  corresponding dictionary array.
- Multi-currency (PYG / USD): `generateTotaleDocumentoElectronico` receives `idMoneda`,
  `condicionTipoCambio` and `cambio` from `datosOperacion` (positional args after `descuentoGlobal`/`comsion`).
  PYG keeps the original behaviour (0 decimals, `redondeoSedeco`, unrounded `dIVA5`/`dIVA10`); any other
  currency rounds subtotals, `dIVA5`/`dIVA10`, bases and `dTotIVA` to 2 decimals, has `dRedon = 0`, and emits
  `dTotalGs` (global: `dTotGralOpe * cambio`; per item, `condicionTipoCambio = 2`: sum of each item's
  `gValorRestaItem.dTotOpeGs`, computed in `DetalleDocumento`). It throws if `condicionTipoCambio` is not 1/2
  or the needed `cambio` is missing. Items inherit `idMoneda`/`moneda`/`condicionTipoCambio`/`cambio` from
  `datosOperacion` in `generateDatosDetalleDocumento` when they don't set them. `gPaConEIni` uses the payment's
  real currency (`cMoneTiPag`) and emits `dTiCamTiPag` when it isn't PYG.
- DTOs for this feature are in `src/shared/clases/documento.dto.ts`, separate from the
  `sifen/applications/dtos` barrel used by the older consult/QR operations.

### Utility functions

`src/shared/functions/functions.utils.ts` — not part of the public API, but central to every
persistence method: SOAP envelope builders (`generateConsultRucXml`, etc.), `normalizeXML`,
`generateNominationInvoiceXml`, `generateCancelInvoiceXml` and `generateInvalidationInvoiceXml` (see above), `generateSendBatchXml`, `signXml` (XMLDSig with `xml-crypto`: enveloped-signature +
exc-c14n, SHA-256 digest, RSA-SHA256, `Signature` inserted right after the node matched by `tag`),
`readDigitalSign` (node-forge `.p12`/`.pfx` parsing; when the bag holds several certs it picks the one
whose RSA modulus matches the private key), `generateQr` (parses signed XML with
`xml2js`, must find `rDE > Signature` or it throws, builds the QR link, hashes with
`node:crypto` SHA-256, re-embeds into `gCamFuFD > dCarQR`), and digit-verification helpers
(`calculateDigitVerification` / `calcularDigitoVerificador` — two near-duplicate implementations
of the módulo-11 algorithm; check both before "fixing" one).

## Notes

- Node 22+ (`engines.node` in `package.json`) is required.
- Build output is dual CJS+ESM (`tsup.config.ts`, target `node22`); `dist/` is what gets
  published (`files: ["dist"]`), never edit it by hand.
- `esbuild` local builds are disallowed via pnpm (`pnpm-workspace.yaml: allowBuilds.esbuild: false`).
