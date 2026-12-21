package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type ImagesBytedanceApi struct {
    client *sdkhttp.Client
}

func NewImagesBytedanceApi(client *sdkhttp.Client) *ImagesBytedanceApi {
    return &ImagesBytedanceApi{client: client}
}

// ByteDance Seedream image generation
func (a *ImagesBytedanceApi) CreateApiV3ImagesGeneration(body sdktypes.BytedanceImageGenerationRequest) ([]byte, error) {
    return a.client.RequestBytes("POST", "/bytedance/api/v3/images/generations", body, nil, nil, "application/json", false, false)
}
