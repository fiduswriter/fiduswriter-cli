// Port of fiduswriter-cli-ts/src/utils/csl.ts.
import {CSL, createCSL} from "citeproc-plus"

const DEFAULT_STYLE = "apa"

export async function loadCSL(styleName) {
    const requestedName = styleName || DEFAULT_STYLE
    const catalog = new CSL()
    const styles = await catalog.getStyles()

    const resolvedName = styles[requestedName]
        ? requestedName
        : DEFAULT_STYLE

    if (resolvedName !== requestedName) {
        console.error(
            `Unknown citation style "${requestedName}". ` +
                `Falling back to the default style "${DEFAULT_STYLE}".`
        )
    }

    const style = await catalog.getStyle(resolvedName)
    const csl = createCSL({[resolvedName]: style})
    return {csl, styleName: resolvedName}
}
