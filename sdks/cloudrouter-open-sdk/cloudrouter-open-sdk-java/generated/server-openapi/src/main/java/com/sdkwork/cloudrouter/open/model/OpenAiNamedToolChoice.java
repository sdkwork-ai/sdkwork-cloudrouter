package com.sdkwork.cloudrouter.open.model;


public class OpenAiNamedToolChoice {
    private OpenAiNamedToolChoiceFunction function;
    private String name;
    private String type;

    public OpenAiNamedToolChoiceFunction getFunction() {
        return this.function;
    }

    public void setFunction(OpenAiNamedToolChoiceFunction function) {
        this.function = function;
    }

    public String getName() {
        return this.name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getType() {
        return this.type;
    }

    public void setType(String type) {
        this.type = type;
    }
}
