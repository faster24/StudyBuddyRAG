// Packs the built plugin for browsers that can't install it. Uncompressed, so it needs no zip program or package
import { readFileSync, writeFileSync } from "node:fs"
import { crc32 } from "node:zlib"

const DIR = "public/obsidian-plugin"
const files: Buffer[] = []
const index: Buffer[] = []
let offset = 0

for (const file of ["main.js", "manifest.json"]) {
    const name = Buffer.from(`studybuddy-sync/${file}`)
    const data = readFileSync(`${DIR}/${file}`)
    // Shared by both headers: version, flags, method, time, date (1 January 1980), checksum, sizes, name length, extra length
    const info = Buffer.alloc(26)
    info.writeUInt16LE(20, 0)
    info.writeUInt16LE(0x21, 8)
    info.writeUInt32LE(crc32(data), 10)
    info.writeUInt32LE(data.length, 14)
    info.writeUInt32LE(data.length, 18)
    info.writeUInt16LE(name.length, 22)
    const start = Buffer.alloc(4)
    start.writeUInt32LE(offset)
    const entry = Buffer.concat([Buffer.from("PK\x03\x04"), info, name, data])
    files.push(entry)
    index.push(Buffer.concat([Buffer.from("PK\x01\x02\x14\x00"), info, Buffer.alloc(10), start, name]))
    offset += entry.length
}

const end = Buffer.alloc(22)
end.write("PK\x05\x06")
end.writeUInt16LE(files.length, 8)
end.writeUInt16LE(files.length, 10)
end.writeUInt32LE(Buffer.concat(index).length, 12)
end.writeUInt32LE(offset, 16)
writeFileSync(`${DIR}/studybuddy-sync.zip`, Buffer.concat([...files, ...index, end]))
