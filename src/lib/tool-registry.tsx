import type { ComponentType } from "react";
import {
  ArrowRightLeft,
  Braces,
  Calendar,
  Diff,
  Droplet,
  Key,
  MessageSquare,
  Play,
  Search,
  StretchHorizontal,
  Timer,
  Youtube,
  type LucideIcon,
} from "lucide-react";

import { TOOL_COPY, type ToolCopy } from "@/copy/tools";
import { Base64Tool } from "@/tools/base64/base64";
import { ColorPickerTool } from "@/tools/color-picker/color-picker";
import { DifferTool } from "@/tools/differ/differ";
import { JwtDecoderTool } from "@/tools/jwt-decoder/jwt-decoder";
import { JsonPrettifyTool } from "@/tools/json-prettify/json-prettify";
import { JsonSearchTool } from "@/tools/json-search/json-search";
import { MdBuilderTool } from "@/tools/md-builder/md-builder";
import { StackedTextareasTool } from "@/tools/stacked-textareas/stacked-textareas";
import { TimerTool } from "@/tools/timer/timer";
import { UnixTimestampTool } from "@/tools/unix-timestamp/unix-timestamp";
import { VideoPlayerTool } from "@/tools/video-player/video-player";
import { YouTubePlayerTool } from "@/tools/youtube-player/youtube-player";

export type ToolId =
  | "unix-timestamp"
  | "timer"
  | "jwt-decoder"
  | "color-picker"
  | "video-player"
  | "youtube-player"
  | "stacked-textareas"
  | "json-search"
  | "base64"
  | "json-prettify"
  | "md-builder"
  | "differ";

export interface ToolEntry extends ToolCopy {
  component: ComponentType;
  icon: LucideIcon;
}

export const TOOL_REGISTRY: Record<ToolId, ToolEntry> = {
  "unix-timestamp": { ...TOOL_COPY["unix-timestamp"], component: UnixTimestampTool, icon: Calendar },
  timer: { ...TOOL_COPY.timer, component: TimerTool, icon: Timer },
  "jwt-decoder": { ...TOOL_COPY["jwt-decoder"], component: JwtDecoderTool, icon: Key },
  "color-picker": { ...TOOL_COPY["color-picker"], component: ColorPickerTool, icon: Droplet },
  "video-player": { ...TOOL_COPY["video-player"], component: VideoPlayerTool, icon: Play },
  "youtube-player": { ...TOOL_COPY["youtube-player"], component: YouTubePlayerTool, icon: Youtube },
  "stacked-textareas": { ...TOOL_COPY["stacked-textareas"], component: StackedTextareasTool, icon: StretchHorizontal },
  "json-search": { ...TOOL_COPY["json-search"], component: JsonSearchTool, icon: Search },
  base64: { ...TOOL_COPY.base64, component: Base64Tool, icon: ArrowRightLeft },
  "json-prettify": { ...TOOL_COPY["json-prettify"], component: JsonPrettifyTool, icon: Braces },
  "md-builder": { ...TOOL_COPY["md-builder"], component: MdBuilderTool, icon: MessageSquare },
  differ: { ...TOOL_COPY.differ, component: DifferTool, icon: Diff },
};

export const ALL_TOOL_IDS = Object.keys(TOOL_REGISTRY) as ToolId[];
