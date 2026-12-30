// Independent feature/text probe for DOCX and ODT source files.
// Uses JSZip + fast-xml-parser (no code from @fiduswriter/document) so that
// the probe does not share parser bugs with the importer being tested.
import JSZip from "jszip";
import { XMLParser } from "fast-xml-parser";
import { readFile } from "node:fs/promises";

const parser = new XMLParser({
  ignoreAttributes: false,
  preserveOrder: true,
  attributeNamePrefix: "",
  parseTagValue: false,
  parseAttributeValue: false,
  processEntities: true,
  htmlEntities: false,
  cdataPropName: "#cdata",
  trimValues: false,
});

const BLOCK_TAGS = new Set([
  "p",
  "h",
  "tr",
  "tc",
  "tbl",
  "txbxContent",
  "footnote",
  "endnote",
  "comment",
  "hdr",
  "ftr",
  "body",
  "table-cell",
  "table-row",
  "table",
  "note",
  "note-body",
  "line",
  "title",
  "sec",
  "article",
]);

function tagOf(node) {
  for (const k of Object.keys(node)) {
    if (k !== "#text" && k !== ":@") return k;
  }
  return null;
}

function attrsOf(node) {
  return node[":@"] || {};
}

function localName(tag) {
  const i = tag.indexOf(":");
  return i >= 0 ? tag.slice(i + 1) : tag;
}

function attrByLocal(attrs, name) {
  for (const [k, v] of Object.entries(attrs)) {
    if (localName(k) === name) return v;
  }
  return undefined;
}

function attrsMatch(attrs, name, value) {
  return Object.entries(attrs).some(
    ([k, v]) => localName(k) === name && (value === undefined || v === value),
  );
}

function walk(nodes, cb, parentTag = null) {
  for (const node of nodes || []) {
    if (!node || typeof node !== "object") continue;
    if (Object.prototype.hasOwnProperty.call(node, "#text")) {
      cb({ type: "text", text: node["#text"], parentTag });
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(node, "#cdata")) {
      cb({ type: "text", text: node["#cdata"], parentTag });
      continue;
    }
    const tag = tagOf(node);
    if (!tag) continue;
    const local = localName(tag);
    const attrs = attrsOf(node);
    const skip = cb({ type: "open", tag, local, attrs, parentTag });
    if (skip === false) continue;
    walk(node[tag], cb, tag);
    cb({ type: "close", tag, local, attrs, parentTag });
  }
}

/**
 * Extract text from a parsed XML tree. `skipLocal` skips whole subtrees by
 * local element name. `accept` decides which element text to collect (local
 * tag of the immediate text-bearing element).
 */
function extractText(nodes, opts = {}) {
  const {
    skipLocal = new Set(),
    accept,
    alternateContentFirst = false,
    onElement,
  } = opts;
  const out = [];
  let skipDepth = 0;
  let altDepth = 0; // inside mc:AlternateContent; track whether in Fallback
  const fallbackStack = [];

  function visit(list) {
    for (const node of list || []) {
      if (!node || typeof node !== "object") continue;
      if (Object.prototype.hasOwnProperty.call(node, "#text")) {
        if (!skipDepth && accept && accept("#text", null))
          out.push(node["#text"]);
        continue;
      }
      if (Object.prototype.hasOwnProperty.call(node, "#cdata")) {
        if (!skipDepth && accept && accept("#text", null))
          out.push(node["#cdata"]);
        continue;
      }
      const tag = tagOf(node);
      if (!tag) continue;
      const local = localName(tag);
      const attrs = attrsOf(node);

      if (local === "AlternateContent") {
        altDepth++;
        // Visit only the first branch (Choice) when requested.
        const children = node[tag] || [];
        if (alternateContentFirst) {
          const branch = children.find(
            (c) =>
              c &&
              (localName(tagOf(c) || "") === "Choice" ||
                localName(tagOf(c) || "") === "Fallback"),
          );
          if (branch) visit([branch]);
        } else {
          visit(children);
        }
        altDepth--;
        continue;
      }
      if (local === "Fallback" && altDepth > 0) {
        const children = node[tag] || [];
        const parent = list;
        // handled by AlternateContent when alternateContentFirst is set
        if (!alternateContentFirst) visit(children);
        continue;
      }

      const skipped = skipLocal.has(local);
      if (skipped) skipDepth++;
      if (!skipDepth && onElement) onElement(local, attrs, tag);
      const block = BLOCK_TAGS.has(local);
      if (block && !skipDepth) out.push(" ");
      visit(node[tag]);
      if (block && !skipDepth) out.push(" ");
      if (skipped) skipDepth--;
    }
  }
  visit(nodes);
  return out.join("");
}

