import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react"

import SourceLink from "@/components/SourceLink"
import { readSources } from "./nodes"

export default function SourceNoteView({ node }: NodeViewProps) {
    const sources = readSources(node.attrs.sources)
    return (
        <NodeViewWrapper className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" data-drag-handle>
            <span>{sources.length ? (sources.length === 1 ? "Source:" : "Sources:") : "Saved chat answer"}</span>
            {sources.map((source, i) => <SourceLink key={i} source={source} label={source.label} />)}
        </NodeViewWrapper>
    )
}
