package api

import (
    "fmt"
    "net/url"
    "strings"
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type VideosKlingApi struct {
    client *sdkhttp.Client
}

func NewVideosKlingApi(client *sdkhttp.Client) *VideosKlingApi {
    return &VideosKlingApi{client: client}
}

// Kling create avatar video
func (a *VideosKlingApi) CreateV1VideosAvatar(body sdktypes.KlingAvatarCreateRequest) (sdktypes.KlingVideoGenerationTask, error) {
    raw, err := a.client.Post("/kling/v1/videos/avatar", body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.KlingVideoGenerationTask
        return zero, err
    }
    return decodeResult[sdktypes.KlingVideoGenerationTask](raw)
}

// Kling video generation
func (a *VideosKlingApi) CreateV1VideosGeneration(body sdktypes.KlingVideoGenerationRequest) (sdktypes.KlingVideoGenerationTask, error) {
    raw, err := a.client.Post("/kling/v1/videos/generations", body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.KlingVideoGenerationTask
        return zero, err
    }
    return decodeResult[sdktypes.KlingVideoGenerationTask](raw)
}

// Kling retrieve video generation
func (a *VideosKlingApi) ListV1VideosGenerations(taskId string) (sdktypes.KlingVideoGenerationTask, error) {
    raw, err := a.client.Get(fmt.Sprintf("/kling/v1/videos/generations/%s", SerializePathParameter(taskId, PathParameterSpec{Name: "task_id", Style: "simple", Explode: false})), nil, nil)
    if err != nil {
        var zero sdktypes.KlingVideoGenerationTask
        return zero, err
    }
    return decodeResult[sdktypes.KlingVideoGenerationTask](raw)
}

// Kling image to video
func (a *VideosKlingApi) CreateV1VideosImage2video(body sdktypes.KlingImageToVideoRequest) (sdktypes.KlingVideoGenerationTask, error) {
    raw, err := a.client.Post("/kling/v1/videos/image2video", body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.KlingVideoGenerationTask
        return zero, err
    }
    return decodeResult[sdktypes.KlingVideoGenerationTask](raw)
}

// Kling retrieve image-to-video generation
func (a *VideosKlingApi) ListV1VideosImage2video(taskId string) (sdktypes.KlingVideoGenerationTask, error) {
    raw, err := a.client.Get(fmt.Sprintf("/kling/v1/videos/image2video/%s", SerializePathParameter(taskId, PathParameterSpec{Name: "task_id", Style: "simple", Explode: false})), nil, nil)
    if err != nil {
        var zero sdktypes.KlingVideoGenerationTask
        return zero, err
    }
    return decodeResult[sdktypes.KlingVideoGenerationTask](raw)
}

// Kling create motion control video
func (a *VideosKlingApi) CreateV1VideosMotionControl(body sdktypes.KlingMotionControlRequest) (sdktypes.KlingVideoGenerationTask, error) {
    raw, err := a.client.Post("/kling/v1/videos/motion-control", body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.KlingVideoGenerationTask
        return zero, err
    }
    return decodeResult[sdktypes.KlingVideoGenerationTask](raw)
}

type PathParameterSpec struct {
    Name    string
    Style   string
    Explode bool
}

func SerializePathParameter(value interface{}, spec PathParameterSpec) string {
    if value == nil {
        return ""
    }
    style := spec.Style
    if style == "" {
        style = "simple"
    }

    switch typed := value.(type) {
    case []string:
        return SerializePathArray(spec.Name, stringSliceToInterface(typed), style, spec.Explode)
    case []int:
        return SerializePathArray(spec.Name, intSliceToInterface(typed), style, spec.Explode)
    case []interface{}:
        return SerializePathArray(spec.Name, typed, style, spec.Explode)
    case map[string]string:
        return SerializePathObject(spec.Name, stringMapToInterface(typed), style, spec.Explode)
    case map[string]int:
        return SerializePathObject(spec.Name, intMapToInterface(typed), style, spec.Explode)
    case map[string]interface{}:
        return SerializePathObject(spec.Name, typed, style, spec.Explode)
    default:
        return PathPrefix(spec.Name, style) + url.PathEscape(fmt.Sprint(value))
    }
}

func SerializePathArray(name string, values []interface{}, style string, explode bool) string {
    serialized := make([]string, 0, len(values))
    for _, item := range values {
        if item != nil {
            serialized = append(serialized, url.PathEscape(fmt.Sprint(item)))
        }
    }
    if len(serialized) == 0 {
        return PathPrefix(name, style)
    }
    if style == "matrix" {
        if explode {
            parts := make([]string, 0, len(serialized))
            for _, item := range serialized {
                parts = append(parts, ";"+name+"="+item)
            }
            return strings.Join(parts, "")
        }
        return ";" + name + "=" + strings.Join(serialized, ",")
    }
    separator := ","
    if explode {
        separator = "."
    }
    return PathPrefix(name, style) + strings.Join(serialized, separator)
}

func SerializePathObject(name string, values map[string]interface{}, style string, explode bool) string {
    entries := make([]string, 0, len(values)*2)
    exploded := make([]string, 0, len(values))
    for key, value := range values {
        if value == nil {
            continue
        }
        escapedKey := url.PathEscape(key)
        escapedValue := url.PathEscape(fmt.Sprint(value))
        if explode {
            if style == "matrix" {
                exploded = append(exploded, ";"+escapedKey+"="+escapedValue)
            } else {
                exploded = append(exploded, escapedKey+"="+escapedValue)
            }
        } else {
            entries = append(entries, escapedKey, escapedValue)
        }
    }
    if style == "matrix" {
        if explode {
            return strings.Join(exploded, "")
        }
        return ";" + name + "=" + strings.Join(entries, ",")
    }
    if explode {
        separator := ","
        if style == "label" {
            separator = "."
        }
        return PathPrefix(name, style) + strings.Join(exploded, separator)
    }
    return PathPrefix(name, style) + strings.Join(entries, ",")
}

func PathPrefix(name string, style string) string {
    if style == "label" {
        return "."
    }
    if style == "matrix" {
        return ";" + name
    }
    return ""
}


func stringSliceToInterface(values []string) []interface{} {
    result := make([]interface{}, 0, len(values))
    for _, value := range values {
        result = append(result, value)
    }
    return result
}

func intSliceToInterface(values []int) []interface{} {
    result := make([]interface{}, 0, len(values))
    for _, value := range values {
        result = append(result, value)
    }
    return result
}

func stringMapToInterface(values map[string]string) map[string]interface{} {
    result := make(map[string]interface{}, len(values))
    for key, value := range values {
        result[key] = value
    }
    return result
}

func intMapToInterface(values map[string]int) map[string]interface{} {
    result := make(map[string]interface{}, len(values))
    for key, value := range values {
        result[key] = value
    }
    return result
}
