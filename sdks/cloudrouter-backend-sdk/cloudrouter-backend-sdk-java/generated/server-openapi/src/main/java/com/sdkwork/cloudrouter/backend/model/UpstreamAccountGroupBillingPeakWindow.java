package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamAccountGroupBillingPeakWindow {
    private List<Integer> daysOfWeek;
    private Integer endDayOffset;
    private String endTime;
    private Boolean holidayOnly;
    private String startTime;
    private String windowCode;

    public List<Integer> getDaysOfWeek() {
        return this.daysOfWeek;
    }

    public void setDaysOfWeek(List<Integer> daysOfWeek) {
        this.daysOfWeek = daysOfWeek;
    }

    public Integer getEndDayOffset() {
        return this.endDayOffset;
    }

    public void setEndDayOffset(Integer endDayOffset) {
        this.endDayOffset = endDayOffset;
    }

    public String getEndTime() {
        return this.endTime;
    }

    public void setEndTime(String endTime) {
        this.endTime = endTime;
    }

    public Boolean getHolidayOnly() {
        return this.holidayOnly;
    }

    public void setHolidayOnly(Boolean holidayOnly) {
        this.holidayOnly = holidayOnly;
    }

    public String getStartTime() {
        return this.startTime;
    }

    public void setStartTime(String startTime) {
        this.startTime = startTime;
    }

    public String getWindowCode() {
        return this.windowCode;
    }

    public void setWindowCode(String windowCode) {
        this.windowCode = windowCode;
    }
}
