package types

// One weekly peak window, evaluated in the schedule time zone.
type UpstreamAccountGroupBillingPeakWindow struct {
	DaysOfWeek []int `json:"daysOfWeek"`
	EndDayOffset int `json:"endDayOffset"`
	EndTime string `json:"endTime"`
	HolidayOnly bool `json:"holidayOnly"`
	StartTime string `json:"startTime"`
	WindowCode string `json:"windowCode"`
}
