import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Minus, X } from "lucide-react";

export type P2BotSite = "p2p-website" | "p2cu" | "enterprise";

export interface QuickChip {
  emoji: string;
  label: string;
}

export interface P2BotWidgetProps {
  site: P2BotSite;
  apiBase: string;
  logoSrc: string;
  logoFallbackSrc?: string;
  openingMessage: string;
  quickChips: QuickChip[];
  accentColor: string;
  idleLabel: string;
  headerLabel: string;
  headerBg?: string;
  msgAreaBg?: string;
  footerText: string;
}

interface Message {
  role: "user" | "assistant";
  content: string;
}

export function P2BotWidget({
  site,
  apiBase,
  logoSrc,
  logoFallbackSrc,
  openingMessage,
  quickChips,
  accentColor,
  idleLabel,
  headerLabel,
  headerBg = "white",
  msgAreaBg = "#fafafa",
  footerText,
}: P2BotWidgetProps) {
  const [active, setActive] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: openingMessage },
  ]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sessionId = useMemo(() => crypto.randomUUID(), []);
  const accumulatedRef = useRef("");
  const rafRef = useRef<number | null>(null);
  const pendingFlushRef = useRef(false);

  useEffect(() => {
    if (active) messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, active]);

  useEffect(() => {
    if (active) setTimeout(() => inputRef.current?.focus(), 600);
  }, [active]);

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || streaming) return;

      const userMsg: Message = { role: "user", content: text.trim() };
      const newHistory = [...messages, userMsg];
      setMessages([...newHistory, { role: "assistant", content: "" }]);
      setInput("");
      setStreaming(true);
      setIsTyping(true);
      accumulatedRef.current = "";
      pendingFlushRef.current = false;

      const flushToDOM = () => {
        pendingFlushRef.current = false;
        const snapshot = accumulatedRef.current;
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = { role: "assistant", content: snapshot };
          return updated;
        });
        messagesEndRef.current?.scrollIntoView({ behavior: "instant" as ScrollBehavior });
      };

      const scheduleFlush = () => {
        if (pendingFlushRef.current) return;
        pendingFlushRef.current = true;
        rafRef.current = requestAnimationFrame(flushToDOM);
      };

      try {
        abortRef.current = new AbortController();
        const res = await fetch(`${apiBase}/p2bot/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: newHistory, sessionId, site }),
          signal: abortRef.current.signal,
        });

        const reader = res.body!.getReader();
        const decoder = new TextDecoder();
        setIsTyping(false);

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          for (const line of chunk.split("\n")) {
            if (!line.startsWith("data: ")) continue;
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content) {
                accumulatedRef.current += data.content;
                scheduleFlush();
              }
            } catch {}
          }
        }

        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        flushToDOM();
      } catch (err: unknown) {
        if (err instanceof Error && err.name !== "AbortError") {
          setIsTyping(false);
          setMessages((prev) => {
            const updated = [...prev];
            updated[updated.length - 1] = {
              role: "assistant",
              content: "Something went wrong. Please try again! 💪",
            };
            return updated;
          });
        }
      } finally {
        setStreaming(false);
        setIsTyping(false);
      }
    },
    [messages, streaming]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const isEnterprise = site === "enterprise";
  const headerTextColor = isEnterprise ? "white" : "#1a1a1a";
  const headerBorderColor = isEnterprise ? "transparent" : "#f0f0f0";
  const onlineDotBorder = isEnterprise ? "#0F172A" : "white";
  const closeIconHoverBg = isEnterprise ? "rgba(255,255,255,0.1)" : undefined;

  return (
    <>
      <AnimatePresence mode="wait">
        {!active ? (
          <motion.div
            key="idle"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.4 }}
            className="fixed bottom-6 right-6 z-50 flex flex-col items-center gap-3"
          >
            <motion.div
              animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0.15, 0.5] }}
              transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
              className="absolute rounded-full blur-xl pointer-events-none"
              style={{ width: 96, height: 96, top: 0, left: 0, background: accentColor }}
            />
            <motion.button
              onClick={() => setActive(true)}
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.96 }}
              animate={{ scale: [1, 1.03, 1] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              className="relative w-24 h-24 rounded-full overflow-hidden flex items-center justify-center"
              style={{
                background: "white",
                boxShadow: `0 0 0 3px ${accentColor}, 0 0 30px ${accentColor}70, 0 4px 20px rgba(0,0,0,0.18)`,
              }}
            >
              <img
                src={logoSrc}
                alt="P2Bot"
                className="w-full h-full object-cover"
                onError={(e) => {
                  if (logoFallbackSrc) (e.target as HTMLImageElement).src = logoFallbackSrc;
                }}
              />
              <div
                className="absolute inset-0 flex items-center justify-center"
                style={{ background: "rgba(0,0,0,0.45)", backdropFilter: "blur(1px)" }}
              >
                <span
                  className="text-white font-black text-[11px] tracking-[0.12em] uppercase text-center leading-tight"
                  style={{ textShadow: "0 1px 4px rgba(0,0,0,0.85)" }}
                >
                  Chat
                  <br />
                  Now
                </span>
              </div>
            </motion.button>
            <motion.p
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="text-[10px] font-bold tracking-widest uppercase px-3 py-1 rounded-full shadow-sm"
              style={{
                color: accentColor,
                background: "rgba(255,255,255,0.93)",
                border: `1px solid ${accentColor}33`,
              }}
            >
              {idleLabel}
            </motion.p>
          </motion.div>
        ) : (
          <motion.div
            key="active"
            initial={{ opacity: 0, scale: 0.6, y: 60, originX: 1, originY: 1 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.7, y: 40 }}
            transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
            className="fixed bottom-6 right-6 z-50 flex flex-col"
            style={{
              width: 360,
              height: 580,
              background: "white",
              borderRadius: 20,
              border: `2px solid ${accentColor}`,
              boxShadow: `0 0 0 1px ${accentColor}1a, 0 0 40px ${accentColor}2e, 0 20px 60px rgba(0,0,0,0.16)`,
              overflow: "hidden",
            }}
          >
            {/* Header */}
            <div
              className="flex items-center gap-3 px-4 py-3 flex-shrink-0"
              style={{
                background: headerBg,
                borderBottom: `1px solid ${headerBorderColor}`,
              }}
            >
              <button onClick={() => setActive(false)} className="relative flex-shrink-0">
                <img
                  src={logoSrc}
                  alt="P2Bot"
                  className="w-10 h-10 rounded-full object-cover"
                  style={{
                    border: `2px solid ${accentColor}`,
                    boxShadow: `0 0 10px ${accentColor}44`,
                  }}
                  onError={(e) => {
                    if (logoFallbackSrc) (e.target as HTMLImageElement).src = logoFallbackSrc;
                  }}
                />
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-[#00E676] rounded-full border-2"
                  style={{ borderColor: onlineDotBorder }}
                />
              </button>
              <div className="flex-1 min-w-0">
                <p
                  className="font-black text-sm leading-none"
                  style={{ color: headerTextColor }}
                >
                  P2Bot
                </p>
                <p className="text-[11px] text-[#00C060] font-semibold mt-0.5">
                  ● {headerLabel} · Live
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setActive(false)}
                  className="w-8 h-8 rounded-full flex items-center justify-center transition"
                  style={{ color: isEnterprise ? "rgba(255,255,255,0.5)" : "#9ca3af" }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLButtonElement).style.background =
                      closeIconHoverBg ?? "rgba(0,0,0,0.06)";
                    (e.currentTarget as HTMLButtonElement).style.color = isEnterprise ? "white" : "#4b5563";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLButtonElement).style.background = "transparent";
                    (e.currentTarget as HTMLButtonElement).style.color = isEnterprise ? "rgba(255,255,255,0.5)" : "#9ca3af";
                  }}
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    setActive(false);
                    setMessages([{ role: "assistant", content: openingMessage }]);
                  }}
                  className="w-8 h-8 rounded-full flex items-center justify-center transition"
                  style={{ color: isEnterprise ? "rgba(255,255,255,0.5)" : "#9ca3af" }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLButtonElement).style.background =
                      closeIconHoverBg ?? "rgba(0,0,0,0.06)";
                    (e.currentTarget as HTMLButtonElement).style.color = isEnterprise ? "#f87171" : "#ef4444";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLButtonElement).style.background = "transparent";
                    (e.currentTarget as HTMLButtonElement).style.color = isEnterprise ? "rgba(255,255,255,0.5)" : "#9ca3af";
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div
              className="flex-1 overflow-y-auto px-4 py-4 space-y-3"
              style={{ background: msgAreaBg }}
            >
              {messages.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  {msg.role === "assistant" && (
                    <img
                      src={logoSrc}
                      alt=""
                      className="w-6 h-6 rounded-full object-cover flex-shrink-0 mt-1 mr-2 self-start"
                      style={{ border: `1.5px solid ${accentColor}` }}
                      onError={(e) => {
                        if (logoFallbackSrc) (e.target as HTMLImageElement).src = logoFallbackSrc;
                      }}
                    />
                  )}
                  <div
                    className="max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed"
                    style={
                      msg.role === "user"
                        ? { background: accentColor, color: "white", borderBottomRightRadius: 4 }
                        : {
                            background: "white",
                            color: "#1a1a1a",
                            border: `1px solid ${accentColor}18`,
                            borderBottomLeftRadius: 4,
                            boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
                          }
                    }
                  >
                    {msg.role === "assistant" && i === 0 && (
                      <p
                        className="text-[10px] font-black tracking-widest uppercase mb-1.5"
                        style={{ color: accentColor }}
                      >
                        P2BOT
                      </p>
                    )}
                    {msg.content || (
                      <span className="flex gap-1 items-center py-0.5">
                        <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0 }} className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: accentColor }} />
                        <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: accentColor }} />
                        <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: accentColor }} />
                      </span>
                    )}
                  </div>
                </div>
              ))}

              {isTyping && (
                <div className="flex justify-start">
                  <img
                    src={logoSrc}
                    alt=""
                    className="w-6 h-6 rounded-full object-cover flex-shrink-0 mt-1 mr-2"
                    style={{ border: `1.5px solid ${accentColor}` }}
                    onError={(e) => {
                      if (logoFallbackSrc) (e.target as HTMLImageElement).src = logoFallbackSrc;
                    }}
                  />
                  <div
                    className="bg-white rounded-2xl rounded-bl-sm px-4 py-3 flex gap-1 items-center shadow-sm"
                    style={{ border: `1px solid ${accentColor}18` }}
                  >
                    <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0 }} className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: accentColor }} />
                    <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: accentColor }} />
                    <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: accentColor }} />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Quick chips */}
            {messages.length <= 2 && !streaming && (
              <div
                className="px-4 pb-2 flex flex-wrap gap-2 flex-shrink-0"
                style={{ background: msgAreaBg }}
              >
                {quickChips.map((chip) => (
                  <button
                    key={chip.label}
                    onClick={() => sendMessage(chip.label)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-bold transition-all hover:scale-105 active:scale-95"
                    style={{
                      background: "white",
                      border: `1.5px solid ${accentColor}`,
                      color: accentColor,
                      boxShadow: `0 1px 4px ${accentColor}18`,
                    }}
                  >
                    <span>{chip.emoji}</span> {chip.label}
                  </button>
                ))}
              </div>
            )}

            {/* Input */}
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 px-4 py-3 flex-shrink-0"
              style={{ borderTop: `1px solid ${accentColor}14`, background: "white" }}
            >
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={streaming}
                placeholder="Ask me anything…"
                className="flex-1 text-sm text-gray-800 placeholder:text-gray-400 outline-none bg-transparent"
              />
              <button
                type="submit"
                disabled={!input.trim() || streaming}
                className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition-all"
                style={{
                  background: input.trim() && !streaming ? accentColor : "#f0f0f0",
                  color: input.trim() && !streaming ? "white" : "#bbb",
                }}
              >
                <Send className="w-4 h-4" />
              </button>
            </form>

            <div
              className="text-center py-1.5 flex-shrink-0"
              style={{ borderTop: "1px solid #f6f6f6", background: "white" }}
            >
              <p className="text-[10px] text-gray-300 tracking-widest uppercase">
                {footerText}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default P2BotWidget;
