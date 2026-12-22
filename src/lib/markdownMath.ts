// remark-math and the notebook only understand $...$ and $$...$$, but models often emit \(...\) and \[...\].
// Code blocks are left untouched.
export const normalizeMathDelimiters = (text: string): string =>
    text
        .split(/(```[\s\S]*?```|`[^`\n]*`)/g)
        .map((part, index) => {
            if (index % 2 === 1) {
                return part
            }
            return part
                .replace(/\\\[([\s\S]*?)\\\]/g, (_, math: string) => `\n$$\n${math.trim()}\n$$\n`)
                .replace(/\\\(([\s\S]*?)\\\)/g, (_, math: string) => `$${math.trim()}$`)
        })
        .join("")
