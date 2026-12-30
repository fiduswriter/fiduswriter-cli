// Analyze a Fidus Writer document (doc content + comments + bibliography +
// images) produced by the importer. Independent from probe-source.mjs.
import {compareTokens, tokenize} from "./probe-source.mjs"

export function flattenFidusText(content) {
    let out = ""
    let lastDeletion = false
    const BLOCK_RE = /^(heading\d|title|paragraph|table_cell|table_header|figure_caption|blockquote|list_item|code_block|footnote|figure|table|table_row|bullet_list|ordered_list|blockquote|horizontal_rule)$/
    function walk(node) {
        if (!node || typeof node !== "object") return
        if (Array.isArray(node)) {
            for (const n of node) walk(n)
            return
        }
        if (node.type === "contributor" && node.attrs && typeof node.attrs === "object") {
            for (const field of ["firstname", "lastname", "institution", "email"]) {
                const value = node.attrs[field]
                if (typeof value === "string" && value.trim()) {
                    out += ` ${value}`
                }
            }
        }
        if (typeof node.text === "string") {
            const isDeletion = Array.isArray(node.marks) &&
                node.marks.some(mark => mark?.type === "deletion")
            // Separate tracked deletions from surrounding live text so a
            // deleted word adjacent to a kept word is still tokenized as a
            // word (matching the source probe which compares live text and
            // deleted text as separate streams).
            if (isDeletion && !lastDeletion && out && !/\s$/.test(out)) {
                out += " "
            } else if (!isDeletion && lastDeletion && node.text && !/^\s/.test(node.text)) {
                out += " "
            }
            out += node.text
            lastDeletion = isDeletion
        }
        const isBlock = typeof node.type === "string" && BLOCK_RE.test(node.type)
        if (isBlock) {
            out += " "
            lastDeletion = false
        }
        if (node.content) walk(node.content)
        // Footnote bodies live in attrs.footnote in the Fidus schema.
        if (node.type === "footnote" && Array.isArray(node.attrs?.footnote)) {
            walk(node.attrs.footnote)
            out += " "
            lastDeletion = false
        }
        if (isBlock) {
            out += " "
            lastDeletion = false
        }
    }
    walk(content)
    return out.replace(/\s+/g, " ").trim()
}

export function flattenCommentText(comments) {
    const parts = []
    if (comments && typeof comments === "object") {
        for (const comment of Object.values(comments)) {
            if (!comment || typeof comment !== "object") continue
            if (comment.content) parts.push(flattenFidusText(comment.content))
            if (typeof comment.text === "string") parts.push(comment.text)
        }
    }
    return parts.join(" ")
}

