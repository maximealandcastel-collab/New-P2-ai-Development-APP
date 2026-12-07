import { Link } from "wouter";
import { useState } from "react";
import { useTheme } from "@/context/ThemeContext";
import ContactModal from "@/components/ContactModal";

export default function Footer() {
  const { isDark } = useTheme();
  const [contactOpen, setContactOpen] = useState(false);
  const logoSrc = `${import.meta.env.BASE_URL}images/p2p-logo.jpeg`;

  const bg = isDark ? "bg-[#060a0f] border-white/5" : "bg-gray-50 border-black/8";
  const brandColor = isDark ? "text-white" : "text-gray-900";
  const subColor = isDark ? "text-gray-500" : "text-gray-500";
  const headingColor = isDark ? "text-white" : "text-gray-800";
  const dividerColor = isDark ? "border-white/5" : "border-black/8";
  const bottomColor = isDark ? "text-gray-600" : "text-gray-400";
  const linkClass = `${subColor} hover:text-[#FF6B00] transition-colors text-sm`;

  return (
    <>
      <footer className={`${bg} pt-20 pb-10 border-t`}>
        <div className="page-container">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
            <div className="col-span-1 md:col-span-2">
              <Link href="/" className="flex items-center gap-3 mb-6">
                <img src={logoSrc} alt="P2P FitTech AI" className="w-12 h-12 rounded-full object-cover" />
                <span className={`font-bold text-xl tracking-tight ${brandColor}`}>
                  P2P FitTech AI
                </span>
              </Link>
              <p className={`${subColor} max-w-sm leading-relaxed mb-5`}>
                The intelligent way to train and recover. Stop managing spreadsheets and start coaching with AI-powered precision.
              </p>
              <div className={`space-y-1.5 text-sm ${subColor}`}>
                <p>
                  <a href="tel:9142242558" className="hover:text-[#FF6B00] transition-colors">
                    000-712-3770
                  </a>
                </p>
              </div>
            </div>

            <div>
              <h4 className={`font-bold ${headingColor} mb-5 text-sm uppercase tracking-wide`}>Product</h4>
              <ul className="space-y-3">
                <li><Link href="/platform" className={linkClass}>Platform</Link></li>
                <li><Link href="/features" className={linkClass}>Features</Link></li>
                <li><Link href="/features" className={linkClass}>Enterprise</Link></li>
                <li><Link href="/coach-app" className={linkClass}>Mobile — Trainer</Link></li>
                <li><Link href="/client-app" className={linkClass}>Mobile — User</Link></li>
              </ul>
            </div>

            <div>
              <h4 className={`font-bold ${headingColor} mb-5 text-sm uppercase tracking-wide`}>Company</h4>
              <ul className="space-y-3">
                <li><Link href="/about" className={linkClass}>About Us</Link></li>
                <li>
                  <button
                    onClick={() => setContactOpen(true)}
                    className={`${subColor} hover:text-[#FF6B00] transition-colors text-sm text-left`}
                  >
                    Contact Us
                  </button>
                </li>
                <li><Link href="/privacy" className={linkClass}>Privacy Policy</Link></li>
                <li><Link href="/terms" className={linkClass}>Terms of Service</Link></li>
              </ul>
            </div>
          </div>

          <div className={`border-t ${dividerColor} pt-8 flex flex-col md:flex-row justify-between items-center gap-4`}>
            <p className={`text-sm ${bottomColor}`}>
              © 2026 P2P FitTech AI. All rights reserved.
            </p>
            <div className="flex items-center gap-5">
              <a href="tel:9142242558" className={`text-sm ${bottomColor} hover:text-[#FF6B00] transition-colors`}>
                000-712-3770
              </a>
            </div>
          </div>
          <p
            aria-hidden="false"
            style={{ fontSize: "9px", opacity: 0.12, letterSpacing: "0.02em", marginTop: "12px", textAlign: "center" }}
            className={bottomColor}
          >
            P2P FitTech AI — Founded by Maxime Castel
          </p>
        </div>
      </footer>

      {contactOpen && <ContactModal onClose={() => setContactOpen(false)} />}
    </>
  );
}
