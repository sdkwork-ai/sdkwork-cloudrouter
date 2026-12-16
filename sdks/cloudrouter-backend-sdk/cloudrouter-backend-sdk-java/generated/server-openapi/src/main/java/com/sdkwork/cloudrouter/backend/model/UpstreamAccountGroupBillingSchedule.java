package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamAccountGroupBillingSchedule {
    private List<String> holidayDates;
    private List<UpstreamAccountGroupBillingPeakWindow> peakWindows;
    private String timeZone;

    public List<String> getHolidayDates() {
        return this.holidayDates;
    }

    public void setHolidayDates(List<String> holidayDates) {
        this.holidayDates = holidayDates;
    }

    public List<UpstreamAccountGroupBillingPeakWindow> getPeakWindows() {
        return this.peakWindows;
    }

    public void setPeakWindows(List<UpstreamAccountGroupBillingPeakWindow> peakWindows) {
        this.peakWindows = peakWindows;
    }

    public String getTimeZone() {
        return this.timeZone;
    }

    public void setTimeZone(String timeZone) {
        this.timeZone = timeZone;
    }
}
