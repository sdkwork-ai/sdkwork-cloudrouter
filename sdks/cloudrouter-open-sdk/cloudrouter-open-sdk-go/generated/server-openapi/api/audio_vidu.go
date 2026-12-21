package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type AudioViduApi struct {
    client *sdkhttp.Client
}

func NewAudioViduApi(client *sdkhttp.Client) *AudioViduApi {
    return &AudioViduApi{client: client}
}

// Vidu text to audio
func (a *AudioViduApi) CreateEntV2Text2audio(body sdktypes.ViduTextToAudioRequest) ([]byte, error) {
    return a.client.RequestBytes("POST", "/vidu/ent/v2/text2audio", body, nil, nil, "application/json", false, false)
}

// Vidu timing to audio
func (a *AudioViduApi) CreateEntV2Timing2audio(body sdktypes.ViduTimingToAudioRequest) ([]byte, error) {
    return a.client.RequestBytes("POST", "/vidu/ent/v2/timing2audio", body, nil, nil, "application/json", false, false)
}
