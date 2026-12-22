import React from "react";

function LeadCountSelector({
  value = 50,
  onChange,
  disabled = false,
}) {
  const options = [10, 20, 50, 100, 150, 200];

  return (
    <div className="space-y-3">
      <label className="block text-sm font-semibold text-[#071B49]">
        Requested Leads
      </label>

      <div className="flex flex-wrap gap-2">
        {options.map((count) => (
          <button
            key={count}
            type="button"
            disabled={disabled}
            aria-pressed={value === count}
            onClick={() => onChange(count)}
            className={`rounded-lg border border-[#071B49] px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${
              value === count
                ? "bg-[#071B49] text-white"
                : "bg-white text-[#071B49]"
            }`}
          >
            {count}
          </button>
        ))}
      </div>

      <input
        type="range"
        min={10}
        max={200}
        step={1}
        value={value}
        disabled={disabled}
        aria-label="Requested lead count"
        onChange={(e) =>
          onChange(Number(e.target.value))
        }
        className="w-full accent-[#071B49]"
      />

      <div className="flex justify-between text-xs text-black">
        <span>10 Leads</span>
        <span>200 Leads</span>
      </div>

      <div className="rounded-lg border border-[#071B49] bg-white p-3">
        <p className="font-semibold text-[#071B49]">
          Requested: {value} Leads
        </p>

        <p className="mt-1 text-xs text-black">
          Actual qualified results depend on available
          businesses, filters and API limits.
        </p>
      </div>
    </div>
  );
}

export default LeadCountSelector;
