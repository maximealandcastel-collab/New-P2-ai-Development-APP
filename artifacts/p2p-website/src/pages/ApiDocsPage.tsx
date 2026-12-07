import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Code2, Copy, Check, ChevronRight, Lock, Globe,
  Zap, Users, Building2, Dumbbell, MessageSquare,
  Smartphone, Shield, Activity, Key, BookOpen, ExternalLink,
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { useTheme } from "@/context/ThemeContext";

const BASE_URL = "https://YOUR_DEPLOYMENT.replit.app/api/v1";

// ─── Method badge ─────────────────────────────────────────────────────────────
function Method({ type }: { type: "GET" | "POST" | "PATCH" | "DELETE" | "PUT" }) {
  const styles: Record<string, string> = {
    GET:    "bg-green-500/10 text-green-600 border-green-500/30",
    POST:   "bg-[#FF6B00]/10 text-[#FF6B00] border-[#FF6B00]/30",
    PATCH:  "bg-blue-500/10 text-blue-500 border-blue-500/30",
    DELETE: "bg-red-500/10 text-red-500 border-red-500/30",
    PUT:    "bg-purple-500/10 text-purple-500 border-purple-500/30",
  };
  return (
    <span className={`inline-block text-[10px] font-black tracking-widest px-2 py-0.5 rounded border ${styles[type]} uppercase`}>
      {type}
    </span>
  );
}

// ─── Copy button ──────────────────────────────────────────────────────────────
function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="p-1.5 rounded-md bg-white/5 hover:bg-white/10 text-gray-400 hover:text-gray-200 transition-all"
      title="Copy"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

// ─── Code block ───────────────────────────────────────────────────────────────
function Code({ label, children }: { label?: string; children: string }) {
  return (
    <div className="rounded-xl overflow-hidden border border-white/8 bg-[#0d1117] mt-2">
      {label && (
        <div className="flex items-center justify-between px-4 py-2 border-b border-white/8 bg-white/3">
          <span className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">{label}</span>
          <CopyBtn text={children} />
        </div>
      )}
      {!label && (
        <div className="flex justify-end px-3 pt-2">
          <CopyBtn text={children} />
        </div>
      )}
      <pre className="px-4 pb-4 pt-2 text-[12px] leading-[1.8] text-gray-300 overflow-x-auto whitespace-pre font-mono">
        {children}
      </pre>
    </div>
  );
}

