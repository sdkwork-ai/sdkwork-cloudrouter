package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type VoiceApi struct {
    client *sdkhttp.Client
}

func NewVoiceApi(client *sdkhttp.Client) *VoiceApi {
    return &VoiceApi{client: client}
}

// Create an instant voice clone
func (a *VoiceApi) CreateAdd(body sdktypes.ElevenLabsVoiceAddRequest) (sdktypes.ElevenLabsVoiceAddResponse, error) {
    raw, err := a.client.Post(AiApiPath("/voices/add"), body, nil, nil, "multipart/form-data")
    if err != nil {
        var zero sdktypes.ElevenLabsVoiceAddResponse
        return zero, err
    }
    return decodeResult[sdktypes.ElevenLabsVoiceAddResponse](raw)
}
