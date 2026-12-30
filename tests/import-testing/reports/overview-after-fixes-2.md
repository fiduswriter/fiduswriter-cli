# Fidus Writer import test report (`after-fixes-2`)

Generated: 2026-12-30T00:41:37.341Z

Engine: `fiduswriter-cli` import stack (`@fiduswriter/document` 0.3.45, `@fiduswriter/cli` 0.1.31)

## Summary

| Corpus | Files | Imported OK | Failed | Success | Mean text recall (body + bibliography) | Median recall | Files with warnings |
|---|---:|---:|---:|---:|---:|---:|---:|
| iypt | 65 | 64 | 1 | 98.5% | 0.9906 | 0.9958 | 0 |
| odt-derived | 495 | 495 | 0 | 100.0% | 0.9972 | 1.0000 | 0 |
| pkp-jats | 498 | 498 | 0 | 100.0% | 0.9976 | 1.0000 | 0 |
| **All** | **1058** | **1057** | **1** | **99.9%** | **0.9970** | **1.0000** | **0** |

Recall compares lowercase alphanumeric tokens extracted independently from the source file (body + foot/endnotes) with tokens in the imported Fidus document plus its bibliography database (reference-list paragraphs that the importer moves into `bibliography.json` therefore count as retained). It is a loss indicator, not a strict accuracy score: formula subscripts or field-code text can lower it slightly even when the visible text survived.

### Corpus composition

- **pkp-jats** — 498 original author `.docx` manuscripts from the PKP XML Markup Evaluation Corpus (paired with JATS XML output). 331 legacy `.doc` files in the same archive are not imported by Fidus Writer and were not tested. One upstream DOCX is a corrupt/truncated archive.
- **iypt** — 64 original `.docx` and 1 original `.odt` files from the IYPT Proceedings Book submission archive (submissions, revisions, reviewer answers). One upstream DOCX is a corrupt/truncated archive.
- **odt-derived** — 495 `.odt` files produced by converting the PKP `.docx` files with LibreOffice headless (3 of 498 conversions failed in LibreOffice). These are *derived* ODT files, not original author ODT submissions; they exercise the ODT importer on the same real-world article content.

See `corpus/README.md` for source URLs, licenses and download notes.

## Feature preservation matrix

For each feature the table shows: files whose source contains it / files where the imported Fidus document still contains at least one instance (any) / files where the imported count is at least the source count (full) / files where the imported count is 0 (lost). Some counts are not 1:1 (e.g. split tables, merged headings), so treat “partial” as a signal to inspect examples.

| Feature | Files with feature | Preserved (any) | Preserved (>= source) | Lost (0) | Partial | Examples lost/partial |
|---|---:|---:|---:|---:|---:|---|
| Headings | 278 | 278 | 271 | 0 | 7 | odt-derived/19909-73614-2-RV.odt (21/22)<br>odt-derived/21627-92393-2-LE.odt (1/2)<br>odt-derived/24338-118343-2-RV.odt (3/7) |
| Tables | 323 | 323 | 323 | 0 | 0 |  |
| Images | 350 | 344 | 298 | 6 | 46 | iypt/2011_1_Adhesive_tape_Belarus_SK_v2.docx (13/15)<br>iypt/2011_1_Adhesive_tape_Belarus_SK_v4.docx (14/15)<br>iypt/2011_11_Fingerprints_Croatia_KK_v3.docx (13/15) |
| Footnotes/endnotes | 99 | 99 | 96 | 0 | 3 | odt-derived/28479-159698-1-LE.odt (1/2)<br>pkp-jats/extracted/xmltests/bodyDocx/28479-159698-1-LE.docx (1/2)<br>pkp-jats/extracted/xmltests/bodyDocx/6373-17346-1-CE.docx (14/15) |
| Equations / math objects | 42 | 42 | 41 | 0 | 1 | iypt/2011_11_Fingerprints_Croatia_KK_v3.docx (17/18) |
| Comments / annotations | 60 | 60 | 56 | 0 | 4 | odt-derived/18968-63868-1-LE.odt (2/3)<br>odt-derived/19837-72822-1-LE.odt (5/6)<br>odt-derived/23833-112741-1-CE.odt (2/3) |
| Tracked insertions/deletions | 91 | 91 | 86 | 0 | 5 | pkp-jats/extracted/xmltests/bodyDocx/16145-53256-1-AT.docx (53/61)<br>pkp-jats/extracted/xmltests/bodyDocx/23114-121817-1-ED.docx (51/81)<br>pkp-jats/extracted/xmltests/bodyDocx/23143-106394-1-AT.docx (3/6) |
| Citation fields | 113 | 88 | 3 | 25 | 85 | pkp-jats/extracted/xmltests/bodyDocx/10494-34636-4-RV.docx<br>pkp-jats/extracted/xmltests/bodyDocx/11905-51532-1-CE.docx (16/30)<br>pkp-jats/extracted/xmltests/bodyDocx/14870-51016-1-ED.docx |
| List items | 444 | 436 | 425 | 8 | 11 | odt-derived/24442-123268-1-LE.odt (23/25)<br>odt-derived/24839-122802-2-RV.odt<br>pkp-jats/extracted/xmltests/bodyDocx/14870-51016-1-ED.docx |
| Hyperlinks | 701 | 677 | 635 | 24 | 42 | iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx<br>iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx (3/4)<br>iypt/2010_17_Kelvin's_dropper_Georgia_AB_v1.docx |
| Text boxes / frames | 96 | n/a | n/a | n/a | n/a | No direct Fidus counter; see examples and text recall/warnings |
| Header/footer parts | 533 | n/a | n/a | n/a | n/a | No direct Fidus counter; see examples and text recall/warnings |
| Charts | 21 | n/a | n/a | n/a | n/a | No direct Fidus counter; see examples and text recall/warnings |
| SmartArt | 5 | n/a | n/a | n/a | n/a | No direct Fidus counter; see examples and text recall/warnings |
| Embedded OLE objects | 52 | n/a | n/a | n/a | n/a | No direct Fidus counter; see examples and text recall/warnings |

