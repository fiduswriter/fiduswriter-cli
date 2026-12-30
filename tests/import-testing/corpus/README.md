# Test corpora

This directory contains real-world scientific article submission files collected
from public archives, plus a derived ODT copy of the DOCX submissions for ODT
importer coverage.

## `pkp-jats/` — PKP XML Markup Evaluation Corpus

- **Source:** https://pkp.sfu.ca/files/JATScorpus.7z (downloaded 2026-12-30)
- **Description:** Author manuscripts in Word format (498 `.docx`, 331 `.doc`,
  1 `.dotx`, 4 `.rtf`) paired with JATS XML output produced by PKP's markup
  pipeline. The archive also contains published PDFs and JATS front matter.
- **Test subset used:** `extracted/xmltests/bodyDocx/*.docx` (498 files).
  Every `.docx` has a matching `extracted/xmltests/bodyXML/<id>/<id>.xml`.
  The `.doc` files are legacy binary Word and are not imported by Fidus Writer
  (left in place for reference).
- **Reuse / attribution:** PKP released the corpus as a shared community
  resource for others to download and redistribute in other projects. See the
  PKP announcement: https://pkp.sfu.ca/2016/04/18/the-xml-markup-evaluation-corpus/
  Keep a link back to this announcement with any redistributed copy.

## `iypt/` — IYPT Proceedings Book submission archive

- **Source:** https://archive.iypt.org/iypt_book/
- **Description:** Actual conference paper submissions (2010–2011), including
  initial submissions, revised versions, answers to reviewers, and supporting
  documents. 64 `.docx` and 1 `.odt` file (`.doc` files on the page were skipped).
- **Copyright status:** The IYPT archive FAQ
  (https://archive.iypt.org/faq/) states that IYPT is not aware of the
  copyright status of many of these documents. See `iypt/README.md`. If you
  hold rights to a file and want it removed, contact mail@fiduswriter.org.

## `odt-derived/` — LibreOffice ODT conversion of PKP DOCX submissions

- **Source:** `pkp-jats/extracted/xmltests/bodyDocx/*.docx` converted with
  LibreOffice headless (`soffice --headless --convert-to odt`).
- **Purpose:** The PKP corpus has no ODT files. These derived ODT files exercise
  the ODT importer on the same real-world article content (styles, headings,
  tables, images, footnotes, etc.). They are not original author ODT files.
- **Count:** 495 of 498 DOCX documents converted; LibreOffice failed to write
  ODT for `21841-100576-1-ED`, `26645-148029-1-LE` and `5845-14573-1-LE`.

## `doc-pandoc/` — legacy `.doc` submissions via LibreOffice RTF + Pandoc JSON

- **Source:** the 331 legacy binary Word (`.doc`) files in
  `pkp-jats/extracted/xmltests/bodyDocx/`. All 331 are genuine OLE2 `.doc`
  files (not RTF/HTML/ZIP disguises); none shares a stem with a `.docx`.
- **Purpose:** Pandoc 3.11 has no native binary `.doc` reader, and Fidus's
  DOCX/ODT filters do not read `.doc`. These derived files exercise Fidus's
  **Pandoc import path** (`PandocImporter`, the same path as
  `@fiduswriter/pandoc`) on converted old submissions.
- **Pipeline (`scripts/convert-doc-pandoc.mjs`):**
  1. LibreOffice headless converts each `.doc` to `.rtf`. On this machine
     LibreOffice 26.8 crashed exporting many `.doc` files to `.docx`/`.odt`
     (OOXML/ODF filters), while RTF export succeeded for 331/331.
     LibreOffice also exports visible UTF-8 plain text (`.txt`), used as the
     independent end-to-end text reference instead of `catdoc` (which includes
     hidden EndNote/XML field instructions).
  2. Two targeted RTF normalizations are applied before Pandoc:
     `{\*\footnote` → `{\footnote` (LibreOffice's `\*` ignorable-destination
     flag made Pandoc skip footnote bodies) and ASCII-escaped style names inside
     the `{\stylesheet…}` group (works around a Pandoc 3.11 RTF parser bug that
     leaked localized style-name fragments into body text).
  3. `pandoc 3.11 -f rtf -t json --standalone --extract-media=.` produces
     `<stem>.pandoc.json`, extracted images under `media/<stem>/`,
     `<stem>.meta.json`, and `text/<stem>/<stem>.txt`.
- **Counts:** 331/331 `.doc → RTF`, 331/331 visible text, 331/331 Pandoc JSON;
  437 footnotes recovered across 37 documents. See
  `doc-pandoc/conversion-summary.json`.
- **Test results:** see `reports/overview-pandoc-doc.md` (`pandoc-doc` label).
  These files are derived test artifacts, not original author files. RTF→Pandoc
  loses comments, tracked changes, citation-manager field structure and native
  equation objects (Pandoc AST has no such node types); visible text, tables,
  lists, images, hyperlinks, and footnotes are preserved. See
  `FINDINGS.md` for details.

## Upstream file anomalies

- `iypt/2011_8_Domino_amplifier_Iran_ATZ_answers.docx` is truncated/corrupt in
  the upstream archive (`can't find end of central directory`). It is kept as
  an invalid-input test case.
- The PKP archive also contains 331 legacy `.doc` files (binary Word 97-2003)
  and 4 `.rtf`; these formats are not supported by Fidus Writer and are not
  part of the DOCX/ODT test set.
