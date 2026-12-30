// Native SVG-to-PNG rasterizer shim replacing exporter/tools/svg.ts so SVG
// images can be embedded in DOCX/ODT without a browser canvas. Rasterization is
// performed by the Rust `resvg` crate via native.svg2png.
export async function svg2png(blob) {
    const native = globalThis.__native
    const text = await blob.text()
    const res = native.svg2png(new TextEncoder().encode(text).buffer)
    return {
        blob: new Blob([res.data], {type: "image/png"}),
        width: res.width,
        height: res.height
    }
}
