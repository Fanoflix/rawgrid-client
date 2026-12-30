import { CopyButton } from "@/components/copy-button";
import { FontSizeButtons } from "@/components/font-size-buttons";
import { Hint } from "@/components/hint";
import { ToolInfo } from "@/components/tool-info";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { JsonEditor } from "@/components/json-editor";
import { JWT_DECODER_COPY } from "@/copy/jwt-decoder";
import { useJwtDecoderWithCommands as useJwtDecoder } from "@/tools/jwt-decoder/lib/use-jwt-decoder-commands";

export function JwtDecoderTool() {
  const {
    state,
    handleTokenChange,
    handleOutputChange,
    confirmEdits,
    increaseFont,
    decreaseFont,
  } = useJwtDecoder();

  return (
    <div className="flex h-full w-full flex-col gap-0">
      <div
        data-overflow-tooltip
        className="flex items-center border-b border-border px-1 h-8 gap-1"
      >
        <ToolInfo toolId="jwt-decoder" detailed={JWT_DECODER_COPY.help} />
        <Input
          value={state.token}
          onChange={handleTokenChange}
          onKeyDown={(event) => {
            if (event.key === "Tab") event.preventDefault();
          }}
          placeholder={JWT_DECODER_COPY.tokenPlaceholder}
          className="rounded-none text-xs font-medium truncate"
        />
        {state.hasDraft && (
          <Hint label={state.draftError ?? JWT_DECODER_COPY.confirmEditsHint}>
            <span className="shrink-0">
              <Button
                type="button"
                variant="primary-outline"
                size="xs"
                onClick={confirmEdits}
                disabled={state.draftError !== null}
              >
                {state.draftError ?? JWT_DECODER_COPY.confirmEdits}
              </Button>
            </span>
          </Hint>
        )}
      </div>
      <div className="relative flex-1 min-h-0 group">
        <JsonEditor
          value={state.editorJson}
          onChange={handleOutputChange}
          fontSize={state.fontSize}
          placeholder={JWT_DECODER_COPY.decodedJson}
          ariaLabel={JWT_DECODER_COPY.decodedJson}
        />
        <div className="absolute right-1 top-1 flex gap-0 opacity-0 transition-opacity group-hover:opacity-100">
          <CopyButton
            value={state.editorJson}
            ariaLabel={JWT_DECODER_COPY.copyDecodedJson}
          />
          <FontSizeButtons
            onIncrease={increaseFont}
            onDecrease={decreaseFont}
            isJoinedToPreviousButton
          />
        </div>
      </div>
    </div>
  );
}