## Import failures

| Error | Files | Examples |
|---|---:|---|
| Corrupted zip: can't find end of central directory | 1 | iypt/2011_8_Domino_amplifier_Iran_ATZ_answers.docx |

### Failing files

| File | Format | Error |
|---|---|---|
| iypt/2011_8_Domino_amplifier_Iran_ATZ_answers.docx | docx | Corrupted zip: can't find end of central directory |

## Importer warnings

No console warnings were emitted.

## Text preservation

| Recall bucket | Files |
|---|---:|
| 1.000 (exact token match) | 556 |
| 0.995–0.999 (minor) | 336 |
| 0.98–0.995 | 126 |
| 0.90–0.98 | 39 |
| < 0.90 | 0 |
| 0 (no body text imported) | 0 |

### Worst text-recall files

| File | Format | Recall | Missing token samples | Flags |
|---|---|---:|---|---|
| iypt/2011_1_Adhesive_tape_Belarus_SK_v4.docx | docx | 0.9173 | is×9, figure×9, the×8, of×7, on×7, 0×7 | text_loss, images_partial, textboxes_present, ole_objects_present |
| pkp-jats/extracted/xmltests/bodyDocx/24565-127215-1-ED.docx | docx | 0.9270 | http×22, www×22, pdf×16, who×10, int×10, de×6 | text_loss, citation_fields_missing |
| iypt/2011_4_Breaking_spaghetti_Belarus_SK_s2_v1.docx | docx | 0.9297 | for×8, figure×8, are×7, of×6, cm×6, pastazara×5 | text_loss, images_partial, textboxes_present, ole_objects_present |
| iypt/2011_4_Breaking_spaghetti_Belarus_SK_s2_v2.docx | docx | 0.9386 | of×9, cm×8, 0×6, figure×6, length×5, is×4 | text_loss, textboxes_present, ole_objects_present |
| odt-derived/25449-137121-1-LE.odt | odt | 0.9394 | aortic×5, dissection×5, org×3, with×3, fig×3, case×3 | text_loss, headers_footers_dropped |
| odt-derived/26422-141626-1-ED.odt | odt | 0.9462 | 1×5, c×4, users×4, herman×4, pieterse×4, appdata×4 | text_loss, images_partial, headers_footers_dropped |
| odt-derived/24442-123268-1-LE.odt | odt | 0.9519 | of×5, a×5, 0×5, and×4, to×4, assessment×4 | text_loss, images_partial, lists_partial, headers_footers_dropped |
| pkp-jats/extracted/xmltests/bodyDocx/22761-101296-3-RV.docx | docx | 0.9521 | is×6, 2×6, 7×5, 9×5, 5×4, 15×4 | text_loss, citation_fields_partial, hyperlinks_missing, headers_footers_dropped |
| pkp-jats/extracted/xmltests/bodyDocx/24839-122802-2-RV.docx | docx | 0.9554 | the×9, and×7, can×7, that×4, 3×4, academic×3 | text_loss, citation_fields_partial, hyperlinks_partial, textboxes_present, headers_footers_dropped |
| odt-derived/27388-154068-1-CE.odt | odt | 0.9586 | smjn×2, c×2, users×2, rahul×2, onedrive×2, documents×2 | text_loss |
| pkp-jats/extracted/xmltests/bodyDocx/21320-89328-1-LE.docx | docx | 0.9604 | 0×39, 2×1, 18×1, 9×1, 86×1 | text_loss |
| iypt/2011_5_Car_Belarus_SK_v1.docx | docx | 0.9633 | figure×5, of×4, is×3, theoretical×3, line×3, dots×3 | text_loss, images_partial, textboxes_present, ole_objects_present |
| odt-derived/17276-51376-4-RV.odt | odt | 0.9635 | 1×8, 17276×4, sp×4, tif×4, 51372×1, 51373×1 | text_loss |
| odt-derived/21320-89328-1-LE.odt | odt | 0.9641 | 0×39 | text_loss |
| pkp-jats/extracted/xmltests/bodyDocx/24338-118343-2-RV.docx | docx | 0.9660 | percent×16, species×15, morphospecies×14, epibiotic×13, epibiont×6, in×3 | text_loss |
| pkp-jats/extracted/xmltests/bodyDocx/20593-83931-1-LE.docx | docx | 0.9673 | abstract×6, 16×4, 17×4, 8×2, 5×2, 20×2 | text_loss, citation_fields_partial, headers_footers_dropped, ole_objects_present |
| odt-derived/21627-92393-2-LE.odt | odt | 0.9674 | oxford×8, global×7, justice×7, university×7, press×7, and×4 | text_loss, headings_partial, images_partial, headers_footers_dropped |
| odt-derived/25390-129192-1-CE.odt | odt | 0.9686 | figure×4, users×4, sony×4, desktop×4, çalışmalar×4, ımt×4 | text_loss |
| odt-derived/20043-74994-5-RV.odt | odt | 0.9691 | 3×3, harjit×2, and×2, 4×2, c×2, documents×2 | text_loss, textboxes_present |
| odt-derived/28504-160504-2-ED.odt | odt | 0.9696 | c×6, users×6, dr×6, desktop×6, figure×5, tif×5 | text_loss |
| pkp-jats/extracted/xmltests/bodyDocx/27279-152300-1-ED.docx | docx | 0.9700 | care×5, healthcare×3, preventive×2, uploads×2, with×1, additionally×1 | text_loss, citation_fields_partial, headers_footers_dropped, charts_present |
| odt-derived/21520-91213-1-LE.odt | odt | 0.9708 | 0×23, 000×11, 11×6, no×5, unalakleet×4, 2025×3 | text_loss |
| iypt/2010_6_Ice_Belarus_SK_v1.docx | docx | 0.9718 | wire×3, the×3, ice×2, of×2, it×2, and×2 | text_loss, textboxes_present, ole_objects_present |
| pkp-jats/extracted/xmltests/bodyDocx/17469-52685-3-RV.docx | docx | 0.9728 | 00×40, events×4, a×2, hyperglycemic×2, hypoglycemic×2, b×2 | text_loss, citation_fields_missing, headers_footers_dropped, charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/27561-164297-1-ED.docx | docx | 0.9728 | et×8, al×8, 000×6, schraw×5, dennison×4, 1994×4 | text_loss, citation_fields_partial, headers_footers_dropped |
| pkp-jats/extracted/xmltests/bodyDocx/22803-101926-2-RV.docx | docx | 0.9738 | type×3, as×3, in×2, mental×2, global×2, coexist×2 | text_loss, lists_missing |
| odt-derived/23114-121817-1-ED.odt | odt | 0.9755 | mfu×7, pic×7, dropbox×7, isonar×6, users×6, research×6 | text_loss, images_partial, ole_objects_present |
| odt-derived/14409-42195-1-CE.odt | odt | 0.9759 | for×14, garmanns×10, sommer×8, og×4, 2009×4, av×3 | text_loss, hyperlinks_partial, headers_footers_dropped |
| pkp-jats/extracted/xmltests/bodyDocx/25247-134882-1-LE.docx | docx | 0.9759 | 4×7, 12×7, 7×5, 2×3, 5×3, 11×3 | text_loss, citation_fields_partial |
| iypt/2011_1_Adhesive_tape_Iran_HA_HG_v1.docx | docx | 0.9765 | of×4, hossein×2, hamid×2, university×2, technology×2, school×2 | text_loss, textboxes_present |
| odt-derived/26696-142795-1-CE.odt | odt | 0.9769 | carlos×2, c×1, users×1, pictures×1, retrat×1, alvarez×1 | text_loss |
| odt-derived/25090-129895-1-CE.odt | odt | 0.9772 | deptmed×2, lloyd×2, phytophotodermatitis×1, q×1, depts×1, derm×1 | text_loss |
| pkp-jats/extracted/xmltests/bodyDocx/26612-141786-2-RV.docx | docx | 0.9776 | et×9, al×9, dolphins×3, suggest×2, during×2, farther×2 | text_loss, citation_fields_partial |
| odt-derived/17469-52685-3-RV.odt | odt | 0.9780 | 00×40, 30×2, 0×2, 60×2, 70×2, 40×1 | text_loss, textboxes_present, headers_footers_dropped |
| odt-derived/26432-139996-2-RV.odt | odt | 0.9784 | c×3, users×3, dell×3, jpg×3, pictures×2, the×1 | text_loss |
| pkp-jats/extracted/xmltests/bodyDocx/28457-159363-2-RV.docx | docx | 0.9787 | 17×5, 25×3, 16×3, 20×3, 3×2, 18×2 | text_loss, citation_fields_partial, hyperlinks_partial |
| iypt/2011_1_Adhesive_tape_Belarus_SK_v2.docx | docx | 0.9788 | of×3, figure×3, s×2, 0×2, 5×2, tape×1 | text_loss, images_partial, textboxes_present, ole_objects_present |
| iypt/2011_5_Car_Belarus_SK_v3.docx | docx | 0.9795 | figure×4, the×2, of×2, on×2, line×2, theoretical×2 | text_loss, textboxes_present, ole_objects_present |
| odt-derived/26220-141109-2-ED.odt | odt | 0.9797 | weakness×2, figure×2, stroke×2, c×2, users×2, pouya×2 | text_loss |
| pkp-jats/extracted/xmltests/bodyDocx/21350-89596-1-LE.docx | docx | 0.9802 | 01×29, 04×9, 02×6, 13×3, 03×2, 16×2 | text_loss_minor, citation_fields_partial, hyperlinks_partial |

