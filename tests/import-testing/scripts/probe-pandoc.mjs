// Independent feature and text probe for Pandoc JSON (the input actually fed
// to Fidus's PandocImporter). Does not import anything from @fiduswriter.

export function probePandocAst(pandocDoc) {
    const features = {
        paragraphs: 0,
        headings: 0,
        tables: 0,
        tableRows: 0,
        tableCells: 0,
        listItems: 0,
        inlineImages: 0,
        images: 0,
        footnotes: 0,
        endnotes: 0,
        equations: 0,
        comments: 0,
        insertions: 0,
        deletions: 0,
        hyperlinks: 0,
        citationFields: 0,
        textBoxes: 0,
        headerFiles: 0,
        footerFiles: 0
    }
    const mainChunks = []
    const noteChunks = []

    const push = (mode, text) => {
        if (!text) return
        // Concatenate inline fragments verbatim; only Pandoc Space tokens and
        // explicit block boundaries emit spaces (matching DOM/Fidus text).
        if (mode === "note") noteChunks.push(text)
        else mainChunks.push(text)
    }

    function textInlines(inlines, mode = "main") {
        for (const node of inlines || []) {
            if (!node || typeof node !== "object") continue
            switch (node.t) {
                case "Str":
                    push(mode, node.c || "")
                    break
                case "Code":
                    push(mode, String(node.c?.[1] || ""))
                    break
                case "Space":
                case "SoftBreak":
                case "LineBreak":
                    push(mode, " ")
                    break
                case "Note":
                    features.footnotes++
                    push(mode, " ")
                    walkBlocks(node.c || [], "note")
                    push(mode, " ")
                    break
                case "Math":
                    features.equations++
                    // Skip raw TeX in word recall, matching the OOXML probe.
                    break
                case "Link":
                    features.hyperlinks++
                    textInlines(node.c?.[1] || [], mode)
                    break
                case "Image":
                    features.inlineImages++
                    features.images++
                    textInlines(node.c?.[1] || [], mode)
                    break
                case "Cite":
                    if (mode === "main") features.citationFields++
                    // Rendered citation display inlines are c[1].
                    textInlines(node.c?.[1] || [], mode)
                    break
                case "Span": {
                    const id = node.c?.[0]?.[0] || ""
                    if (mode === "main" && String(id).startsWith("ZOTERO_ITEM CSL_CITATION")) {
                        features.citationFields++
                    }
                    textInlines(node.c?.[1] || [], mode)
                    break
                }
                case "RawInline":
                    push(mode, String(node.c?.[1] || ""))
                    break
                default:
                    // Emph/Strong/Underline/Strikeout/Superscript/Subscript/
                    // SmallCaps/Quoted and other inline wrappers.
                    for (const part of Array.isArray(node.c) ? node.c : []) {
                        if (part && typeof part === "object" && part.t) {
                            textInlines([part], mode)
                        } else if (Array.isArray(part)) {
                            textInlines(part, mode)
                        }
                    }
            }
        }
    }

    function walkBlocks(blocks, mode = "main") {
        for (const b of blocks || []) {
            if (!b || typeof b !== "object") continue
            switch (b.t) {
                case "Para":
                case "Plain":
                    if (mode === "main") features.paragraphs++
                    push(mode, " ")
                    textInlines(b.c || [], mode)
                    push(mode, " ")
                    break
                case "Header":
                    if (mode === "main") features.headings++
                    textInlines(b.c?.[2] || [], mode)
                    break
                case "CodeBlock":
                    push(mode, b.c?.[1] || "")
                    break
                case "BulletList":
                    for (const item of b.c || []) {
                        if (mode === "main") features.listItems++
                        walkBlocks(item, mode)
                    }
                    break
                case "OrderedList":
                    for (const item of b.c?.[1] || []) {
                        if (mode === "main") features.listItems++
                        walkBlocks(item, mode)
                    }
                    break
                case "BlockQuote":
                case "Div":
                    walkBlocks(b.c?.[0]?.t ? b.c : b.c?.[1] || [], mode)
                    break
                case "DefinitionList":
                    for (const [term, defs] of b.c || []) {
                        textInlines(term || [], mode)
                        for (const def of defs || []) walkBlocks(def, mode)
                    }
                    break
                case "Table":
                    if (mode === "main") features.tables++
                    visitTable(b.c)
                    break
                case "Figure":
                    // Figure caption + inner blocks.
                    if (b.c?.[1]) {
                        const cap = b.c[1]
                        textInlines(cap[0] || [], mode)
                        walkBlocks(cap[1] || [], mode)
                    }
                    if (Array.isArray(b.c?.[2])) walkBlocks(b.c[2], mode)
                    break
                case "RawBlock":
                    push(mode, String(b.c?.[1] || ""))
                    break
                default:
                    break
            }
        }
    }

    function visitTable(value) {
        if (!value || typeof value !== "object") return
        if (Array.isArray(value)) {
            // An array of block nodes: hand to walkBlocks.
            if (value.length && value.every(x => x && typeof x === "object" && typeof x.t === "string")) {
                walkBlocks(value, "main")
            } else {
                for (const item of value) visitTable(item)
            }
            return
        }
        // Inline lists (e.g. caption short/long text) contain inline objects.
        if (value.t) {
            if (
                value.t === "Para" ||
                value.t === "Plain" ||
                value.t === "Header" ||
                value.t === "CodeBlock"
            ) {
                walkBlocks([value], "main")
                return
            }
            textInlines([value], "main")
            return
        }
        for (const key of Object.keys(value)) {
            visitTable(value[key])
        }
    }

    walkBlocks(pandocDoc.blocks || [], "main")
    const clean = s => s.join("").replace(/\s+/g, " ").trim()
    const main = clean(mainChunks)
    const notes = clean(noteChunks)
    // Meta text (title/author/etc.) without counting attributes or control names.
    const metaChunks = []
    const collectMeta = node => {
        if (Array.isArray(node)) {
            node.forEach(collectMeta)
            return
        }
        if (!node || typeof node !== "object") return
        if (node.t === "Str" || node.t === "MetaString") {
            metaChunks.push(node.c || "", " ")
            return
        }
        if (["Space", "SoftBreak", "LineBreak"].includes(node.t)) {
            metaChunks.push(" ")
            return
        }
        if (node.t === "Math") return
        for (const [key, value] of Object.entries(node)) {
            if (key !== "t") collectMeta(value)
        }
    }
    collectMeta(pandocDoc.meta || {})
    return {
        format: "pandoc-json",
        features,
        texts: {
            main,
            notes,
            meta: metaChunks.join("").replace(/\s+/g, " ").trim(),
            body: [main, notes].filter(Boolean).join(" "),
            deleted: "",
            comments: "",
            headers: "",
            footers: ""
        }
    }
}
