# Fidus Writer import test report (`baseline`)

Generated: 2026-12-30T00:18:48.399Z

Engine: `fiduswriter-cli` import stack (`@fiduswriter/document` 0.3.45, `@fiduswriter/cli` 0.1.31)

## Summary

| Corpus | Files | Imported OK | Failed | Success | Mean text recall (body + bibliography) | Median recall | Files with warnings |
|---|---:|---:|---:|---:|---:|---:|---:|
| iypt | 65 | 64 | 1 | 98.5% | 0.7809 | 0.8907 | 1 |
| odt-derived | 495 | 494 | 1 | 99.8% | 0.9925 | 0.9993 | 472 |
| pkp-jats | 498 | 492 | 6 | 98.8% | 0.9843 | 0.9991 | 62 |
| **All** | **1058** | **1050** | **8** | **99.2%** | **0.9758** | **0.9990** | **535** |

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
| Headings | 271 | 183 | 143 | 88 | 40 | iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx (1/2)<br>iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx (1/2)<br>iypt/2010_6_Ice_Belarus_SK_s2_v1.docx |
| Tables | 317 | 313 | 304 | 4 | 9 | odt-derived/15896-57002-1-CE.odt<br>odt-derived/21115-86986-1-LE.odt (2/3)<br>odt-derived/21520-91213-1-LE.odt (1/3) |
| Images | 355 | 302 | 184 | 53 | 118 | iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v1.docx (7/17)<br>iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v2.docx (7/19)<br>iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx (14/18) |
| Footnotes/endnotes | 98 | 98 | 95 | 0 | 3 | odt-derived/28479-159698-1-LE.odt (1/2)<br>pkp-jats/extracted/xmltests/bodyDocx/21627-92393-2-LE.docx (44/45)<br>pkp-jats/extracted/xmltests/bodyDocx/6373-17346-1-CE.docx (14/15) |
| Equations / math objects | 41 | 35 | 16 | 6 | 19 | iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v2.docx (19/22)<br>iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx (24/25)<br>iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx (24/25) |
| Comments / annotations | 60 | 60 | 56 | 0 | 4 | odt-derived/18968-63868-1-LE.odt (2/3)<br>odt-derived/19837-72822-1-LE.odt (5/6)<br>odt-derived/23833-112741-1-CE.odt (2/3) |
| Tracked insertions/deletions | 90 | 90 | 82 | 0 | 8 | pkp-jats/extracted/xmltests/bodyDocx/10494-34636-4-RV.docx (79/92)<br>pkp-jats/extracted/xmltests/bodyDocx/16145-53256-1-AT.docx (53/61)<br>pkp-jats/extracted/xmltests/bodyDocx/22484-103832-1-ED.docx (266/280) |
| Citation fields | 111 | 85 | 3 | 26 | 82 | pkp-jats/extracted/xmltests/bodyDocx/10494-34636-4-RV.docx<br>pkp-jats/extracted/xmltests/bodyDocx/11905-51532-1-CE.docx (16/30)<br>pkp-jats/extracted/xmltests/bodyDocx/14870-51016-1-ED.docx |
| List items | 442 | 434 | 420 | 8 | 14 | iypt/2011_15_Slow_descent_Iran_HA_RMN_v1.docx<br>iypt/2011_15_Slow_descent_Iran_HA_RMN_v2.docx<br>odt-derived/24442-123268-1-LE.odt (23/25) |
| Hyperlinks | 697 | 655 | 605 | 42 | 50 | iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx<br>iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx (3/4)<br>iypt/2010_17_Kelvin's_dropper_Georgia_AB_v1.docx |
| Text boxes / frames | 95 | n/a | n/a | n/a | n/a | No direct Fidus counter; see examples and text recall/warnings |
| Header/footer parts | 529 | n/a | n/a | n/a | n/a | No direct Fidus counter; see examples and text recall/warnings |
| Charts | 19 | n/a | n/a | n/a | n/a | No direct Fidus counter; see examples and text recall/warnings |
| SmartArt | 5 | n/a | n/a | n/a | n/a | No direct Fidus counter; see examples and text recall/warnings |
| Embedded OLE objects | 52 | n/a | n/a | n/a | n/a | No direct Fidus counter; see examples and text recall/warnings |

## Import failures

| Error | Files | Examples |
|---|---:|---|
| Cannot read properties of undefined (reading 'text') | 5 | pkp-jats/extracted/xmltests/bodyDocx/18585-59779-1-LE.docx<br>pkp-jats/extracted/xmltests/bodyDocx/21426-90301-2-RV.docx<br>pkp-jats/extracted/xmltests/bodyDocx/25856-140782-1-ED.docx<br>pkp-jats/extracted/xmltests/bodyDocx/27858-160826-1-ED.docx<br>pkp-jats/extracted/xmltests/bodyDocx/5252-11228-1-ED.docx |
| Corrupted zip: can't find end of central directory | 1 | iypt/2011_8_Domino_amplifier_Iran_ATZ_answers.docx |
| Unknown node type: heading8 | 1 | odt-derived/21198-87632-1-LE.odt |
| Unknown node type: heading0 | 1 | pkp-jats/extracted/xmltests/bodyDocx/26339-141032-2-ED.docx |

### Failing files

| File | Format | Error |
|---|---|---|
| iypt/2011_8_Domino_amplifier_Iran_ATZ_answers.docx | docx | Corrupted zip: can't find end of central directory |
| odt-derived/21198-87632-1-LE.odt | odt | Unknown node type: heading8 |
| pkp-jats/extracted/xmltests/bodyDocx/18585-59779-1-LE.docx | docx | Cannot read properties of undefined (reading 'text') |
| pkp-jats/extracted/xmltests/bodyDocx/21426-90301-2-RV.docx | docx | Cannot read properties of undefined (reading 'text') |
| pkp-jats/extracted/xmltests/bodyDocx/25856-140782-1-ED.docx | docx | Cannot read properties of undefined (reading 'text') |
| pkp-jats/extracted/xmltests/bodyDocx/26339-141032-2-ED.docx | docx | Unknown node type: heading0 |
| pkp-jats/extracted/xmltests/bodyDocx/27858-160826-1-ED.docx | docx | Cannot read properties of undefined (reading 'text') |
| pkp-jats/extracted/xmltests/bodyDocx/5252-11228-1-ED.docx | docx | Cannot read properties of undefined (reading 'text') |

## Importer warnings