## Issue / loss flag summary

| Flag | Files | Examples |
|---|---:|---|
| headers_footers_dropped | 533 | iypt/2011_1_Adhesive_tape_Austria_KE_v1.docx<br>odt-derived/10358-39795-1-LE.odt<br>odt-derived/10494-34636-4-RV.odt<br>odt-derived/10611-55310-1-LE.odt |
| text_loss_minor | 126 | iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx<br>iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx<br>iypt/2010_16_Rotating_spring_Iran_RMN_v3.docx<br>iypt/2010_17_Kelvin's_dropper_Georgia_AB_v1.docx |
| textboxes_present | 96 | iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v1.docx<br>iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v2.docx<br>iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx<br>iypt/2010_16_Rotating_spring_Iran_RMN_v3.docx |
| citation_fields_partial | 85 | pkp-jats/extracted/xmltests/bodyDocx/11905-51532-1-CE.docx<br>pkp-jats/extracted/xmltests/bodyDocx/16145-53256-1-AT.docx<br>pkp-jats/extracted/xmltests/bodyDocx/18204-56301-1-LE.docx<br>pkp-jats/extracted/xmltests/bodyDocx/18567-59568-1-LE.docx |
| ole_objects_present | 52 | iypt/2010_16_Rotating_spring_Iran_RMN_v3.docx<br>iypt/2010_6_Ice_Belarus_SK_s2_v1.docx<br>iypt/2010_6_Ice_Belarus_SK_s2_v2.docx<br>iypt/2010_6_Ice_Belarus_SK_v1.docx |
| images_partial | 46 | iypt/2011_1_Adhesive_tape_Belarus_SK_v2.docx<br>iypt/2011_1_Adhesive_tape_Belarus_SK_v4.docx<br>iypt/2011_11_Fingerprints_Croatia_KK_v3.docx<br>iypt/2011_4_Breaking_spaghetti_Belarus_SK_s2_v1.docx |
| hyperlinks_partial | 42 | iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx<br>iypt/2010_17_Kelvin's_dropper_Georgia_AB_v2.docx<br>odt-derived/11584-47256-1-CE.odt<br>odt-derived/14409-42195-1-CE.odt |
| text_loss | 39 | iypt/2010_6_Ice_Belarus_SK_v1.docx<br>iypt/2011_1_Adhesive_tape_Belarus_SK_v2.docx<br>iypt/2011_1_Adhesive_tape_Belarus_SK_v4.docx<br>iypt/2011_1_Adhesive_tape_Iran_HA_HG_v1.docx |
| citation_fields_missing | 25 | pkp-jats/extracted/xmltests/bodyDocx/10494-34636-4-RV.docx<br>pkp-jats/extracted/xmltests/bodyDocx/14870-51016-1-ED.docx<br>pkp-jats/extracted/xmltests/bodyDocx/17469-52685-3-RV.docx<br>pkp-jats/extracted/xmltests/bodyDocx/18701-63288-1-CE.docx |
| hyperlinks_missing | 24 | iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx<br>iypt/2010_17_Kelvin's_dropper_Georgia_AB_v1.docx<br>iypt/2010_4_Soap_film_Georgia_AB_v1.docx<br>odt-derived/21612-98013-1-ED.odt |
| charts_present | 21 | iypt/2011_13_Light_bulb_Russia_AK_v1.docx<br>iypt/2011_13_Light_bulb_Russia_AK_v2.docx<br>pkp-jats/extracted/xmltests/bodyDocx/17469-52685-3-RV.docx<br>pkp-jats/extracted/xmltests/bodyDocx/20218-76797-3-RV.docx |
| lists_partial | 11 | odt-derived/24442-123268-1-LE.odt<br>pkp-jats/extracted/xmltests/bodyDocx/17507-53247-3-RV.docx<br>pkp-jats/extracted/xmltests/bodyDocx/18424-60401-2-ED.docx<br>pkp-jats/extracted/xmltests/bodyDocx/19909-73614-2-RV.docx |
| lists_missing | 8 | odt-derived/24839-122802-2-RV.odt<br>pkp-jats/extracted/xmltests/bodyDocx/14870-51016-1-ED.docx<br>pkp-jats/extracted/xmltests/bodyDocx/21748-103514-1-LE.docx<br>pkp-jats/extracted/xmltests/bodyDocx/22803-101926-2-RV.docx |
| headings_partial | 7 | odt-derived/19909-73614-2-RV.odt<br>odt-derived/21627-92393-2-LE.odt<br>odt-derived/24338-118343-2-RV.odt<br>odt-derived/24839-122802-2-RV.odt |
| headings_inflated | 6 | odt-derived/18148-59273-1-LE.odt<br>odt-derived/18636-67025-3-ED.odt<br>odt-derived/21087-86949-1-LE.odt<br>odt-derived/23249-108318-1-ED.odt |
| images_missing | 6 | odt-derived/19281-70091-1-ED.odt<br>odt-derived/20458-79662-1-LE.odt<br>odt-derived/20593-83931-1-LE.odt<br>odt-derived/21215-87743-1-LE.odt |
| tracked_changes_partial | 5 | pkp-jats/extracted/xmltests/bodyDocx/16145-53256-1-AT.docx<br>pkp-jats/extracted/xmltests/bodyDocx/23114-121817-1-ED.docx<br>pkp-jats/extracted/xmltests/bodyDocx/23143-106394-1-AT.docx<br>pkp-jats/extracted/xmltests/bodyDocx/28219-161342-1-ED.docx |
| smartart_present | 5 | pkp-jats/extracted/xmltests/bodyDocx/21114-86979-1-LE.docx<br>pkp-jats/extracted/xmltests/bodyDocx/21201-87643-1-LE.docx<br>pkp-jats/extracted/xmltests/bodyDocx/22875-106385-1-CE.docx<br>pkp-jats/extracted/xmltests/bodyDocx/27008-145765-1-LE.docx |
| comments_partial | 4 | odt-derived/18968-63868-1-LE.odt<br>odt-derived/19837-72822-1-LE.odt<br>odt-derived/23833-112741-1-CE.odt<br>odt-derived/25141-126565-2-ED.odt |
| footnotes_endnotes_partial | 3 | odt-derived/28479-159698-1-LE.odt<br>pkp-jats/extracted/xmltests/bodyDocx/28479-159698-1-LE.docx<br>pkp-jats/extracted/xmltests/bodyDocx/6373-17346-1-CE.docx |
| equations_partial | 1 | iypt/2011_11_Fingerprints_Croatia_KK_v3.docx |
| invalid_input_file | 1 | iypt/2011_8_Domino_amplifier_Iran_ATZ_answers.docx |

