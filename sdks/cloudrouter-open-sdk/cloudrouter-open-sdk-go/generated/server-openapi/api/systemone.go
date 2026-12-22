package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type SystemoneApi struct {
    client *sdkhttp.Client
}

func NewSystemoneApi(client *sdkhttp.Client) *SystemoneApi {
    return &SystemoneApi{client: client}
}

// TypeSafe AI System One decision
func (a *SystemoneApi) Create(body sdktypes.TypeSafeSystemOneRequest) (sdktypes.TypeSafeSystemOneResponse, error) {
    raw, err := a.client.Post(AiApiPath("/systemone"), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.TypeSafeSystemOneResponse
        return zero, err
    }
    return decodeResult[sdktypes.TypeSafeSystemOneResponse](raw)
}
