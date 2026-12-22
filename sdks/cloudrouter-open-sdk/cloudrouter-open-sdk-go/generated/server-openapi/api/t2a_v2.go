package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type T2aV2Api struct {
    client *sdkhttp.Client
}

func NewT2aV2Api(client *sdkhttp.Client) *T2aV2Api {
    return &T2aV2Api{client: client}
}

// MiniMax speech synthesis
func (a *T2aV2Api) CreateT2aV(body sdktypes.MinimaxTextToSpeechRequest) (sdktypes.MinimaxTextToSpeechResponse, error) {
    raw, err := a.client.Post(AiApiPath("/t2a_v2"), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.MinimaxTextToSpeechResponse
        return zero, err
    }
    return decodeResult[sdktypes.MinimaxTextToSpeechResponse](raw)
}
