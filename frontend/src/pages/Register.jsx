import { Heart, Loader2, MapPin } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    email: '',
    password: '',
    name: '',
    age: '25',
    gender: 'woman',
    interested_in: 'everyone',
    bio: '',
    photo_url: '',
    lat: '',
    lng: '',
  })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          lat: pos.coords.latitude.toFixed(6),
          lng: pos.coords.longitude.toFixed(6),
        }))
      },
      () => setError('Could not access your location. You can enter it later in Profile.')
    )
  }

  const validate = () => {
    if (!form.name.trim()) return 'Please enter your name.'
    if (!EMAIL_RE.test(form.email.trim())) return 'Please enter a valid email address.'
    if (form.password.length < 8) return 'Password must be at least 8 characters.'
    const ageNum = Number(form.age)
    if (!Number.isInteger(ageNum) || ageNum < 18 || ageNum > 120) {
      return 'Age must be between 18 and 120.'
    }
    if (form.lat !== '' && (Number(form.lat) < -90 || Number(form.lat) > 90)) {
      return 'Latitude must be between -90 and 90.'
    }
    if (form.lng !== '' && (Number(form.lng) < -180 || Number(form.lng) > 180)) {
      return 'Longitude must be between -180 and 180.'
    }
    return ''
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }
    setError('')
    setSubmitting(true)
    try {
      await register({
        email: form.email,
        password: form.password,
        name: form.name,
        age: Number(form.age),
        gender: form.gender,
        interested_in: form.interested_in,
        bio: form.bio.trim() || null,
        photo_url: form.photo_url.trim() || null,
        lat: form.lat !== '' ? Number(form.lat) : null,
        lng: form.lng !== '' ? Number(form.lng) : null,
      })
      navigate('/discover')
    } catch (err) {
      setError(err.message || 'Unable to create account.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-rose-gradient flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg rounded-3xl border border-rose-100 bg-white p-6 sm:p-8 shadow-xl">
        <div className="text-center mb-6">
          <Link to="/" className="inline-flex items-center gap-2 mb-2">
            <Heart className="h-6 w-6 fill-[#FF4D8D] text-[#FF4D8D]" />
            <span className="font-script text-3xl font-bold text-[#FF4D8D]">Spark</span>
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">Create your account</h1>
          <p className="text-sm text-slate-500 mt-1">Start meeting people who match your energy</p>
        </div>

        {error && (
          <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Name</label>
              <input
                name="name"
                required
                value={form.name}
                onChange={handleChange}
                placeholder="Alex"
                className="w-full rounded-2xl border border-rose-100 bg-rose-50/30 px-4 py-2.5 text-sm focus:border-[#FF4D8D] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Age</label>
              <input
                name="age"
                type="number"
                min={18}
                max={120}
                required
                value={form.age}
                onChange={handleChange}
                className="w-full rounded-2xl border border-rose-100 bg-rose-50/30 px-4 py-2.5 text-sm focus:border-[#FF4D8D] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Email</label>
            <input
              name="email"
              type="email"
              required
              value={form.email}
              onChange={handleChange}
              placeholder="alex@example.com"
              className="w-full rounded-2xl border border-rose-100 bg-rose-50/30 px-4 py-2.5 text-sm focus:border-[#FF4D8D] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Password</label>
            <input
              name="password"
              type="password"
              minLength={8}
              required
              value={form.password}
              onChange={handleChange}
              placeholder="At least 8 characters"
              className="w-full rounded-2xl border border-rose-100 bg-rose-50/30 px-4 py-2.5 text-sm focus:border-[#FF4D8D] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">I am</label>
              <select
                name="gender"
                value={form.gender}
                onChange={handleChange}
                className="w-full rounded-2xl border border-rose-100 bg-rose-50/30 px-4 py-2.5 text-sm focus:border-[#FF4D8D] focus:bg-white focus:outline-none"
              >
                <option value="woman">Woman</option>
                <option value="man">Man</option>
                <option value="non-binary">Non-binary</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Interested in</label>
              <select
                name="interested_in"
                value={form.interested_in}
                onChange={handleChange}
                className="w-full rounded-2xl border border-rose-100 bg-rose-50/30 px-4 py-2.5 text-sm focus:border-[#FF4D8D] focus:bg-white focus:outline-none"
              >
                <option value="everyone">Everyone</option>
                <option value="woman">Women</option>
                <option value="man">Men</option>
                <option value="non-binary">Non-binary</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Bio (optional)</label>
            <textarea
              name="bio"
              rows={2}
              value={form.bio}
              onChange={handleChange}
              placeholder="Tell people a little about yourself..."
              className="w-full rounded-2xl border border-rose-100 bg-rose-50/30 px-4 py-2.5 text-sm focus:border-[#FF4D8D] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Photo URL (optional)</label>
            <input
              name="photo_url"
              type="url"
              value={form.photo_url}
              onChange={handleChange}
              placeholder="https://images.unsplash.com/..."
              className="w-full rounded-2xl border border-rose-100 bg-rose-50/30 px-4 py-2.5 text-sm focus:border-[#FF4D8D] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between rounded-2xl bg-rose-50/60 px-4 py-3">
            <div className="text-xs text-slate-600">
              {form.lat && form.lng
                ? `Location set (${form.lat}, ${form.lng})`
                : 'Add location for distance matching'}
            </div>
            <button
              type="button"
              onClick={handleUseLocation}
              className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#FF4D8D] shadow-sm hover:bg-rose-50"
            >
              <MapPin className="h-3.5 w-3.5" />
              Use GPS
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#FF4D8D] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
