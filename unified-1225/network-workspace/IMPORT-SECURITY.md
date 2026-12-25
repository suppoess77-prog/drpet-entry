# Local contact import reader

`import.mjs` is a constrained CSV/XLSX reader implemented in this repository. No third-party spreadsheet runtime, CDN, macro engine, formula evaluation, external workbook fetch, or runtime code generation is used. Existing pinned `qrcode-generator@1.4.4` is reused separately by shared QR tools.

Format references consulted: Microsoft SpreadsheetML document structure (https://learn.microsoft.com/en-us/office/open-xml/spreadsheet/structure-of-a-spreadsheetml-document), PKWARE ZIP APPNOTE 6.3.10 (https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT), and MDN DecompressionStream format support (https://developer.mozilla.org/en-US/docs/Web/API/DecompressionStream/DecompressionStream).

- CSV accepts UTF-8/BOM and falls back to the browser EUC-KR decoder; quoted commas/newlines/doubled quotes are parsed locally. TSV detection supports Excel pasted/exported tabular text inside .csv.
- XLSX accepts ZIP store/deflate entries, validates central/local headers, CRC-32 and expanded byte lengths, and rejects encryption, split ZIP, ZIP64, path traversal, duplicate entries, VBA payloads, excessive entries/expanded bytes and XML DOCTYPE/ENTITY declarations.
- Limits: 10 MiB input, 256 ZIP entries, 30 MiB total expanded size, 12 MiB per XML entry, 20 sheets, 3,000 data rows per sheet, 64 columns. Decompression is streamed and aborted above the advertised/allowed bound.
- Shared strings, inline strings and cached cell values are read. Formulas are never evaluated. External relationships are not followed. Formatting, date serial interpretation and workbook recalculation are outside this contact-text reader. Users review phone numbers (including leading zeros) and column mappings before commit.
- Mapping and duplicate preview are separate from server writes. Server dedupe, current enterprise ownership, assigned staff and member matching remain authoritative. Import never sends invitations or messages and does not create platform members.
- Browsers lacking raw-deflate DecompressionStream receive an explicit CSV/latest-browser fallback. XLSX never silently turns into a CSV parser.
