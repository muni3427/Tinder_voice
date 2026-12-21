import { CheckCircle2, Heart, Loader2, MapPin } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'

export default function ProfileSetup() {
  const { user, updateProfile } = useAuth()
  const [form, setForm] = useState({
    name: '',
    age: '25',
    gender: 'woman',
    interested_in: 'everyone',
    bio: '',
    photo_url: '',
    lat: '',
    lng: '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        age: String(user.age ?? 25),
        gender: user.gender || 'woman',
        interested_in: user.interested_in || 'everyone',
        bio: user.bio || '',
        photo_url: user.photo_url || '',
        lat: user.lat ?? '',
        lng: user.lng ?? '',
      })
    }
  }, [user])

  const handleChange = (e) => {
    setSaved(false)
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSaved(false)
        setForm((prev) => ({
          ...prev,
          lat: pos.coords.latitude.toFixed(6),
          lng: pos.coords.longitude.toFixed(6),
        }))
      },
      () => setError('Could not retrieve your GPS location.')
    )
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) {
      setError('Name cannot be blank.')
      return
    }
    const ageNum = Number(form.age)
    if (!Number.isInteger(ageNum) || ageNum < 18 || ageNum > 120) {
      setError('Age must be between 18 and 120.')
      return
    }
    if (form.lat !== '' && (Number(form.lat) < -90 || Number(form.lat) > 90)) {
      setError('Latitude must be between -90 and 90.')
      return
    }
    if (form.lng !== '' && (Number(form.lng) < -180 || Number(form.lng) > 180)) {
      setError('Longitude must be between -180 and 180.')
      return
    }
    setError('')
    setSaved(false)
    setSaving(true)
    try {
      await updateProfile({
        name: form.name,
        age: Number(form.age),
        gender: form.gender,
        interested_in: form.interested_in,
        bio: form.bio.trim() || null,
        photo_url: form.photo_url.trim() || null,
        lat: form.lat !== '' ? Number(form.lat) : null,
        lng: form.lng !== '' ? Number(form.lng) : null,
      })
      setSaved(true)
    } catch (err) {
      setError(err.message || 'Failed to update profile.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <section className="lg:col-span-3 rounded-3xl border border-rose-100 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Your Profile</h1>
        <p className="text-sm text-slate-500 mt-1 mb-6">
          Keep your details and location up to date for better matches.
        </p>

        {error && (
          <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}
        {saved && (
          <div className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Profile updated!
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Gender</label>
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
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Bio</label>
            <textarea
              name="bio"
              rows={3}
              value={form.bio}
              onChange={handleChange}
              placeholder="Share what makes you smile..."
              className="w-full rounded-2xl border border-rose-100 bg-rose-50/30 px-4 py-2.5 text-sm focus:border-[#FF4D8D] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Photo URL</label>
            <input
              name="photo_url"
              type="url"
              value={form.photo_url}
              onChange={handleChange}
              placeholder="https://images.unsplash.com/..."
              className="w-full rounded-2xl border border-rose-100 bg-rose-50/30 px-4 py-2.5 text-sm focus:border-[#FF4D8D] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Latitude</label>
              <input
                name="lat"
                type="number"
                step="any"
                value={form.lat}
                onChange={handleChange}
                placeholder="37.7749"
                className="w-full rounded-2xl border border-rose-100 bg-rose-50/30 px-4 py-2.5 text-sm focus:border-[#FF4D8D] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Longitude</label>
              <input
                name="lng"
                type="number"
                step="any"
                value={form.lng}
                onChange={handleChange}
                placeholder="-122.4194"
                className="w-full rounded-2xl border border-rose-100 bg-rose-50/30 px-4 py-2.5 text-sm focus:border-[#FF4D8D] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleUseLocation}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 px-4 py-2 text-xs font-semibold text-[#FF4D8D] hover:bg-rose-50"
            >
              <MapPin className="h-3.5 w-3.5" />
              Use current GPS
            </button>

            <button
              type="submit"
              disabled={saving}
              className="btn-primary inline-flex items-center gap-2 rounded-full px-7 py-2.5 text-sm font-semibold"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      </section>

      <aside className="lg:col-span-2">
        <div className="rounded-3xl border border-rose-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#FF4D8D] mb-3">
            Card Preview
          </p>
          <div className="overflow-hidden rounded-3xl bg-rose-gradient aspect-[4/5] relative flex items-end">
            {form.photo_url ? (
              <img
                src={form.photo_url}
                alt={form.name}
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <Heart className="h-16 w-16 text-pink-200 fill-pink-200" />
              </div>
            )}
            <div className="relative z-10 w-full bg-gradient-to-t from-black/70 via-black/35 to-transparent p-5 text-white">
              <h2 className="text-xl font-bold">
                {form.name || 'Your Name'}, {form.age || 25}
              </h2>
              <p className="text-xs text-white/85 mt-1 line-clamp-2">
                {form.bio || 'Your bio will appear here on Discover cards.'}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </div>
  )
}
