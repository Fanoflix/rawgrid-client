export const BASE64_COPY = {
  help: [
    "The left box holds Base64, the right box holds plain text. The boxes do not update each other as you type — press Decode or Encode to move a value across. UTF-8 safe, URL-safe Base64 accepted.",
  ],
  outOfSync: "Out of sync",
  encoded: "Base64",
  decoded: "Plain text",
  decode: "Decode",
  encode: "Encode",
  characterCount: (count: number) => `${count} ${count === 1 ? "char" : "chars"}`,
  copyEncoded: "Copy Base64",
  copyDecoded: "Copy plain text",
  errors: {
    cannotEncode: "Could not encode this text",
    unexpectedCharacters: "Invalid Base64: unexpected characters",
    malformed: "Invalid Base64: malformed input",
    notUtf8: "Decoded bytes are not valid UTF-8 text",
  },
} as const;