function loadXmlEntry(zip, path) {
  const entry = zip.file(path);
  if (!entry) return null;
  return entry.async("string");
}

async function collectStyles(zip) {
  const styles = {};
  const xml = await loadXmlEntry(zip, "word/styles.xml");
  if (!xml) return styles;
  let parsed;
  try {
    parsed = parser.parse(xml);
  } catch {
    return styles;
  }
  let currentStyle = null;
  walk(parsed, ({ type, local, attrs }) => {
    if (type === "open" && local === "style") {
      currentStyle = attrByLocal(attrs, "styleId") || null;
      if (currentStyle) {
        styles[currentStyle] = {
          id: currentStyle,
          name: "",
          basedOn: null,
          outlineLevel: null,
        };
      }
    } else if (type === "close" && local === "style") {
      currentStyle = null;
    } else if (type === "open" && currentStyle) {
      if (local === "name") {
        styles[currentStyle].name = String(attrByLocal(attrs, "val") || "");
      } else if (local === "basedOn") {
        styles[currentStyle].basedOn =
          String(attrByLocal(attrs, "val") || "") || null;
      } else if (local === "outlineLvl") {
        const val = Number(attrByLocal(attrs, "val"));
        if (Number.isFinite(val)) styles[currentStyle].outlineLevel = val;
      }
    }
  });
  return styles;
}

function resolveHeading(styles, styleId) {
  const visited = new Set();
  let current = styleId;
  let inheritedLevel = null;
  while (current && !visited.has(current)) {
    visited.add(current);
    const style = styles[current];
    if (!style) break;
    const name = (style.name || "").trim();
    const nameMatch = name.match(/^heading\s*(\d+)/i);
    const idMatch = String(current).match(/^heading\s*(\d+)/i);
    let level = null;
    if (nameMatch) level = Number(nameMatch[1]);
    else if (idMatch) level = Number(idMatch[1]);
    else if (
      style.outlineLevel !== null &&
      style.outlineLevel >= 0 &&
      style.outlineLevel <= 8
    ) {
      level = style.outlineLevel + 1;
    }
    if (level !== null) return level;
    if (
      inheritedLevel === null &&
      style.outlineLevel !== null &&
      style.outlineLevel >= 0 &&
      style.outlineLevel <= 8
    ) {
      inheritedLevel = style.outlineLevel + 1;
    }
    current = style.basedOn;
  }
  return inheritedLevel;
}

function asArray(value) {
  return Array.isArray(value)
    ? value
    : value === undefined || value === null
      ? []
      : [value];
}

