// The shared frame of the log in, sign up and password pages.
function AuthShell({ title, subtitle, children }) {
  return (
    <div className="mx-auto grid max-w-4xl gap-0 px-4 py-10 md:grid-cols-2">
      <aside className="hidden flex-col justify-end rounded-l-3xl bg-gradient-to-br from-emerald-700 to-emerald-950 p-8 text-white md:flex">
        <p className="text-3xl font-extrabold" style={{ fontFamily: "var(--font-display)" }}>Sokoni</p>
        <p className="mt-2 text-emerald-100">Buy from local vendors. Pay only after the seller confirms your order.</p>
      </aside>
      <div className="card space-y-5 p-6 sm:p-8 md:rounded-l-none">
        <div>
          <h1 className="text-2xl font-extrabold">{title}</h1>
          <p className="text-sm text-stone-500">{subtitle}</p>
        </div>
        {children}
      </div>
    </div>
  );
}

export default AuthShell;
