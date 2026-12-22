package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type MusicGenerationApi struct {
    client *sdkhttp.Client
}

func NewMusicGenerationApi(client *sdkhttp.Client) *MusicGenerationApi {
    return &MusicGenerationApi{client: client}
}

// Minimax create music generation
func (a *MusicGenerationApi) CreateMusicGeneration(body sdktypes.MiniMaxMusicGenerationRequest) (sdktypes.MiniMaxMusicGenerationResponse, error) {
    raw, err := a.client.Post(AiApiPath("/music_generation"), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.MiniMaxMusicGenerationResponse
        return zero, err
    }
    return decodeResult[sdktypes.MiniMaxMusicGenerationResponse](raw)
}
