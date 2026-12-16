// A SEARCH BOX that searches only when the form is submitted.
import { useState } from "react";

// A search box that searches when you press Enter (or click Search).
function SearchBox({ onSearch, placeholder = "Search..." }) {
  const [text, setText] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSearch(text.trim()); }} className="flex gap-2">
      <input className="input !w-52" placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn-outline">Search</button>
    </form>
  );
}

export default SearchBox;
