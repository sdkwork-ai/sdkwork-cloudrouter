package com.sdkwork.cloudrouter.app.model;


public class SettlementChartPoint {
    private MediaResource audio;
    private String day;
    private MediaResource image;
    private MediaResource music;
    private String text;
    private MediaResource video;

    public MediaResource getAudio() {
        return this.audio;
    }

    public void setAudio(MediaResource audio) {
        this.audio = audio;
    }

    public String getDay() {
        return this.day;
    }

    public void setDay(String day) {
        this.day = day;
    }

    public MediaResource getImage() {
        return this.image;
    }

    public void setImage(MediaResource image) {
        this.image = image;
    }

    public MediaResource getMusic() {
        return this.music;
    }

    public void setMusic(MediaResource music) {
        this.music = music;
    }

    public String getText() {
        return this.text;
    }

    public void setText(String text) {
        this.text = text;
    }

    public MediaResource getVideo() {
        return this.video;
    }

    public void setVideo(MediaResource video) {
        this.video = video;
    }
}