| Warning | Invocations | Files (examples) |
|---|---:|---|
| warn: Unsupported inline node: text:tab | 6864 | odt-derived/10494-34636-4-RV.odt<br>odt-derived/10611-55310-1-LE.odt<br>odt-derived/11584-47256-1-CE.odt<br>odt-derived/11905-51532-1-CE.odt |
| warn: Unsupported inline node: field:fieldmark-start | 3026 | odt-derived/10494-34636-4-RV.odt<br>odt-derived/11905-51532-1-CE.odt<br>odt-derived/14870-51016-1-ED.odt<br>odt-derived/16145-53256-1-AT.odt |
| warn: Unsupported inline node: field:fieldmark-separator | 3026 | odt-derived/10494-34636-4-RV.odt<br>odt-derived/11905-51532-1-CE.odt<br>odt-derived/14870-51016-1-ED.odt<br>odt-derived/16145-53256-1-AT.odt |
| warn: Unsupported inline node: field:fieldmark-end | 3026 | odt-derived/10494-34636-4-RV.odt<br>odt-derived/11905-51532-1-CE.odt<br>odt-derived/14870-51016-1-ED.odt<br>odt-derived/16145-53256-1-AT.odt |
| warn: Unsupported inline node: text:bookmark-start | 1753 | odt-derived/10611-55310-1-LE.odt<br>odt-derived/14870-51016-1-ED.odt<br>odt-derived/16145-53256-1-AT.odt<br>odt-derived/17163-50171-1-LE.odt |
| warn: Unsupported inline node: text:bookmark-end | 1753 | odt-derived/10611-55310-1-LE.odt<br>odt-derived/14870-51016-1-ED.odt<br>odt-derived/16145-53256-1-AT.odt<br>odt-derived/17163-50171-1-LE.odt |
| warn: unhandled node <w:smartTag> | 769 | pkp-jats/extracted/xmltests/bodyDocx/10494-34636-4-RV.docx<br>pkp-jats/extracted/xmltests/bodyDocx/11512-37904-3-RV.docx<br>pkp-jats/extracted/xmltests/bodyDocx/11513-37906-3-RV.docx<br>pkp-jats/extracted/xmltests/bodyDocx/17361-52215-3-RV.docx |
| warn: Unsupported inline node: text:line-break | 476 | odt-derived/11513-37906-3-RV.odt<br>odt-derived/14409-42195-1-CE.odt<br>odt-derived/17206-50385-1-CE.odt<br>odt-derived/17276-51376-4-RV.odt |
| warn: Unsupported inline node: text:bookmark | 446 | odt-derived/10358-39795-1-LE.odt<br>odt-derived/10494-34636-4-RV.odt<br>odt-derived/11512-37904-3-RV.odt<br>odt-derived/11513-37906-3-RV.odt |
| warn: Unsupported inline node: draw:frame | 201 | iypt/2011_4_Breaking_spaghetti_Slovakia_MV_TK_MH_v2.odt<br>odt-derived/10358-39795-1-LE.odt<br>odt-derived/10611-55310-1-LE.odt<br>odt-derived/15761-53375-1-AT.odt |
| warn: Unsupported inline node: draw:custom-shape | 131 | odt-derived/10611-55310-1-LE.odt<br>odt-derived/17276-51376-4-RV.odt<br>odt-derived/19159-66544-3-RV.odt<br>odt-derived/20043-74994-5-RV.odt |
| warn: Unsupported block node: text:user-field-decls | 105 | odt-derived/11905-51532-1-CE.odt<br>odt-derived/14784-50749-1-ED.odt<br>odt-derived/16145-53256-1-AT.odt<br>odt-derived/17163-50171-1-LE.odt |
| warn: Unsupported inline node: text:sequence | 29 | odt-derived/17163-50171-1-LE.odt<br>odt-derived/19713-71392-2-RV.odt<br>odt-derived/21086-86780-1-LE.odt<br>odt-derived/21188-87578-1-LE.odt |
| warn: Unsupported inline node: draw:g | 28 | odt-derived/10494-34636-4-RV.odt<br>odt-derived/12236-39909-1-ED.odt<br>odt-derived/17469-52685-3-RV.odt<br>odt-derived/20043-74994-5-RV.odt |
| warn: Unsupported inline node: draw:line | 18 | odt-derived/14409-42195-1-CE.odt<br>odt-derived/20530-81353-2-ED.odt<br>odt-derived/20963-85620-1-LE.odt<br>odt-derived/25310-128220-2-ED.odt |
| warn: Unsupported inline node: text:list-item | 13 | odt-derived/18842-62462-1-LE.odt<br>odt-derived/22622-105638-1-ED.odt<br>odt-derived/26033-144162-1-SP.odt |
| warn: Unsupported inline node: draw:a | 11 | odt-derived/11584-47256-1-CE.odt<br>odt-derived/26552-141200-1-CE.odt |
| warn: Unsupported inline node: draw:rect | 4 | odt-derived/20530-81353-2-ED.odt |
| warn: Unsupported inline node: loext:content-control | 3 | odt-derived/25141-126565-2-ED.odt |
| warn: Image snapshot-<n>.svg not found [{"id":<n>,"title":"100000000000018A0000023AE256B50D.jpg","copyright":{"holder":false,"year":false,"freeToRead":true,"licenses":[]},"image":"Pictures/100000000000018A0000023AE256B50D.jpg","file_type":"image/jpeg","file":{},"width":5.<n>,"height":7.<n>,"checksum | 2 | odt-derived/20218-76797-3-RV.odt |
| warn: Unsupported block node: text:span | 2 | odt-derived/21201-87643-1-LE.odt |
| warn: Unsupported inline node: text:p | 2 | odt-derived/22622-105638-1-ED.odt |
| warn: Image snapshot-<n>.svg not found [{"id":<n>,"title":"1000000000000271000001D65BB46F21.png","copyright":{"holder":false,"year":false,"freeToRead":true,"licenses":[]},"image":"Pictures/1000000000000271000001D65BB46F21.png","file_type":"image/png","file":{},"width":6.<n>,"height":4.<n>,"checksum" | 1 | odt-derived/20960-85609-1-LE.odt |
| error: RangeError: Unknown node type: heading8 | 1 | odt-derived/21198-87632-1-LE.odt |
| warn: Image snapshot-<n>.svg not found [{"id":<n>,"title":"10000000000002E50000011A07872E61.png","copyright":{"holder":false,"year":false,"freeToRead":true,"licenses":[]},"image":"Pictures/10000000000002E50000011A07872E61.png","file_type":"image/png","file":{},"width":6.<n>,"height":2.<n>,"checksum" | 1 | odt-derived/27279-152300-1-ED.odt |
| warn: Image snapshot-<n>.svg not found [{"id":<n>,"title":"10000000000004620000031AC87B130C.jpg","copyright":{"holder":false,"year":false,"freeToRead":true,"licenses":[]},"image":"Pictures/10000000000004620000031AC87B130C.jpg","file_type":"image/jpeg","file":{},"width":6.<n>,"height":0,"checksum":0} | 1 | odt-derived/5252-11228-1-ED.odt |
| error: RangeError: Unknown node type: heading0 | 1 | pkp-jats/extracted/xmltests/bodyDocx/26339-141032-2-ED.docx |

## Text preservation

| Recall bucket | Files |
|---|---:|
| 1.000 (exact token match) | 425 |
| 0.995–0.999 (minor) | 260 |
| 0.98–0.995 | 173 |
| 0.90–0.98 | 134 |
| < 0.90 | 58 |
| 0 (no body text imported) | 0 |

### Worst text-recall files

| File | Format | Recall | Missing token samples | Flags |
|---|---|---:|---|---|
| iypt/2011_15_Slow_descent_Iran_HA_RMN_v2.docx | docx | 0.0022 | the×236, of×192, and×70, is×67, to×63, a×56 | text_loss_severe, images_missing, equations_missing, lists_missing, hyperlinks_missing, textboxes_present |
| iypt/2011_15_Slow_descent_Iran_HA_RMN_v1.docx | docx | 0.0257 | of×121, the×113, a×47, and×39, to×36, was×29 | text_loss_severe, images_missing, equations_missing, lists_missing, textboxes_present |
| iypt/2011_11_Fingerprints_Croatia_KK_v2.docx | docx | 0.0714 | the×167, of×79, and×56, angle×37, light×34, to×33 | text_loss_severe, images_partial, equations_partial, textboxes_present, ole_objects_present |
| iypt/2011_11_Fingerprints_Croatia_KK_v3.docx | docx | 0.2549 | the×145, of×65, and×46, light×38, angle×36, to×35 | text_loss_severe, images_partial, equations_partial, hyperlinks_missing, textboxes_present, ole_objects_present |
| iypt/2011_13_Light_bulb_Croatia_KK_v2.docx | docx | 0.2561 | the×99, of×56, light×34, a×30, and×27, is×26 | text_loss_severe, images_partial, equations_missing, textboxes_present, ole_objects_present |
| iypt/2011_4_Breaking_spaghetti_Belarus_SK_v1.docx | docx | 0.3570 | of×60, the×50, it×44, is×41, spaghetti×37, to×28 | text_loss_severe, headings_missing, images_partial, textboxes_present, ole_objects_present |
| iypt/2011_1_Adhesive_tape_Belarus_SK_v4.docx | docx | 0.3759 | the×105, of×59, is×55, to×41, and×32, tape×26 | text_loss_severe, headings_missing, textboxes_present, ole_objects_present |
| iypt/2011_1_Adhesive_tape_Belarus_SK_v2.docx | docx | 0.4388 | the×72, is×38, of×33, to×30, it×30, and×25 | text_loss_severe, headings_missing, images_partial, textboxes_present, ole_objects_present |
| iypt/2011_4_Breaking_spaghetti_Belarus_SK_s2_v2.docx | docx | 0.4438 | of×65, the×63, is×40, spaghetti×37, it×35, that×31 | text_loss_severe, headings_missing, textboxes_present, ole_objects_present |
| iypt/2011_4_Breaking_spaghetti_Belarus_SK_s2_v1.docx | docx | 0.4487 | of×61, the×59, is×36, spaghetti×35, it×35, that×29 | text_loss_severe, headings_missing, textboxes_present, ole_objects_present |
| iypt/2011_5_Car_Belarus_SK_v1.docx | docx | 0.4508 | the×61, of×43, we×27, it×26, to×25, and×23 | text_loss_severe, headings_missing, textboxes_present, ole_objects_present |
| iypt/2011_13_Light_bulb_Russia_AK_v1.docx | docx | 0.5891 | the×61, of×34, to×29, and×26, was×17, as×16 | text_loss_severe, images_partial, textboxes_present, charts_present, ole_objects_present |
| odt-derived/20470-79873-1-LE.odt | odt | 0.5960 | 0×359, 1×230, 2×179, 3×162, 4×154, 5×143 | text_loss_severe, headings_inflated, headers_footers_dropped, ole_objects_present, has_warnings |
| pkp-jats/extracted/xmltests/bodyDocx/20470-79873-1-LE.docx | docx | 0.5960 | 0×359, 1×230, 2×179, 3×162, 4×154, 5×143 | text_loss_severe, headers_footers_dropped, charts_present |
| iypt/2011_13_Light_bulb_Russia_AK_v2.docx | docx | 0.6240 | the×55, of×32, to×29, and×26, was×17, bulb×13 | text_loss_severe, images_partial, textboxes_present, charts_present, ole_objects_present |
| iypt/2010_9_Sticky_water_Belarus_SK_v1.docx | docx | 0.6284 | the×60, of×31, water×29, is×26, it×17, to×17 | text_loss_severe, headings_missing, textboxes_present, ole_objects_present |
| pkp-jats/extracted/xmltests/bodyDocx/23498-114787-1-ED.docx | docx | 0.6767 | et×48, al×48, microparticles×40, in×36, with×27, endothelial×24 | text_loss_severe, images_partial, citation_fields_partial |
| iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v2.docx | docx | 0.6814 | the×60, of×23, a×22, is×15, and×13, solenoid×11 | text_loss_severe, images_partial, equations_partial, textboxes_present |
| iypt/2010_16_Rotating_spring_Iran_RMN_v3.docx | docx | 0.6837 | the×73, of×28, to×19, spring×18, in×12, was×11 | text_loss_severe, equations_partial, textboxes_present, ole_objects_present |
| iypt/2011_5_Car_Iran_PZN_RMN_HA_v6.docx | docx | 0.6909 | the×92, of×34, to×24, a×23, and×20, figure×19 | text_loss_severe, images_partial, equations_partial, textboxes_present |
| pkp-jats/extracted/xmltests/bodyDocx/22920-111246-2-LE.docx | docx | 0.7045 | and×10, the×7, of×5, was×5, hands×3, were×3 | text_loss_severe, images_missing, textboxes_present, headers_footers_dropped |
| iypt/2011_5_Car_Iran_PZN_RMN_HA_v1.docx | docx | 0.7214 | the×74, of×29, energy×16, to×14, a×12, is×11 | text_loss_severe, images_partial, equations_partial, textboxes_present |
| iypt/2011_5_Car_Belarus_SK_v3.docx | docx | 0.7470 | the×43, of×30, to×16, energy×15, car×14, in×14 | text_loss_severe, headings_missing, images_partial, textboxes_present, ole_objects_present |
| iypt/2011_3_Bouncing_flame_Iran_RMN_HA_RA_v3.docx | docx | 0.7479 | the×78, of×26, to×18, and×16, flame×16, in×12 | text_loss_severe, images_partial, equations_partial, textboxes_present, ole_objects_present |
| iypt/2011_13_Light_bulb_Iran_RMN_ATZ_v3.docx | docx | 0.7557 | the×36, of×23, a×9, in×9, using×9, and×8 | text_loss_severe, images_partial, textboxes_present |
| iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx | docx | 0.7564 | the×44, rod×20, of×18, in×13, waves×11, to×11 | text_loss_severe, headings_partial, images_partial, equations_partial, hyperlinks_missing |
| iypt/2010_4_Soap_film_Georgia_AB_v2.docx | docx | 0.7607 | the×48, of×17, film×13, and×13, in×11, it×10 | text_loss_severe, images_partial, hyperlinks_partial, textboxes_present |
| pkp-jats/extracted/xmltests/bodyDocx/26380-147288-1-LE.docx | docx | 0.7723 | breastfeeding×12, and×12, of×9, j×7, a×5, knowledge×5 | text_loss_severe, citation_fields_missing, lists_partial, hyperlinks_missing, headers_footers_dropped |
| iypt/2010_6_Ice_Belarus_SK_v1.docx | docx | 0.7733 | the×18, of×15, to×13, wire×12, we×12, is×11 | text_loss_severe, headings_missing, images_partial, textboxes_present, ole_objects_present |
| pkp-jats/extracted/xmltests/bodyDocx/27388-154068-1-CE.docx | docx | 0.7775 | nodule×3, sister×3, mary×3, joseph×3, 5×3, of×2 | text_loss_severe, citation_fields_missing, hyperlinks_partial |
| iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v1.docx | docx | 0.7867 | the×22, a×14, of×8, is×7, solenoid×6, to×6 | text_loss_severe, images_partial, textboxes_present |
| pkp-jats/extracted/xmltests/bodyDocx/26220-141109-2-ED.docx | docx | 0.7958 | of×12, a×8, infarction×8, cortical×8, to×7, isolated×7 | text_loss_severe, citation_fields_missing |
| iypt/2011_1_Adhesive_tape_Iran_HA_HG_v1.docx | docx | 0.8056 | of×20, the×18, figure×9, adhesive×7, was×7, and×7 | text_loss_severe, images_partial, equations_partial, textboxes_present |
| pkp-jats/extracted/xmltests/bodyDocx/23402-113822-1-LE.docx | docx | 0.8105 | a×10, of×7, with×7, s×7, and×6, md×5 | text_loss_severe, citation_fields_partial, hyperlinks_partial |
| iypt/2010_6_Ice_Belarus_SK_s2_v1.docx | docx | 0.8301 | in×15, of×13, the×12, is×11, to×8, it×8 | text_loss_severe, headings_missing, textboxes_present, ole_objects_present |
| iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx | docx | 0.8304 | the×34, rod×18, in×12, of×11, waves×11, a×10 | text_loss_severe, headings_partial, images_partial, equations_partial, hyperlinks_partial, textboxes_present |
| iypt/2011_12_Levitating_spinner_Iran_ATZ_RMN_v2.docx | docx | 0.8357 | the×26, and×14, in×10, of×9, a×6, force×6 | text_loss_severe, images_partial, equations_partial, textboxes_present |
| pkp-jats/extracted/xmltests/bodyDocx/24835-122870-1-LE.docx | docx | 0.8366 | the×12, of×10, a×9, m×9, and×8, j×7 | text_loss_severe, citation_fields_missing, hyperlinks_partial |
| pkp-jats/extracted/xmltests/bodyDocx/23114-121817-1-ED.docx | docx | 0.8446 | and×15, the×14, for×11, in×11, a×10, j×9 | text_loss_severe, headings_missing, images_partial, equations_partial, tracked_changes_partial, citation_fields_missing, hyperlinks_partial, textboxes_present |
| odt-derived/15896-57002-1-CE.odt | odt | 0.8448 | 0×28, 2×21, 1×21, 3×17, 5×17, 4×14 | text_loss_severe, headings_inflated, tables_missing, textboxes_present, headers_footers_dropped, has_warnings |

## Issue / loss flag summary

| Flag | Files | Examples |
|---|---:|---|
| has_warnings | 532 | iypt/2011_4_Breaking_spaghetti_Slovakia_MV_TK_MH_v2.odt<br>odt-derived/10358-39795-1-LE.odt<br>odt-derived/10494-34636-4-RV.odt<br>odt-derived/10611-55310-1-LE.odt |
| headers_footers_dropped | 529 | iypt/2011_1_Adhesive_tape_Austria_KE_v1.docx<br>odt-derived/10358-39795-1-LE.odt<br>odt-derived/10494-34636-4-RV.odt<br>odt-derived/10611-55310-1-LE.odt |
| headings_inflated | 361 | iypt/2011_4_Breaking_spaghetti_Slovakia_MV_TK_MH_v2.odt<br>odt-derived/10358-39795-1-LE.odt<br>odt-derived/10494-34636-4-RV.odt<br>odt-derived/10611-55310-1-LE.odt |
| text_loss_minor | 173 | odt-derived/10611-55310-1-LE.odt<br>odt-derived/11584-47256-1-CE.odt<br>odt-derived/12236-39909-1-ED.odt<br>odt-derived/14870-51016-1-ED.odt |
| text_loss | 134 | iypt/2010_17_Kelvin's_dropper_Georgia_AB_v1.docx<br>iypt/2010_17_Kelvin's_dropper_Georgia_AB_v2.docx<br>iypt/2010_4_Soap_film_Georgia_AB_v1.docx<br>iypt/2011_1_Adhesive_tape_Croatia_NB_v1.docx |
| images_partial | 118 | iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v1.docx<br>iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v2.docx<br>iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx<br>iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx |
| textboxes_present | 95 | iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v1.docx<br>iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v2.docx<br>iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx<br>iypt/2010_16_Rotating_spring_Iran_RMN_v3.docx |
| headings_missing | 88 | iypt/2010_6_Ice_Belarus_SK_s2_v1.docx<br>iypt/2010_6_Ice_Belarus_SK_s2_v2.docx<br>iypt/2010_6_Ice_Belarus_SK_v1.docx<br>iypt/2010_9_Sticky_water_Belarus_SK_v1.docx |
| citation_fields_partial | 82 | pkp-jats/extracted/xmltests/bodyDocx/11905-51532-1-CE.docx<br>pkp-jats/extracted/xmltests/bodyDocx/16145-53256-1-AT.docx<br>pkp-jats/extracted/xmltests/bodyDocx/18204-56301-1-LE.docx<br>pkp-jats/extracted/xmltests/bodyDocx/18567-59568-1-LE.docx |
| text_loss_severe | 58 | iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v1.docx<br>iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v2.docx<br>iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx<br>iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx |
| images_missing | 53 | iypt/2011_15_Slow_descent_Iran_HA_RMN_v1.docx<br>iypt/2011_15_Slow_descent_Iran_HA_RMN_v2.docx<br>odt-derived/10611-55310-1-LE.odt<br>odt-derived/11584-47256-1-CE.odt |
| ole_objects_present | 52 | iypt/2010_16_Rotating_spring_Iran_RMN_v3.docx<br>iypt/2010_6_Ice_Belarus_SK_s2_v1.docx<br>iypt/2010_6_Ice_Belarus_SK_s2_v2.docx<br>iypt/2010_6_Ice_Belarus_SK_v1.docx |
| hyperlinks_partial | 50 | iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx<br>iypt/2010_17_Kelvin's_dropper_Georgia_AB_v2.docx<br>iypt/2010_4_Soap_film_Georgia_AB_v2.docx<br>odt-derived/11584-47256-1-CE.odt |
| hyperlinks_missing | 42 | iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx<br>iypt/2010_17_Kelvin's_dropper_Georgia_AB_v1.docx<br>iypt/2010_4_Soap_film_Georgia_AB_v1.docx<br>iypt/2011_11_Fingerprints_Croatia_KK_v3.docx |
| headings_partial | 40 | iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx<br>iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx<br>odt-derived/19909-73614-2-RV.odt<br>odt-derived/23233-116265-1-AT.odt |
| citation_fields_missing | 26 | pkp-jats/extracted/xmltests/bodyDocx/10494-34636-4-RV.docx<br>pkp-jats/extracted/xmltests/bodyDocx/14870-51016-1-ED.docx<br>pkp-jats/extracted/xmltests/bodyDocx/17469-52685-3-RV.docx<br>pkp-jats/extracted/xmltests/bodyDocx/18701-63288-1-CE.docx |
| equations_partial | 19 | iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v2.docx<br>iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx<br>iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx<br>iypt/2010_16_Rotating_spring_Iran_RMN_v3.docx |
| charts_present | 19 | iypt/2011_13_Light_bulb_Russia_AK_v1.docx<br>iypt/2011_13_Light_bulb_Russia_AK_v2.docx<br>pkp-jats/extracted/xmltests/bodyDocx/17469-52685-3-RV.docx<br>pkp-jats/extracted/xmltests/bodyDocx/20218-76797-3-RV.docx |
| lists_partial | 14 | odt-derived/24442-123268-1-LE.odt<br>odt-derived/25820-133210-2-RV.odt<br>odt-derived/4276-7570-2-LE.odt<br>pkp-jats/extracted/xmltests/bodyDocx/17507-53247-3-RV.docx |
| tables_partial | 9 | odt-derived/21115-86986-1-LE.odt<br>odt-derived/21520-91213-1-LE.odt<br>odt-derived/22484-103832-1-ED.odt<br>odt-derived/24338-118343-2-RV.odt |
| lists_missing | 8 | iypt/2011_15_Slow_descent_Iran_HA_RMN_v1.docx<br>iypt/2011_15_Slow_descent_Iran_HA_RMN_v2.docx<br>odt-derived/24839-122802-2-RV.odt<br>pkp-jats/extracted/xmltests/bodyDocx/14870-51016-1-ED.docx |
| tracked_changes_partial | 8 | pkp-jats/extracted/xmltests/bodyDocx/10494-34636-4-RV.docx<br>pkp-jats/extracted/xmltests/bodyDocx/16145-53256-1-AT.docx<br>pkp-jats/extracted/xmltests/bodyDocx/22484-103832-1-ED.docx<br>pkp-jats/extracted/xmltests/bodyDocx/23114-121817-1-ED.docx |
| import_failed | 7 | odt-derived/21198-87632-1-LE.odt<br>pkp-jats/extracted/xmltests/bodyDocx/18585-59779-1-LE.docx<br>pkp-jats/extracted/xmltests/bodyDocx/21426-90301-2-RV.docx<br>pkp-jats/extracted/xmltests/bodyDocx/25856-140782-1-ED.docx |
| equations_missing | 6 | iypt/2011_13_Light_bulb_Croatia_KK_v2.docx<br>iypt/2011_15_Slow_descent_Iran_HA_RMN_v1.docx<br>iypt/2011_15_Slow_descent_Iran_HA_RMN_v2.docx<br>odt-derived/19281-70091-1-ED.odt |
| smartart_present | 5 | pkp-jats/extracted/xmltests/bodyDocx/21114-86979-1-LE.docx<br>pkp-jats/extracted/xmltests/bodyDocx/21201-87643-1-LE.docx<br>pkp-jats/extracted/xmltests/bodyDocx/22875-106385-1-CE.docx<br>pkp-jats/extracted/xmltests/bodyDocx/27008-145765-1-LE.docx |
| tables_missing | 4 | odt-derived/15896-57002-1-CE.odt<br>odt-derived/23118-106028-2-ED.odt<br>odt-derived/24966-149081-1-LE.odt<br>odt-derived/26916-156605-2-LE.odt |
| comments_partial | 4 | odt-derived/18968-63868-1-LE.odt<br>odt-derived/19837-72822-1-LE.odt<br>odt-derived/23833-112741-1-CE.odt<br>odt-derived/25141-126565-2-ED.odt |
| footnotes_endnotes_partial | 3 | odt-derived/28479-159698-1-LE.odt<br>pkp-jats/extracted/xmltests/bodyDocx/21627-92393-2-LE.docx<br>pkp-jats/extracted/xmltests/bodyDocx/6373-17346-1-CE.docx |
| invalid_input_file | 1 | iypt/2011_8_Domino_amplifier_Iran_ATZ_answers.docx |

## Details by loss category

### Files that failed to import (7 files)

| File | Details |
|---|---|
| odt-derived/21198-87632-1-LE.odt | Unknown node type: heading8 |
| pkp-jats/extracted/xmltests/bodyDocx/18585-59779-1-LE.docx | Cannot read properties of undefined (reading 'text') |
| pkp-jats/extracted/xmltests/bodyDocx/21426-90301-2-RV.docx | Cannot read properties of undefined (reading 'text') |
| pkp-jats/extracted/xmltests/bodyDocx/25856-140782-1-ED.docx | Cannot read properties of undefined (reading 'text') |
| pkp-jats/extracted/xmltests/bodyDocx/26339-141032-2-ED.docx | Unknown node type: heading0 |
| pkp-jats/extracted/xmltests/bodyDocx/27858-160826-1-ED.docx | Cannot read properties of undefined (reading 'text') |
| pkp-jats/extracted/xmltests/bodyDocx/5252-11228-1-ED.docx | Cannot read properties of undefined (reading 'text') |

### Files whose input archive is corrupt/invalid (1 files)

| File | Details |
|---|---|
| iypt/2011_8_Domino_amplifier_Iran_ATZ_answers.docx | Corrupted zip: can't find end of central directory |

### Severe text loss (recall < 0.90) (58 files)

| File | Recall | Missing token samples |
|---|---:|---|
| iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v1.docx | 0.7867 | the×22, a×14, of×8, is×7, solenoid×6, to×6 |
| iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v2.docx | 0.6814 | the×60, of×23, a×22, is×15, and×13, solenoid×11 |
| iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx | 0.7564 | the×44, rod×20, of×18, in×13, waves×11, to×11 |
| iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx | 0.8304 | the×34, rod×18, in×12, of×11, waves×11, a×10 |
| iypt/2010_16_Rotating_spring_Iran_RMN_v3.docx | 0.6837 | the×73, of×28, to×19, spring×18, in×12, was×11 |
| iypt/2010_4_Soap_film_Georgia_AB_v2.docx | 0.7607 | the×48, of×17, film×13, and×13, in×11, it×10 |
| iypt/2010_6_Ice_Belarus_SK_s2_v1.docx | 0.8301 | in×15, of×13, the×12, is×11, to×8, it×8 |
| iypt/2010_6_Ice_Belarus_SK_s2_v2.docx | 0.8519 | in×15, the×14, is×11, it×11, of×10, ice×8 |
| iypt/2010_6_Ice_Belarus_SK_v1.docx | 0.7733 | the×18, of×15, to×13, wire×12, we×12, is×11 |
| iypt/2010_9_Sticky_water_Belarus_SK_v1.docx | 0.6284 | the×60, of×31, water×29, is×26, it×17, to×17 |
| iypt/2011_1_Adhesive_tape_Belarus_SK_v2.docx | 0.4388 | the×72, is×38, of×33, to×30, it×30, and×25 |
| iypt/2011_1_Adhesive_tape_Belarus_SK_v4.docx | 0.3759 | the×105, of×59, is×55, to×41, and×32, tape×26 |
| iypt/2011_1_Adhesive_tape_Iran_HA_HG_v1.docx | 0.8056 | of×20, the×18, figure×9, adhesive×7, was×7, and×7 |
| iypt/2011_1_Adhesive_tape_Iran_HA_HG_v2.docx | 0.8995 | the×22, of×19, and×9, figure×8, adhesive×7, tape×5 |
| iypt/2011_11_Fingerprints_Croatia_KK_v2.docx | 0.0714 | the×167, of×79, and×56, angle×37, light×34, to×33 |
| iypt/2011_11_Fingerprints_Croatia_KK_v3.docx | 0.2549 | the×145, of×65, and×46, light×38, angle×36, to×35 |
| iypt/2011_12_Levitating_spinner_Iran_ATZ_RMN_v1.docx | 0.8909 | in×10, figure×7, of×6, the×5, force×5, s×5 |
| iypt/2011_12_Levitating_spinner_Iran_ATZ_RMN_v2.docx | 0.8357 | the×26, and×14, in×10, of×9, a×6, force×6 |
| iypt/2011_13_Light_bulb_Croatia_KK_v2.docx | 0.2561 | the×99, of×56, light×34, a×30, and×27, is×26 |
| iypt/2011_13_Light_bulb_Iran_RMN_ATZ_v3.docx | 0.7557 | the×36, of×23, a×9, in×9, using×9, and×8 |
| iypt/2011_13_Light_bulb_Russia_AK_v1.docx | 0.5891 | the×61, of×34, to×29, and×26, was×17, as×16 |
| iypt/2011_13_Light_bulb_Russia_AK_v2.docx | 0.6240 | the×55, of×32, to×29, and×26, was×17, bulb×13 |
| iypt/2011_15_Slow_descent_Iran_HA_RMN_v1.docx | 0.0257 | of×121, the×113, a×47, and×39, to×36, was×29 |
| iypt/2011_15_Slow_descent_Iran_HA_RMN_v2.docx | 0.0022 | the×236, of×192, and×70, is×67, to×63, a×56 |
| iypt/2011_3_Bouncing_flame_Iran_RMN_HA_RA_v3.docx | 0.7479 | the×78, of×26, to×18, and×16, flame×16, in×12 |
… and 33 more (see issues JSON).

### Noticeable text loss (recall < 0.98) (134 files)

| File | Recall | Missing token samples |
|---|---:|---|
| iypt/2010_17_Kelvin's_dropper_Georgia_AB_v1.docx | 0.9766 | s×2, barnaveli×2, the×2, voltage×2, we×2, no×1 |
| iypt/2010_17_Kelvin's_dropper_Georgia_AB_v2.docx | 0.9388 | the×9, drop×6, of×4, s×3, in×3, 1×3 |
| iypt/2010_4_Soap_film_Georgia_AB_v1.docx | 0.9293 | the×8, of×5, was×5, soap×4, film×4, charged×4 |
| iypt/2011_1_Adhesive_tape_Croatia_NB_v1.docx | 0.9481 | the×5, and×5, tape×4, this×3, is×3, of×2 |
| iypt/2011_1_Adhesive_tape_Croatia_NB_v2.docx | 0.9322 | the×5, tape×4, on×4, and×4, aluminium×4, for×4 |
| iypt/2011_4_Breaking_spaghetti_Belarus2_YP_answers_2.docx | 0.9500 | of×4, height×2, breaking×2, figure×2, frequency×2, vs×2 |
| iypt/2011_5_Car_Brazil_BCS_v1.docx | 0.9507 | the×8, of×5, to×4, scale×4, and×3, a×2 |
| iypt/2011_5_Car_Brazil_BCS_v3.docx | 0.9291 | the×13, of×7, to×6, scale×4, and×3, in×3 |
| iypt/2011_5_Car_Croatia_NB_v1.docx | 0.9260 | and×6, the×4, energy×4, figure×4, of×3, for×3 |
| iypt/2011_8_Domino_amplifier_Iran_ATZ_supplementary_document.docx | 0.9698 | the×2, is×2, modeling×1, physical×1, 1×1, equation×1 |
| iypt/2011_8_Domino_amplifier_Iran_ATZ_v3.docx | 0.9680 | energy×4, domino×3, experiment×3, a×2, 1×2, dominoes×2 |
| odt-derived/10494-34636-4-RV.odt | 0.9795 | excluded×5, treatments×4, treatment×3, or×3, patients×2, no×2 |
| odt-derived/14409-42195-1-CE.odt | 0.9759 | for×14, garmanns×10, sommer×8, og×4, 2009×4, av×3 |
| odt-derived/17276-51376-4-RV.odt | 0.9635 | 1×8, 17276×4, sp×4, tif×4, 51372×1, 51373×1 |
| odt-derived/17469-52685-3-RV.odt | 0.9728 | 00×40, events×4, a×2, hyperglycemic×2, hypoglycemic×2, b×2 |
| odt-derived/18567-59568-1-LE.odt | 0.9752 | de×3, ouwehand×2, van×2, okawa×2, lahtinen×1, joint×1 |
| odt-derived/18636-67025-3-ED.odt | 0.9789 | lilburn×2, tamura×2, 1×1, 2×1, 3×1, 7×1 |
| odt-derived/19007-64567-1-LE.odt | 0.9793 | bravo×2, 1×1, 5×1, 6×1, 7×1, 8×1 |
| odt-derived/19713-71392-2-RV.odt | 0.9790 | 1×2, 2×2, a×1, 3×1, 5×1, 6×1 |
| odt-derived/19870-73774-3-ED.odt | 0.9782 | 1×1, 2×1, 3×1, 5×1, 6×1, 7×1 |
| odt-derived/20043-74994-5-RV.odt | 0.9656 | obstruction×3, 3×3, harjit×2, and×2, 4×2, c×2 |
| odt-derived/20443-79509-1-LE.odt | 0.9768 | ministry×4, lan×2, phuong×2, xuan×2, 8×1, 2×1 |
| odt-derived/20963-85620-1-LE.odt | 0.9759 | i×6, å×6, svar×6, av×5, grunnleggende×4, grad×4 |
| odt-derived/21115-86986-1-LE.odt | 0.9382 | 2×10, 7×8, 8×8, 3×7, 0×7, 5×7 |
| odt-derived/21320-89328-1-LE.odt | 0.9641 | 0×39 |
… and 109 more (see issues JSON).

### Heading structure lost (88 files)

| File | Source → Fidus counts |
|---|---|
| iypt/2010_6_Ice_Belarus_SK_s2_v1.docx | 2 → 0 |
| iypt/2010_6_Ice_Belarus_SK_s2_v2.docx | 2 → 0 |
| iypt/2010_6_Ice_Belarus_SK_v1.docx | 2 → 0 |
| iypt/2010_9_Sticky_water_Belarus_SK_v1.docx | 2 → 0 |
| iypt/2011_1_Adhesive_tape_Austria_KE_v1.docx | 1 → 0 |
| iypt/2011_1_Adhesive_tape_Austria_KE_v3.docx | 2 → 0 |
| iypt/2011_1_Adhesive_tape_Belarus_SK_v2.docx | 3 → 0 |
| iypt/2011_1_Adhesive_tape_Belarus_SK_v4.docx | 3 → 0 |
| iypt/2011_4_Breaking_spaghetti_Belarus_SK_s2_v1.docx | 2 → 0 |
| iypt/2011_4_Breaking_spaghetti_Belarus_SK_s2_v2.docx | 2 → 0 |
| iypt/2011_4_Breaking_spaghetti_Belarus_SK_v1.docx | 2 → 0 |
| iypt/2011_5_Car_Belarus_SK_v1.docx | 2 → 0 |
| iypt/2011_5_Car_Belarus_SK_v3.docx | 2 → 0 |
| odt-derived/24720-121916-1-LE.odt | 1 → 0 |
| odt-derived/28543-160413-2-LE.odt | 1 → 0 |
| odt-derived/28544-160416-1-CE.odt | 1 → 0 |
| odt-derived/28545-160421-1-CE.odt | 1 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/10358-39795-1-LE.docx | 2 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/10611-55310-1-LE.docx | 1 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/17163-50171-1-LE.docx | 16 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/18381-62869-1-ED.docx | 4 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/18833-62385-1-LE.docx | 19 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/19182-67652-1-LE.docx | 4 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/19228-67627-2-RV.docx | 1 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/19375-81948-6-ED.docx | 8 → 0 |
… and 63 more (see issues JSON).

### Headings over-detected (paragraphs turned into headings) (361 files)

| File | Source headings → Fidus headings |
|---|---|
| iypt/2011_4_Breaking_spaghetti_Slovakia_MV_TK_MH_v2.odt | 0 → 16 |
| odt-derived/10358-39795-1-LE.odt | 2 → 103 |
| odt-derived/10494-34636-4-RV.odt | 0 → 139 |
| odt-derived/10611-55310-1-LE.odt | 1 → 20 |
| odt-derived/11512-37904-3-RV.odt | 0 → 21 |
| odt-derived/11513-37906-3-RV.odt | 0 → 79 |
| odt-derived/11584-47256-1-CE.odt | 1 → 54 |
| odt-derived/11905-51532-1-CE.odt | 0 → 79 |
| odt-derived/12169-49963-1-LE.odt | 0 → 303 |
| odt-derived/12236-39909-1-ED.odt | 0 → 30 |
| odt-derived/14870-51016-1-ED.odt | 0 → 61 |
| odt-derived/15366-56374-1-ED.odt | 0 → 4 |
| odt-derived/15761-53375-1-AT.odt | 0 → 109 |
| odt-derived/15895-46314-1-CE.odt | 0 → 3 |
| odt-derived/15896-57002-1-CE.odt | 0 → 123 |
| odt-derived/16145-53256-1-AT.odt | 0 → 4 |
| odt-derived/17163-50171-1-LE.odt | 16 → 48 |
| odt-derived/17217-50465-4-RV.odt | 0 → 4 |
| odt-derived/17218-64803-1-ED.odt | 2 → 42 |
| odt-derived/17276-51376-4-RV.odt | 0 → 5 |
| odt-derived/17361-52215-3-RV.odt | 0 → 91 |
| odt-derived/17469-52685-3-RV.odt | 0 → 461 |
| odt-derived/18148-59273-1-LE.odt | 0 → 133 |
| odt-derived/18154-55737-1-CE.odt | 0 → 133 |
| odt-derived/18191-58929-1-CE.odt | 0 → 17 |
… and 336 more (see issues JSON).

### Tables lost (4 files)

| File | Source → Fidus counts |
|---|---|
| odt-derived/15896-57002-1-CE.odt | 2 → 0 |
| odt-derived/23118-106028-2-ED.odt | 1 → 0 |
| odt-derived/24966-149081-1-LE.odt | 2 → 0 |
| odt-derived/26916-156605-2-LE.odt | 1 → 0 |

### Some tables lost/merged (9 files)

| File | Source → Fidus counts |
|---|---|
| odt-derived/21115-86986-1-LE.odt | 3 → 2 |
| odt-derived/21520-91213-1-LE.odt | 3 → 1 |
| odt-derived/22484-103832-1-ED.odt | 2 → 1 |
| odt-derived/24338-118343-2-RV.odt | 2 → 1 |
| odt-derived/24442-123268-1-LE.odt | 2 → 1 |
| odt-derived/26915-144881-2-RV.odt | 3 → 2 |
| odt-derived/4276-7570-2-LE.odt | 5 → 4 |
| pkp-jats/extracted/xmltests/bodyDocx/21520-91213-1-LE.docx | 3 → 1 |
| pkp-jats/extracted/xmltests/bodyDocx/24442-123268-1-LE.docx | 2 → 1 |

### Images lost (53 files)

| File | Source → Fidus counts |
|---|---|
| iypt/2011_15_Slow_descent_Iran_HA_RMN_v1.docx | 24 → 0 |
| iypt/2011_15_Slow_descent_Iran_HA_RMN_v2.docx | 30 → 0 |
| odt-derived/10611-55310-1-LE.odt | 1 → 0 |
| odt-derived/11584-47256-1-CE.odt | 2 → 0 |
| odt-derived/15761-53375-1-AT.odt | 2 → 0 |
| odt-derived/19159-66544-3-RV.odt | 2 → 0 |
| odt-derived/19182-67652-1-LE.odt | 11 → 0 |
| odt-derived/19231-79728-1-ED.odt | 1 → 0 |
| odt-derived/19281-70091-1-ED.odt | 21 → 0 |
| odt-derived/20354-78538-3-RV.odt | 2 → 0 |
| odt-derived/20458-79662-1-LE.odt | 2 → 0 |
| odt-derived/20593-83931-1-LE.odt | 1 → 0 |
| odt-derived/20732-83414-3-RV.odt | 2 → 0 |
| odt-derived/21114-86979-1-LE.odt | 2 → 0 |
| odt-derived/21199-87637-1-LE.odt | 2 → 0 |
| odt-derived/21201-87643-1-LE.odt | 3 → 0 |
| odt-derived/21215-87743-1-LE.odt | 1 → 0 |
| odt-derived/21520-91213-1-LE.odt | 3 → 0 |
| odt-derived/21627-92393-2-LE.odt | 2 → 0 |
| odt-derived/22920-111246-2-LE.odt | 3 → 0 |
| odt-derived/23013-107007-1-ED.odt | 2 → 0 |
| odt-derived/23288-107366-1-ED.odt | 1 → 0 |
| odt-derived/23438-135482-1-AT.odt | 1 → 0 |
| odt-derived/24777-152320-2-LE.odt | 1 → 0 |
| odt-derived/25334-128362-2-RV.odt | 1 → 0 |
… and 28 more (see issues JSON).

### Some images lost (118 files)

| File | Source → Fidus counts |
|---|---|
| iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v1.docx | 17 → 7 |
| iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v2.docx | 19 → 7 |
| iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx | 18 → 14 |
| iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx | 20 → 15 |
| iypt/2010_17_Kelvin's_dropper_Georgia_AB_v1.docx | 7 → 4 |
| iypt/2010_17_Kelvin's_dropper_Georgia_AB_v2.docx | 7 → 4 |
| iypt/2010_4_Soap_film_Georgia_AB_v1.docx | 11 → 6 |
| iypt/2010_4_Soap_film_Georgia_AB_v2.docx | 11 → 9 |
| iypt/2010_6_Ice_Belarus_SK_v1.docx | 11 → 10 |
| iypt/2011_1_Adhesive_tape_Austria_KE_v1.docx | 12 → 10 |
| iypt/2011_1_Adhesive_tape_Austria_KE_v3.docx | 13 → 11 |
| iypt/2011_1_Adhesive_tape_Belarus_SK_v2.docx | 15 → 14 |
| iypt/2011_1_Adhesive_tape_Croatia_NB_v1.docx | 21 → 10 |
| iypt/2011_1_Adhesive_tape_Croatia_NB_v2.docx | 21 → 8 |
| iypt/2011_1_Adhesive_tape_Iran_HA_HG_v1.docx | 20 → 6 |
| iypt/2011_1_Adhesive_tape_Iran_HA_HG_v2.docx | 23 → 6 |
| iypt/2011_11_Fingerprints_Croatia_KK_v2.docx | 12 → 6 |
| iypt/2011_11_Fingerprints_Croatia_KK_v3.docx | 15 → 6 |
| iypt/2011_12_Levitating_spinner_Iran_ATZ_RMN_v1.docx | 36 → 6 |
| iypt/2011_12_Levitating_spinner_Iran_ATZ_RMN_v2.docx | 18 → 4 |
| iypt/2011_13_Light_bulb_Croatia_KK_v2.docx | 10 → 4 |
| iypt/2011_13_Light_bulb_Iran_RMN_ATZ_v3.docx | 10 → 9 |
| iypt/2011_13_Light_bulb_Russia_AK_v1.docx | 14 → 9 |
| iypt/2011_13_Light_bulb_Russia_AK_v2.docx | 14 → 8 |
| iypt/2011_3_Bouncing_flame_Iran_RMN_HA_RA_v3.docx | 16 → 6 |
… and 93 more (see issues JSON).

### Some footnotes/endnotes lost (3 files)

| File | Source → Fidus counts |
|---|---|
| odt-derived/28479-159698-1-LE.odt | 2 → 1 |
| pkp-jats/extracted/xmltests/bodyDocx/21627-92393-2-LE.docx | 45 → 44 |
| pkp-jats/extracted/xmltests/bodyDocx/6373-17346-1-CE.docx | 15 → 14 |

### Equations lost (6 files)

| File | Source → Fidus counts |
|---|---|
| iypt/2011_13_Light_bulb_Croatia_KK_v2.docx | 22 → 0 |
| iypt/2011_15_Slow_descent_Iran_HA_RMN_v1.docx | 2 → 0 |
| iypt/2011_15_Slow_descent_Iran_HA_RMN_v2.docx | 13 → 0 |
| odt-derived/19281-70091-1-ED.odt | 21 → 0 |
| odt-derived/23114-121817-1-ED.odt | 2 → 0 |
| odt-derived/5252-11228-1-ED.odt | 3 → 0 |

### Some equations lost (19 files)

| File | Source → Fidus counts |
|---|---|
| iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v2.docx | 22 → 19 |
| iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx | 25 → 24 |
| iypt/2010_13_Shrieking_rod_Georgia_AB_v2.docx | 25 → 24 |
| iypt/2010_16_Rotating_spring_Iran_RMN_v3.docx | 8 → 7 |
| iypt/2010_17_Kelvin's_dropper_Georgia_AB_v1.docx | 18 → 17 |
| iypt/2010_4_Soap_film_Georgia_AB_v1.docx | 9 → 8 |
| iypt/2011_1_Adhesive_tape_Croatia_NB_v1.docx | 23 → 21 |
| iypt/2011_1_Adhesive_tape_Iran_HA_HG_v1.docx | 10 → 8 |
| iypt/2011_1_Adhesive_tape_Iran_HA_HG_v2.docx | 29 → 27 |
| iypt/2011_11_Fingerprints_Croatia_KK_v2.docx | 17 → 1 |
| iypt/2011_11_Fingerprints_Croatia_KK_v3.docx | 18 → 4 |
| iypt/2011_12_Levitating_spinner_Iran_ATZ_RMN_v2.docx | 7 → 6 |
| iypt/2011_3_Bouncing_flame_Iran_RMN_HA_RA_v3.docx | 21 → 16 |
| iypt/2011_4_Breaking_spaghetti_Iran_HG_HA_v1.docx | 29 → 20 |
| iypt/2011_4_Breaking_spaghetti_Iran_HG_HA_v2.docx | 29 → 20 |
| iypt/2011_5_Car_Croatia_NB_v2.docx | 49 → 40 |
| iypt/2011_5_Car_Iran_PZN_RMN_HA_v1.docx | 4 → 3 |
| iypt/2011_5_Car_Iran_PZN_RMN_HA_v6.docx | 50 → 8 |
| pkp-jats/extracted/xmltests/bodyDocx/23114-121817-1-ED.docx | 2 → 1 |

### Some comments lost (4 files)

| File | Source → Fidus counts |
|---|---|
| odt-derived/18968-63868-1-LE.odt | 3 → 2 |
| odt-derived/19837-72822-1-LE.odt | 6 → 5 |
| odt-derived/23833-112741-1-CE.odt | 3 → 2 |
| odt-derived/25141-126565-2-ED.odt | 22 → 18 |

### Citation fields lost (26 files)

| File | Source → Fidus counts |
|---|---|
| pkp-jats/extracted/xmltests/bodyDocx/10494-34636-4-RV.docx | 4 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/14870-51016-1-ED.docx | 10 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/17469-52685-3-RV.docx | 15 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/18701-63288-1-CE.docx | 30 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/19081-65498-1-CE.docx | 60 → 0 |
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
| pkp-jats/extracted/xmltests/bodyDocx/26220-141109-2-ED.docx | 9 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/26380-147288-1-LE.docx | 2 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/27008-145765-1-LE.docx | 1 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/27133-157251-1-LE.docx | 12 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/27388-154068-1-CE.docx | 7 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/27429-154313-1-LE.docx | 1 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/28545-160421-1-CE.docx | 1 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/6325-16794-1-LE.docx | 2 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/8435-27274-3-RV.docx | 17 → 0 |
… and 1 more (see issues JSON).

### List formatting lost (8 files)

| File | Source → Fidus counts |
|---|---|
| iypt/2011_15_Slow_descent_Iran_HA_RMN_v1.docx | 5 → 0 |
| iypt/2011_15_Slow_descent_Iran_HA_RMN_v2.docx | 6 → 0 |
| odt-derived/24839-122802-2-RV.odt | 11 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/14870-51016-1-ED.docx | 11 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/22803-101926-2-RV.docx | 4 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/27144-153300-1-ED.docx | 6 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/27241-152276-1-ED.docx | 9 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/28004-162182-1-ED.docx | 3 → 0 |

### Some list formatting lost (14 files)

| File | Source → Fidus counts |
|---|---|
| odt-derived/24442-123268-1-LE.odt | 25 → 23 |
| odt-derived/25820-133210-2-RV.odt | 41 → 10 |
| odt-derived/4276-7570-2-LE.odt | 8 → 7 |
| pkp-jats/extracted/xmltests/bodyDocx/17507-53247-3-RV.docx | 12 → 8 |
| pkp-jats/extracted/xmltests/bodyDocx/18424-60401-2-ED.docx | 10 → 4 |
| pkp-jats/extracted/xmltests/bodyDocx/19909-73614-2-RV.docx | 11 → 9 |
| pkp-jats/extracted/xmltests/bodyDocx/21684-110178-1-ED.docx | 11 → 3 |
| pkp-jats/extracted/xmltests/bodyDocx/22622-105638-1-ED.docx | 17 → 16 |
| pkp-jats/extracted/xmltests/bodyDocx/23143-106394-1-AT.docx | 11 → 10 |
| pkp-jats/extracted/xmltests/bodyDocx/24442-123268-1-LE.docx | 25 → 24 |
| pkp-jats/extracted/xmltests/bodyDocx/24839-122802-2-RV.docx | 11 → 1 |
| pkp-jats/extracted/xmltests/bodyDocx/25583-130783-1-ED.docx | 10 → 8 |
| pkp-jats/extracted/xmltests/bodyDocx/26110-145132-1-ED.docx | 10 → 3 |
| pkp-jats/extracted/xmltests/bodyDocx/26380-147288-1-LE.docx | 24 → 10 |

### Hyperlinks lost (42 files)

| File | Source → Fidus counts |
|---|---|
| iypt/2010_13_Shrieking_rod_Georgia_AB_v1.docx | 1 → 0 |
| iypt/2010_17_Kelvin's_dropper_Georgia_AB_v1.docx | 1 → 0 |
| iypt/2010_4_Soap_film_Georgia_AB_v1.docx | 1 → 0 |
| iypt/2011_11_Fingerprints_Croatia_KK_v3.docx | 3 → 0 |
| iypt/2011_15_Slow_descent_Iran_HA_RMN_v2.docx | 3 → 0 |
| odt-derived/21314-89252-1-LE.odt | 1 → 0 |
| odt-derived/21612-98013-1-ED.odt | 5 → 0 |
| odt-derived/23742-116783-1-SP.odt | 6 → 0 |
| odt-derived/23828-116810-1-ED.odt | 8 → 0 |
| odt-derived/26422-141626-1-ED.odt | 1 → 0 |
| odt-derived/27328-147850-1-CE.odt | 1 → 0 |
| odt-derived/7216-20291-1-CE.odt | 1 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/16145-53256-1-AT.docx | 54 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/18204-56301-1-LE.docx | 12 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/18636-67025-3-ED.docx | 30 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/18642-60600-1-LE.docx | 13 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/19000-70021-1-CE.docx | 25 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/19713-71392-2-RV.docx | 14 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/19837-72822-1-LE.docx | 36 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/20241-76952-1-CE.docx | 11 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/20443-79509-1-LE.docx | 19 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/20919-85285-1-LE.docx | 15 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/20960-85609-1-LE.docx | 14 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/21841-100576-1-ED.docx | 10 → 0 |
| pkp-jats/extracted/xmltests/bodyDocx/22484-103832-1-ED.docx | 38 → 0 |
… and 17 more (see issues JSON).

### Files that emitted importer warnings (532 files)

| File | Details |
|---|---|
| iypt/2011_4_Breaking_spaghetti_Slovakia_MV_TK_MH_v2.odt | warn: Unsupported inline node: draw:frame; warn: Unsupported inline node: draw:frame; warn: Unsupported inline node: draw:frame |
| odt-derived/10358-39795-1-LE.odt | warn: Unsupported inline node: text:bookmark; warn: Unsupported inline node: draw:frame; warn: Unsupported inline node: draw:frame |
| odt-derived/10494-34636-4-RV.odt | warn: Unsupported inline node: text:bookmark; warn: Unsupported inline node: field:fieldmark-start; warn: Unsupported inline node: field:fieldmark-separator |
| odt-derived/10611-55310-1-LE.odt | warn: Unsupported inline node: text:tab; warn: Unsupported inline node: text:bookmark-start; warn: Unsupported inline node: text:bookmark-end |
| odt-derived/11512-37904-3-RV.odt | warn: Unsupported inline node: text:bookmark |
| odt-derived/11513-37906-3-RV.odt | warn: Unsupported inline node: text:bookmark; warn: Unsupported inline node: text:line-break |
| odt-derived/11584-47256-1-CE.odt | warn: Unsupported inline node: text:tab; warn: Unsupported inline node: text:tab; warn: Unsupported inline node: draw:a |
| odt-derived/11905-51532-1-CE.odt | warn: Unsupported block node: text:user-field-decls; warn: Unsupported inline node: field:fieldmark-start; warn: Unsupported inline node: field:fieldmark-start |
| odt-derived/12169-49963-1-LE.odt | warn: Unsupported inline node: text:bookmark; warn: Unsupported inline node: text:tab; warn: Unsupported inline node: text:tab |
| odt-derived/12236-39909-1-ED.odt | warn: Unsupported inline node: text:bookmark; warn: Unsupported inline node: text:tab; warn: Unsupported inline node: text:tab |
| odt-derived/14409-42195-1-CE.odt | warn: Unsupported inline node: text:line-break; warn: Unsupported inline node: text:line-break; warn: Unsupported inline node: text:line-break |
| odt-derived/14784-50749-1-ED.odt | warn: Unsupported block node: text:user-field-decls |
| odt-derived/14870-51016-1-ED.odt | warn: Unsupported inline node: text:bookmark-start; warn: Unsupported inline node: text:bookmark-end; warn: Unsupported inline node: text:bookmark-start |
| odt-derived/15761-53375-1-AT.odt | warn: Unsupported inline node: text:tab; warn: Unsupported inline node: draw:frame; warn: Unsupported inline node: draw:frame |
| odt-derived/15895-46314-1-CE.odt | warn: Unsupported inline node: text:bookmark |
| odt-derived/15896-57002-1-CE.odt | warn: Unsupported inline node: text:tab; warn: Unsupported inline node: text:tab; warn: Unsupported inline node: text:tab |
| odt-derived/16145-53256-1-AT.odt | warn: Unsupported block node: text:user-field-decls; warn: Unsupported inline node: text:bookmark; warn: Unsupported inline node: field:fieldmark-start |
| odt-derived/16744-48271-2-RV.odt | warn: Unsupported inline node: text:tab; warn: Unsupported inline node: text:tab; warn: Unsupported inline node: text:tab |
| odt-derived/17163-50171-1-LE.odt | warn: Unsupported block node: text:user-field-decls; warn: Unsupported inline node: text:bookmark; warn: Unsupported inline node: text:bookmark-start |
| odt-derived/17206-50385-1-CE.odt | warn: Unsupported inline node: text:line-break |
| odt-derived/17217-50465-4-RV.odt | warn: Unsupported inline node: text:tab |
| odt-derived/17218-64803-1-ED.odt | warn: Unsupported inline node: text:tab; warn: Unsupported inline node: text:tab; warn: Unsupported inline node: text:tab |
| odt-derived/17276-51376-4-RV.odt | warn: Unsupported inline node: text:tab; warn: Unsupported inline node: text:tab; warn: Unsupported inline node: text:tab |
| odt-derived/17361-52215-3-RV.odt | warn: Unsupported inline node: text:tab; warn: Unsupported inline node: text:tab; warn: Unsupported inline node: text:tab |
| odt-derived/17469-52685-3-RV.odt | warn: Unsupported block node: text:user-field-decls; warn: Unsupported inline node: text:tab; warn: Unsupported inline node: text:tab |
… and 507 more (see issues JSON).

### Files with headers/footers (not imported) (529 files)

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
… and 504 more (see issues JSON).

### Files with text boxes / frames (95 files)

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
… and 70 more (see issues JSON).

### Files with charts (19 files)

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
| pkp-jats/extracted/xmltests/bodyDocx/27279-152300-1-ED.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/27434-158730-1-ED.docx | charts_present |
| pkp-jats/extracted/xmltests/bodyDocx/28764-162671-3-RV.docx | charts_present |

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
