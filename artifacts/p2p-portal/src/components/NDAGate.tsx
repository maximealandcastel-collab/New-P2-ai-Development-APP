import { useState } from "react";
import { motion } from "framer-motion";
import { ShieldCheck, FileText, Lock } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const NDA_VERSION = "v1-2026-07";

export function hasAcceptedNDA(userId: string): boolean {
  try {
    const rec = JSON.parse(localStorage.getItem(`p2p_nda_${userId}`) || "null");
    return rec?.version === NDA_VERSION && !!rec?.acceptedAt;
  } catch {
    return false;
  }
}

export default function NDAGate({ onAccepted }: { onAccepted: () => void }) {
  const { user } = useAuth();
  const [agreed, setAgreed] = useState(false);
  const [typedName, setTypedName] = useState("");
  const [error, setError] = useState("");

  if (!user) return null;

  const accept = () => {
    if (!agreed) { setError("Please check the agreement box."); return; }
    if (typedName.trim().length < 3) { setError("Please type your full name."); return; }
    const record = {
      version: NDA_VERSION,
      userId: user.id,
      name: typedName.trim(),
      role: user.roleLabel,
      acceptedAt: new Date().toISOString(),
    };
    localStorage.setItem(`p2p_nda_${user.id}`, JSON.stringify(record));
    onAccepted();
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "#0a0f1a" }}>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl rounded-2xl overflow-hidden border border-slate-700 bg-slate-900 shadow-2xl"
      >
        <div className="px-6 py-5 border-b border-slate-700 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-blue-500/15 flex items-center justify-center">
            <Lock className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h1 className="text-white font-black text-lg">Confidentiality & Non-Disclosure Agreement</h1>
            <p className="text-slate-400 text-xs">P2P FitTech AI — required before accessing this dashboard</p>
          </div>
        </div>

        <div className="px-6 py-4 max-h-72 overflow-y-auto text-slate-300 text-sm leading-relaxed space-y-3">
          <p className="text-slate-400 text-xs italic">
            Template agreement — have your attorney review or replace this text before relying on it legally.
          </p>
          <p>
            This Non-Disclosure Agreement ("Agreement") is entered into between P2P FitTech AI ("Company")
            and the undersigned user ("Recipient") as a condition of access to the Company's internal
            dashboards, systems, and business information.
          </p>
          <p>
            <strong className="text-white">1. Confidential Information.</strong> "Confidential Information" means all
            non-public information disclosed through this portal, including but not limited to: business plans,
            client and member lists, financial data, pricing, marketing strategies, software, product roadmaps,
            analytics, and any other proprietary information of the Company.
          </p>
          <p>
            <strong className="text-white">2. Obligations.</strong> Recipient agrees to (a) hold all Confidential
            Information in strict confidence; (b) not disclose it to any third party without prior written consent;
            (c) use it solely for performing authorized duties for the Company; and (d) take reasonable measures
            to protect it from unauthorized access.
          </p>
          <p>
            <strong className="text-white">3. Exclusions.</strong> Confidential Information does not include information
            that is or becomes publicly available through no fault of the Recipient, was lawfully known prior to
            disclosure, or is required to be disclosed by law.
          </p>
          <p>
            <strong className="text-white">4. Duration.</strong> These obligations remain in effect during the
            Recipient's engagement with the Company and for two (2) years after access ends.
          </p>
          <p>
            <strong className="text-white">5. Return of Materials.</strong> Upon request or termination of access,
            Recipient will cease use of and delete or return all Confidential Information.
          </p>
          <p>
            <strong className="text-white">6. No License.</strong> Nothing in this Agreement grants the Recipient
            any ownership or license rights to the Company's information or intellectual property.
          </p>
        </div>

        <div className="px-6 py-5 border-t border-slate-700 space-y-3">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={agreed}
              onChange={e => { setAgreed(e.target.checked); setError(""); }}
              className="mt-1 w-4 h-4 accent-blue-500"
            />
            <span className="text-slate-300 text-sm">
              I have read and agree to the Confidentiality & Non-Disclosure Agreement above.
            </span>
          </label>
          <div>
            <label className="block text-slate-400 text-xs mb-1">Type your full legal name to sign</label>
            <input
              type="text"
              value={typedName}
              onChange={e => { setTypedName(e.target.value); setError(""); }}
              placeholder="Full name"
              className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-600 text-white text-sm focus:outline-none focus:border-blue-500"
            />
          </div>
          {error && <p className="text-red-400 text-xs">{error}</p>}
          <button
            onClick={accept}
            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-black py-3 rounded-xl text-sm transition"
          >
            <ShieldCheck className="w-4 h-4" />
            Agree & Continue
          </button>
          <p className="text-slate-500 text-[11px] flex items-center gap-1.5">
            <FileText className="w-3 h-3" />
            Your name, role, and timestamp are recorded with this acceptance.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
