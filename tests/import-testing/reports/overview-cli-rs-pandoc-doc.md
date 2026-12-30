# Fidus Writer import test report (`cli-rs-pandoc-doc`)

Generated: 2026-12-30T09:03:45.836Z

Engine: standalone Rust `fidusconvert` binary (embeds `@fiduswriter/document` 0.3.47, `fiduswriter-cli-rs` 0.1.31)

## Summary

| Corpus | Files | Imported OK | Failed | Success | Mean text recall (body + bibliography) | Median recall | Files with warnings |
|---|---:|---:|---:|---:|---:|---:|---:|
| doc-pandoc | 331 | 331 | 0 | 100.0% | 0.9999 | 1.0000 | 0 |
| **All** | **331** | **331** | **0** | **100.0%** | **0.9999** | **1.0000** | **0** |

Recall compares lowercase alphanumeric tokens extracted independently from the source file (body + foot/endnotes) with tokens in the imported Fidus document plus its bibliography database (reference-list paragraphs that the importer moves into `bibliography.json` therefore count as retained). It is a loss indicator, not a strict accuracy score: formula subscripts or field-code text can lower it slightly even when the visible text survived.

### Corpus composition

- **pkp-jats** — 498 original author `.docx` manuscripts from the PKP XML Markup Evaluation Corpus (paired with JATS XML output). One upstream DOCX is a corrupt/truncated archive. Legacy `.doc` files are tested via the derived `doc-pandoc` corpus.
- **iypt** — 64 original `.docx` and 1 original `.odt` files from the IYPT Proceedings Book submission archive (submissions, revisions, reviewer answers). One upstream DOCX is a corrupt/truncated archive.
- **odt-derived** — 495 `.odt` files produced by converting the PKP `.docx` files with LibreOffice headless (3 of 498 conversions failed in LibreOffice). These are *derived* ODT files, not original author ODT submissions; they exercise the ODT importer on the same real-world article content.
- **doc-pandoc** — 331 legacy binary `.doc` files from the PKP corpus converted through LibreOffice RTF and Pandoc `rtf`→`json` extraction, then imported via Fidus's `PandocImporter` (same path as `@fiduswriter/pandoc`). Derived test artifacts, not original author files. See `corpus/doc-pandoc/README.md` and `corpus/doc-pandoc/conversion-summary.json`.


### Pandoc JSON import stage vs. original `.doc` end-to-end recall

`Pandoc import stage recall` compares Pandoc JSON AST text against the imported Fidus document (measures Fidus `PandocImporter` loss). `Conversion recall` compares LibreOffice visible UTF-8 text from the original `.doc` against Pandoc JSON text (LibreOffice RTF + Pandoc RTF reader stage, excluding hidden field-code instructions). `End-to-end .doc recall` compares that visible `.doc` text against imported Fidus content + bibliography.

| Corpus | Files | Imported OK | Mean Pandoc import stage recall | Mean conversion recall (`.doc` → Pandoc JSON) | Mean end-to-end `.doc` recall | Median end-to-end recall | End-to-end < 0.90 |
|---|---:|---:|---:|---:|---:|---:|---:|
| doc-pandoc | 331 | 331 | 0.9999 | 0.9979 | 0.9975 | 1.0000 | 0 |

See `corpus/README.md` for source URLs, licenses and download notes.

## Feature preservation matrix

For each feature the table shows: files whose source contains it / files where the imported Fidus document still contains at least one instance (any) / files where the imported count is at least the source count (full) / files where the imported count is 0 (lost). Some counts are not 1:1 (e.g. split tables, merged headings), so treat “partial” as a signal to inspect examples.

