import { P2BotWidget as SharedP2BotWidget } from "@workspace/p2bot";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";

export default function P2BotWidget() {
  return (
    <SharedP2BotWidget
      site="p2p-website"
      apiBase={API_BASE}
      logoSrc="/p2p-website/images/p2p-logo.jpeg"
      openingMessage="What's good! I'm P2Bot — your AI fitness coach, rehab guide, and P2P platform assistant. Whether you're training for gains, recovering from injury, or exploring what P2P FitTech can do for your facility — I've got you. What are we working on today? 💪🔥"
      quickChips={[
        { emoji: "💪", label: "Build my workout" },
        { emoji: "🦵", label: "Rehab help" },
        { emoji: "🥗", label: "Nutrition plan" },
        { emoji: "🏥", label: "For my facility" },
      ]}
      accentColor="#FF6B00"
      idleLabel="Ask P2Bot"
      headerLabel="AI Coach"
      headerBg="white"
      msgAreaBg="#fafafa"
      footerText="P2P FitTech™ · P2Bot AI · Powered by Claude"
    />
  );
}
