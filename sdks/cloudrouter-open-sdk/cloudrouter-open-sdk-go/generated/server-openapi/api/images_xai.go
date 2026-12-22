package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type ImagesXaiApi struct {
    client *sdkhttp.Client
}

func NewImagesXaiApi(client *sdkhttp.Client) *ImagesXaiApi {
    return &ImagesXaiApi{client: client}
}

// xAI Grok Imagine image edit
func (a *ImagesXaiApi) CreateV1ImagesEdit(body sdktypes.XaiImageEditRequest) (sdktypes.XaiImageGenerationResponse, error) {
    raw, err := a.client.Post("/xai/v1/images/edits", body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.XaiImageGenerationResponse
        return zero, err
    }
    return decodeResult[sdktypes.XaiImageGenerationResponse](raw)
}

// xAI Grok Imagine image generation
func (a *ImagesXaiApi) CreateV1ImagesGeneration(body sdktypes.XaiImageGenerationRequest) (sdktypes.XaiImageGenerationResponse, error) {
    raw, err := a.client.Post("/xai/v1/images/generations", body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.XaiImageGenerationResponse
        return zero, err
    }
    return decodeResult[sdktypes.XaiImageGenerationResponse](raw)
}