| Feature | Files with feature | Preserved (any) | Preserved (>= source) | Lost (0) | Partial | Examples lost/partial |
|---|---:|---:|---:|---:|---:|---|
| Headings | 3 | 3 | 3 | 0 | 0 |  |
| Tables | 121 | 121 | 121 | 0 | 0 |  |
| Images | 104 | 104 | 104 | 0 | 0 |  |
| Footnotes/endnotes | 37 | 37 | 37 | 0 | 0 |  |
| Equations / math objects | 0 | 0 | 0 | 0 | 0 |  |
| Comments / annotations | 0 | 0 | 0 | 0 | 0 |  |
| Tracked insertions/deletions | 0 | 0 | 0 | 0 | 0 |  |
| Citation fields | 0 | 0 | 0 | 0 | 0 |  |
| List items | 170 | 170 | 170 | 0 | 0 |  |
| Hyperlinks | 206 | 206 | 183 | 0 | 23 | 17718-58673-1-CE.pandoc.json (43/46)<br>1883-2969-2-RV.pandoc.json (7/13)<br>18867-65990-1-ED.pandoc.json (36/48) |
| Text boxes / frames | 0 | 0 | 0 | 0 | 0 |  |
| Header/footer parts | 0 | 0 | 0 | 0 | 0 |  |
| Charts | 0 | 0 | 0 | 0 | 0 |  |
| SmartArt | 0 | 0 | 0 | 0 | 0 |  |
| Embedded OLE objects | 0 | 0 | 0 | 0 | 0 |  |

## Import failures

None. Every file in the corpus imported without throwing an error.

## Importer warnings

No console warnings were emitted.

## Text preservation

| Recall bucket | Files |
|---|---:|
| 1.000 (exact token match) | 298 |
| 0.995–0.999 (minor) | 33 |
| 0.98–0.995 | 0 |
| 0.90–0.98 | 0 |
| < 0.90 | 0 |
| 0 (no body text imported) | 0 |

### Worst text-recall files

