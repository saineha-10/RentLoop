import { useNavigate } from 'react-router-dom'
import {
  LayoutGrid,
  Wrench,
  Camera,
  Bike,
  Car,
  Laptop,
  UtensilsCrossed,
  Dumbbell,
  Tent,
  Shirt,
  Sparkles,
} from 'lucide-react'

const CATEGORIES = [
  { label: 'All items', value: '', icon: LayoutGrid },
  { label: 'Tools', value: 'Tools', icon: Wrench },
  { label: 'Electronics', value: 'Electronics', icon: Camera },
  { label: 'Bikes', value: 'Bikes', icon: Bike },
  { label: 'Vehicles', value: 'Vehicles', icon: Car },
  { label: 'Gadgets', value: 'Gadgets', icon: Laptop },
  { label: 'Appliances', value: 'Appliances', icon: UtensilsCrossed },
  { label: 'Fitness', value: 'Fitness', icon: Dumbbell },
  { label: 'Outdoor', value: 'Outdoor', icon: Tent },
  { label: 'Fashion', value: 'Fashion', icon: Shirt },
  { label: 'Events', value: 'Events', icon: Sparkles },
]

export default function CategoryChips({ active = '' }) {
  const navigate = useNavigate()

  function pick(value) {
    navigate(value ? `/items?category=${encodeURIComponent(value)}` : '/items')
  }

  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="navigation" aria-label="Categories">
      {CATEGORIES.map(({ label, value, icon: Icon }) => {
        const isActive = active === value
        return (
          <button
            key={label}
            type="button"
            onClick={() => pick(value)}
            aria-pressed={isActive}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition ${
              isActive
                ? 'border-sage-600 bg-sage-600 text-white shadow-soft'
                : 'border-border-soft bg-white text-forest hover:border-sage-600/40 hover:text-sage-700'
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </button>
        )
      })}
    </div>
  )
}
