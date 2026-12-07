import { useTheme } from "@/context/ThemeContext";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";

export default function PrivacyPage() {
  const { isDark } = useTheme();
  const bg = isDark ? "bg-[#07090d]" : "bg-white";
  const headingColor = isDark ? "text-white" : "text-gray-900";
  const subColor = isDark ? "text-gray-400" : "text-gray-600";
  const cardBg = isDark ? "bg-[#0d1117] border-white/8" : "bg-gray-50 border-gray-200";
  const h2 = `text-xl font-bold ${headingColor} mt-10 mb-4`;
  const p = `text-sm ${subColor} leading-relaxed mb-4`;
  const li = `text-sm ${subColor} leading-relaxed`;

  return (
    <div className={`${bg} min-h-screen`}>
      <Navbar />
      <main className="page-container py-24 md:py-36 max-w-3xl">
        <p className="text-xs font-bold tracking-widest text-[#FF6B00] uppercase mb-4">Legal</p>
        <h1 className={`text-4xl font-black ${headingColor} mb-3`}>Privacy Policy</h1>
        <p className={`text-sm ${subColor} mb-12`}>Last updated: May 2026 — P2P FitTech AI, founded by Maxime Castel</p>

        <div className={`rounded-3xl border ${cardBg} p-10 md:p-14`}>
          <p className={p}>
            P2P FitTech AI ("we," "our," or "us"), founded by tech entrepreneur Maxime Castel, is committed to protecting your privacy.
            This Privacy Policy explains how we collect, use, and safeguard information when you use our platform at p2pfitechai.com
            and our mobile applications.
          </p>

          <h2 className={h2}>1. Information We Collect</h2>
          <p className={p}>We collect information you provide directly to us, including:</p>
          <ul className="list-disc pl-6 mb-6 space-y-2">
            <li className={li}>Name, email address, and account credentials</li>
            <li className={li}>Fitness data including workout history, body metrics, and performance stats</li>
            <li className={li}>Payment information processed securely through Clover</li>
            <li className={li}>Device information and usage data when you use our apps</li>
            <li className={li}>Health app data you choose to sync (Apple Health, Google Fit, Fitbit, Garmin)</li>
          </ul>

          <h2 className={h2}>2. How We Use Your Information</h2>
          <p className={p}>We use your information to:</p>
          <ul className="list-disc pl-6 mb-6 space-y-2">
            <li className={li}>Provide, operate, and improve the P2P FitTech AI platform</li>
            <li className={li}>Personalize your AI coaching experience and adaptive workout programs</li>
            <li className={li}>Process payments and manage your subscription</li>
            <li className={li}>Send platform notifications, updates, and support messages</li>
            <li className={li}>Analyze platform usage to improve features and performance</li>
          </ul>

          <h2 className={h2}>3. Data Sharing</h2>
          <p className={p}>
            We do not sell your personal data. We may share your information with trusted third-party service providers
            (such as Clover for payment processing) solely to operate our platform. These providers are contractually
            required to keep your information confidential.
          </p>

          <h2 className={h2}>4. Data Security</h2>
          <p className={p}>
            We implement industry-standard security measures to protect your data, including encryption in transit (TLS)
            and at rest. Payment data is handled exclusively by Clover and is never stored on our servers.
          </p>

          <h2 className={h2}>5. Your Rights</h2>
          <p className={p}>You have the right to:</p>
          <ul className="list-disc pl-6 mb-6 space-y-2">
            <li className={li}>Access, correct, or delete your personal data at any time</li>
            <li className={li}>Export your data in a portable format</li>
            <li className={li}>Opt out of marketing communications</li>
            <li className={li}>Request account deletion by contacting us at the number below</li>
          </ul>

          <h2 className={h2}>6. Cookies</h2>
          <p className={p}>
            We use cookies and similar technologies to operate our platform, remember your preferences, and analyze usage.
            You can control cookie settings through your browser at any time.
          </p>

          <h2 className={h2}>7. Children's Privacy</h2>
          <p className={p}>
            P2P FitTech AI is not directed at children under 13. We do not knowingly collect personal information from
            children under 13. If you believe a child has provided us with personal information, please contact us immediately.
          </p>

          <h2 className={h2}>8. Contact Us</h2>
          <p className={p}>
            For any privacy questions or requests, contact P2P FitTech AI at:
          </p>
          <p className={p}>
            <strong className={headingColor}>P2P FitTech AI</strong><br />
            Founded by Maxime Castel<br />
            Phone: <a href="tel:9142242558" className="text-[#FF6B00]">000-712-3770</a><br />
            Website: <a href="https://p2pfitechai.com" className="text-[#FF6B00]">p2pfitechai.com</a>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
