package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type EmbeddingsApi struct {
    client *sdkhttp.Client
}

func NewEmbeddingsApi(client *sdkhttp.Client) *EmbeddingsApi {
    return &EmbeddingsApi{client: client}
}

// Create embeddings
func (a *EmbeddingsApi) Create(body sdktypes.OpenAiEmbeddingsRequest) ([]byte, error) {
    return a.client.RequestBytes("POST", AiApiPath("/embeddings"), body, nil, nil, "application/json", false, false)
}
