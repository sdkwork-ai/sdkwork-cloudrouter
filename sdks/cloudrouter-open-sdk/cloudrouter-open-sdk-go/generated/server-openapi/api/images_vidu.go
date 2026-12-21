package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type ImagesViduApi struct {
    client *sdkhttp.Client
}

func NewImagesViduApi(client *sdkhttp.Client) *ImagesViduApi {
    return &ImagesViduApi{client: client}
}

// Vidu reference to image
func (a *ImagesViduApi) CreateEntV2Reference2image(body sdktypes.ViduReferenceToImageRequest) ([]byte, error) {
    return a.client.RequestBytes("POST", "/vidu/ent/v2/reference2image", body, nil, nil, "application/json", false, false)
}
