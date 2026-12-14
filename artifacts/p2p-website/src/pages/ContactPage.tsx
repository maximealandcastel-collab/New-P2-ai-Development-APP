import { useTheme } from "@/context/ThemeContext";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { Mail, Phone, MapPin, Clock } from "lucide-react";

export default function ContactPage() {
  const { isDark } = useTheme();
  const bg = isDark ? "bg-[#07090d]" : "bg-white";
  const headingColor = isDark ? "text-white" : "text-gray-900";
  const subColor = isDark ? "text-gray-400" : "text-gray-600";
  const cardBg = isDark ? "bg-[#0d1117] border-white/10" : "bg-gray-50 border-gray-200";
  const rowBg = isDark ? "bg-[#131920] border-white/8" : "bg-white border-gray-100";

  return (
    <div className={`${bg} min-h-screen`}>
      <Navbar />
      <main className="page-container py-24 md:py-36 max-w-3xl">
        <p className="text-xs font-bold tracking-widest text-[#FF6B00] uppercase mb-4">Get In Touch</p>
        <h1 className={`text-4xl font-black ${headingColor} mb-3`}>Contact Us</h1>
        <p className={`text-base ${subColor} mb-12`}>
          We're here to help. Reach out any time and our team will respond promptly.
        </p>

        <div className={`rounded-3xl border ${cardBg} p-10 md:p-14 space-y-6`}>

          {/* Email */}
          <div className={`flex items-start gap-5 rounded-2xl border ${rowBg} p-6`}>
            <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-[#FF6B00]/10 flex items-center justify-center">
              <Mail className="w-5 h-5 text-[#FF6B00]" />
            </div>
            <div>
              <p className={`text-xs font-bold tracking-widest uppercase ${subColor} mb-1`}>Email</p>
              <a
                href="mailto:redacted-49f3b3747c5e@example.invalid"
                className={`text-lg font-semibold ${headingColor} hover:text-[#FF6B00] transition-colors`}
              >
                redacted-49f3b3747c5e@example.invalid
              </a>
              <p className={`text-sm ${subColor} mt-1`}>For general inquiries, billing, and support</p>
            </div>
          </div>

          {/* Phone */}
          <div className={`flex items-start gap-5 rounded-2xl border ${rowBg} p-6`}>
            <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-[#FF6B00]/10 flex items-center justify-center">
              <Phone className="w-5 h-5 text-[#FF6B00]" />
            </div>
            <div>
              <p className={`text-xs font-bold tracking-widest uppercase ${subColor} mb-1`}>Phone</p>
              <a
                href="tel:9142242558"
                className={`text-lg font-semibold ${headingColor} hover:text-[#FF6B00] transition-colors`}
              >
                000-712-3770
              </a>
              <p className={`text-sm ${subColor} mt-1`}>Available Monday – Friday, 9 AM – 6 PM ET</p>
            </div>
          </div>

          {/* Hours */}
          <div className={`flex items-start gap-5 rounded-2xl border ${rowBg} p-6`}>
            <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-[#FF6B00]/10 flex items-center justify-center">
              <Clock className="w-5 h-5 text-[#FF6B00]" />
            </div>
            <div>
              <p className={`text-xs font-bold tracking-widest uppercase ${subColor} mb-1`}>Business Hours</p>
              <p className={`text-lg font-semibold ${headingColor}`}>Monday – Friday</p>
              <p className={`text-sm ${subColor} mt-1`}>9:00 AM – 6:00 PM Eastern Time</p>
            </div>
          </div>

          {/* Location */}
          <div className={`flex items-start gap-5 rounded-2xl border ${rowBg} p-6`}>
            <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-[#FF6B00]/10 flex items-center justify-center">
              <MapPin className="w-5 h-5 text-[#FF6B00]" />
            </div>
            <div>
              <p className={`text-xs font-bold tracking-widest uppercase ${subColor} mb-1`}>Headquarters</p>
              <p className={`text-lg font-semibold ${headingColor}`}>P2P FitTech AI</p>
              <p className={`text-sm ${subColor} mt-1`}>Founded by Maxime Castel — New York, United States</p>
            </div>
          </div>

        </div>

        <div className={`mt-8 rounded-2xl border ${cardBg} p-8 text-center`}>
          <p className={`text-sm ${subColor}`}>
            For enterprise inquiries, please email{" "}
            <a href="mailto:redacted-c87b3ab920cb@example.invalid" className="text-[#FF6B00] hover:underline">
              redacted-c87b3ab920cb@example.invalid
            </a>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
