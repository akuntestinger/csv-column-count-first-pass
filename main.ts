// CSV column count: one whole-file, single-pass byte scan.
//
// The input is valid UTF-8 and lines end only at LF (0x0A). The only
// other bytes with meaning are the double-quote (0x22) and the comma
// (0x2C). Those byte values never occur inside a multi-byte UTF-8
// sequence (continuation/lead bytes are all >= 0x80), so scanning raw
// bytes is exactly equivalent to scanning characters, and every other
// character -- VT, FF, U+0085, U+2028, NUL, BOM, emoji, look-alike
// commas/quotes from other scripts -- is an ordinary byte here.
//
// Per line the scanner keeps an inQuotes flag, initially off:
//   - '"' toggles the flag, EXCEPT when the flag is on and the next
//     byte is also '"': both are consumed as one literal quote and
//     the flag stays on.
//   - ',' counts only while the flag is off.
//   - LF ends the line: emit (commas + 1) as decimal plus LF, then
//     reset the count and the flag. An empty line therefore emits 1,
//     and a file ending in two LFs yields a final empty line.
// The flag never carries into the next line, even if a quote is left
// unclosed. Output is accumulated and written once, byte for byte.
import fs from "node:fs";
import path from "node:path";

const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

const inputName = fs.readdirSync(inputDir).find((name) => name.endsWith(".in"));
if (!inputName) {
  throw new Error(`no .in file found in input directory: ${inputDir}`);
}
const stem = inputName.slice(0, -3);
const data = fs.readFileSync(path.join(inputDir, inputName));

const parts = [];
let commas = 0;
let inQuotes = false;

for (let i = 0; i < data.length; i++) {
  const b = data[i];
  if (b === 0x22) {
    // Double-quote: doubled quote inside quotes is a literal.
    if (inQuotes && data[i + 1] === 0x22) {
      i++; // consume the second quote too; flag stays on
    } else {
      inQuotes = !inQuotes;
    }
  } else if (b === 0x2c) {
    if (!inQuotes) commas++;
  } else if (b === 0x0a) {
    parts.push(commas + 1);
    commas = 0;
    inQuotes = false;
  }
  // Every other byte is ordinary and changes nothing.
}

fs.mkdirSync(outputDir, { recursive: true });
const outputPath = path.join(outputDir, stem + ".out");
fs.writeFileSync(outputPath, parts.join("\n") + (parts.length ? "\n" : ""));
fs.chmodSync(outputPath, 0o644);