export function analyzeFidus({content, comments, bibliography, imageMeta}) {
    const nodeCounts = {}
    const markCounts = {}
    const attrsSeen = {}
    const imageRefs = []
    const citations = []
    const equations = []

    function walk(node) {
        if (!node || typeof node !== "object") return
        if (Array.isArray(node)) {
            for (const n of node) walk(n)
            return
        }
        if (typeof node.type === "string") {
            nodeCounts[node.type] = (nodeCounts[node.type] || 0) + 1
            if (node.type === "image") {
                const id = node.attrs?.image
                imageRefs.push(id)
            } else if (node.type === "equation") {
                equations.push({
                    latex: node.attrs?.latex || null,
                    mathml: node.attrs?.mathml || null
                })
            } else if (node.type === "citation") {
                citations.push({
                    reference: node.attrs?.reference || null,
                    hasContent: Boolean(node.content?.length)
                })
            }
        }
        if (Array.isArray(node.marks)) {
            for (const mark of node.marks) {
                if (mark && typeof mark.type === "string") {
                    markCounts[mark.type] = (markCounts[mark.type] || 0) + 1
                }
            }
        }
        if (node.attrs && typeof node.attrs === "object") {
            for (const k of Object.keys(node.attrs)) {
                attrsSeen[k] = (attrsSeen[k] || 0) + 1
            }
            if (Array.isArray(node.attrs.track)) {
                for (const t of node.attrs.track) {
                    if (t?.type) {
                        markCounts[`track_${t.type}`] = (markCounts[`track_${t.type}`] || 0) + 1
                    }
                }
            }
        }
        if (node.content) walk(node.content)
        if (node.type === "footnote" && Array.isArray(node.attrs?.footnote)) {
            walk(node.attrs.footnote)
        }
    }
    walk(content)

    const headingCount =
        (nodeCounts.heading1 || 0) +
        (nodeCounts.heading2 || 0) +
        (nodeCounts.heading3 || 0) +
        (nodeCounts.heading4 || 0) +
        (nodeCounts.heading5 || 0) +
        (nodeCounts.heading6 || 0)

    const imageIds = new Set(Object.keys(imageMeta?.images || {}))
    const referencedIds = imageRefs.filter(id => id !== false && id !== null && id !== undefined).map(String)
    const missingImageRefs = [...new Set(referencedIds.filter(id => !imageIds.has(id)))]

    const commentCount = comments && typeof comments === "object" ? Object.keys(comments).length : 0
    const bibCount = bibliography && typeof bibliography === "object" ? Object.keys(bibliography).length : 0

    return {
        features: {
            headings: headingCount,
            paragraphs: nodeCounts.paragraph || 0,
            titles: nodeCounts.title || 0,
            richtextParts: nodeCounts.richtext_part || 0,
            tables: nodeCounts.table || 0,
            tableRows: nodeCounts.table_row || 0,
            tableCells: nodeCounts.table_cell || 0,
            images: nodeCounts.image || 0,
            figures: nodeCounts.figure || 0,
            figureEquations: nodeCounts.figure_equation || 0,
            equations: nodeCounts.equation || 0,
            footnotes: nodeCounts.footnote || 0,
            comments: commentCount,
            commentNodes: nodeCounts.comment || 0,
            citations: nodeCounts.citation || 0,
            crossReferences: nodeCounts.cross_reference || 0,
            links: markCounts.link || 0,
            insertions: (markCounts.insertion || 0) + (markCounts.track_insertion || 0),
            deletions: (markCounts.deletion || 0) + (markCounts.track_deletion || 0),
            formatChanges: (markCounts.format_change || 0) + (markCounts.track_format_change || 0),
            lists: (nodeCounts.bullet_list || 0) + (nodeCounts.ordered_list || 0),
            listItems: nodeCounts.list_item || 0,
            blockquotes: nodeCounts.blockquote || 0,
            codeBlocks: nodeCounts.code_block || 0,
            horizontalRules: nodeCounts.horizontal_rule || 0,
            tableOfContents: nodeCounts.table_of_contents || 0,
            contributors: nodeCounts.contributor || 0,
            tags: nodeCounts.tag || 0,
            bibliographyEntries: bibCount,
            imageFiles: imageIds.size,
            imageRefs: imageRefs.length,
            missingImageRefs: missingImageRefs.length,
            missingImageRefIds: missingImageRefs.slice(0, 10),
            citationRefsWithoutContent: citations.filter(c => !c.hasContent && !c.reference).length,
            equationLatexCount: equations.filter(e => e.latex).length,
            equationMathmlCount: equations.filter(e => e.mathml).length
        },
        nodeCounts,
        markCounts,
        attrsSeen
    }
}

export function flattenBibliographyText(bibliography) {
    const parts = []
    function walk(node) {
        if (node === null || node === undefined) return
        if (typeof node === "string") {
            parts.push(node)
            return
        }
        if (typeof node !== "object") return
        if (Array.isArray(node)) {
            for (const n of node) walk(n)
            return
        }
        if (typeof node.text === "string") parts.push(node.text)
        for (const [key, value] of Object.entries(node)) {
            if (key === "text" || key === "entry_key" || key === "bib_type") continue
            walk(value)
        }
    }
    walk(bibliography)
    return parts.join(" ")
}

export function compareFidusToSource(fidus, source, texts) {
    const fidusText = flattenFidusText(fidus.content)
    const fidusTokens = tokenize(fidusText)
    const bibText = flattenBibliographyText(fidus.bibliography)
    const fidusWithBibTokens = tokenize([fidusText, bibText].join(" "))

    // body = main document story + foot/endnotes, compared against document
    // content only (measures where text ended up in the Fidus document).
    const body = compareTokens(tokenize(texts.body || ""), fidusTokens)

    // contentOnly adds tracked-change deleted text (if any) but excludes
    // comments/headers/footers which Fidus handles separately or not at all.
    const contentOnlySource = [texts.body || "", texts.deleted || ""].join(" ")
    const contentOnly = compareTokens(tokenize(contentOnlySource), fidusTokens)

    // retained = all information kept anywhere in the Fidus package: document
    // content + bibliography database. Reference-list paragraphs that the
    // importer moves into bibliography.json are not counted as lost.
    const retained = compareTokens(tokenize(contentOnlySource), fidusWithBibTokens)

    // all = every text in the package, against fidus content + bibliography +
    // comments.
    const sourceAll = [
        texts.body || "",
        texts.deleted || "",
        texts.comments || "",
        texts.headers || "",
        texts.footers || ""
    ].join(" ")
    const fidusAllText = [fidusText, bibText, flattenCommentText(fidus.comments)].join(" ")
    const all = compareTokens(tokenize(sourceAll), tokenize(fidusAllText))

    return {body, all, contentOnly, retained}
}
