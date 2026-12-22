package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type ImagesKlingApi struct {
    client *sdkhttp.Client
}

func NewImagesKlingApi(client *sdkhttp.Client) *ImagesKlingApi {
    return &ImagesKlingApi{client: client}
}

// Kling image generation
func (a *ImagesKlingApi) CreateV1ImagesGeneration(body sdktypes.KlingImageGenerationRequest) (sdktypes.KlingImageGenerationTask, error) {
    raw, err := a.client.Post("/kling/v1/images/generations", body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.KlingImageGenerationTask
        return zero, err
    }
    return decodeResult[sdktypes.KlingImageGenerationTask](raw)
}
