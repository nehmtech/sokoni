// THE HOME PAGE: banner, category chips, filters, product grid and page buttons.
// Every filter lives in the URL (?search=..&category=..), so a page can be
// refreshed, bookmarked or shared and still show the same results.
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getCategories, getProducts } from "../api";
import ProductCard from "../components/ProductCard";
import { Empty, ErrorBox, Loading } from "../components/Status";
import { asList } from "../utils";

const PAGE_SIZE = 12; // must match PAGE_SIZE in backend/config/settings.py
const SORTS = [
  ["newest", "Newest"],
  ["price", "Price: low to high"],
  ["-price", "Price: high to low"],
  ["rating", "Best rated"],
];

function ProductList() {
  const [params, setParams] = useSearchParams();
  const search = params.get("search") ?? "";
  const category = params.get("category") ?? "";
  const ordering = params.get("ordering") ?? "newest";
  const min = params.get("min_price") ?? "";
  const max = params.get("max_price") ?? "";
  const inStock = params.get("in_stock") ?? "";
  const page = Number(params.get("page")) || 1;

  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getCategories().then((data) => setCategories(asList(data))).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false; // ignore answers to out-of-date requests
    setLoading(true);
    setError("");
    getProducts({ search, category, ordering, min_price: min, max_price: max, in_stock: inStock, page })
      .then((data) => {
        if (cancelled) return;
        setProducts(asList(data));
        setTotal(data.count ?? 0);
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [search, category, ordering, min, max, inStock, page]);

  // change one or more filters (and go back to page 1 unless a page was given)
  function update(changes) {
    const next = new URLSearchParams(params);
    next.delete("page");
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    setParams(next);
  }

  function handlePrices(e) {
    e.preventDefault();
    const form = new FormData(e.target);
    update({ min_price: form.get("min"), max_price: form.get("max") });
  }

  const pages = Math.ceil(total / PAGE_SIZE);
  const filtering = search || category || min || max || inStock;

  return (
    <div className="mx-auto max-w-6xl px-4">
      {!filtering && page === 1 && (
        <section className="relative my-6 overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-700 via-emerald-800 to-emerald-950 px-6 py-12 text-white sm:px-12">
          <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-amber-400/20 blur-2xl" />
          <p className="text-sm font-semibold uppercase tracking-widest text-amber-300">Local marketplace</p>
          <h1 className="mt-2 max-w-xl text-4xl font-extrabold leading-tight sm:text-5xl">Good things from vendors near you.</h1>
          <p className="mt-3 max-w-md text-emerald-100">Place your order, the seller confirms it, and only then do you pay.</p>
          <a href="#products" className="btn mt-6 !bg-amber-500 hover:!bg-amber-600">Start shopping</a>
        </section>
      )}

      <div id="products" className="mb-4 mt-6 flex gap-2 overflow-x-auto pb-1">
        <button onClick={() => update({ category: "" })} className={`chip ${!category ? "chip-active" : ""}`}>All</button>
        {categories.map((c) => (
          <button key={c.id} onClick={() => update({ category: c.slug })} className={`chip ${category === c.slug ? "chip-active" : ""}`}>
            {c.name}
          </button>
        ))}
      </div>

      <div className="card mb-6 flex flex-wrap items-center gap-3 p-3">
        <select aria-label="Sort by" className="input !w-48" value={ordering} onChange={(e) => update({ ordering: e.target.value })}>
          {SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <form key={`${min}-${max}`} onSubmit={handlePrices} className="flex items-center gap-2">
          <input name="min" type="number" min="0" placeholder="Min KSH" defaultValue={min} className="input !w-28" />
          <input name="max" type="number" min="0" placeholder="Max KSH" defaultValue={max} className="input !w-28" />
          <button className="btn-outline">Apply</button>
        </form>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={Boolean(inStock)} onChange={(e) => update({ in_stock: e.target.checked ? "1" : "" })} />
          In stock only
        </label>
        {filtering && <button className="ms-auto text-sm font-semibold text-emerald-700 underline" onClick={() => setParams({})}>Clear filters</button>}
      </div>

      <h2 className="mb-4 text-xl font-bold">
        {search ? `Results for "${search}"` : "Products"}
        {!loading && !error && <span className="ms-2 text-sm font-normal text-stone-500">({total})</span>}
      </h2>

      {loading && <Loading text="Loading products..." />}
      <ErrorBox message={error} />
      {!loading && !error && products.length === 0 && <Empty title="No products found">Try different filters.</Empty>}

      {!loading && products.length > 0 && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      )}

      {!loading && pages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-4">
          <button className="btn-outline" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>← Previous</button>
          <span className="text-sm font-medium text-stone-600">Page {page} of {pages}</span>
          <button className="btn-outline" disabled={page >= pages} onClick={() => update({ page: String(page + 1) })}>Next →</button>
        </div>
      )}
    </div>
  );
}

export default ProductList;
