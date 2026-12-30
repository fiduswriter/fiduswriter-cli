// Port of fiduswriter-cli-ts/src/utils/fidus-book-reader.ts operating on an
// in-memory Uint8Array instead of reading the archive itself.
import JSZip from "jszip"

import {updateFile} from "@fiduswriter/document/importer/native/update"
import {FW_DOCUMENT_VERSION} from "@fiduswriter/document/schema"

import {fillDefaultAttrs} from "./fidus-reader.js"

export const FIDUSBOOK_MIMETYPES = [
    "application/fidusbook+zip",
    "application/vnd.fiduswriter.book+zip"
]
export const FIDUSBOOK_VERSION = FW_DOCUMENT_VERSION
const MIN_FIDUSBOOK_VERSION = 1.0
const MAX_FIDUSBOOK_VERSION = Number.parseFloat(FW_DOCUMENT_VERSION)
const CURRENT_DOCUMENT_VERSION = Number.parseFloat(FW_DOCUMENT_VERSION)

const DEFAULT_SETTINGS = {
    citationstyle: "apa",
    documentstyle: "default",
    language: "en-US",
    papersize: "A4",
    metadata: {}
}

export async function readFidusBookBuffer(buffer) {
    const zip = await JSZip.loadAsync(buffer)

    const mimeTypeText = (
        await zip.file("mimetype")?.async("string")
    )?.trim()
    const filetypeVersionText = (
        await zip.file("filetype-version")?.async("string")
    )?.trim()
    const bookText = await zip.file("book.json")?.async("string")

    if (!filetypeVersionText || !bookText) {
        throw new Error(
            "Not a valid Fidusbook file: missing filetype-version or book.json"
        )
    }

    if (mimeTypeText && !FIDUSBOOK_MIMETYPES.includes(mimeTypeText)) {
        throw new Error(
            `Not a Fidusbook file. Expected mimetype "${FIDUSBOOK_MIMETYPES.join(
                '" or "'
            )}", got "${mimeTypeText}"`
        )
    }

    const filetypeVersion = Number.parseFloat(filetypeVersionText)
    if (
        Number.isNaN(filetypeVersion) ||
        filetypeVersion < MIN_FIDUSBOOK_VERSION ||
        filetypeVersion > MAX_FIDUSBOOK_VERSION
    ) {
        throw new Error(
            `Unsupported Fidusbook version "${filetypeVersionText}". Expected ${FIDUSBOOK_VERSION}.`
        )
    }

    const book = JSON.parse(bookText)
    if (!book.settings) {
        book.settings = {language: "en-US"}
    }
    if (!book.settings.language) {
        book.settings.language = "en-US"
    }
    if (!book.metadata) {
        book.metadata = {}
    }

    const archivedChapters = [...(book.chapters || [])].sort(
        (a, b) => a.chapter_index - b.chapter_index
    )

    const documentList = []
    const chapters = []

    for (const archivedChapter of archivedChapters) {
        const ci = archivedChapter.chapter_index

        const docText = await zip
            .file(`chapters/${ci}/document.json`)
            ?.async("string")
        const imagesText = await zip
            .file(`chapters/${ci}/images.json`)
            ?.async("string")
        const bibText = await zip
            .file(`chapters/${ci}/bibliography.json`)
            ?.async("string")

        if (!docText || !imagesText || !bibText) {
            throw new Error(`Missing chapter data for chapter index ${ci}`)
        }

        const docJson = JSON.parse(docText)
        const imagesJson = JSON.parse(imagesText)
        const bibJson = JSON.parse(bibText)

        const updated = updateFile(
            docJson.content,
            CURRENT_DOCUMENT_VERSION,
            bibJson,
            imagesJson
        )
        const content = fillDefaultAttrs(updated.doc)

        const images = await buildChapterImageDB(zip, ci, imagesJson)

        const settingsSource =
            docJson.settings || content?.attrs || {}

        let title = docJson.title || ""
        if (!title) {
            const firstChild = content?.content?.[0]
            if (firstChild?.content?.[0]?.text) {
                title = firstChild.content[0].text
            }
        }

        const id = ci + 1
        documentList.push({
            id,
            title: title || "Untitled",
            path: docJson.path || "",
            content,
            rawContent: JSON.parse(JSON.stringify(content)),
            settings: {
                ...DEFAULT_SETTINGS,
                ...settingsSource
            },
            comments: docJson.comments || {},
            images,
            bibliography: bibJson,
            e2ee: docJson.e2ee,
            e2ee_salt: docJson.e2ee_salt,
            e2ee_iterations: docJson.e2ee_iterations
        })

        chapters.push({
            text: id,
            number: archivedChapter.number,
            part: archivedChapter.part || "",
            chapter_index: ci
        })
    }

    book.chapters = chapters

    return {book, documentList}
}

async function buildChapterImageDB(zip, chapterIndex, imagesJson) {
    const db = {}

    for (const [imageId, entry] of Object.entries(imagesJson)) {
        const relativePath = entry.image
        if (!relativePath) {
            db[imageId] = entry
            continue
        }

        const zipEntry = zip.file(
            `chapters/${chapterIndex}/${relativePath}`
        )
        if (zipEntry) {
            const blob = await zipEntry.async("blob")
            const file_type =
                entry.file_type || relativePath.split(".").pop() || "bin"
            db[imageId] = {
                ...entry,
                image: blob,
                file_type
            }
        } else {
            db[imageId] = entry
        }
    }

    return db
}
