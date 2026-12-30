import { BRAND_COPY } from "@/copy/brand";

export const LANDING_COPY = {
  tagline: "Handy engineering tools",
  highlights: [
    "Extreme care for UX",
    "Drag and drop layout",
    "Persistent",
    "No ads",
  ],
  openToolbox: "Open toolbox",
  contribute: "Contribute",
  videoLabel: `${BRAND_COPY.name} launch video`,
  muteVideo: "Mute video",
  unmuteVideo: "Unmute video",
  intro:
    "Everyday developer tools in one resizable, drag-and-drop grid. No sign-ups, no tracking — open source and runs entirely in your browser.",
  ideaBy: "Idea by",
  mdBuilderIdeaAuthor: "@TheSalarKhan",
  featuresTitle: "Features",
  showcases: {
    focusMode: {
      title: "Focus on one tool",
      description:
        "Hover a tool and press ⌘⇧F to give it the whole grid. The rest wait as tabs, and Esc brings your layout back.",
      imageAlt: "MD Builder filling the grid in focus mode with the other tools as tabs",
    },
    keyboard: {
      title: "Do everything via keyboard",
      description:
        "Press ⌘K to start a timer, decode a token or switch themes without reaching for the mouse.",
      imageAlt: "Command palette filtering timer actions",
    },
    spaces: {
      title: "Arrange your own grid",
      description:
        "Drag tools between spaces, hide the ones you don't need, and the rest grow to fill the room.",
      imageAlt: "Dragging a tool onto another space in edit mode",
    },
  },
  builtBy: "Built by",
} as const;
