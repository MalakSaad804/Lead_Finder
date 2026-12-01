
import { useState } from "react";

const leadsData = [
  { id: 1, name: "ABC Restaurant", country: "Pakistan", city: "Islamabad", niche: "Restaurant" },
  { id: 2, name: "Tech Solutions", country: "Pakistan", city: "Lahore", niche: "Software House" },
  { id: 3, name: "City Hospital", country: "India", city: "Delhi", niche: "Hospital" },
  { id: 4, name: "Dream Properties", country: "USA", city: "New York", niche: "Real Estate" },
  { id: 5, name: "Food Corner", country: "Pakistan", city: "Karachi", niche: "Restaurant" },
];

function Search() {
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [niche, setNiche] = useState("");
  const [filteredLeads, setFilteredLeads] = useState([]);
  const [searched, setSearched] = useState(false);

  const cities = {
    Pakistan: ["Islamabad", "Lahore", "Karachi", "Peshawar"],
    India: ["Delhi", "Mumbai", "Kolkata", "Bangalore"],
    USA: ["New York", "Chicago", "Los Angeles", "Houston"],
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const results = leadsData.filter((lead) => {
      return (
        (!country || lead.country === country) &&
        (!city || lead.city === city) &&
        (!niche || lead.niche === niche)
      );
    });

    setFilteredLeads(results);
    setSearched(true);
  };

  const inputClass =
    "w-full rounded-lg border border-gray-300 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  return (
    <div>
      <h1 className="text-3xl font-bold text-gray-800">Search Leads</h1>
      <p className="mb-8 mt-2 text-gray-500">
        Find businesses using country, city and niche.
      </p>

      <form onSubmit={handleSubmit} className="rounded-xl bg-white p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">

          <div>
            <label className="mb-2 block font-semibold text-gray-700">
              Country
            </label>
            <select
              className={inputClass}
              value={country}
              onChange={(e) => {
                setCountry(e.target.value);
                setCity("");
              }}
            >
              <option value="">All Countries</option>
              <option value="Pakistan">Pakistan</option>
              <option value="India">India</option>
              <option value="USA">USA</option>
            </select>
          </div>

          <div>
            <label className="mb-2 block font-semibold text-gray-700">
              City
            </label>
            <select
              className={inputClass}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              disabled={!country}
            >
              <option value="">All Cities</option>
              {country &&
                cities[country].map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block font-semibold text-gray-700">
              Business Niche
            </label>
            <select
              className={inputClass}
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
            >
              <option value="">All Niches</option>
              <option value="Restaurant">Restaurant</option>
              <option value="Real Estate">Real Estate</option>
              <option value="Software House">Software House</option>
              <option value="Clothing Store">Clothing Store</option>
              <option value="Hospital">Hospital</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          className="mt-6 w-full rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white transition hover:bg-blue-700 md:w-auto"
        >
          Search Leads
        </button>
      </form>

      <div className="mt-8">
        <h2 className="mb-4 text-xl font-bold text-gray-800">
          Search Results ({filteredLeads.length})
        </h2>

        {!searched ? (
          <p className="text-gray-500">Select filters and search for leads.</p>
        ) : filteredLeads.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {filteredLeads.map((lead) => (
              <div key={lead.id} className="rounded-xl bg-white p-5 shadow-sm">
                <h3 className="text-lg font-bold text-gray-800">
                  {lead.name}
                </h3>
                <p className="mt-2 text-sm text-gray-500">
                  {lead.country} • {lead.city}
                </p>
                <span className="mt-3 inline-block rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700">
                  {lead.niche}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-lg bg-white p-5 text-gray-500">
            No leads found. Try different filters.
          </p>
        )}
      </div>
    </div>
  );
}

export default Search;
