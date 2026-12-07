import { useTheme } from "@/context/ThemeContext";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";

export default function TermsPage() {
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
        <h1 className={`text-4xl font-black ${headingColor} mb-3`}>Terms of Service</h1>
        <p className={`text-sm ${subColor} mb-12`}>Last updated: May 2026 — P2P FitTech AI, founded by Maxime Castel</p>

        <div className={`rounded-3xl border ${cardBg} p-10 md:p-14`}>
          <p className={p}>
            These Terms of Service ("Terms") govern your use of P2P FitTech AI ("Platform"), owned and operated by
            Maxime Castel and the P2P FitTech AI team. By accessing or using our platform at p2pfitechai.com or our
            mobile applications, you agree to these Terms.
          </p>

          <h2 className={h2}>1. Use of the Platform</h2>
          <p className={p}>
            P2P FitTech AI provides AI-powered fitness coaching tools for personal trainers, gyms, and athletes.
            You agree to use the Platform only for lawful purposes and in accordance with these Terms. You must be
            at least 18 years old to create an account.
          </p>

          <h2 className={h2}>2. Accounts</h2>
          <p className={p}>
            You are responsible for maintaining the confidentiality of your account credentials and for all activity
            under your account. Notify us immediately if you suspect unauthorized access. We reserve the right to
            suspend or terminate accounts that violate these Terms.
          </p>

          <h2 className={h2}>3. Subscriptions and Payments</h2>
          <p className={p}>We offer the following subscription tiers:</p>
          <ul className="list-disc pl-6 mb-6 space-y-2">
            <li className={li}>Personal AI Trainer — $19.99 / 3 months</li>
            <li className={li}>Annual Founding Member — $120 / year ($10/month)</li>
            <li className={li}>CEO / Enterprise Tier — $989.99</li>
          </ul>
          <p className={p}>
            All payments are processed securely through Clover. Subscriptions renew automatically unless cancelled
            before the renewal date. Refunds are evaluated on a case-by-case basis — contact us within 7 days of
            your purchase if you have concerns.
          </p>

          <h2 className={h2}>4. Fitness & Health Disclaimer</h2>
          <p className={p}>
            P2P FitTech AI provides fitness and wellness tools for informational and coaching purposes only.
            Our AI-generated programs are not a substitute for professional medical advice, diagnosis, or treatment.
            Always consult a qualified healthcare provider before beginning any new fitness program, especially if
            you have a medical condition.
          </p>

          <h2 className={h2}>5. Intellectual Property</h2>
          <p className={p}>
            All content on the Platform — including software, AI systems, branding, and design — is owned by
            P2P FitTech AI and Maxime Castel. You may not reproduce, distribute, or create derivative works
            without our express written consent.
          </p>

          <h2 className={h2}>6. User Content</h2>
          <p className={p}>
            You retain ownership of any content you upload to the Platform (workout data, client notes, etc.).
            By uploading content, you grant P2P FitTech AI a limited license to use that content solely to
            operate and improve the Platform.
          </p>

          <h2 className={h2}>7. Limitation of Liability</h2>
          <p className={p}>
            To the maximum extent permitted by law, P2P FitTech AI and Maxime Castel shall not be liable for
            any indirect, incidental, or consequential damages arising from your use of the Platform. Our total
            liability shall not exceed the amount you paid us in the 12 months preceding the claim.
          </p>

          <h2 className={h2}>8. Termination</h2>
          <p className={p}>
            We may suspend or terminate your access to the Platform at any time if you violate these Terms.
            You may cancel your account at any time through your account settings or by contacting us.
          </p>

          <h2 className={h2}>9. Governing Law</h2>
          <p className={p}>
            These Terms are governed by the laws of the State of New York, United States, without regard to
            conflict of law principles.
          </p>

          <h2 className={h2}>10. Contact</h2>
          <p className={p}>
            Questions about these Terms? Contact us at:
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