## Details by loss category

### Files whose input archive is corrupt/invalid (1 files)

| File | Details |
|---|---|
| iypt/2011_8_Domino_amplifier_Iran_ATZ_answers.docx | Corrupted zip: can't find end of central directory |

### Noticeable text loss (recall < 0.98) (39 files)

| File | Recall | Missing token samples |
|---|---:|---|
| iypt/2010_6_Ice_Belarus_SK_v1.docx | 0.9718 | wire×3, the×3, ice×2, of×2, it×2, and×2 |
| iypt/2011_1_Adhesive_tape_Belarus_SK_v2.docx | 0.9788 | of×3, figure×3, s×2, 0×2, 5×2, tape×1 |
| iypt/2011_1_Adhesive_tape_Belarus_SK_v4.docx | 0.9173 | is×9, figure×9, the×8, of×7, on×7, 0×7 |
| iypt/2011_1_Adhesive_tape_Iran_HA_HG_v1.docx | 0.9765 | of×4, hossein×2, hamid×2, university×2, technology×2, school×2 |
| iypt/2011_4_Breaking_spaghetti_Belarus_SK_s2_v1.docx | 0.9297 | for×8, figure×8, are×7, of×6, cm×6, pastazara×5 |
| iypt/2011_4_Breaking_spaghetti_Belarus_SK_s2_v2.docx | 0.9386 | of×9, cm×8, 0×6, figure×6, length×5, is×4 |
| iypt/2011_5_Car_Belarus_SK_v1.docx | 0.9633 | figure×5, of×4, is×3, theoretical×3, line×3, dots×3 |
| iypt/2011_5_Car_Belarus_SK_v3.docx | 0.9795 | figure×4, the×2, of×2, on×2, line×2, theoretical×2 |
| odt-derived/14409-42195-1-CE.odt | 0.9759 | for×14, garmanns×10, sommer×8, og×4, 2009×4, av×3 |
| odt-derived/17276-51376-4-RV.odt | 0.9635 | 1×8, 17276×4, sp×4, tif×4, 51372×1, 51373×1 |
| odt-derived/17469-52685-3-RV.odt | 0.9780 | 00×40, 30×2, 0×2, 60×2, 70×2, 40×1 |
| odt-derived/20043-74994-5-RV.odt | 0.9691 | 3×3, harjit×2, and×2, 4×2, c×2, documents×2 |
| odt-derived/21320-89328-1-LE.odt | 0.9641 | 0×39 |
| odt-derived/21520-91213-1-LE.odt | 0.9708 | 0×23, 000×11, 11×6, no×5, unalakleet×4, 2025×3 |
| odt-derived/21627-92393-2-LE.odt | 0.9674 | oxford×8, global×7, justice×7, university×7, press×7, and×4 |
| odt-derived/23114-121817-1-ED.odt | 0.9755 | mfu×7, pic×7, dropbox×7, isonar×6, users×6, research×6 |
| odt-derived/24442-123268-1-LE.odt | 0.9519 | of×5, a×5, 0×5, and×4, to×4, assessment×4 |
| odt-derived/25090-129895-1-CE.odt | 0.9772 | deptmed×2, lloyd×2, phytophotodermatitis×1, q×1, depts×1, derm×1 |
| odt-derived/25390-129192-1-CE.odt | 0.9686 | figure×4, users×4, sony×4, desktop×4, çalışmalar×4, ımt×4 |
| odt-derived/25449-137121-1-LE.odt | 0.9394 | aortic×5, dissection×5, org×3, with×3, fig×3, case×3 |
| odt-derived/26220-141109-2-ED.odt | 0.9797 | weakness×2, figure×2, stroke×2, c×2, users×2, pouya×2 |
| odt-derived/26422-141626-1-ED.odt | 0.9462 | 1×5, c×4, users×4, herman×4, pieterse×4, appdata×4 |
| odt-derived/26432-139996-2-RV.odt | 0.9784 | c×3, users×3, dell×3, jpg×3, pictures×2, the×1 |
| odt-derived/26696-142795-1-CE.odt | 0.9769 | carlos×2, c×1, users×1, pictures×1, retrat×1, alvarez×1 |
| odt-derived/27388-154068-1-CE.odt | 0.9586 | smjn×2, c×2, users×2, rahul×2, onedrive×2, documents×2 |
… and 14 more (see issues JSON).

