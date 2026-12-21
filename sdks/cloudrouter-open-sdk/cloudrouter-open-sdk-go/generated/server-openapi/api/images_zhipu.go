package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type ImagesZhipuApi struct {
    client *sdkhttp.Client
}

func NewImagesZhipuApi(client *sdkhttp.Client) *ImagesZhipuApi {
    return &ImagesZhipuApi{client: client}
}

// Zhipu CogView image generation
func (a *ImagesZhipuApi) CreateApiPaasV4ImagesGeneration(body sdktypes.ZhipuImageGenerationRequest) ([]byte, error) {
    return a.client.RequestBytes("POST", "/zhipu/api/paas/v4/images/generations", body, nil, nil, "application/json", false, false)
}
