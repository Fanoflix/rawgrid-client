export const JWT_DECODER_COPY = {
  help: [
    "Paste a token like <header.payload.signature>, or edit the decoded JSON and press Confirm edits to rebuild the token. The signature is kept as it was, so an edited token won't verify.",
  ],
  tokenPlaceholder: "JWT",
  confirmEdits: "Confirm edits",
  confirmEditsHint: "Rebuild the token from the edited JSON",
  decodedJson: "Decoded JSON",
  copyDecodedJson: "Copy decoded JSON",
  errors: {
    invalidToken: "Invalid token",
    invalidJson: "Invalid JSON",
    expectedObject: "Expected an object",
    headerNotObject: "Header must be an object",
    payloadNotObject: "Payload must be an object",
    signatureNotString: "Signature must be a string",
  },
} as const;
