// In-memory counterpart of fiduswriter-cli-ts/src/importers/backend.ts.
// Produces the exact same intermediate .fidus zip archive (using Uint8Array
// output rather than Node's Buffer) and keeps it in memory.
import JSZip from "jszip"
import {FW_DOCUMENT_VERSION} from "@fiduswriter/document/schema"

export class InMemoryNativeImporterBackend {
    constructor() {
        this.docId = 1
        this.path = ""
        this.images = {}
        this.lastOutputBytes = null
    }

    async createDoc(_template, _importId, requestedPath) {
        this.docId = Date.now()
        this.path = requestedPath || ""
        return {id: this.docId, path: this.path}
    }

    async saveImages(images, _docId, _e2eeOptions) {
        const translationTable = {}
        let counter = 1

        for (const [id, entry] of Object.entries(images.db)) {
            const imageValue = entry.file ?? entry.image
            if (!imageValue) continue

            let blob
            if (imageValue instanceof Blob) {
                blob = imageValue
            } else if (imageValue instanceof ArrayBuffer) {
                blob = new Blob([imageValue])
            } else if (ArrayBuffer.isView(imageValue)) {
                blob = new Blob([
                    imageValue.buffer.slice(
                        imageValue.byteOffset,
                        imageValue.byteOffset + imageValue.byteLength
                    )
                ])
            } else {
                continue
            }

            const ext =
                entry.file_type || blob.type.split("/")[1] || "bin"
            const filename = `image-${id}.${ext}`
            const newId = counter
            this.images[String(newId)] = {filename, blob}
            translationTable[id] = newId
            counter++
        }

        return translationTable
    }

    async saveDocument(saveData, _e2eeOptions) {
        const now = Date.now()
        const docTitle = saveData.title || "untitled"
        const slug =
            docTitle
                .replace(/[^a-zA-Z0-9\s]/g, "")
                .toLowerCase()
                .replace(/\s/g, "-") || "untitled"

        const documentJson = JSON.stringify(saveData.content, null, 2)
        const bibliographyJson = JSON.stringify(
            saveData.bibliography,
            null,
            2
        )
        const imagesMetaJson = JSON.stringify(
            Object.fromEntries(
                Object.entries(this.images).map(([id, {filename}]) => [
                    id,
                    {
                        image: filename,
                        title: "",
                        file_type: filename.split(".").pop()
                    }
                ])
            ),
            null,
            2
        )

        const zip = new JSZip()
        zip.file("mimetype", "application/vnd.fiduswriter+zip", {
            compression: "STORE"
        })
        zip.file("filetype-version", FW_DOCUMENT_VERSION, {
            compression: "STORE"
        })
        zip.file("document.json", documentJson)
        zip.file("bibliography.json", bibliographyJson)
        zip.file("images.json", imagesMetaJson)

        for (const {filename, blob} of Object.values(this.images)) {
            const arrayBuffer = await blob.arrayBuffer()
            zip.file(filename, arrayBuffer)
        }

        this.lastOutputBytes = await zip.generateAsync({
            type: "uint8array",
            mimeType: "application/vnd.fiduswriter+zip"
        })
        void slug

        return {added: now, updated: now}
    }

    extractTemplate = undefined
    decryptBufferToBase64 = undefined
    encryptImage = undefined
    encryptObject = undefined
    encrypt = undefined
    storeKeyInSession = undefined
}
