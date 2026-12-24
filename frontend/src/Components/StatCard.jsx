import {
  Building2,
  Flame,
  Globe2,
  Target,
  BarChart3,
  MessageCircle,
  Bot,
} from "lucide-react";

const icons = {
  "Total Leads": Building2,
  "Hot Leads": Flame,
  "Countries": Globe2,
  "Qualified Rate": Target,
  "Total Businesses": Building2,
  "Businesses with Published WhatsApp": MessageCircle,
  "Chatbots Detected": Bot,
};

export default function StatCard({ title, value }) {
  const Icon = icons[title] || BarChart3;

  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#071B49]/30 hover:shadow-md">

      <div className="flex items-start justify-between gap-3">

        <h3 className="text-sm font-medium leading-5 text-slate-600">
          {title}
        </h3>

        <div className="shrink-0 rounded-xl bg-[#071B49]/5 p-2.5 text-[#071B49]">
          <Icon size={20} aria-hidden="true" />
        </div>

      </div>

      <p className="mt-3 break-words text-3xl font-semibold tracking-tight text-[#071B49]">
        {value}
      </p>

    </div>
  );
}
