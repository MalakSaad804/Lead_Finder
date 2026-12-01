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
    <div>
      <h2>Search Business Leads</h2>

      <form onSubmit={handleSearch}>

        <input
          type="text"
          placeholder="Enter company name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <button type="submit">
          Search
        </button>

        <button type="button" onClick={handleClear}>
          Clear
        </button>

      </form>

      <h3>{result}</h3>

    </div>
  );
}

export default SearchForm;