export async function probeDocx(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const features = {};
  const texts = {
    body: "",
    notes: "",
    comments: "",
    headers: "",
    textboxes: "",
  };

  const documentXml = await loadXmlEntry(zip, "word/document.xml");
  if (!documentXml) {
    throw new Error("DOCX has no word/document.xml");
  }
  const styles = await collectStyles(zip);
  const documentTree = parser.parse(documentXml);

  // Feature counts on the main document.
  const f = {
    paragraphs: 0,
    headings: 0,
    titleStyled: 0,
    tables: 0,
    tableRows: 0,
    tableCells: 0,
    listItems: 0,
    inlineImages: 0,
    drawings: 0,
    picts: 0,
    shapes: 0,
    textBoxes: 0,
    charts: 0,
    smartArt: 0,
    oleObjects: 0,
    altChunks: 0,
    equations: 0,
    equationParas: 0,
    footnotes: 0,
    endnotes: 0,
    comments: 0,
    footnoteRefs: 0,
    endnoteRefs: 0,
    commentRefs: 0,
    insertions: 0,
    deletions: 0,
    hyperlinks: 0,
    instrTexts: 0,
    fieldSimples: 0,
    citationFields: 0,
    bookmarks: 0,
    breaks: 0,
    pageBreaks: 0,
    sections: 0,
    sdt: 0,
    smartTags: 0,
    mediaFiles: 0,
    headerFiles: 0,
    footerFiles: 0,
    embeddedObjects: 0,
  };

  let altDepth = 0;
  const fieldStack = [];
  const isCitationInstruction = (text) => {
    const normalized = (text || "").replace(/\s+/g, " ").trim();
    // Companion data fields (.DATA) belong to a preceding citation field
    // and are not separate citations.
    if (/^(?:ADDIN\s+)?(?:EN|REFMGR)\.CITE\.DATA\b/i.test(normalized)) {
      return false;
    }
    // Bibliography reference-list fields and Bibus/RefWorks bibliography
    // wrappers are not citations.
    if (
      /^(?:ADDIN\s+)?(?:ZOTERO_BIBL\b|EN\.REFLIST\b|REFMGR\.REFLIST\b|MENDELEY\s+BIBLIOGRAPHY\b|BIBUSBIBLIO\b|RW\.BIB\b|BB\b)/i.test(
        normalized,
      ) ||
      /^(?:ADDIN\s+)?BIBLIOGRAPHY\b/i.test(normalized)
    ) {
      return false;
    }
    return /^(?:ADDIN\s+)?(?:ZOTERO_ITEM\b|CSL_CITATION\b|EN\.CITE\b|REFMGR\.CITE\b|RW\.CITE\b|BIBUSREF\b|BEC\{|REFMAN\b|CITAVIPLACEHOLDER\b)|^CITATION\s+/i.test(
      normalized,
    );
  };

  walk(documentTree, ({ type, local, attrs, parentTag, text }) => {
    if (type === "text") {
      if (
        fieldStack.length &&
        parentTag &&
        localName(parentTag) === "instrText"
      ) {
        fieldStack[fieldStack.length - 1].instr += text;
      }
      return;
    }
    if (type === "open") {
      if (local === "AlternateContent") altDepth++;
      if (local === "Fallback" && altDepth > 0) {
        // Only count the mc:Choice branch.
        return false;
      }
      if (local === "fldChar") {
        const kind = String(attrByLocal(attrs, "fldCharType") || "");
        if (kind === "begin") {
          fieldStack.push({ instr: "", counted: false });
        } else if (kind === "separate") {
          const top = fieldStack[fieldStack.length - 1];
          if (top && !top.counted) {
            if (isCitationInstruction(top.instr)) f.citationFields++;
            top.counted = true;
          }
        } else if (kind === "end") {
          const top = fieldStack.pop();
          if (top && !top.counted) {
            if (isCitationInstruction(top.instr)) f.citationFields++;
          }
        }
      }
      switch (local) {
        case "p":
          f.paragraphs++;
          break;
        case "tbl":
          f.tables++;
          break;
        case "tr":
          f.tableRows++;
          break;
        case "tc":
          f.tableCells++;
          break;
        case "numId": {
          const val = String(attrByLocal(attrs, "val") || "");
          if (val && val !== "0") f.listItems++;
          break;
        }
        case "drawing":
          f.drawings++;
          break;
        case "pict":
          f.picts++;
          break;
        case "wsp":
          f.shapes++;
          break;
        case "txbxContent":
          f.textBoxes++;
          break;
        case "chart":
          f.charts++;
          break;
        case "relIds":
          f.smartArt++;
          break;
        case "object":
          f.oleObjects++;
          break;
        case "OLEObject":
          f.oleObjects++;
          break;
        case "altChunk":
          f.altChunks++;
          break;
        case "oMath":
          f.equations++;
          break;
        case "oMathPara":
          f.equationParas++;
          break;
        case "footnoteReference":
          f.footnoteRefs++;
          break;
        case "endnoteReference":
          f.endnoteRefs++;
          break;
        case "commentReference":
          f.commentRefs++;
          break;
        case "ins":
          f.insertions++;
          break;
        case "del":
          f.deletions++;
          break;
        case "hyperlink":
          f.hyperlinks++;
          break;
        case "instrText":
          f.instrTexts++;
          break;
        case "fldSimple": {
          f.fieldSimples++;
          const instr = String(attrByLocal(attrs, "instr") || "");
          if (isCitationInstruction(instr)) {
            f.citationFields++;
          }
          break;
        }
        case "bookmarkStart":
          f.bookmarks++;
          break;
        case "br":
          f.breaks++;
          if (String(attrByLocal(attrs, "type") || "") === "page") {
            f.pageBreaks++;
          }
          break;
        case "sectPr":
          f.sections++;
          break;
        case "sdt":
          f.sdt++;
          break;
        case "smartTag":
          f.smartTags++;
          break;
        case "pStyle": {
          const val = String(attrByLocal(attrs, "val") || "");
          const styleName = (styles[val]?.name || val).trim();
          if (resolveHeading(styles, val) !== null) {
            f.headings++;
          } else if (/^(title)$/i.test(styleName) || /^Title$/i.test(val)) {
            f.titleStyled++;
          }
          break;
        }
        case "blip":
          f.inlineImages++;
          break;
        case "imagedata":
          f.inlineImages++;
          break;
      }
    } else if (type === "close") {
      if (local === "AlternateContent") altDepth = Math.max(0, altDepth - 1);
    }
  });

  const instrTexts = [
    ...documentXml.matchAll(
      /<(?:[A-Za-z0-9_]+:)?instrText\b[^>]*>([^<]*)<\/(?:[A-Za-z0-9_]+:)?instrText>/g,
    ),
  ].map((m) => m[1]);
  f.instrTexts = instrTexts.length;

  // Media / embedded files / headers / footers.
  for (const name of Object.keys(zip.files)) {
    if (name.startsWith("word/media/")) f.mediaFiles++;
    if (/^word\/header\d+\.xml$/.test(name)) f.headerFiles++;
    if (/^word\/footer\d+\.xml$/.test(name)) f.footerFiles++;
    if (name.startsWith("word/embeddings/")) f.embeddedObjects++;
    if (/chart\d*\.xml$/i.test(name) || /charts\/.*\.xml$/.test(name)) {
      if (!name.includes("_rels")) f.charts = Math.max(f.charts, 1);
    }
    if (name.startsWith("word/diagrams/")) f.smartArt = Math.max(f.smartArt, 1);
  }

  // Main body text. Skip math, field instructions and AlternateContent
  // fallbacks; text boxes are part of the visible story and stay in `body`.
  function extractDocxPart(tree, opts = {}) {
    const { skip = new Set(), onlyLocal = null } = opts;
    const chunks = [];
    function rec(nodes) {
      for (const node of nodes || []) {
        if (!node || typeof node !== "object") continue;
        if (Object.prototype.hasOwnProperty.call(node, "#text")) {
          // handled by parent below
          continue;
        }
        if (Object.prototype.hasOwnProperty.call(node, "#cdata")) continue;
        const t = tagOf(node);
        if (!t) continue;
        const l = localName(t);
        if (skip.has(l)) continue;
        if (l === "AlternateContent") {
          const children = node[t] || [];
          const choice = children.find(
            (c) => localName(tagOf(c) || "") === "Choice",
          );
          if (choice) {
            rec([choice]);
            continue;
          }
          rec(children);
          continue;
        }
        if (l === "Fallback") continue;
        if (BLOCK_TAGS.has(l)) chunks.push(" ");
        if (onlyLocal && onlyLocal.has(l)) {
          for (const ch of node[t] || []) {
            if (ch && typeof ch === "object") {
              if (Object.prototype.hasOwnProperty.call(ch, "#text"))
                chunks.push(ch["#text"]);
              if (Object.prototype.hasOwnProperty.call(ch, "#cdata"))
                chunks.push(ch["#cdata"]);
            }
          }
        } else if (l === "tab" || l === "ptab" || l === "advance") {
          chunks.push(" ");
        } else {
          rec(node[t]);
        }
        if (BLOCK_TAGS.has(l)) chunks.push(" ");
      }
    }
    rec(tree);
    return chunks.join("");
  }

  const docxTextSkip = new Set([
    "oMath",
    "oMathPara",
    "instrText",
    "delInstrText",
    "Fallback",
  ]);
  // Text boxes in Word are stored under txbxContent. They are part of the
  // visible story, so include them in `body` but also aggregate them in
  // `textboxes`. We extract all visible w:t below; textboxes are counted
  // separately using a second pass limited to txbxContent subtrees.
  const bodyText = extractDocxPart(documentTree, {
    skip: docxTextSkip,
    onlyLocal: new Set(["t"]),
  });
  const deletedText = extractDocxPart(documentTree, {
    skip: new Set([
      "oMath",
      "oMathPara",
      "instrText",
      "delInstrText",
      "Fallback",
    ]),
    onlyLocal: new Set(["delText"]),
  });
  texts.main = bodyText;
  texts.deleted = deletedText;

  // Extract text inside txbxContent only.
  function extractFromSubtrees(tree, targetLocal, opts = {}) {
    const { onlyLocal = new Set(["t"]), skip = new Set() } = opts;
    const chunks = [];
    function rec(nodes, inTarget) {
      for (const node of nodes || []) {
        if (!node || typeof node !== "object") continue;
        if (Object.prototype.hasOwnProperty.call(node, "#text")) {
          if (inTarget) chunks.push(node["#text"]);
          continue;
        }
        if (Object.prototype.hasOwnProperty.call(node, "#cdata")) {
          if (inTarget) chunks.push(node["#cdata"]);
          continue;
        }
        const t = tagOf(node);
        if (!t) continue;
        const l = localName(t);
        if (skip.has(l)) continue;
        if (l === "AlternateContent") {
          const children = node[t] || [];
          const choice = children.find(
            (c) => localName(tagOf(c) || "") === "Choice",
          );
          rec(choice ? [choice] : children, inTarget);
          continue;
        }
        if (l === "Fallback") continue;
        const nowInTarget = inTarget || l === targetLocal;
        if (nowInTarget && BLOCK_TAGS.has(l)) chunks.push(" ");
        if (targetLocal === l) {
          // Collect text-bearing descendants.
          function collectText(nodes2) {
            for (const c of nodes2 || []) {
              if (!c || typeof c !== "object") continue;
              if (Object.prototype.hasOwnProperty.call(c, "#text")) {
                chunks.push(c["#text"]);
                continue;
              }
              if (Object.prototype.hasOwnProperty.call(c, "#cdata")) {
                chunks.push(c["#cdata"]);
                continue;
              }
              const ct = tagOf(c);
              if (!ct) continue;
              const cl = localName(ct);
              if (skip.has(cl)) continue;
              if (onlyLocal.has(cl)) {
                for (const ch of c[ct] || []) {
                  if (ch && typeof ch === "object") {
                    if (Object.prototype.hasOwnProperty.call(ch, "#text"))
                      chunks.push(ch["#text"]);
                    if (Object.prototype.hasOwnProperty.call(ch, "#cdata"))
                      chunks.push(ch["#cdata"]);
                  }
                }
              } else {
                collectText(c[ct]);
              }
            }
          }
          collectText(node[t]);
          chunks.push(" ");
        } else {
          rec(node[t], nowInTarget);
        }
        if (nowInTarget && BLOCK_TAGS.has(l)) chunks.push(" ");
      }
    }
    rec(tree, false);
    return chunks.join("");
  }

  texts.textboxes = extractFromSubtrees(documentTree, "txbxContent", {
    skip: docxTextSkip,
    onlyLocal: new Set(["t"]),
  });

  // Notes, comments, headers and footers.
  const footnotesXml = await loadXmlEntry(zip, "word/footnotes.xml");
  if (footnotesXml) {
    const tree = parser.parse(footnotesXml);
    let count = 0;
    walk(tree, ({ type, local, attrs }) => {
      if (type === "open" && local === "footnote") {
        const id = String(attrByLocal(attrs, "id") || "");
        const kind = String(attrByLocal(attrs, "type") || "normal");
        if (
          ![
            "separator",
            "continuationSeparator",
            "continuationNotice",
          ].includes(kind) &&
          id !== "-1"
        ) {
          count++;
        }
      }
    });
    f.footnotes = count;
    texts.footnotes = extractDocxPart(tree, {
      skip: docxTextSkip,
      onlyLocal: new Set(["t"]),
    });
  }
  const endnotesXml = await loadXmlEntry(zip, "word/endnotes.xml");
  if (endnotesXml) {
    const tree = parser.parse(endnotesXml);
    let count = 0;
    walk(tree, ({ type, local, attrs }) => {
      if (type === "open" && local === "endnote") {
        const id = String(attrByLocal(attrs, "id") || "");
        const kind = String(attrByLocal(attrs, "type") || "normal");
        if (
          ![
            "separator",
            "continuationSeparator",
            "continuationNotice",
          ].includes(kind) &&
          id !== "-1"
        ) {
          count++;
        }
      }
    });
    f.endnotes = count;
    texts.endnotes = extractDocxPart(tree, {
      skip: docxTextSkip,
      onlyLocal: new Set(["t"]),
    });
  }
  const commentsXml = await loadXmlEntry(zip, "word/comments.xml");
  if (commentsXml) {
    const tree = parser.parse(commentsXml);
    let count = 0;
    walk(tree, ({ type, local }) => {
      if (type === "open" && local === "comment") count++;
    });
    f.comments = count;
    texts.comments = extractDocxPart(tree, {
      skip: docxTextSkip,
      onlyLocal: new Set(["t"]),
    });
  }
  const headerTexts = [];
  const footerTexts = [];
  for (const name of Object.keys(zip.files)) {
    if (/^word\/header\d+\.xml$/.test(name)) {
      const xml = await zip.file(name).async("string");
      const tree = parser.parse(xml);
      headerTexts.push(
        extractDocxPart(tree, {
          skip: docxTextSkip,
          onlyLocal: new Set(["t"]),
        }),
      );
    } else if (/^word\/footer\d+\.xml$/.test(name)) {
      const xml = await zip.file(name).async("string");
      const tree = parser.parse(xml);
      footerTexts.push(
        extractDocxPart(tree, {
          skip: docxTextSkip,
          onlyLocal: new Set(["t"]),
        }),
      );
    }
  }
  texts.headers = headerTexts.join(" ");
  texts.footers = footerTexts.join(" ");
  texts.notes = [texts.footnotes, texts.endnotes].filter(Boolean).join(" ");
  texts.body = [texts.main, texts.notes].filter(Boolean).join(" ");

  return { features: f, texts, zipEntries: Object.keys(zip.files) };
}

export async function probeOdt(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const features = {
    paragraphs: 0,
    headings: 0,
    titleStyled: 0,
    tables: 0,
    tableRows: 0,
    tableCells: 0,
    listItems: 0,
    lists: 0,
    frames: 0,
    images: 0,
    objects: 0,
    equations: 0,
    footnotes: 0,
    notes: 0,
    comments: 0,
    trackedRegions: 0,
    hyperlinks: 0,
    bookmarks: 0,
    sections: 0,
    pageBreaks: 0,
    fields: 0,
    textBoxes: 0,
    imageFiles: 0,
    embeddedObjectFiles: 0,
    headerComponents: 0,
    footerComponents: 0,
  };
  const texts = {
    main: "",
    body: "",
    notes: "",
    comments: "",
    headers: "",
    footers: "",
    textboxes: "",
  };

  const contentXml = await zip.file("content.xml")?.async("string");
  if (!contentXml) throw new Error("ODT has no content.xml");
  const stylesXml = await zip.file("styles.xml")?.async("string");
  const contentTree = parser.parse(contentXml);
  const stylesTree = stylesXml ? parser.parse(stylesXml) : [];

  let inAnnotation = 0;
  let inTrackedChanges = 0;
  let inNote = 0;
  let inTextBox = 0;
  const imageFrameStack = [];
  walk(contentTree, ({ type, tag, local, attrs }) => {
    if (type === "open") {
      switch (local) {
        case "p":
          features.paragraphs++;
          break;
        case "h":
          if (!inTrackedChanges && !inNote && !inAnnotation) {
            features.headings++;
          }
          break;
        case "table":
          if (tag === "table:table") features.tables++;
          break;
        case "table-row":
          if (tag === "table:table-row") features.tableRows++;
          break;
        case "table-cell":
          if (tag === "table:table-cell") features.tableCells++;
          break;
        case "list":
          features.lists++;
          break;
        case "list-item":
          features.listItems++;
          break;
        case "frame":
          features.frames++;
          imageFrameStack.push(false);
          break;
        case "image": {
          const href = String(attrByLocal(attrs, "href") || "");
          if (!href.startsWith("./ObjectReplacements")) {
            // LibreOffice ODF frames often carry alternate image
            // renditions (e.g. EMF + PNG fallback) in the same
            // draw:frame. Count the visual once per frame.
            if (imageFrameStack.length) {
              if (!imageFrameStack[imageFrameStack.length - 1]) {
                imageFrameStack[imageFrameStack.length - 1] = true;
                features.images++;
              }
            } else {
              features.images++;
            }
          }
          break;
        }
        case "object":
          features.objects++;
          break;
        case "math":
          features.equations++;
          break;
        case "note":
          features.notes++;
          if (
            String(attrByLocal(attrs, "note-class") || "footnote") ===
            "footnote"
          ) {
            features.footnotes++;
          }
          inNote++;
          break;
        case "annotation":
          features.comments++;
          inAnnotation++;
          break;
        case "tracked-changes":
          inTrackedChanges++;
          break;
        case "changed-region":
          features.trackedRegions++;
          break;
        case "a":
          features.hyperlinks++;
          break;
        case "bookmark":
        case "bookmark-start":
          features.bookmarks++;
          break;
        case "section":
          features.sections++;
          break;
        case "soft-page-break":
          features.pageBreaks++;
          break;
        case "text-box":
          features.textBoxes++;
          inTextBox++;
          break;
        case "date":
        case "time":
        case "page-number":
        case "page-count":
        case "reference-ref":
        case "sequence":
        case "citation-reference":
        case "user-field-get":
          features.fields++;
          break;
      }
    } else if (type === "close") {
      if (local === "annotation") inAnnotation = Math.max(0, inAnnotation - 1);
      if (local === "tracked-changes")
        inTrackedChanges = Math.max(0, inTrackedChanges - 1);
      if (local === "note") inNote = Math.max(0, inNote - 1);
      if (local === "text-box") inTextBox = Math.max(0, inTextBox - 1);
      if (local === "frame") imageFrameStack.pop();
    }
  });

  for (const name of Object.keys(zip.files)) {
    if (name.startsWith("Pictures/") && !zip.files[name].dir)
      features.imageFiles++;
    if (/^Object \d+\/content\.xml$/.test(name)) {
      features.embeddedObjectFiles++;
      const objectXml = await zip.file(name).async("string");
      if (/<(?:[A-Za-z0-9_]+:)?math\b/.test(objectXml)) {
        features.equations++;
      }
    }
  }

  function extractOdtPart(tree, opts = {}) {
    const { collectAnnotations = false, skipNotes = false } = opts;
    const chunks = [];
    function rec(nodes) {
      for (const node of nodes || []) {
        if (!node || typeof node !== "object") continue;
        if (Object.prototype.hasOwnProperty.call(node, "#text")) {
          chunks.push(node["#text"]);
          continue;
        }
        if (Object.prototype.hasOwnProperty.call(node, "#cdata")) {
          chunks.push(node["#cdata"]);
          continue;
        }
        const t = tagOf(node);
        if (!t) continue;
        const l = localName(t);
        if (t === "svg:desc" || t === "svg:title") continue;
        if (l === "annotation" && !collectAnnotations) continue;
        if (l === "tracked-changes") continue;
        if (l === "note-body" && skipNotes) continue;
        if (BLOCK_TAGS.has(l)) chunks.push(" ");
        if (l === "s") {
          const c = Number(
            attrByLocal(tagOf(node) ? attrsOf(node) : {}, "c") || 1,
          );
          chunks.push(" ".repeat(Math.max(1, Math.min(c, 100))));
        } else if (l === "tab") {
          chunks.push(" ");
        } else if (l === "line-break") {
          chunks.push(" ");
        } else {
          rec(node[t]);
        }
        if (BLOCK_TAGS.has(l)) chunks.push(" ");
      }
    }
    rec(tree);
    return chunks.join("");
  }

  texts.main = extractOdtPart(contentTree, { skipNotes: true });
  texts.notes = extractOdtSubtree(contentTree, "note-body");
  texts.comments = extractOdtSubtree(contentTree, "annotation");
  texts.textboxes = extractOdtSubtree(contentTree, "text-box");
  texts.body = [texts.main, texts.notes].filter(Boolean).join(" ");

  // Header/footer text in styles.xml (master pages).
  if (stylesXml) {
    const headerParts = [];
    const footerParts = [];
    function recStyles(nodes, inHeader, inFooter) {
      for (const node of nodes || []) {
        if (!node || typeof node !== "object") continue;
        if (Object.prototype.hasOwnProperty.call(node, "#text")) {
          if (inHeader) headerParts.push(node["#text"]);
          if (inFooter) footerParts.push(node["#text"]);
          continue;
        }
        if (Object.prototype.hasOwnProperty.call(node, "#cdata")) continue;
        const t = tagOf(node);
        if (!t) continue;
        const l = localName(t);
        if (l === "header") {
          features.headerComponents++;
          recStyles(node[t], true, inFooter);
        } else if (l === "footer") {
          features.footerComponents++;
          recStyles(node[t], inHeader, true);
        } else if (l === "auto-styles" || l === "styles") {
          // skip style definitions
        } else {
          recStyles(node[t], inHeader, inFooter);
        }
      }
    }
    recStyles(stylesTree, false, false);
    texts.headers = headerParts.join(" ");
    texts.footers = footerParts.join(" ");
  }

  return { features, texts, zipEntries: Object.keys(zip.files) };
}

function extractOdtSubtree(tree, targetLocal) {
  const chunks = [];
  function collect(nodes) {
    for (const c of nodes || []) {
      if (!c || typeof c !== "object") continue;
      if (Object.prototype.hasOwnProperty.call(c, "#text")) {
        chunks.push(c["#text"]);
        continue;
      }
      if (Object.prototype.hasOwnProperty.call(c, "#cdata")) {
        chunks.push(c["#cdata"]);
        continue;
      }
      const ct = tagOf(c);
      if (!ct) continue;
      const cl = localName(ct);
      if (cl === "annotation" || cl === "tracked-changes") continue;
      if (BLOCK_TAGS.has(cl)) chunks.push(" ");
      collect(c[ct]);
      if (BLOCK_TAGS.has(cl)) chunks.push(" ");
    }
  }
  function search(nodes) {
    for (const node of nodes || []) {
      if (!node || typeof node !== "object") continue;
      if (
        Object.prototype.hasOwnProperty.call(node, "#text") ||
        Object.prototype.hasOwnProperty.call(node, "#cdata")
      )
        continue;
      const t = tagOf(node);
      if (!t) continue;
      const l = localName(t);
      if (l === "tracked-changes") continue;
      if (l === targetLocal) {
        chunks.push(" ");
        collect(node[t]);
        chunks.push(" ");
      } else {
        search(node[t]);
      }
    }
  }
  search(tree);
  return chunks.join("");
}

export async function probeSource(filePath) {
  const ext = filePath.toLowerCase().split(".").pop();
  const buffer = await readFile(filePath);
  if (ext === "docx") {
    return {
      ...(await probeDocx(buffer)),
      format: "docx",
      sizeBytes: buffer.length,
    };
  }
  if (ext === "odt") {
    return {
      ...(await probeOdt(buffer)),
      format: "odt",
      sizeBytes: buffer.length,
    };
  }
  throw new Error(`Unsupported extension: ${ext}`);
}

export function tokenize(text) {
  if (!text) return [];
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(
    (t) => t.length > 0,
  );
}

export function countTokens(tokens) {
  const m = new Map();
  for (const t of tokens) m.set(t, (m.get(t) || 0) + 1);
  return m;
}

export function compareTokens(sourceTokens, targetTokens) {
  const src = countTokens(sourceTokens);
  const tgt = countTokens(targetTokens);
  let total = 0;
  let matched = 0;
  const missing = [];
  for (const [tok, count] of src.entries()) {
    total += count;
    const tcount = tgt.get(tok) || 0;
    const m = Math.min(count, tcount);
    matched += m;
    if (m < count) {
      missing.push({ token: tok, missing: count - m, sourceCount: count });
    }
  }
  missing.sort((a, b) => b.missing - a.missing);
  return {
    sourceTokenCount: total,
    targetTokenCount: [...tgt.values()].reduce((a, b) => a + b, 0),
    matchedTokenCount: matched,
    recall: total ? matched / total : 1,
    missingTokens: missing.slice(0, 25),
    missingTokenKinds: missing.length,
  };
}
