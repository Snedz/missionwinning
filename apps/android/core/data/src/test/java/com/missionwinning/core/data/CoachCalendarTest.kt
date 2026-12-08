package com.missionwinning.core.data

import com.missionwinning.core.network.CoachAccountWeek
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.Instant
import java.time.ZoneId

class CoachCalendarTest {
    private val boundary = Instant.parse("2026-07-05T12:05:00Z")
    private val east = ZoneId.of("Pacific/Kiritimati")
    private val west = ZoneId.of("Pacific/Honolulu")

    @Test
    fun guestsUseDeviceLocalMonday() {
        assertEquals("2026-07-06", resolveCoachCalendar(false, null, boundary, east)?.weekStart)
        assertEquals("2026-06-29", resolveCoachCalendar(false, null, boundary, west)?.weekStart)
    }

    @Test
    fun signedInUsesAccountCalendarInsteadOfTravelTimezone() {
        val remote = CoachAccountWeek(east.id, "2026-07-06", "2026-07-06")
        assertEquals(east, resolveCoachCalendar(true, remote, boundary, west)?.zone)
        assertEquals("2026-07-06", resolveCoachCalendar(true, remote, boundary, west)?.weekStart)
        assertNull(resolveCoachCalendar(true, null, boundary, east))
        assertNull(resolveCoachCalendar(true, remote.copy(weekStart = "2026-07-05"), boundary, west))
    }
}
