"use client";
import "@/lib/devtools";
import "@openuidev/react-ui/styles/index.css";

import { AgentInterface, fetchLLM, useThemeModePreference } from "@openuidev/react-ui";
import type { ActionEvent } from "@openuidev/react-lang";
import { ChartColumn, ChefHat, Dog, Drum, Hammer, MapPinned, Plane, UtensilsCrossed } from "lucide-react";
import { runLibraryAction } from "@/lib/actions";
import { claudeStreamAdapter } from "@/lib/claude-stream";
import { fetchWithAccount } from "@/lib/account-choice";
import { AccountBadge } from "./account-badge";
import { ThemeMenu } from "./theme-menu";
import { withBase } from "@/lib/base-path";
import { localChatStorage, SaveMessages } from "@/lib/chat-storage";
import { webUrl } from "@/lib/components/style";
import { library } from "@/lib/library";
import { ThemeProvider } from "@openuidev/intelligent-ui-library";

// The chat opens @OpenUrl with a plain window.open of whatever URL the model wrote. So only
// http(s) URLs open, in a new tab without an opener; a javascript: or data: URL does nothing.
if (typeof window !== "undefined") {
  const open = window.open.bind(window);
  window.open = (url?: string | URL) => {
    const safe = webUrl(String(url ?? ""));
    return safe ? open(safe, "_blank", "noopener,noreferrer") : null;
  };
}

// Starter prompts, from the original open-intelligent-ui demo.
const starters = [
  { displayText: "Build an IKEA KALLAX", prompt: "I just bought an IKEA KALLAX. Can you walk me through building it?", icon: <Hammer size={16} /> },
  { displayText: "Plan a day in San Francisco", prompt: "I'm in San Francisco for a day, plan a sightseeing route for me", icon: <MapPinned size={16} /> },
  { displayText: "Visit Kyoto in November", prompt: "Plan a slow four-day trip to Kyoto in November, with temples, gardens and a map", icon: <Plane size={16} /> },
  { displayText: "Plan a dinner menu", prompt: "Plan a dinner menu for friends, with a shopping list that scales with the number of guests", icon: <UtensilsCrossed size={16} /> },
  { displayText: "Cook a slow-roasted lamb", prompt: "Walk me through a slow-roasted lamb shoulder with potatoes and herbs", icon: <ChefHat size={16} /> },
  { displayText: "Design a dog vest", prompt: "Make a moodboard for a dog vest, with material options and colour choices", icon: <Dog size={16} /> },
  { displayText: "Build a sales dashboard", prompt: "Build an analytics dashboard over demo sales data, with a chart and a what-if scenario slider", icon: <ChartColumn size={16} /> },
  { displayText: "Jam in a drum lab", prompt: "Make a drum lab I can play: a 16-step sequencer with tempo, swing and a few performance pads", icon: <Drum size={16} /> },
];

const llm = fetchLLM({
  url: withBase("/api/chat"),
  // Claude's own stream events; messages go out in the chat's own format (the default).
  streamAdapter: claudeStreamAdapter(),
  // Names the account picked in the header, so a switch applies from the next question on.
  fetch: fetchWithAccount,
});

// Threads and messages persist in localStorage (created once, on the client).
const storage = typeof window === "undefined" ? undefined : localChatStorage();

// The chat sends @ToAssistant and opens @OpenUrl itself; every other action,
// such as the library's @CopyToClipboard, reaches onAction.
function onAction(event: ActionEvent) {
  void runLibraryAction(event);
}

export default function Home() {
  // Light, Dark or System (the default), kept in this browser. The library reads its mode
  // from its own ThemeProvider, not from AgentInterface's theme, so both get it.
  const { preference, setPreference, mode } = useThemeModePreference();
  return (
    <ThemeProvider mode={mode}>
      <div className="chat-shell" data-theme={mode}>
        <AgentInterface
          llm={llm}
          storage={storage}
          componentLibrary={library}
          onAction={onAction}
          agentName="Claude"
          logoUrl={withBase("/mark.svg")}
          theme={{ mode }}
          starters={starters}
        >
          <AgentInterface.ThreadHeader
            showChatTitle={false}
            start={<AccountBadge />}
            end={<ThemeMenu preference={preference} onChange={setPreference} />}
          />
          <AgentInterface.Welcome
            image={<img src={withBase("/welcome.svg")} alt="" className="welcome-art" />}
            title="What can I help with?"
            starterVariant="card"
            glowAnimation
          />
          <SaveMessages />
        </AgentInterface>
      </div>
    </ThemeProvider>
  );
}
