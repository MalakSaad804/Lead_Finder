export default function FreeSearchControls({
  limit,
  onLimit,
  criteria,
  onChange,
  disabled
}) {
  const update = (key, value) => {
    onChange({ ...criteria, [key]: value });
  };

  return (
    <div className="space-y-5">

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <h3 className="font-semibold text-[#071B49]">
            Websites to inspect
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Select from 1 to 50 websites.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            disabled={disabled || limit <= 1}
            onClick={() => onLimit(Math.max(1, limit - 1))}
            className="h-10 w-10 rounded-lg border border-slate-300 font-bold text-[#071B49] disabled:opacity-40"
          >
            −
          </button>

          <span className="min-w-8 text-center text-xl font-semibold text-[#071B49]">
            {limit}
          </span>

          <button
            type="button"
            disabled={disabled || limit >= 50}
            onClick={() => onLimit(Math.min(50, limit + 1))}
            className="h-10 w-10 rounded-lg bg-[#071B49] font-bold text-white disabled:opacity-40"
          >
            +
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="mb-4 font-semibold text-[#071B49]">
          Lead Qualification
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

          <label className="rounded-xl border border-slate-200 p-4">
            <span className="text-sm font-semibold text-[#071B49]">
              WhatsApp Status
            </span>

            <select
              disabled={disabled}
              value={criteria.whatsapp}
              onChange={e => update("whatsapp", e.target.value)}
              className="mt-3 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm"
            >
              <option value="All">All Businesses</option>
              <option value="Yes">Published WhatsApp Available</option>
              <option value="No">Not Detected</option>
              <option value="Unknown">Unknown</option>
            </select>
          </label>

          {[
            ["address", "Published Address Required"],
            ["email", "Business Email Required"],
            ["noWidget", "No Known Chat Widget Detected"]
          ].map(([key, label]) => (
            <label
              key={key}
              className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-4"
            >
              <span className="text-sm font-semibold text-[#071B49]">
                {label}
              </span>

              <input
                type="checkbox"
                disabled={disabled}
                checked={criteria[key]}
                onChange={e => update(key, e.target.checked)}
                className="h-5 w-5 accent-[#071B49]"
              />
            </label>
          ))}

        </div>

        <p className="mt-4 text-xs text-slate-500">
          Qualification filters match published inspection evidence.
          They do not independently verify account activity or chatbot absence.
        </p>
      </div>
    </div>
  );
}
