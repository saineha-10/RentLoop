import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, SearchX, SlidersHorizontal } from 'lucide-react'
import { itemApi } from '../api/endpoints.js'
import ItemCard from '../components/ItemCard.jsx'
import CategoryChips from '../components/CategoryChips.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { SkeletonGrid } from '../components/Skeleton.jsx'

const inputCls =
  'w-full rounded-lg border border-border-soft bg-white px-3 py-2.5 text-sm text-forest transition focus:border-sage-600'

function Field({ label, children }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-semibold text-forest">{label}</span>
      {children}
    </label>
  )
}

export default function ItemList() {
  const [searchParams, setSearchParams] = useSearchParams()
  const urlQ = searchParams.get('q') || ''
  const urlCategory = searchParams.get('category') || ''
  const urlSort = searchParams.get('sort') || ''

  const [q, setQ] = useState(urlQ)
  const [category, setCategory] = useState(urlCategory)
  const [locationFilter, setLocationFilter] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [availableFrom, setAvailableFrom] = useState('')
  const [availableTo, setAvailableTo] = useState('')
  const [sort, setSort] = useState(urlSort)
  const [page, setPage] = useState(1)
  const [showFilters, setShowFilters] = useState(false)

  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Keep filter state in sync when URL search params change (CategoryChips,
  // SearchBar, header/footer links, or browser back/forward navigation).
  useEffect(() => {
    setQ(urlQ)
    setCategory(urlCategory)
    setSort(urlSort)
  }, [urlQ, urlCategory, urlSort])

  function updateSearchParam(key, value) {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    setSearchParams(next, { replace: true })
  }

  async function load(p = page, filters) {
    setLoading(true)
    setError('')
    try {
      const params = { page: p, limit: 12 }
      const f = filters ?? { q, category, location: locationFilter, minPrice, maxPrice, availableFrom, availableTo, sort }
      if (f.q) params.q = f.q
      if (f.category) params.category = f.category
      if (f.location) params.location = f.location
      if (f.minPrice) params.minPrice = f.minPrice
      if (f.maxPrice) params.maxPrice = f.maxPrice
      if (f.availableFrom) params.availableFrom = new Date(f.availableFrom).toISOString()
      if (f.availableTo) params.availableTo = new Date(f.availableTo).toISOString()
      if (f.sort) params.sort = f.sort
      const res = await itemApi.list(params)
      const data = res.data.data
      setItems(Array.isArray(data) ? data : data?.items || [])
      setPagination(data?.pagination || null)
    } catch (err) {
      setError(err.message || 'Failed to load items')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load(1)
    setPage(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, category, locationFilter, minPrice, maxPrice, availableFrom, availableTo, sort])

  function goPage(next) {
    setPage(next)
    load(next)
  }

  function clearFilters() {
    setQ('')
    setCategory('')
    setLocationFilter('')
    setMinPrice('')
    setMaxPrice('')
    setAvailableFrom('')
    setAvailableTo('')
    setSort('')
    if (searchParams.toString()) {
      setSearchParams({}, { replace: true })
    }
  }

  const totalPages = pagination?.totalPages || 1
  const activeFilterCount = [q, category, locationFilter, minPrice, maxPrice, availableFrom, availableTo, sort].filter(Boolean).length

  const filterFields = (
    <>
      <Field label="Search">
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            updateSearchParam('q', e.target.value)
          }}
          placeholder="Title or description"
          className={inputCls}
        />
      </Field>
      <Field label="Category">
        <input
          value={category}
          onChange={(e) => {
            setCategory(e.target.value)
            updateSearchParam('category', e.target.value)
          }}
          placeholder="e.g. Tools"
          className={inputCls}
        />
      </Field>
      <Field label="Location">
        <input value={locationFilter} onChange={(e) => setLocationFilter(e.target.value)} placeholder="City / area" className={inputCls} />
      </Field>
      <Field label="Sort">
        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value)
            updateSearchParam('sort', e.target.value)
          }}
          className={inputCls}
        >
          <option value="">Newest</option>
          <option value="priceAsc">Price: low → high</option>
          <option value="priceDesc">Price: high → low</option>
        </select>
      </Field>
      <Field label="Min price (₹/hr)">
        <input type="number" min="0" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Max price (₹/hr)">
        <input type="number" min="0" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Available from">
        <input type="datetime-local" value={availableFrom} onChange={(e) => setAvailableFrom(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Available to">
        <input type="datetime-local" value={availableTo} onChange={(e) => setAvailableTo(e.target.value)} className={inputCls} />
      </Field>
    </>
  )

  return (
    <div className="animate-fade-up mx-auto max-w-7xl space-y-5 px-4 py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-forest">Browse items</h1>
          <p className="text-sm text-muted">
            {loading ? 'Loading…' : `${items.length} item${items.length === 1 ? '' : 's'} found`}
            {activeFilterCount > 0 && ` · ${activeFilterCount} filter${activeFilterCount === 1 ? '' : 's'} active`}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            aria-expanded={showFilters}
            className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-white px-4 py-2.5 text-sm font-semibold text-forest shadow-soft transition hover:border-sage-600/40 lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4 text-sage-600" aria-hidden="true" />
            Filters{activeFilterCount > 0 && <span className="rounded-full bg-sage-600 px-1.5 text-[11px] font-bold text-white">{activeFilterCount}</span>}
          </button>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-full px-4 py-2.5 text-sm font-semibold text-sage-700 transition hover:bg-sage-50"
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      <CategoryChips active={category} />

      {/* Desktop filters */}
      <form
        className="hidden grid-cols-2 gap-3 rounded-card border border-border-soft bg-white p-4 shadow-soft lg:grid xl:grid-cols-4"
        onSubmit={(e) => e.preventDefault()}
      >
        {filterFields}
      </form>

      {/* Mobile filters */}
      {showFilters && (
        <form className="grid grid-cols-1 gap-3 rounded-card border border-border-soft bg-white p-4 shadow-soft sm:grid-cols-2 lg:hidden" onSubmit={(e) => e.preventDefault()}>
          {filterFields}
          <button
            type="button"
            onClick={() => setShowFilters(false)}
            className="rounded-full bg-sage-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sage-700 sm:col-span-2"
          >
            Show results
          </button>
        </form>
      )}

      {error && (
        <p className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <SkeletonGrid count={8} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No items match your filters"
          message="Try broadening your search, clearing a filter, or checking back soon — new rentals are added every day."
          action={
            activeFilterCount > 0 ? (
              <button type="button" onClick={clearFilters} className="mt-1 rounded-full bg-sage-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sage-700">
                Clear filters
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <ItemCard key={item._id} item={item} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => goPage(page - 1)}
            className="inline-flex items-center gap-1 rounded-full border border-border-soft bg-white px-4 py-2.5 text-sm font-semibold text-forest shadow-soft transition enabled:hover:border-sage-600/40 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Prev
          </button>
          <span className="text-sm font-medium text-muted">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => goPage(page + 1)}
            className="inline-flex items-center gap-1 rounded-full border border-border-soft bg-white px-4 py-2.5 text-sm font-semibold text-forest shadow-soft transition enabled:hover:border-sage-600/40 disabled:opacity-40"
          >
            Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
