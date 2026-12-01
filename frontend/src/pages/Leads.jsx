
function Leads() {
  const leads = [
    { id: 1, name: "ABC Restaurant", city: "Islamabad", niche: "Restaurant" },
    { id: 2, name: "Tech Solutions", city: "Lahore", niche: "Software House" },
    { id: 3, name: "City Hospital", city: "Delhi", niche: "Hospital" },
  ];

  return (
    <div>
      <h1 className="text-3xl font-bold text-gray-800">My Leads</h1>
      <p className="mb-8 mt-2 text-gray-500">
        Manage your saved business leads.
      </p>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {leads.map((lead) => (
          <div key={lead.id} className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-gray-800">{lead.name}</h2>
            <p className="mt-2 text-gray-500">City: {lead.city}</p>
            <p className="mt-1 text-gray-500">Niche: {lead.niche}</p>

            <button
              type="button"
              className="mt-5 rounded-lg bg-red-500 px-4 py-2 text-sm font-semibold text-white hover:bg-red-600"
              onClick={() => alert("Delete functionality will be added later.")}
            >
              Remove Lead
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default Leads;
