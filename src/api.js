const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api'

async function request(path, options = {}) {
  const timeoutMs = options.timeoutMs ?? 8000
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs)

  let response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
      signal: controller.signal,
    })
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.')
    }
    throw error
  } finally {
    window.clearTimeout(timeoutId)
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message = data.message || data.error || 'Request failed'
    throw new Error(message)
  }

  return data
}

export const api = {
  getVenues() {
    return request('/venues')
  },

  getSlots(venueId, date) {
    const params = new URLSearchParams({ venueId, date })
    return request(`/slots?${params.toString()}`)
  },

  lockSlot(payload) {
    return request('/lock-slot', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  createBooking(payload) {
    return request('/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  joinWaitlist(payload) {
    return request('/waitlist', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },
}
