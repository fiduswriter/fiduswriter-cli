// Port of fiduswriter-cli-ts/src/utils/templates.ts: custom templates are read
// from disk via Rust bindings, while the default book templates are embedded in
// the standalone Rust binary.
const DOCX_MIME =
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
const ODT_MIME = "application/vnd.oasis.opendocument.text"

export async function loadDocxTemplate(templatePath) {
    const native = globalThis.__native
    const bytes = templatePath
        ? native.readFile(templatePath)
        : native.readAsset("templates/Classic.docx")
    return new Blob([bytes], {type: DOCX_MIME})
}

export async function loadOdtTemplate(templatePath) {
    const native = globalThis.__native
    const bytes = templatePath
        ? native.readFile(templatePath)
        : native.readAsset("templates/Free.odt")
    return new Blob([bytes], {type: ODT_MIME})
}
