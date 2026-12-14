import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";

export default function NotFound() {
  const { isDark } = useTheme();

  return (
    <div className={`min-h-screen w-full flex items-center justify-center ${isDark ? "bg-[#0a0e14]" : "bg-background"} grid-bg`}>
      <div className={`max-w-md w-full mx-4 ${isDark ? "bg-[#12161d] border-white/8" : "bg-white border-gray-200"} border rounded-2xl p-10 text-center shadow-lg`}>
        <div className="w-16 h-16 bg-[#FF6B00]/10 text-[#FF6B00] rounded-2xl flex items-center justify-center mx-auto mb-6 text-5xl font-black border border-[#FF6B00]/20">
          404
        </div>
        <h1 className={`text-2xl font-bold ${isDark ? "text-white" : "text-gray-900"} mb-2`}>Page Not Found</h1>
        <p className={`${isDark ? "text-gray-400" : "text-gray-500"} mb-8`}>
          The page you're looking for doesn't exist or has been moved.
        </p>
        <Link
          href="/p2p-website/"
          className="gradient-btn inline-flex items-center gap-2 text-white px-7 py-3.5 rounded-full font-semibold text-sm"
        >
          Return Home <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