### Headings over-detected (paragraphs turned into headings) (6 files)

| File | Source headings → Fidus headings |
|---|---|
| odt-derived/18148-59273-1-LE.odt | 0 → 2 |
| odt-derived/18636-67025-3-ED.odt | 0 → 10 |
| odt-derived/21087-86949-1-LE.odt | 5 → 35 |
| odt-derived/23249-108318-1-ED.odt | 0 → 10 |
| odt-derived/26612-141786-2-RV.odt | 0 → 3 |
| odt-derived/8449-27203-2-RV.odt | 0 → 2 |

### Images lost (6 files)

| File | Source → Fidus counts |
|---|---|
| odt-derived/19281-70091-1-ED.odt | 21 → 0 |
| odt-derived/20458-79662-1-LE.odt | 2 → 0 |
| odt-derived/20593-83931-1-LE.odt | 1 → 0 |
| odt-derived/21215-87743-1-LE.odt | 1 → 0 |
| odt-derived/23438-135482-1-AT.odt | 1 → 0 |
| odt-derived/28305-164290-1-SP.odt | 3 → 0 |

### Some images lost (46 files)

| File | Source → Fidus counts |
|---|---|
| iypt/2011_1_Adhesive_tape_Belarus_SK_v2.docx | 15 → 13 |
| iypt/2011_1_Adhesive_tape_Belarus_SK_v4.docx | 15 → 14 |
| iypt/2011_11_Fingerprints_Croatia_KK_v3.docx | 15 → 13 |
| iypt/2011_4_Breaking_spaghetti_Belarus_SK_s2_v1.docx | 17 → 16 |
| iypt/2011_4_Breaking_spaghetti_Belarus_SK_v1.docx | 16 → 15 |
| iypt/2011_5_Car_Belarus_SK_v1.docx | 19 → 17 |
| iypt/2011_5_Car_Croatia_NB_v2.docx | 11 → 10 |
| odt-derived/11512-37904-3-RV.odt | 4 → 2 |
| odt-derived/18578-59656-1-LE.odt | 8 → 4 |
| odt-derived/18636-67025-3-ED.odt | 2 → 1 |
| odt-derived/18833-62385-1-LE.odt | 2 → 1 |
| odt-derived/18959-63620-1-LE.odt | 3 → 2 |
| odt-derived/20218-76797-3-RV.odt | 5 → 4 |
| odt-derived/20513-84454-1-ED.odt | 2 → 1 |
| odt-derived/20671-82909-1-CE.odt | 4 → 2 |
| odt-derived/20713-83241-1-LE.odt | 2 → 1 |
| odt-derived/21114-86979-1-LE.odt | 2 → 1 |
| odt-derived/21166-87450-1-LE.odt | 2 → 1 |
| odt-derived/21201-87643-1-LE.odt | 3 → 2 |
| odt-derived/21350-89596-1-LE.odt | 2 → 1 |
| odt-derived/21627-92393-2-LE.odt | 2 → 1 |
| odt-derived/21836-105680-1-ED.odt | 3 → 1 |
| odt-derived/23114-121817-1-ED.odt | 10 → 8 |
| odt-derived/23143-106394-1-AT.odt | 6 → 3 |
| odt-derived/23498-114787-1-ED.odt | 10 → 6 |
… and 21 more (see issues JSON).

