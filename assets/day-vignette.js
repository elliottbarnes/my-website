// Progressive enhancement. The printed June example remains usable offline.
(async () => {
  const date = document.getElementById('dm-date')
  if (!date) return
  const { spots, almanac, isoDay, validDate, addDays, dayStart, clockMinute } = await import('/daymark/solar.js')
  const cape = spots.find(spot => spot.id === 'AAYZY')
  const today = isoDay(Date.now())
  if (!cape || !validDate(today)) return
  const year = today.slice(0, 4)
  const jan = year + '-01-01'
  const index = day => Math.round((dayStart(day) - dayStart(jan)) / 86400000)
  date.max = index(year + '-12-31')
  date.value = index(today)
  const days = new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

  function tune() {
    const day = addDays(jan, date.valueAsNumber)
    const { set, setAz } = almanac(day, cape)
    const minutes = clockMinute(set)
    const time = (Math.floor(minutes / 60) % 12 || 12) + ':' + String(minutes % 60).padStart(2,'0') + (minutes < 720 ? ' AM' : ' PM')
    const heading = setAz + '° ' + (setAz < 247.5 ? 'SW' : setAz > 292.5 ? 'NW' : 'W')
    const label = days.format(dayStart(day))
    const stamp = document.getElementById('dm-day')
    stamp.dateTime = day
    stamp.textContent = label
    document.getElementById('dm-time').textContent = time
    document.getElementById('dm-az').textContent = heading
    // Viewed facing west. Keep the disc on the horizon as its bearing shifts.
    document.getElementById('dm-sun').setAttribute('transform', 'translate(' + (108 + setAz - 270) + ' 52)')
    date.setAttribute('aria-valuetext', label + ', sunset ' + time + ' Newfoundland time, ' + heading)
  }
  tune()
  date.addEventListener('input', tune)
  date.parentElement.hidden = false
})().catch(() => {})
