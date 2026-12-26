import {
  Building2, Flame, Globe2,
  Target, MessageCircle, Bot, BarChart3
} from "lucide-react";

const icons = {
  "Total Leads": Building2,
  "Hot Leads": Flame,
  "Countries": Globe2,
  "Qualified Rate": Target,
  "WhatsApp Leads": MessageCircle,
  "Businesses with Published WhatsApp": MessageCircle,
  "Chatbots Detected": Bot,
  "Total Businesses": Building2
};

export default function StatCard({ title, value }) {
  const Icon = icons[title] || BarChart3;

  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">
          {title}
        </p>

        <div className="shrink-0 rounded-xl bg-[#071B49]/5 p-3 text-[#071B49]">
          <Icon size={21}/>
        </div>
      </div>

      <p className="mt-4 break-words text-3xl font-semibold tracking-tight text-[#071B49]">
        {value}
      </p>
    </div>
  );
}