### Some footnotes/endnotes lost (3 files)

| File | Source → Fidus counts |
|---|---|
| odt-derived/28479-159698-1-LE.odt | 2 → 1 |
| pkp-jats/extracted/xmltests/bodyDocx/28479-159698-1-LE.docx | 2 → 1 |
| pkp-jats/extracted/xmltests/bodyDocx/6373-17346-1-CE.docx | 15 → 14 |

### Some equations lost (1 files)

| File | Source → Fidus counts |
|---|---|
| iypt/2011_11_Fingerprints_Croatia_KK_v3.docx | 18 → 17 |

### Some comments lost (4 files)

| File | Source → Fidus counts |
|---|---|
| odt-derived/18968-63868-1-LE.odt | 3 → 2 |
| odt-derived/19837-72822-1-LE.odt | 6 → 5 |
| odt-derived/23833-112741-1-CE.odt | 3 → 2 |
| odt-derived/25141-126565-2-ED.odt | 22 → 18 |

### Citation fields lost (25 files)

| File | Source → Fidus counts |
|---|---|
| pkp-jats/extracted/xmltests/bodyDocx/10494-34636-4-RV.docx | 4 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/14870-51016-1-ED.docx | 10 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/17469-52685-3-RV.docx | 15 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/18701-63288-1-CE.docx | 30 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/19081-65498-1-CE.docx | 59 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/19541-69532-4-RV.docx | 6 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/21067-86628-1-LE.docx | 36 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/21143-87319-1-LE.docx | 2 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/21684-110178-1-ED.docx | 36 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/21748-103514-1-LE.docx | 51 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/21757-99169-1-CE.docx | 29 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/23114-121817-1-ED.docx | 1 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/24562-130171-1-CE.docx | 35 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/24565-127215-1-ED.docx | 24 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/24835-122870-1-LE.docx | 1 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/25658-131558-1-CE.docx | 12 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/26339-141032-2-ED.docx | 31 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/26380-147288-1-LE.docx | 2 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/27008-145765-1-LE.docx | 1 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/27133-157251-1-LE.docx | 12 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/27429-154313-1-LE.docx | 1 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/28545-160421-1-CE.docx | 1 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/6325-16794-1-LE.docx | 2 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/8435-27274-3-RV.docx | 17 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/8443-27214-2-ED.docx | 14 → 0 |

### List formatting lost (8 files)

| File | Source → Fidus counts |
|---|---|
| odt-derived/24839-122802-2-RV.odt | 11 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/14870-51016-1-ED.docx | 11 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/21748-103514-1-LE.docx | 9 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/22803-101926-2-RV.docx | 4 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/26339-141032-2-ED.docx | 1 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/27144-153300-1-ED.docx | 6 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/27241-152276-1-ED.docx | 9 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/28004-162182-1-ED.docx | 3 → 0 |

### Some list formatting lost (11 files)

| File | Source → Fidus counts |
|---|---|
| odt-derived/24442-123268-1-LE.odt | 25 → 23 |
| pkp-jats/extracted/xmltests/bodyDocx/17507-53247-3-RV.docx | 12 → 8 |
| pkp-jats/extracted/xmltests/bodyDocx/18424-60401-2-ED.docx | 10 → 4 |
| pkp-jats/extracted/xmltests/bodyDocx/19909-73614-2-RV.docx | 11 → 9 |
| pkp-jats/extracted/xmltests/bodyDocx/21684-110178-1-ED.docx | 11 → 3 |
| pkp-jats/extracted/xmltests/bodyDocx/22622-105638-1-ED.docx | 17 → 16 |
| pkp-jats/extracted/xmltests/bodyDocx/23143-106394-1-AT.docx | 11 → 10 |
| pkp-jats/extracted/xmltests/bodyDocx/25433-129292-2-RV.docx | 30 → 29 |
| pkp-jats/extracted/xmltests/bodyDocx/25583-130783-1-ED.docx | 10 → 8 |
| pkp-jats/extracted/xmltests/bodyDocx/26110-145132-1-ED.docx | 10 → 3 |
| pkp-jats/extracted/xmltests/bodyDocx/27579-160751-1-LE.docx | 10 → 4 |