// ─── Endpoint row ─────────────────────────────────────────────────────────────
function Endpoint({
  method, path, desc, auth, body, response, note,
}: {
  method: "GET" | "POST" | "PATCH" | "DELETE" | "PUT";
  path: string;
  desc: string;
  auth?: "jwt" | "admin-key" | "public";
  body?: string;
  response?: string;
  note?: string;
}) {
  const [open, setOpen] = useState(false);
  const authLabel = auth === "jwt" ? "Bearer JWT" : auth === "admin-key" ? "x-admin-key" : "Public";
  const authColor = auth === "jwt" ? "text-blue-400" : auth === "admin-key" ? "text-amber-400" : "text-green-400";
  return (
    <div className="border border-white/8 rounded-xl overflow-hidden bg-[#0d1117]">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/3 transition-colors text-left"
      >
        <Method type={method} />
        <code className="text-sm text-gray-200 font-mono flex-1 truncate">{path}</code>
        <span className={`text-[10px] font-semibold ${authColor} flex-shrink-0 hidden sm:block`}>{authLabel}</span>
        <ChevronRight className={`w-3.5 h-3.5 text-gray-500 flex-shrink-0 transition-transform ${open ? "rotate-90" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-white/8 px-4 py-4 space-y-3">
          <p className="text-sm text-gray-400 leading-relaxed">{desc}</p>
          {note && <p className="text-xs text-amber-400/80 bg-amber-500/5 border border-amber-500/20 rounded-lg px-3 py-2">{note}</p>}
          {body && <Code label="Request Body">{body}</Code>}
          {response && <Code label="Response">{response}</Code>}
        </div>
      )}
    </div>
  );
}

// ─── Section wrapper ──────────────────────────────────────────────────────────
function Section({ id, icon, title, badge, children }: {
  id: string; icon: React.ReactNode; title: string; badge?: string; children: React.ReactNode;
}) {
  return (
    <div id={id} className="scroll-mt-28">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-8 h-8 rounded-lg bg-[#FF6B00]/10 border border-[#FF6B00]/20 flex items-center justify-center text-[#FF6B00] flex-shrink-0">
          {icon}
        </div>
        <h2 className="text-lg font-black text-white">{title}</h2>
        {badge && (
          <span className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-400">
            {badge}
          </span>
        )}
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

// ─── Nav items ────────────────────────────────────────────────────────────────
const NAV = [
  { id: "setup",     icon: <Key className="w-3.5 h-3.5" />,          label: "Setup & Auth" },
  { id: "auth",      icon: <Lock className="w-3.5 h-3.5" />,         label: "Auth Endpoints" },
  { id: "onboard",   icon: <Globe className="w-3.5 h-3.5" />,        label: "Onboarding" },
  { id: "admin",     icon: <Shield className="w-3.5 h-3.5" />,       label: "Admin Approval" },
  { id: "gym",       icon: <Building2 className="w-3.5 h-3.5" />,    label: "Gym Endpoints" },
  { id: "group",     icon: <Users className="w-3.5 h-3.5" />,        label: "Group Endpoints" },
  { id: "member",    icon: <Dumbbell className="w-3.5 h-3.5" />,     label: "Member Endpoints" },
  { id: "watch",     icon: <Activity className="w-3.5 h-3.5" />,     label: "Watch / Health" },
  { id: "messages",  icon: <MessageSquare className="w-3.5 h-3.5" />, label: "Messaging" },
  { id: "devices",   icon: <Smartphone className="w-3.5 h-3.5" />,   label: "Devices & Push" },
  { id: "errors",    icon: <Code2 className="w-3.5 h-3.5" />,        label: "Error Format" },
];

export default function ApiDocsPage() {
  const { isDark } = useTheme();
  const [activeSection, setActiveSection] = useState("setup");

  function scrollTo(id: string) {
    setActiveSection(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className={`min-h-screen ${isDark ? "bg-[#0a0e14]" : "bg-[#0a0e14]"} text-foreground font-sans overflow-x-hidden`}>
      <Navbar />

      {/* ── Hero ── */}
      <section className="relative pt-36 pb-16 overflow-hidden" style={{ paddingTop: "clamp(7rem,14vw,12rem)" }}>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[300px] bg-[#FF6B00] opacity-[0.05] blur-[120px] rounded-full pointer-events-none" />
        <div className="page-container relative z-10">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#FF6B00]/30 bg-[#FF6B00]/10 text-[#FF6B00] text-sm font-medium mb-6">
              <Code2 className="w-4 h-4" /> Developer API — v1.0
            </div>
            <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-[1.1] text-white mb-5">
              P2P FitTech AI <br />
              <span className="gradient-text glow-text-orange">API Reference</span>
            </h1>
            <p className="text-gray-400 text-lg max-w-2xl leading-relaxed mb-8">
              The complete backend API powering the SwiftUI app, gym approvals, member management,
              Apple Watch sync, and push notifications. All endpoints live at one base URL.
            </p>

            {/* Base URL pill */}
            <div className="inline-flex items-center gap-3 bg-[#0d1117] border border-white/10 rounded-xl px-5 py-3 font-mono text-sm text-gray-200">
              <span className="text-[#FF6B00] font-black text-xs uppercase tracking-widest">Base URL</span>
              <span className="text-gray-500">|</span>
              <span>{BASE_URL}</span>
              <CopyBtn text={BASE_URL} />
            </div>

            {/* Quick stat pills */}
            <div className="flex flex-wrap gap-3 mt-6">
              {[
                { label: "40+ Endpoints", color: "border-[#FF6B00]/20 bg-[#FF6B00]/5 text-[#FF6B00]" },
                { label: "JWT Auth", color: "border-blue-500/20 bg-blue-500/5 text-blue-400" },
                { label: "APNs Push", color: "border-purple-500/20 bg-purple-500/5 text-purple-400" },
                { label: "HealthKit Sync", color: "border-green-500/20 bg-green-500/5 text-green-400" },
                { label: "PostgreSQL", color: "border-amber-500/20 bg-amber-500/5 text-amber-400" },
              ].map(p => (
                <span key={p.label} className={`text-xs font-bold px-3 py-1.5 rounded-full border ${p.color}`}>{p.label}</span>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Main layout: sidebar + content ── */}
      <div className="page-container pb-32">
        <div className="flex gap-8 lg:gap-12">

          {/* Sticky sidebar */}
          <aside className="hidden lg:block w-52 flex-shrink-0">
            <div className="sticky top-24 space-y-0.5">
              <p className="text-[9px] font-black uppercase tracking-widest text-gray-600 px-3 mb-3">Navigation</p>
              {NAV.map(n => (
                <button
                  key={n.id}
                  onClick={() => scrollTo(n.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-sm transition-all ${
                    activeSection === n.id
                      ? "bg-[#FF6B00]/10 text-[#FF6B00] font-bold"
                      : "text-gray-500 hover:text-gray-300 hover:bg-white/4"
                  }`}
                >
                  {n.icon}
                  {n.label}
                </button>
              ))}
            </div>
          </aside>

          {/* Content */}
          <div className="flex-1 min-w-0 space-y-12">

            {/* ── Setup & Auth ── */}
            <Section id="setup" icon={<Key className="w-4 h-4" />} title="Setup & Authentication">
              <div className="grid sm:grid-cols-2 gap-4 mb-4">
                <div className="bg-[#0d1117] border border-white/8 rounded-xl p-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2">Auth Type 1</p>
                  <p className="text-sm font-bold text-blue-400 mb-1">Bearer JWT</p>
                  <p className="text-xs text-gray-400 mb-3">Required for all member, gym, group, and messaging endpoints.</p>
                  <Code>{"Authorization: Bearer <token>"}</Code>
                </div>
                <div className="bg-[#0d1117] border border-white/8 rounded-xl p-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2">Auth Type 2</p>
                  <p className="text-sm font-bold text-amber-400 mb-1">Admin Key</p>
                  <p className="text-xs text-gray-400 mb-3">Required for all approval, suspension, and broadcast endpoints.</p>
                  <Code>{"x-admin-key: YOUR_ADMIN_API_KEY"}</Code>
                </div>
              </div>

              <p className="text-xs font-black uppercase tracking-widest text-gray-500 mb-3">Required Replit Secrets</p>
              <Code label="Environment Variables">{`JWT_SECRET=           # Token signing key (set to a strong random string)
ADMIN_API_KEY=        # Admin header key for approval routes
RESEND_API_KEY=       # Email delivery (resend.com)
APNS_KEY_ID=          # Apple Push Notifications key ID
APNS_TEAM_ID=         # Apple developer team ID
APNS_BUNDLE_ID=       # com.p2pfittech.app
APNS_PRIVATE_KEY=     # APNs private key (ES256)
ADMIN_DEVICE_TOKEN=   # Maxime's iPhone token for admin alerts
BASE_URL=             # https://your-replit-deployment.replit.app`}</Code>

              <p className="text-[10px] text-gray-500 mt-3">
                APNs and email gracefully skip if credentials are missing during development — the API still works in full.
              </p>

              <p className="text-xs font-black uppercase tracking-widest text-gray-500 mt-5 mb-3">SwiftUI Setup (APIConfig.swift)</p>
              <Code label="Swift">{`struct APIConfig {
    static let baseURL = "https://YOUR_DEPLOYMENT.replit.app/api/v1"
    static let adminKey = "YOUR_ADMIN_API_KEY"  // only for admin builds
}

// Store JWT in Keychain — never UserDefaults
// On 401: attempt one /auth/refresh then redirect to login
// On app launch: always call GET /member/:id + GET /gym/:id or /group/:id`}</Code>
            </Section>

            {/* ── Auth Endpoints ── */}
            <Section id="auth" icon={<Lock className="w-4 h-4" />} title="Auth Endpoints">
              <Endpoint
                method="POST" path="/auth/register" auth="public"
                desc="Register a new gym member or group member. Validates access code against approved gyms or groups. Hashes password with bcrypt. Returns a JWT on success."
                body={`{
  "username": "johndoe",
  "password": "REDACTED_CONFIGURE_SECURELY",
  "firstName": "John",
  "lastName": "Doe",
  "email": "redacted-855f96e983f1@example.invalid",
  "accessCode": "GYM-IRON-2026"   // from gym or group owner
}`}
                response={`{
  "token": "REDACTED_CONFIGURE_SECURELY",
  "user": {
    "id": "uuid",
    "username": "johndoe",
    "email": "redacted-855f96e983f1@example.invalid",
    "account_type": "gym_member",
    "current_streak": 0
  },
  "accountType": "gym_member"
}`}
              />
              <Endpoint
                method="POST" path="/auth/login" auth="public"
                desc="Authenticate an existing user. Returns JWT and full context — the gym or group object is included so the app can hydrate state in one call."
                body={`{
  "username": "johndoe",
  "password": "REDACTED_CONFIGURE_SECURELY"
}`}
                response={`{
  "token": "REDACTED_CONFIGURE_SECURELY",
  "user": { "id": "uuid", "username": "johndoe", "account_type": "gym_member", ... },
  "accountType": "gym_member",
  "gym": { "id": "uuid", "name": "Iron Temple", "status": "approved", "brandColor": "#FF6600", ... },
  "group": null
}`}
              />
              <Endpoint
                method="POST" path="/auth/refresh" auth="public"
                desc="Exchange an existing (even recently expired) JWT for a fresh one. Allows up to 7 days past expiry before forcing a full re-login."
                body={`// Authorization: Bearer <expired_token>
// No body required`}
                response={`{ "token": "REDACTED_CONFIGURE_SECURELY" }`}
              />
              <Endpoint
                method="POST" path="/auth/forgot-password" auth="public"
                desc="Sends a password reset link to the email address if it exists. Always returns 200 to prevent email enumeration."
                body={`{ "email": "redacted-855f96e983f1@example.invalid" }`}
                response={`{ "ok": true, "message": "If that email is registered, a reset link has been sent." }`}
              />
            </Section>

            {/* ── Onboarding ── */}
            <Section id="onboard" icon={<Globe className="w-4 h-4" />} title="Onboarding" badge="Public">
              <p className="text-sm text-gray-500 mb-3">
                These are public endpoints — no auth required. A gym or group submits their application
                and lands in the admin pending queue. Confirmation email + admin push sent automatically.
              </p>
              <Endpoint
                method="POST" path="/onboard/gym" auth="public"
                desc="Creates a new gym account with status 'pending'. Generates a unique member access code in format GYM-[NAME]-[YEAR]. Sends confirmation email to the owner and a push notification to admin."
                body={`{
  "gymName": "Iron Temple",
  "ownerName": "Jake Ruiz",
  "ownerEmail": "redacted-c22c128d1b96@example.invalid",
  "ownerPhone": "555-0101",
  "licensingTier": "boutique",        // "boutique" | "franchise"
  "brandColor": "#FF6600",
  "description": "Premium boutique gym in NYC"
}`}
                response={`{
  "gymId": "b1454904-bef0-49ba-acfe-4492d4d0abea",
  "status": "pending",
  "memberAccessCode": "GYM-IRON-2026",
  "message": "Application received — you'll be notified once approved."
}`}
              />
              <Endpoint
                method="POST" path="/onboard/group" auth="public"
                desc="Creates a new group account with status 'pending'. Generates access code in format GRP-[NAME]-[YEAR]. Group members join using this code on registration."
                body={`{
  "groupName": "Morning Warriors",
  "founderName": "Sara Kim",
  "founderEmail": "redacted-9498bd83d249@example.invalid",
  "founderPhone": "555-0202",
  "membershipPrice": 29.99,
  "memberCap": 100,
  "description": "6AM accountability group"
}`}
                response={`{
  "groupId": "uuid",
  "status": "pending",
  "accessCode": "GRP-MORN-2026",
  "message": "Application received — you'll be notified once approved."
}`}
              />
            </Section>

            {/* ── Admin Approval ── */}
            <Section id="admin" icon={<Shield className="w-4 h-4" />} title="Admin Approval" badge="x-admin-key">
              <p className="text-sm text-gray-500 mb-3">
                All routes here require the header <code className="text-amber-400">x-admin-key: YOUR_ADMIN_API_KEY</code>.
                These are used by the founder dashboard and are never exposed to end users.
              </p>
              <Endpoint
                method="GET" path="/admin/pending" auth="admin-key"
                desc="Returns all pending gyms and groups in one payload — the admin approval queue."
                response={`{
  "gyms": [
    { "id": "uuid", "name": "Iron Temple", "owner_email": "jake@...", "status": "pending", "created_at": "..." }
  ],
  "groups": []
}`}
              />
              <Endpoint
                method="GET" path="/admin/stats" auth="admin-key"
                desc="Returns a high-level platform overview — gym/group counts by status, total users, and watch syncs today."
                response={`{
  "gyms": [{"status": "approved", "count": "3"}, {"status": "pending", "count": "1"}],
  "groups": [],
  "totalUsers": 47,
  "watchSyncsToday": 12
}`}
              />
              <Endpoint
                method="GET" path="/admin/gyms?status=pending" auth="admin-key"
                desc="Returns all gyms, optionally filtered by status (pending | approved | suspended)."
              />
              <Endpoint
                method="PATCH" path="/admin/gyms/:id/approve" auth="admin-key"
                desc="Approves a gym. Sets status to 'approved', sends approval email to owner, sends APNs push to gym owner's device, logs to audit table."
                response={`{ "gymId": "uuid", "status": "approved", "approvedAt": "2026-04-27T..." }`}
              />
              <Endpoint
                method="PATCH" path="/admin/gyms/:id/suspend" auth="admin-key"
                desc="Suspends a gym and notifies the owner by email."
                response={`{ "gymId": "uuid", "status": "suspended" }`}
              />
              <Endpoint
                method="PATCH" path="/admin/groups/:id/approve" auth="admin-key"
                desc="Same pattern as gym approval for group accounts."
              />
              <Endpoint
                method="PATCH" path="/admin/groups/:id/suspend" auth="admin-key"
                desc="Suspends a group and notifies the founder."
              />
              <Endpoint
                method="DELETE" path="/admin/gyms/:id" auth="admin-key"
                desc="Hard-deletes a gym and cascades to all related records. Irreversible."
                body={`{ "confirm": true }   // Required — safety gate`}
                note="⚠ Destructive. This cannot be undone. Pass { confirm: true } in the request body."
              />
            </Section>

            {/* ── Gym Endpoints ── */}
            <Section id="gym" icon={<Building2 className="w-4 h-4" />} title="Gym Endpoints" badge="Bearer JWT">
              <p className="text-sm text-gray-500 mb-3">
                Call GET /gym/:id on every app launch to hydrate state. If <code className="text-gray-300">status !== "approved"</code>, render the pending screen.
              </p>
              <Endpoint
                method="GET" path="/gym/:id" auth="jwt"
                desc="Full gym object including status, brand colors, trainers array, member count, and access code."
                response={`{
  "id": "uuid",
  "name": "Iron Temple",
  "status": "approved",
  "brand_color": "#FF6600",
  "brand_color_light": "#fff5ef",
  "member_access_code": "GYM-IRON-2026",
  "licensing_tier": "boutique",
  "trainers": [{ "id": "uuid", "name": "Alex", "trainer_type": "live", "schedule_status": "available" }],
  "memberCount": 23
}`}
              />
              <Endpoint
                method="GET" path="/gym/:id/dashboard" auth="jwt"
                desc="Full KPI payload for the gym owner dashboard — trainer counts, member count, retention rate, active users today, recent activity feed."
                response={`{
  "gym": { "id": "uuid", "name": "Iron Temple", "status": "approved" },
  "kpis": {
    "totalMembers": 23,
    "liveTrainers": 3,
    "aiTrainers": 1,
    "activeToday": 8,
    "retentionRate": "34.8%"
  },
  "recentActivity": [{ "username": "johndoe", "last_active": "..." }]
}`}
              />
              <Endpoint
                method="GET" path="/gym/:id/members?page=1&limit=20" auth="jwt"
                desc="Paginated member list with usernames, names, streak, join date, and last active."
              />
              <Endpoint
                method="GET" path="/gym/:id/payments" auth="jwt"
                desc="Returns members sorted by join date with a calculated next payment date (30-day rolling from join date)."
              />
              <Endpoint
                method="PATCH" path="/gym/:id/settings" auth="jwt"
                desc="Updates gym name, brand color, brand color light, description, or logo URL. Only pass the fields you want to change."
                body={`{
  "name": "Iron Temple Pro",
  "brandColor": "#E55A00",
  "description": "Updated description",
  "logoUrl": "https://cdn.example.com/logo.png"
}`}
              />
              <Endpoint
                method="POST" path="/gym/:id/trainers" auth="jwt"
                desc="Adds a new trainer to the gym. trainerType: 'live' or 'ai'."
                body={`{
  "name": "Alex Johnson",
  "trainerType": "live",
  "schedule": { "mon": "6am-2pm", "wed": "6am-2pm", "fri": "6am-2pm" },
  "scheduleStatus": "available",
  "bio": "NASM certified, specializes in HIIT and strength.",
  "avatarUrl": "https://cdn.example.com/alex.jpg"
}`}
              />
              <Endpoint
                method="PATCH" path="/gym/:id/trainers/:trainerId" auth="jwt"
                desc="Updates trainer schedule status, bio, or other fields. Only pass what you want to change."
                body={`{
  "scheduleStatus": "on-leave",
  "bio": "Updated bio"
}`}
              />
            </Section>

            {/* ── Group Endpoints ── */}
            <Section id="group" icon={<Users className="w-4 h-4" />} title="Group Endpoints" badge="Bearer JWT">
              <Endpoint
                method="GET" path="/group/:id" auth="jwt"
                desc="Full group object including status, founder info, member count, membership price, and access code."
              />
              <Endpoint
                method="GET" path="/group/:id/dashboard" auth="jwt"
                desc="Full KPI payload — member count, collected balance, merch revenue, total content views, pending join requests."
                response={`{
  "group": { "id": "uuid", "name": "Morning Warriors", "status": "approved" },
  "kpis": {
    "memberCount": 47,
    "collectedBalance": "$1409.53",
    "pendingBalance": "$0.00",
    "merchRevenue": "$230.00",
    "totalContentViews": 892,
    "totalContentItems": 12
  }
}`}
              />
              <Endpoint
                method="GET" path="/group/:id/members" auth="jwt"
                desc="Full member list with join dates and streak counts."
              />
              <Endpoint
                method="GET" path="/group/:id/content" auth="jwt"
                desc="Content library sorted by publish date descending."
                response={`{
  "content": [
    { "id": "uuid", "title": "Week 3 Workout", "thumbnail_url": "...", "views": 89, "published_at": "..." }
  ]
}`}
              />
              <Endpoint
                method="POST" path="/group/:id/content" auth="jwt"
                desc="Upload a new content item to the group library."
                body={`{
  "title": "Week 4 Upper Body",
  "thumbnailUrl": "https://cdn.example.com/thumb.jpg",
  "contentUrl": "https://cdn.example.com/video.mp4"
}`}
              />
              <Endpoint
                method="GET" path="/group/:id/merch" auth="jwt"
                desc="Merch product list sorted by revenue descending."
              />
              <Endpoint
                method="POST" path="/group/:id/merch" auth="jwt"
                desc="Add a new merch product to the group store."
                body={`{
  "name": "Morning Warriors Hoodie",
  "price": 45.00,
  "imageUrl": "https://cdn.example.com/hoodie.jpg"
}`}
              />
              <Endpoint
                method="PATCH" path="/group/:id/settings" auth="jwt"
                desc="Update group name, description, membership price, or member cap."
              />
            </Section>

            {/* ── Member Endpoints ── */}
            <Section id="member" icon={<Dumbbell className="w-4 h-4" />} title="Member Endpoints" badge="Bearer JWT">
              <p className="text-sm text-gray-500 mb-3">
                Call GET /member/:id on every app launch — returns profile, current plan, goals, and earned achievements in one shot.
              </p>
              <Endpoint
                method="GET" path="/member/:id" auth="jwt"
                desc="Full member profile: plan, goals, earned achievements, streak, gym/group reference."
              />
              <Endpoint
                method="GET" path="/member/:id/plan" auth="jwt"
                desc="Current workout plan with split type and full weekly schedule."
                response={`{
  "id": "uuid",
  "split_type": "PPL",
  "days": [
    { "day": "MON", "focus": "Chest & Triceps", "exercises": [...] },
    { "day": "TUE", "focus": "Back & Biceps", "exercises": [...] }
  ],
  "updated_at": "..."
}`}
              />
              <Endpoint
                method="POST" path="/member/:id/plan" auth="jwt"
                desc="Creates or replaces the member's workout plan. Called after the Find My Split AI flow confirms. Overwrites any existing plan."
                body={`{
  "splitType": "PPL",
  "days": [
    { "day": "MON", "focus": "Push - Chest & Triceps", "exercises": [
      { "name": "Bench Press", "sets": 4, "reps": "8-10", "rest": "90s" }
    ]},
    { "day": "TUE", "focus": "Pull - Back & Biceps", "exercises": [] },
    { "day": "WED", "focus": "Legs", "exercises": [] }
  ]
}`}
              />
              <Endpoint
                method="GET" path="/member/:id/goals" auth="jwt"
                desc="Returns the member's goals array with current and target values."
                response={`{
  "goals": [
    { "id": "uuid", "label": "Body weight", "current_value": "185.0", "target_value": "175.0", "unit": "lbs" }
  ]
}`}
              />
              <Endpoint
                method="POST" path="/member/:id/goals" auth="jwt"
                desc="Create a new goal for the member."
                body={`{
  "label": "Body weight",
  "targetValue": 175.0,
  "currentValue": 185.0,
  "unit": "lbs"
}`}
              />
              <Endpoint
                method="PATCH" path="/member/:id/goals/:goalId" auth="jwt"
                desc="Update the current value of a goal — called when watch syncs or member logs manually."
                body={`{ "currentValue": 182.5 }`}
              />
              <Endpoint
                method="GET" path="/member/:id/achievements" auth="jwt"
                desc="All achievements — both earned (earned: true) and locked (earned: false)."
              />
              <Endpoint
                method="POST" path="/member/:id/achievements/check" auth="jwt"
                desc="Call after any significant action — workout logged, streak update, goal hit. Server checks unlock conditions and returns any newly unlocked achievements. SwiftUI uses the response to trigger in-app animations."
                response={`{
  "checked": 5,
  "newlyUnlocked": [
    { "id": "uuid", "name": "7-Day Streak", "icon_type": "flame", "earned": true, "earned_at": "..." }
  ]
}`}
                note="Call this after: plan saved, watch sync, goal update, or any workout-logged event."
              />
            </Section>

            {/* ── Watch / Health ── */}
            <Section id="watch" icon={<Activity className="w-4 h-4" />} title="Watch / Health Data" badge="Bearer JWT">
              <p className="text-sm text-gray-500 mb-3">
                Called by SwiftUI after reading Apple HealthKit data. Upserts today's record — safe to call multiple times.
                Streak increment logic is handled server-side.
              </p>
              <Endpoint
                method="POST" path="/member/:id/watch/sync" auth="jwt"
                desc="Receives daily health data from Apple HealthKit. Called once daily on app foreground. Upserts today's record, updates streak if yesterday also had data."
                body={`{
  "steps": 8420,
  "calories": 512,
  "heartRate": 72,
  "sleepHours": 7.5,
  "platform": "healthkit"
}`}
                response={`{ "synced": true, "date": "2026-04-27" }`}
              />
              <Endpoint
                method="GET" path="/member/:id/watch/today" auth="jwt"
                desc="Returns today's watch data. Called on dashboard load to populate the health strip."
                response={`{
  "steps": 8420,
  "calories": 512,
  "heartRate": 72,
  "sleepHours": 7.5,
  "syncedAt": "2026-04-27T08:32:00Z",
  "synced": true
}`}
              />
              <Endpoint
                method="GET" path="/member/:id/watch/history?days=30" auth="jwt"
                desc="Returns health history for the past N days (max 90). Use for trend charts in the app."
                response={`{
  "history": [
    { "date": "2026-04-27", "steps": 8420, "calories": 512, "heart_rate": 72, "sleep_hours": 7.5 }
  ],
  "days": 30
}`}
              />
            </Section>

            {/* ── Messaging ── */}
            <Section id="messages" icon={<MessageSquare className="w-4 h-4" />} title="Messaging" badge="Bearer JWT">
              <p className="text-sm text-gray-500 mb-3">
                Thread key format: <code className="text-gray-300">gym_&#123;gymId&#125;_member_&#123;memberId&#125;</code> or{" "}
                <code className="text-gray-300">group_&#123;groupId&#125;_member_&#123;memberId&#125;</code>.
                Posting a message automatically sends an APNs push to the recipient.
              </p>
              <Endpoint
                method="GET" path="/messages/:threadKey" auth="jwt"
                desc="Returns a message thread in chronological order. Supports pagination with ?limit=50&offset=0."
                response={`{
  "messages": [
    {
      "id": "uuid",
      "thread_key": "gym_abc_member_xyz",
      "sender_type": "gym_owner",
      "content": "Great session today!",
      "sent_at": "2026-04-27T...",
      "username": "irontemple",
      "first_name": "Jake"
    }
  ]
}`}
              />
              <Endpoint
                method="POST" path="/messages/:threadKey" auth="jwt"
                desc="Posts a message to a thread. Automatically sends APNs push to the other party's registered device."
                body={`{
  "senderId": "uuid",
  "senderType": "member",   // "member" | "gym_owner" | "group_founder"
  "content": "Thanks coach! See you Thursday."
}`}
              />
              <Endpoint
                method="GET" path="/messages/threads/:userId" auth="jwt"
                desc="Returns all threads a user is part of, ordered by most recent message."
              />
            </Section>

            {/* ── Devices & Push ── */}
            <Section id="devices" icon={<Smartphone className="w-4 h-4" />} title="Devices & Push" badge="JWT / Admin">
              <Endpoint
                method="POST" path="/devices/register" auth="jwt"
                desc="Called by SwiftUI on first launch and after any APNs token refresh. Stores the device token linked to the authenticated user. Safe to call on every launch."
                body={`{
  "deviceToken": "REDACTED_CONFIGURE_SECURELY",  // APNs device token from iOS
  "platform": "ios"
}`}
                response={`{ "ok": true, "registered": true }`}
              />
              <Endpoint
                method="POST" path="/notifications/send" auth="admin-key"
                desc="Internal endpoint for sending a push notification to a specific device token. Used by other backend functions — not exposed to the mobile app directly."
                body={`{
  "deviceToken": "REDACTED_CONFIGURE_SECURELY",
  "title": "Your coach left a message",
  "body": "Check your inbox for an update from Iron Temple.",
  "data": { "type": "message", "threadKey": "gym_abc_member_xyz" }
}`}
              />
              <Endpoint
                method="POST" path="/notifications/broadcast" auth="admin-key"
                desc="Sends a push notification to all registered devices in a gym or group. Use for announcements or schedule changes."
                body={`{
  "gymId": "uuid",          // OR groupId — not both
  "title": "New class added",
  "body": "Saturday 8AM HIIT is now open — tap to sign up.",
  "data": { "type": "announcement" }
}`}
                response={`{ "ok": true, "sent": 23, "total": 23 }`}
              />
            </Section>

            {/* ── Error Format ── */}
            <Section id="errors" icon={<Code2 className="w-4 h-4" />} title="Error Format">
              <p className="text-sm text-gray-500 mb-3">
                Every error response follows the same shape. Machine-readable <code className="text-gray-300">code</code> for
                SwiftUI switch/case handling, human-readable <code className="text-gray-300">error</code> for display.
              </p>
              <Code label="Error Response">{`{
  "error": "Invalid access code — check with your gym or group",
  "code": "INVALID_ACCESS_CODE",
  "statusCode": 400
}`}</Code>
              <div className="mt-4 grid sm:grid-cols-2 gap-3">
                {[
                  { code: "INVALID_ACCESS_CODE", status: "400", desc: "Bad gym/group code on register" },
                  { code: "UNAUTHORIZED",         status: "401", desc: "Missing or invalid JWT / admin key" },
                  { code: "NOT_FOUND",            status: "404", desc: "Resource doesn't exist" },
                  { code: "ALREADY_EXISTS",       status: "409", desc: "Duplicate username/email" },
                  { code: "VALIDATION_ERROR",     status: "400", desc: "Missing required fields" },
                  { code: "SERVER_ERROR",         status: "500", desc: "Unexpected server error" },
                ].map(e => (
                  <div key={e.code} className="bg-[#0d1117] border border-white/8 rounded-xl px-4 py-3 flex items-start gap-3">
                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-white/5 text-gray-400 mt-0.5 flex-shrink-0">{e.status}</span>
                    <div>
                      <p className="text-xs font-bold text-gray-200 font-mono">{e.code}</p>
                      <p className="text-[11px] text-gray-500 mt-0.5">{e.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Section>

            {/* ── Health check ── */}
            <div className="bg-[#0d1117] border border-[#FF6B00]/20 rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                <span className="text-sm font-bold text-white">API is live</span>
              </div>
              <p className="text-xs text-gray-500 mb-3">Verify the API is up anytime:</p>
              <Code>{"GET /api/v1/health\n// → { \"status\": \"ok\", \"version\": \"1.0.0\", \"api\": \"P2P FitTech AI\" }"}</Code>
              <div className="mt-4 flex flex-wrap gap-3">
                <a
                  href="/api/v1/health"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 text-xs font-bold text-[#FF6B00] hover:text-[#FF8C3A] transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Test health endpoint live
                </a>
                <span className="text-gray-700">·</span>
                <span className="text-xs text-gray-500">
                  Questions? <a href="mailto:redacted-8b7d8791d82d@example.invalid" className="text-[#FF6B00] hover:underline">redacted-8b7d8791d82d@example.invalid</a>
                </span>
              </div>
            </div>

          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
