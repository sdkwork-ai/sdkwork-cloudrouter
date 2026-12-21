package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type AudioMinimaxApi struct {
    client *sdkhttp.Client
}

func NewAudioMinimaxApi(client *sdkhttp.Client) *AudioMinimaxApi {
    return &AudioMinimaxApi{client: client}
}

// MiniMax speech synthesis
func (a *AudioMinimaxApi) CreateV1T2aV(body sdktypes.MinimaxTextToSpeechRequest) ([]byte, error) {
    return a.client.RequestBytes("POST", "/minimax/v1/t2a_v2", body, nil, nil, "application/json", false, false)
}
