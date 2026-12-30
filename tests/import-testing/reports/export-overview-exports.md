# Fidus Writer export test report (`exports`)

Generated: 2026-12-30T04:13:12.879Z

Every successfully imported `.fidus` file was exported to **ODT** and **DOCX** using the `@fiduswriter/cli` `CLIDocxExporter` / `CLIodtExporter` stack (same as `fidusconvert` defaults, tracked changes resolved). Each exported file was then read by **Pandoc** (`pandoc -f odt -t plain` / `pandoc -f docx -t plain`) to verify that an external tool can parse it.

## Summary

| Corpus | Files | Both formats OK | ODT export+read OK | DOCX export+read OK | Failures | Warning files | Warnings |
|---|---:|---:|---:|---:|---:|---:|---:|
| doc-pandoc | 331 | 331 | 331 | 331 | 0 | 0 | 0 |
| iypt | 64 | 64 | 64 | 64 | 0 | 2 | 2 |
| odt-derived | 495 | 495 | 495 | 495 | 0 | 0 | 0 |
| pkp-jats | 498 | 498 | 498 | 498 | 0 | 0 | 0 |
| **All** | **1388** | **1388** | **1388** | **1388** | **0** | **2** | **2** |

- Success rate (both formats exported and Pandoc-readable): **100.0%**
- Mean export time per format: **281.8 ms**; mean Pandoc read time: **176.9 ms**
- Input result files: `/home/johannes/src/fiduswriter/import-testing/reports/results-citations-1.json`, `/home/johannes/src/fiduswriter/import-testing/reports/results-pandoc-doc.json`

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
| Total exported size (bytes) | 579393883 | 632834104 |
| Total Pandoc-extracted characters | 28929122 | 29371543 |
| Imported .fidus text characters (reference total) | 26311413 | 26311413 |

## Notes

- The `out/export/<label>/` tree contains the generated `.odt` and `.docx` files for inspection.
- Pandoc is used as the independent reader for both ODT and DOCX. It validates ZIP/XML structure and parses the document; failure details include Pandoc stderr.
- Export uses default `fidusconvert` behavior: templates generated from document content, tracked changes resolved, and the document's citation style (or `apa` fallback) loaded through `citeproc-plus`.
- Some imported documents contain citation nodes with partial bibliography metadata (RefWorks/Bookends) or fields whose rendered text is retained outside bibliography entries; export tests check that export succeeds/readability, not citation-style rendering fidelity.
