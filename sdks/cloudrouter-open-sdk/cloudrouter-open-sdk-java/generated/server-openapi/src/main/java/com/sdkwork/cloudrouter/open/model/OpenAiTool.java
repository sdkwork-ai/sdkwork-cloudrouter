package com.sdkwork.cloudrouter.open.model;


public class OpenAiTool {
    private String description;
    private OpenAiFunctionDefinition function;
    private String name;
    private OpenAiJsonSchema parameters;
    private Boolean strict;
    private String type;

    public String getDescription() {
        return this.description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public OpenAiFunctionDefinition getFunction() {
        return this.function;
    }

    public void setFunction(OpenAiFunctionDefinition function) {
        this.function = function;
    }

    public String getName() {
        return this.name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public OpenAiJsonSchema getParameters() {
        return this.parameters;
    }

    public void setParameters(OpenAiJsonSchema parameters) {
        this.parameters = parameters;
    }

    public Boolean getStrict() {
        return this.strict;
    }

    public void setStrict(Boolean strict) {
        this.strict = strict;
    }

    public String getType() {
        return this.type;
    }

    public void setType(String type) {
        this.type = type;
    }
}
