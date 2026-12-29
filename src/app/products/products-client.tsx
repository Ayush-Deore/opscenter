"use client";

import { useState } from "react";

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  brand: string | null;
  hsnCode: string | null;
  taxRate: string;
  baseSellingPrice: string;
  isActive: boolean;
  category: { id: string; name: string } | null;
  unit: { id: string; name: string; symbol: string };
}

interface PriceListRow {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  _count: { customers: number };
  items: Array<{
    id: string;
    productId: string;
    unitPrice: string;
    product: { id: string; sku: string; name: string; baseSellingPrice: string };
  }>;
}

export function ProductsClient({
  initialProducts,
  categories,
  units,
  initialPriceLists,
  canManageProducts,
  canManagePricing,
}: {
  initialProducts: ProductRow[];
  categories: Array<{ id: string; name: string }>;
  units: Array<{ id: string; name: string; symbol: string }>;
  initialPriceLists: PriceListRow[];
  canManageProducts: boolean;
  canManagePricing: boolean;
}) {
  const [tab, setTab] = useState<"catalogue" | "pricelists">("catalogue");
  const [products, setProducts] = useState<ProductRow[]>(initialProducts);
  const [priceLists, setPriceLists] = useState<PriceListRow[]>(initialPriceLists);
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  // Create product form
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [unitId, setUnitId] = useState(units[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState("");
  const [baseSellingPrice, setBaseSellingPrice] = useState("");
  const [taxRate, setTaxRate] = useState("18");
  const [hsnCode, setHsnCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Create price list form
  const [plName, setPlName] = useState("");
  const [plDesc, setPlDesc] = useState("");

  async function refreshProducts(q = search) {
    const res = await fetch(`/api/products?search=${encodeURIComponent(q)}`);
    if (res.ok) {
      const data = await res.json();
      setProducts(data.items);
    }
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sku,
        name,
        unitId,
        categoryId: categoryId || null,
        baseSellingPrice: Number(baseSellingPrice),
        taxRate: Number(taxRate),
        hsnCode,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to create product");
      return;
    }
    setSku("");
    setName("");
    setBaseSellingPrice("");
    setHsnCode("");
    setShowCreate(false);
    await refreshProducts();
  }

  async function toggleActive(p: ProductRow) {
    const res = await fetch(`/api/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !p.isActive }),
    });
    if (res.ok) {
      await refreshProducts();
    }
  }

  async function handleCreatePriceList(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/price-lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: plName, description: plDesc }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to create price list");
      return;
    }
    setPlName("");
    setPlDesc("");
    const listRes = await fetch("/api/price-lists");
    if (listRes.ok) {
      const listData = await listRes.json();
      setPriceLists(listData.priceLists);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Products &amp; Pricing
          </h2>
          <p className="text-sm text-slate-600">
            Maintain your product catalogue, units, tax rates, and customer
            price lists.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("catalogue")}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              tab === "catalogue"
                ? "bg-slate-900 text-white"
                : "border border-slate-300 bg-white text-slate-700"
            }`}
          >
            Catalogue ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("pricelists")}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              tab === "pricelists"
                ? "bg-slate-900 text-white"
                : "border border-slate-300 bg-white text-slate-700"
            }`}
          >
            Price Lists ({priceLists.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {tab === "catalogue" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="search"
              placeholder="Search SKU, product name, brand, HSN..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                refreshProducts(e.target.value);
              }}
              className="flex-1 min-w-[240px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            {canManageProducts && (
              <button
                type="button"
                onClick={() => setShowCreate((v) => !v)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                {showCreate ? "Close form" : "Add product"}
              </button>
            )}
          </div>

          {showCreate && (
            <form
              onSubmit={handleCreateProduct}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
            >
              <h3 className="text-base font-semibold text-slate-900">
                New product
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder="SKU *"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Product name *"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  required
                  value={unitId}
                  onChange={(e) => setUnitId(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.symbol})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  placeholder="Base selling price *"
                  value={baseSellingPrice}
                  onChange={(e) => setBaseSellingPrice(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  placeholder="Tax rate %"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">No category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="HSN/SAC code"
                  value={hsnCode}
                  onChange={(e) => setHsnCode(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
                >
                  Save product
                </button>
              </div>
            </form>
          )}

          <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            {products.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-600">
                No products in catalogue yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-6 py-3">SKU</th>
                      <th className="px-6 py-3">Product</th>
                      <th className="px-6 py-3">Unit</th>
                      <th className="px-6 py-3">Base price</th>
                      <th className="px-6 py-3">Tax %</th>
                      <th className="px-6 py-3">Status</th>
                      {canManageProducts && (
                        <th className="px-6 py-3 text-right">Action</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td className="px-6 py-3 font-mono text-xs">{p.sku}</td>
                        <td className="px-6 py-3 font-medium text-slate-900">
                          {p.name}
                        </td>
                        <td className="px-6 py-3 text-xs text-slate-600">
                          {p.unit.symbol}
                        </td>
                        <td className="px-6 py-3 font-mono text-xs">
                          {p.baseSellingPrice}
                        </td>
                        <td className="px-6 py-3 text-xs">{p.taxRate}%</td>
                        <td className="px-6 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                              p.isActive
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {p.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        {canManageProducts && (
                          <td className="px-6 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => toggleActive(p)}
                              className="text-xs font-medium text-slate-700 underline"
                            >
                              {p.isActive ? "Deactivate" : "Activate"}
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {tab === "pricelists" && (
        <div className="space-y-6">
          {canManagePricing && (
            <form
              onSubmit={handleCreatePriceList}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm flex flex-wrap gap-3"
            >
              <input
                type="text"
                required
                placeholder="Price list name (e.g. Tier A Dealers)"
                value={plName}
                onChange={(e) => setPlName(e.target.value)}
                className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Description"
                value={plDesc}
                onChange={(e) => setPlDesc(e.target.value)}
                className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
              >
                Create price list
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {priceLists.map((pl) => (
              <div
                key={pl.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <h3 className="font-semibold text-slate-900">{pl.name}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  {pl.description || "No description"} · {pl.items.length}{" "}
                  products · {pl._count.customers} customers assigned
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
