import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import ItemCard from './ItemCard.jsx'
import ReviewForm from './ReviewForm.jsx'
import { StarRatingInput } from './RatingStars.jsx'

describe('review rating controls', () => {
  test('lets a keyboard user select an interactive one-to-five star rating', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<StarRatingInput value={0} onChange={onChange} />)

    const fourStars = screen.getByRole('radio', { name: '4 stars' })
    fourStars.focus()
    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledWith(4)
  })

  test('requires a rating and written text, then sends a safe review payload', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<ReviewForm busy={false} onSubmit={onSubmit} onDelete={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'Publish review' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a star rating')

    await user.click(screen.getByRole('radio', { name: '5 stars' }))
    await user.type(screen.getByLabelText('Your review'), 'Great item and handover.')
    await user.click(screen.getByRole('button', { name: 'Publish review' }))
    expect(onSubmit).toHaveBeenCalledWith({ rating: 5, comment: 'Great item and handover.' })
  })

  test('shows no zero-star rating for an unrated item card', () => {
    render(
      <MemoryRouter>
        <ItemCard
          item={{
            _id: 'item-1',
            title: 'Unrated camera',
            location: 'Mumbai',
            category: 'Electronics',
            isAvailable: true,
            pricePerDayPaise: 80000,
            pricePerHourPaise: 10000,
            ratingSummary: { average: null, count: 0 },
          }}
        />
      </MemoryRouter>,
    )
    expect(screen.getByText('No reviews yet')).toBeInTheDocument()
    expect(screen.queryByLabelText(/out of 5 stars/i)).not.toBeInTheDocument()
  })
})
