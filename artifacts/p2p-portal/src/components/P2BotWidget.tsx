import { P2BotWidget as SharedP2BotWidget } from "@workspace/p2bot";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";

export default function P2BotWidget() {
  return (
    <SharedP2BotWidget
      site="enterprise"
      apiBase={API_BASE}
      logoSrc="/p2p-portal/p2p-logo.png"
      logoFallbackSrc="/p2p-website/images/p2p-logo.jpeg"
      openingMessage="Hello! I'm P2Bot — your enterprise assistant for P2P FitTech. I can walk you through our platform features, ROI metrics, integration options, and our $49.99 enterprise demo. How can I help? 🏥"
      quickChips={[
        { emoji: "📅", label: "Book a demo" },
        { emoji: "💼", label: "Enterprise pricing" },
        { emoji: "🔗", label: "API & integrations" },
        { emoji: "📊", label: "Outcomes & ROI" },
      ]}
      accentColor="#FF6B00"
      idleLabel="P2P Support"
      headerLabel="P2P FitTech Support"
      headerBg="linear-gradient(135deg, #1a0a00 0%, #FF6B00 100%)"
      msgAreaBg="#fff8f4"
      footerText="P2P FitTech AI™ · Platform Support · Powered by Claude"
    />
  );
}