### Hyperlinks lost (24 files)

| File | Source → Fidus counts |
|---|---|
| iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx | 1 → 0 |
| iypt/2010_17_Kelvin's_dropper_Georgia_AB_v1.docx | 1 → 0 |
| iypt/2010_4_Soap_film_Georgia_AB_v1.docx | 1 → 0 |
| odt-derived/21612-98013-1-ED.odt | 5 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/16145-53256-1-AT.docx | 54 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/18204-56301-1-LE.docx | 12 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/18642-60600-1-LE.docx | 13 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/19000-70021-1-CE.docx | 25 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/19713-71392-2-RV.docx | 14 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/20241-76952-1-CE.docx | 11 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/20443-79509-1-LE.docx | 19 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/20919-85285-1-LE.docx | 15 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/20960-85609-1-LE.docx | 14 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/21067-86628-1-LE.docx | 1 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/21085-86774-1-LE.docx | 1 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/22484-103832-1-ED.docx | 38 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/22761-101296-3-RV.docx | 41 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/23417-108380-2-RV.docx | 49 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/23575-110933-2-ED.docx | 17 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/25322-128082-1-CE.docx | 4 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/26552-141200-1-CE.docx | 6 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/27459-157691-1-ED.docx | 16 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/27633-151858-1-LE.docx | 17 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/27840-162541-3-ED.docx | 36 → 0 |

### Files with headers/footers (not imported) (533 files)

| File | Source → Fidus counts |
|---|---|
| iypt/2011_1_Adhesive_tape_Austria_KE_v1.docx | headers_footers_dropped |
| odt-derived/10358-39795-1-LE.odt | headers_footers_dropped |
| odt-derived/10494-34636-4-RV.odt | headers_footers_dropped |
| odt-derived/10611-55310-1-LE.odt | headers_footers_dropped |
| odt-derived/11905-51532-1-CE.odt | headers_footers_dropped |
| odt-derived/12169-49963-1-LE.odt | headers_footers_dropped |
| odt-derived/12236-39909-1-ED.odt | headers_footers_dropped |
| odt-derived/14409-42195-1-CE.odt | headers_footers_dropped |
| odt-derived/14784-50749-1-ED.odt | headers_footers_dropped |
| odt-derived/14870-51016-1-ED.odt | headers_footers_dropped |
| odt-derived/15761-53375-1-AT.odt | headers_footers_dropped |
| odt-derived/15896-57002-1-CE.odt | headers_footers_dropped |
| odt-derived/16744-48271-2-RV.odt | headers_footers_dropped |
| odt-derived/17217-50465-4-RV.odt | headers_footers_dropped |
| odt-derived/17218-64803-1-ED.odt | headers_footers_dropped |
| odt-derived/17361-52215-3-RV.odt | headers_footers_dropped |
| odt-derived/17469-52685-3-RV.odt | headers_footers_dropped |
| odt-derived/18204-56301-1-LE.odt | headers_footers_dropped |
| odt-derived/18381-62869-1-ED.odt | headers_footers_dropped |
| odt-derived/18414-57398-1-LE.odt | headers_footers_dropped |
| odt-derived/18424-60401-2-ED.odt | headers_footers_dropped |
| odt-derived/18562-59548-1-LE.odt | headers_footers_dropped |
| odt-derived/18578-59656-1-LE.odt | headers_footers_dropped |
| odt-derived/18615-60217-1-LE.odt | headers_footers_dropped |
| odt-derived/18642-60600-1-LE.odt | headers_footers_dropped |
… and 508 more (see issues JSON).

### Files with text boxes / frames (96 files)

| File | Source → Fidus counts |
|---|---|
| iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v1.docx | textboxes_present |
| iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v2.docx | textboxes_present |
| iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx | textboxes_present |
| iypt/2010_16_Rotating_spring_Iran_RMN_v3.docx | textboxes_present |
| iypt/2010_4_Soap_film_Georgia_AB_v2.docx | textboxes_present |
| iypt/2010_6_Ice_Belarus_SK_s2_v1.docx | textboxes_present |
| iypt/2010_6_Ice_Belarus_SK_s2_v2.docx | textboxes_present |
| iypt/2010_6_Ice_Belarus_SK_v1.docx | textboxes_present |
| iypt/2010_9_Sticky_water_Belarus_SK_v1.docx | textboxes_present |
| iypt/2011_1_Adhesive_tape_Austria_KE_v3.docx | textboxes_present |
| iypt/2011_1_Adhesive_tape_Belarus_SK_v2.docx | textboxes_present |
| iypt/2011_1_Adhesive_tape_Belarus_SK_v4.docx | textboxes_present |
| iypt/2011_1_Adhesive_tape_Iran_HA_HG_v1.docx | textboxes_present |
| iypt/2011_1_Adhesive_tape_Iran_HA_HG_v2.docx | textboxes_present |
| iypt/2011_11_Fingerprints_Croatia_KK_v2.docx | textboxes_present |
| iypt/2011_11_Fingerprints_Croatia_KK_v3.docx | textboxes_present |
| iypt/2011_12_Levitating_spinner_Iran_ATZ_RMN_v1.docx | textboxes_present |
| iypt/2011_12_Levitating_spinner_Iran_ATZ_RMN_v2.docx | textboxes_present |
| iypt/2011_13_Light_bulb_Croatia_KK_v2.docx | textboxes_present |
| iypt/2011_13_Light_bulb_Iran_RMN_ATZ_v3.docx | textboxes_present |
| iypt/2011_13_Light_bulb_Russia_AK_v1.docx | textboxes_present |
| iypt/2011_13_Light_bulb_Russia_AK_v2.docx | textboxes_present |
| iypt/2011_15_Slow_descent_Iran_HA_RMN_v1.docx | textboxes_present |
| iypt/2011_15_Slow_descent_Iran_HA_RMN_v2.docx | textboxes_present |
| iypt/2011_3_Bouncing_flame_Iran_RMN_HA_RA_v3.docx | textboxes_present |
… and 71 more (see issues JSON).

