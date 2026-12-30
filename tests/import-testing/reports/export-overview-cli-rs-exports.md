# Fidus Writer export test report (`cli-rs-exports`)

Generated: 2026-12-30T09:04:15.499Z

Every successfully imported `.fidus` file was exported to **ODT** and **DOCX** using the standalone Rust `fidusconvert` binary (embedded `@fiduswriter/document` exporters, tracked changes resolved by default). Each exported file was then read by **Pandoc** (`pandoc -f odt -t plain` / `pandoc -f docx -t plain`) to verify that an external tool can parse it.

## Summary

| Corpus | Files | Both formats OK | ODT export+read OK | DOCX export+read OK | Failures | Warning files | Warnings |
|---|---:|---:|---:|---:|---:|---:|---:|
| doc-pandoc | 331 | 331 | 331 | 331 | 0 | 0 | 0 |
| iypt | 64 | 64 | 64 | 64 | 0 | 2 | 2 |
| odt-derived | 495 | 495 | 495 | 495 | 0 | 0 | 0 |
| pkp-jats | 498 | 498 | 498 | 498 | 0 | 0 | 0 |
| **All** | **1388** | **1388** | **1388** | **1388** | **0** | **2** | **2** |

- Success rate (both formats exported and Pandoc-readable): **100.0%**
- Mean export time per format: **2141.5 ms**; mean Pandoc read time: **141.3 ms**
- Input result files: `/home/johannes/src/fiduswriter/fiduswriter-cli-rs/import-testing/reports/results-cli-rs.json`, `/home/johannes/src/fiduswriter/fiduswriter-cli-rs/import-testing/reports/results-cli-rs-pandoc-doc.json`

## Export / external-read failures

None. All exported ODT and DOCX files were produced without errors and read successfully by Pandoc.

## Warnings

| Warning | Count |
|---|---:|
| docx: Type not supported: merror | 2 |

## Exported feature counts

Totals across all exported files (read from the Pandoc plain-text pass for text length; sizes from the written files):

| Metric | ODT | DOCX |
|---|---:|---:|
| Total exported size (bytes) | 579233061 | 632573871 |
| Total Pandoc-extracted characters | 28929122 | 29371543 |
| Imported .fidus text characters (reference total) | 26481898 | 26481898 |

## Notes

- The `out/export/<label>/` tree contains the generated `.odt` and `.docx` files for inspection.
- Pandoc is used as the independent reader for both ODT and DOCX. It validates ZIP/XML structure and parses the document; failure details include Pandoc stderr.
- Export uses default `fidusconvert` behavior: templates generated from document content, tracked changes resolved, and the document's citation style (or `apa` fallback) loaded through `citeproc-plus`.
- Some imported documents contain citation nodes with partial bibliography metadata (RefWorks/Bookends) or fields whose rendered text is retained outside bibliography entries; export tests check that export succeeds/readability, not citation-style rendering fidelity.