| File | Format | Recall | Missing token samples | Flags |
|---|---|---:|---|---|
| 19960-74401-1-LE.pandoc.json | pandoc-json | 0.9953 | france×1, 2×1, health×1, mali×1, 3×1, faso×1 |  |
| 20849-84432-1-LE.pandoc.json | pandoc-json | 0.9958 | 3×3, 12×2, 0×2, 4×1, 5×1, 6×1 |  |
| 2033-4323-2-ED.pandoc.json | pandoc-json | 0.9970 | of×1, health×1, a×1, social×1, 1995×1, generation×1 |  |
| 22628-104372-1-ED.pandoc.json | pandoc-json | 0.9971 | this×1, methods×1 |  |
| 5395-11934-1-CE.pandoc.json | pandoc-json | 0.9974 | of×1, in×1, with×1, a×1, not×1, toys×1 | hyperlinks_partial |
| 18972-63923-2-RV.pandoc.json | pandoc-json | 0.9980 | the×2, species×1, introduction×1, discussion×1, acknowledgements×1 |  |
| 18533-59050-2-RV.pandoc.json | pandoc-json | 0.9983 | imageimage×5, imageimageimage×2, imageand×1, imageimageimageimageimage×1 |  |
| 20911-85169-2-RV.pandoc.json | pandoc-json | 0.9983 | diagnosed×1, schizophrenic×1 |  |
| 21248-88223-1-LE.pandoc.json | pandoc-json | 0.9983 | 4677019×1, aitri×1 |  |
| 5334-10874-2-RV.pandoc.json | pandoc-json | 0.9985 | imagej0×1 |  |
| 6021-16215-2-RV.pandoc.json | pandoc-json | 0.9985 | variablesimagechosen×1, imageand×1 |  |
| 20717-83260-1-LE.pandoc.json | pandoc-json | 0.9987 | alaska×1, consortium×1, 4000×1, ba×1, mph×1, markey×1 | hyperlinks_partial |
| 7919-24612-1-LE.pandoc.json | pandoc-json | 0.9987 | mpp×1, research×1 |  |
| 7135-19365-1-CE.pandoc.json | pandoc-json | 0.9987 | to×1, preparedness×1, formal×1, bi×1 |  |
| 5544-12628-2-ED.pandoc.json | pandoc-json | 0.9988 | imageimage×3 |  |
| 7801-25271-1-LE.pandoc.json | pandoc-json | 0.9989 | university×2, penrhyn×2 | hyperlinks_partial |
| 18577-59651-1-LE.pandoc.json | pandoc-json | 0.9990 | imageimage×1 |  |
| 7169-21193-1-CE.pandoc.json | pandoc-json | 0.9991 | am×1, infectious×1, microbiologist×1, director×1 |  |
| 23206-110541-1-ED.pandoc.json | pandoc-json | 0.9991 | imageimage×2, discussionvolume×1 |  |
| 23226-121750-1-ED.pandoc.json | pandoc-json | 0.9992 | materialssubjectsthai×1, materialsthe×1, resultsspeech×1 |  |
| 27535-153755-1-CE.pandoc.json | pandoc-json | 0.9992 | assistant×1, cde×1 |  |
| 20150-76776-1-CE.pandoc.json | pandoc-json | 0.9993 | imagereview×1 |  |
| 2107-4855-1-CE.pandoc.json | pandoc-json | 0.9994 | hooft×1, deakin×1, australia×1, stanvh×1 |  |
| 22626-104370-1-ED.pandoc.json | pandoc-json | 0.9995 | the×1, period×1 |  |
| 23840-132308-1-ED.pandoc.json | pandoc-json | 0.9996 | imagefigure×1 |  |
| 7611-23220-2-LE.pandoc.json | pandoc-json | 0.9996 | imagefigure×1, htmlimage×1 |  |
| 26971-145613-1-CE.pandoc.json | pandoc-json | 0.9996 | nikolajva×1, faculty×1 |  |
| 25768-132780-3-RV.pandoc.json | pandoc-json | 0.9996 | imagefig×1 | hyperlinks_partial |
| 18637-60552-1-CE.pandoc.json | pandoc-json | 0.9997 | imagefigure×1 |  |
| 5060-11770-1-ED.pandoc.json | pandoc-json | 0.9997 | imageimage×1 |  |
| 5693-13609-1-CE.pandoc.json | pandoc-json | 0.9997 | imagefigure×1 |  |
| 17631-65185-1-ED.pandoc.json | pandoc-json | 0.9997 | imageimage×2 |  |
| 21369-97327-1-ED.pandoc.json | pandoc-json | 0.9998 | imagethe×1 |  |
| 10207-34165-1-CE.pandoc.json | pandoc-json | 1.0000 |  |  |
| 10663-35015-3-RV.pandoc.json | pandoc-json | 1.0000 |  |  |
| 10674-35087-6-RV.pandoc.json | pandoc-json | 1.0000 |  |  |
| 10888-35745-2-RV.pandoc.json | pandoc-json | 1.0000 |  |  |
| 10961-36032-1-CE.pandoc.json | pandoc-json | 1.0000 |  |  |
| 11075-36386-2-RV.pandoc.json | pandoc-json | 1.0000 |  |  |
| 11105-36542-2-RV.pandoc.json | pandoc-json | 1.0000 |  |  |

## Issue / loss flag summary

| Flag | Files | Examples |
|---|---:|---|
| hyperlinks_partial | 23 | 17718-58673-1-CE.pandoc.json<br>1883-2969-2-RV.pandoc.json<br>18867-65990-1-ED.pandoc.json<br>1908-3328-1-CE.pandoc.json |

## Details by loss category

## Notes on interpretation

- “Text recall” measures text tokens retained in the Fidus document plus its bibliography database. Structural/semantic losses (headings, tables, images, equations, citations, comments, tracked changes, text boxes, headers/footers, charts, OLE objects) are reported by the feature matrix and flags.
- The source probe parses OOXML/ODF independently from the importer, so a missing feature means the source really contains that construct; it does not mean the importer is guaranteed to be able to represent it in Fidus Writer.
- Token recall can be slightly below 1.0 because of subscript/superscript concatenation, field-code text or whitespace handling in either the probe or the importer; inspect missing-token samples before treating a small delta as data loss.