### Files with charts (21 files)

| File | Source → Fidus counts |
|---|---|
| iypt/2011_13_Light_bulb_Russia_AK_v1.docx | charts_present |
| iypt/2011_13_Light_bulb_Russia_AK_v2.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/17469-52685-3-RV.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/20218-76797-3-RV.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/20470-79873-1-LE.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/20960-85609-1-LE.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/21086-86780-1-LE.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/21166-87450-1-LE.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/21229-87942-1-LE.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/21233-88002-1-LE.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/21836-105680-1-ED.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/21841-100576-1-ED.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/25181-131339-1-ED.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/25290-138866-1-ED.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/25310-128220-2-ED.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/25508-131214-2-ED.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/25856-140782-1-ED.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/27279-152300-1-ED.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/27434-158730-1-ED.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/28764-162671-3-RV.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/5252-11228-1-ED.docx | charts_present |

### Files with SmartArt (5 files)

| File | Source → Fidus counts |
|---|---|
| pkp-jats/extracted/xmltests/bodyDocx/21114-86979-1-LE.docx | smartart_present |
| pkp-jats/extracted/xmltests/bodyDocx/21201-87643-1-LE.docx | smartart_present |
| pkp-jats/extracted/xmltests/bodyDocx/22875-106385-1-CE.docx | smartart_present |
| pkp-jats/extracted/xmltests/bodyDocx/27008-145765-1-LE.docx | smartart_present |
| pkp-jats/extracted/xmltests/bodyDocx/5845-14573-1-LE.docx | smartart_present |

### Files with OLE/embedded objects (52 files)

| File | Source → Fidus counts |
|---|---|
| iypt/2010_16_Rotating_spring_Iran_RMN_v3.docx | ole_objects_present |
| iypt/2010_6_Ice_Belarus_SK_s2_v1.docx | ole_objects_present |
| iypt/2010_6_Ice_Belarus_SK_s2_v2.docx | ole_objects_present |
| iypt/2010_6_Ice_Belarus_SK_v1.docx | ole_objects_present |
| iypt/2010_9_Sticky_water_Belarus_SK_v1.docx | ole_objects_present |
| iypt/2011_1_Adhesive_tape_Austria_KE_v1.docx | ole_objects_present |
| iypt/2011_1_Adhesive_tape_Austria_KE_v3.docx | ole_objects_present |
| iypt/2011_1_Adhesive_tape_Belarus_SK_v2.docx | ole_objects_present |
| iypt/2011_1_Adhesive_tape_Belarus_SK_v4.docx | ole_objects_present |
| iypt/2011_1_Adhesive_tape_Croatia_NB_v1.docx | ole_objects_present |
| iypt/2011_1_Adhesive_tape_Croatia_NB_v2.docx | ole_objects_present |
| iypt/2011_1_Adhesive_tape_Iran_HA_HG_v2.docx | ole_objects_present |
| iypt/2011_11_Fingerprints_Croatia_KK_v2.docx | ole_objects_present |
| iypt/2011_11_Fingerprints_Croatia_KK_v3.docx | ole_objects_present |
| iypt/2011_13_Light_bulb_Croatia_KK_v2.docx | ole_objects_present |
| iypt/2011_13_Light_bulb_Russia_AK_v1.docx | ole_objects_present |
| iypt/2011_13_Light_bulb_Russia_AK_v2.docx | ole_objects_present |
| iypt/2011_3_Bouncing_flame_Iran_RMN_HA_RA_v3.docx | ole_objects_present |
| iypt/2011_4_Breaking_spaghetti_Belarus_SK_s2_v1.docx | ole_objects_present |
| iypt/2011_4_Breaking_spaghetti_Belarus_SK_s2_v2.docx | ole_objects_present |
| iypt/2011_4_Breaking_spaghetti_Belarus_SK_v1.docx | ole_objects_present |
| iypt/2011_5_Car_Belarus_SK_v1.docx | ole_objects_present |
| iypt/2011_5_Car_Belarus_SK_v3.docx | ole_objects_present |
| iypt/2011_5_Car_Croatia_NB_v2.docx | ole_objects_present |
| odt-derived/19281-70091-1-ED.odt | ole_objects_present |
… and 27 more (see issues JSON).

## Notes on interpretation

- “Text recall” measures text tokens retained in the Fidus document plus its bibliography database. Structural/semantic losses (headings, tables, images, equations, citations, comments, tracked changes, text boxes, headers/footers, charts, OLE objects) are reported by the feature matrix and flags.
- The source probe parses OOXML/ODF independently from the importer, so a missing feature means the source really contains that construct; it does not mean the importer is guaranteed to be able to represent it in Fidus Writer.
- Token recall can be slightly below 1.0 because of subscript/superscript concatenation, field-code text or whitespace handling in either the probe or the importer; inspect missing-token samples before treating a small delta as data loss.
