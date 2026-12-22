package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type Flux3VideoApi struct {
    client *sdkhttp.Client
}

func NewFlux3VideoApi(client *sdkhttp.Client) *Flux3VideoApi {
    return &Flux3VideoApi{client: client}
}

// Black Forest Labs FLUX 3 video generation
func (a *Flux3VideoApi) CreateFlux3Video(body sdktypes.BlackForestLabsVideoGenerationRequest) (sdktypes.BlackForestLabsVideoGenerationTask, error) {
    raw, err := a.client.Post(AiApiPath("/flux-3-video"), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.BlackForestLabsVideoGenerationTask
        return zero, err
    }
    return decodeResult[sdktypes.BlackForestLabsVideoGenerationTask](raw)
}
