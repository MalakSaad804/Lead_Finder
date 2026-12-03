
import { useState } from "react";

function SearchForm() {
  const [search, setSearch] = useState("");
  const [result, setResult] = useState("");

  // Search Button Event
  const handleSearch = (e) => {
    e.preventDefault();

    if (search.trim() === "") {
      setResult("Please enter company name");
    } else {
      setResult("You searched for: " + search);
    }
  };

  // Clear Button Event
  const handleClear = () => {
    setSearch("");
    setResult("");
  };

  return (
    <div className="space-y-6">

      {/* Heading */}
      <div>
        <h2 className="text-3xl font-bold text-[#071B49]">
          Search Business Leads
        </h2>

        <p className="mt-2 text-gray-600">
          Search for businesses by company name.
        </p>
      </div>

      {/* Search Form */}
      <div className="bg-white border border-gray-200 border-t-4 border-t-[#071B49] rounded-xl p-6 shadow-sm">

        <form onSubmit={handleSearch}>

          <label className="block text-sm font-semibold text-gray-800 mb-2">
            Company Name
          </label>

          <input
            type="text"
            placeholder="Enter company name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-4 py-3 text-gray-900 outline-none focus:border-[#071B49] focus:ring-2 focus:ring-blue-100 transition"
          />

          {/* Buttons */}
          <div className="flex flex-wrap gap-3 mt-5">

            <button
              type="submit"
              className="bg-[#071B49] text-white px-6 py-3 rounded-lg font-semibold hover:bg-[#123B7A] transition-all duration-300 shadow-sm"
            >
              Search
            </button>

            <button
              type="button"
              onClick={handleClear}
              className="bg-red-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-red-700 transition-all duration-300 shadow-sm"
            >
              Clear
            </button>

          </div>

        </form>

      </div>

      {/* Search Result */}
      {result && (
        <div className="bg-white border border-gray-200 border-l-4 border-l-[#071B49] rounded-lg p-5 shadow-sm">

          <h3 className="font-semibold text-[#071B49]">
            Search Result
          </h3>

          <p className="mt-2 text-gray-700">
            {result}
          </p>

        </div>
      )}

    </div>
  );
}

export default SearchForm;
