package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type ImagesApi struct {
    client *sdkhttp.Client
}

func NewImagesApi(client *sdkhttp.Client) *ImagesApi {
    return &ImagesApi{client: client}
}

// Create image edit
func (a *ImagesApi) CreateEdit(body sdktypes.OpenAiImageEditRequest) ([]byte, error) {
    return a.client.RequestBytes("POST", AiApiPath("/images/edits"), body, nil, nil, "application/json", false, false)
}

// Create image
func (a *ImagesApi) CreateGeneration(body sdktypes.OpenAiImageGenerationRequest) ([]byte, error) {
    return a.client.RequestBytes("POST", AiApiPath("/images/generations"), body, nil, nil, "application/json", false, false)
}

// Create image variation
func (a *ImagesApi) CreateVariation(body sdktypes.OpenAiImageVariationRequest) ([]byte, error) {
    return a.client.RequestBytes("POST", AiApiPath("/images/variations"), body, nil, nil, "application/json", false, false)
}
